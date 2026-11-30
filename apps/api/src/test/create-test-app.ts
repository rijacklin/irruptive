import { vi } from "vitest";
import { createApp } from "../app.js";
import {
  CommentService,
  type CommentStore,
} from "../services/comment-service.js";
import {
  WorkOrderService,
  type AssigneeStore,
  type WorkOrderStore,
} from "../services/work-order-service.js";
import { UserService, type UserListStore } from "../services/user-service.js";
import type { AuthorizationActor } from "../authorization/work-order-authorization.js";
import {
  WorkOrderActivityService,
  type ActivityEventStore,
} from "../services/work-order-activity-service.js";
import {
  AIAnalysisService,
  type AIAnalysisStore,
} from "../services/ai-analysis-service.js";
import { FakeAIProvider } from "../ai/fake-ai-provider.js";
import type { AppServices } from "../trpc/context.js";
import { createCaller } from "../trpc/router.js";
import { createCaptureLogger } from "./capture-logger.js";
import { testId } from "./ids.js";

const defaultActor: AuthorizationActor = {
  id: testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd"),
  role: "admin",
};

export function createTestApp(actor: AuthorizationActor | null = defaultActor) {
  const store: WorkOrderStore = {
    create: vi.fn(),
    findById: vi.fn(),
    list: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };

  const commentStore: CommentStore = {
    create: vi.fn(),
    listByWorkOrderId: vi.fn(),
  };

  const userStore: AssigneeStore & UserListStore = {
    findAssignableById: vi.fn(),
    list: vi.fn(),
  };

  const eventStore: ActivityEventStore = {
    listByWorkOrderId: vi.fn(),
  };

  const analysisStore: AIAnalysisStore = {
    create: vi.fn(),
    findLatestByWorkOrderId: vi.fn(),
  };

  const services: AppServices = {
    workOrders: new WorkOrderService(store, userStore),
    comments: new CommentService(commentStore, store),
    users: new UserService(userStore),
    workOrderActivity: new WorkOrderActivityService(
      store,
      commentStore,
      eventStore,
    ),
    aiAnalyses: new AIAnalysisService(
      store,
      analysisStore,
      new FakeAIProvider(),
    ),
  };

  const { logger, logs } = createCaptureLogger();

  const app = createApp({
    services,
    logger,
    authHandler: (_request, response) => {
      response.status(404).end();
    },
    resolveSession: () =>
      Promise.resolve(
        actor === null ? null : { user: { id: actor.id, role: actor.role } },
      ),
    webOrigin: "http://localhost:5173",
  });

  return {
    app,
    /** Calls procedures directly, bypassing HTTP and error formatting. */
    caller: createCaller({
      actor,
      services,
      logger,
      requestId: "test-request",
    }),
    /** Structured log entries written while handling requests. */
    logs,
    store,
    commentStore,
    userStore,
    eventStore,
    analysisStore,
  };
}
