import { toNodeHandler } from "better-auth/node";
import {
  checkDatabaseConnection,
  CommentRepository,
  createDatabase,
  createDatabasePool,
  UserRepository,
  WorkOrderEventRepository,
  WorkOrderRepository,
  AIAnalysisRepository,
} from "@irruptive/database";
import { createApp } from "./app.js";
import { getAIConfiguration, loadEnvironment } from "./config.js";
import { WorkOrderService } from "./services/work-order-service.js";
import { CommentService } from "./services/comment-service.js";
import { UserService } from "./services/user-service.js";
import { createAuth } from "./auth.js";
import { WorkOrderActivityService } from "./services/work-order-activity-service.js";
import { AIAnalysisService } from "./services/ai-analysis-service.js";
import { OpenAIProvider } from "./ai/openai-provider.js";
import { createLogger } from "./logger.js";

/** load app env */
try {
  /** grab the .env file from project root (node makes this task ugly, unfortunately)  */
  const repoRootPath = new URL("../../../", import.meta.url);
  process.loadEnvFile(new URL(".env", repoRootPath));
} catch (error) {
  if (
    !(error instanceof Error) ||
    !("code" in error) ||
    error.code !== "ENOENT"
  ) {
    throw error;
  }
}
const environment = loadEnvironment();
const logger = createLogger({
  level: environment.LOG_LEVEL,
  pretty: environment.NODE_ENV !== "production",
});

/** create db connection pool and connect to postgres db */
const pool = createDatabasePool({ connectionString: environment.DATABASE_URL });
await checkDatabaseConnection(pool);
const db = createDatabase(pool);
logger.info("Database connection established");

/** setup app authentication */
const auth = createAuth(pool, {
  baseUrl: environment.BETTER_AUTH_URL,
  secret: environment.BETTER_AUTH_SECRET,
  trustedOrigins: [environment.WEB_ORIGIN],
});

/** setup repositories and services */
const workOrderRepository = new WorkOrderRepository(db);
const commentRepository = new CommentRepository(db);
const userRepository = new UserRepository(db);
const workOrderEventRepository = new WorkOrderEventRepository(db);
const aiAnalysisRepository = new AIAnalysisRepository(db);
const workOrderService = new WorkOrderService(
  workOrderRepository,
  userRepository,
);
const commentService = new CommentService(
  commentRepository,
  workOrderRepository,
);
const userService = new UserService(userRepository);
const workOrderActivityService = new WorkOrderActivityService(
  workOrderRepository,
  commentRepository,
  workOrderEventRepository,
);

/** configure openai provider and ai analysis service */
const aiConfiguration = getAIConfiguration(environment);
const aiProvider = aiConfiguration ? new OpenAIProvider(aiConfiguration) : null;
const aiAnalysisService = new AIAnalysisService(
  workOrderRepository,
  aiAnalysisRepository,
  aiProvider,
);

/** construct react web app and pass in app dependencies */
const app = createApp({
  services: {
    workOrders: workOrderService,
    comments: commentService,
    users: userService,
    workOrderActivity: workOrderActivityService,
    aiAnalyses: aiAnalysisService,
  },
  authHandler: toNodeHandler(auth),
  resolveSession: (headers) => auth.api.getSession({ headers }),
  webOrigin: environment.WEB_ORIGIN,
  logger,
});

/** start the api server */
const server = app.listen(environment.API_PORT, environment.API_HOST, () => {
  logger.info(
    { host: environment.API_HOST, port: environment.API_PORT },
    "API listening",
  );
});

/** properly handle server shutdown */
function shutdown(signal: string): void {
  logger.info({ signal }, "Shutting down");
  server.close(() => {
    // Destroying Kysely also ends the underlying pg pool.
    void db.destroy().then(() => process.exit(0));
  });
}

/** server can listen to OS signals and handle proper shutdowwn */
process.on("SIGINT", () => {
  shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});
