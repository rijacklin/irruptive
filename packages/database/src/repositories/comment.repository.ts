import type { Selectable } from "kysely";
import type { UserId, WorkOrderId } from "@irruptive/shared";
import type { Database } from "../database.js";
import type { Comments } from "../generated/database.js";

export type Comment = Selectable<Comments>;

export interface CreateCommentInput {
  workOrderId: WorkOrderId;
  userId: UserId;
  body: string;
}

const commentColumns = [
  "id",
  "workOrderId",
  "userId",
  "body",
  "createdAt",
] as const;

export class CommentRepository {
  constructor(private readonly db: Database) {}

  /**
   * Creates a comment.
   *
   * @param input - The data required to create a comment.
   * @returns The persisted comment.
   */
  async create(input: CreateCommentInput): Promise<Comment> {
    return this.db
      .insertInto("comments")
      .values(input)
      .returning(commentColumns)
      .executeTakeFirstOrThrow();
  }

  /**
   * Lists comments associated with a given work order.
   *
   * @param workOrderId - The ID of the work order whose comments to retrieve.
   * @returns The list of comments on the work order, oldest first.
   */
  async listByWorkOrderId(workOrderId: WorkOrderId): Promise<Comment[]> {
    return this.db
      .selectFrom("comments")
      .select(commentColumns)
      .where("workOrderId", "=", workOrderId)
      .orderBy("createdAt", "asc")
      .orderBy("id", "asc")
      .execute();
  }
}
