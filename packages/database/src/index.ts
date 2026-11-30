export {
  checkDatabaseConnection,
  createDatabase,
  createDatabasePool,
  type Database,
} from "./database.js";
export type { DB } from "./generated/database.js";

export { WorkOrderRepository } from "./repositories/work-order.repository.js";

export type {
  CreateWorkOrderInput,
  ListWorkOrdersInput,
  UpdateWorkOrderInput,
  WorkOrder,
  WorkOrderPage,
} from "./repositories/work-order.repository.js";

export { CommentRepository } from "./repositories/comment.repository.js";

export type {
  Comment,
  CreateCommentInput,
} from "./repositories/comment.repository.js";

export { UserRepository } from "./repositories/user.repository.js";

export type { ListUsersInput, User } from "./repositories/user.repository.js";

export {
  WorkOrderEventRepository,
  workOrderEventTypes,
} from "./repositories/work-order-event.repository.js";

export type {
  CreateWorkOrderEventInput,
  WorkOrderEvent,
  WorkOrderEventType,
} from "./repositories/work-order-event.repository.js";

export { AIAnalysisRepository } from "./repositories/ai-analysis.repository.js";

export type {
  AIAnalysis,
  CreateAIAnalysisInput,
} from "./repositories/ai-analysis.repository.js";

export type { Pool } from "pg";
