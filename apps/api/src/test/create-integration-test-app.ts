import { config as loadDotenv } from "dotenv";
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
import { createApp } from "../app.js";
import { WorkOrderService } from "../services/work-order-service.js";
import { CommentService } from "../services/comment-service.js";
import { UserService } from "../services/user-service.js";
import { createAuth } from "../auth.js";
import type { AuthorizationActor } from "../authorization/work-order-authorization.js";
import { WorkOrderActivityService } from "../services/work-order-activity-service.js";
import { AIAnalysisService } from "../services/ai-analysis-service.js";
import { FakeAIProvider } from "../ai/fake-ai-provider.js";
import type { AIProvider } from "../ai/ai-provider.js";
import { userIdSchema, type UserRole } from "@irruptive/shared";
import { createLogger } from "../logger.js";

loadDotenv({
  path: new URL("../../../../.env", import.meta.url),
  quiet: true,
});

export async function createIntegrationTestApp(
  options: {
    allowSignUp?: boolean;
    useBetterAuthSessions?: boolean;
    aiProvider?: AIProvider | null;
  } = {},
) {
  const connectionString = process.env.TEST_DATABASE_URL;

  if (!connectionString) {
    throw new Error("TEST_DATABASE_URL is required for API integration tests");
  }

  if (connectionString === process.env.DATABASE_URL) {
    throw new Error(
      "TEST_DATABASE_URL must reference a database separate from DATABASE_URL",
    );
  }

  const pool = createDatabasePool({ connectionString });

  try {
    await checkDatabaseConnection(pool);
  } catch (error) {
    await pool.end();
    throw error;
  }

  const db = createDatabase(pool);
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
  const aiAnalysisService = new AIAnalysisService(
    workOrderRepository,
    aiAnalysisRepository,
    options.aiProvider === undefined
      ? new FakeAIProvider()
      : options.aiProvider,
  );
  const auth = createAuth(pool, {
    baseUrl: "http://localhost:3000",
    secret: "test-secret-with-at-least-thirty-two-characters",
    trustedOrigins: ["http://localhost:5173"],
    allowSignUp: options.allowSignUp ?? true,
  });
  let actor: AuthorizationActor | null = null;
  const app = createApp({
    services: {
      workOrders: workOrderService,
      comments: commentService,
      users: userService,
      workOrderActivity: workOrderActivityService,
      aiAnalyses: aiAnalysisService,
    },
    authHandler: toNodeHandler(auth),
    resolveSession: options.useBetterAuthSessions
      ? (headers) => auth.api.getSession({ headers })
      : () =>
          Promise.resolve(
            actor === null
              ? null
              : { user: { id: actor.id, role: actor.role } },
          ),
    webOrigin: "http://localhost:5173",
    logger: createLogger({ level: "silent" }),
  });

  return {
    app,
    pool,
    db,
    auth,
    /** Ends the database connection; also ends the pool. */
    close: () => db.destroy(),
    setActor(nextActor: { id: string; role: UserRole } | null) {
      actor =
        nextActor === null
          ? null
          : { id: userIdSchema.parse(nextActor.id), role: nextActor.role };
    },
  };
}
