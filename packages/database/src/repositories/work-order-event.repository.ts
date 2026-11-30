import type { Selectable } from "kysely";
import {
  workOrderActivityEventTypes,
  type WorkOrderActivityEventType,
  type WorkOrderId,
} from "@irruptive/shared";
import type { Database } from "../database.js";
import type { WorkOrderEvents } from "../generated/database.js";

export const workOrderEventTypes = workOrderActivityEventTypes;

export type WorkOrderEventType = WorkOrderActivityEventType;

export type WorkOrderEvent = Selectable<WorkOrderEvents>;

export interface CreateWorkOrderEventInput {
  workOrderId: WorkOrderId;
  eventType: WorkOrderEventType;
  eventData: Record<string, unknown>;
}

const eventColumns = [
  "id",
  "workOrderId",
  "eventType",
  "eventData",
  "createdAt",
] as const;

export class WorkOrderEventRepository {
  /**
   * @param db - The database, or a transaction to write events atomically
   * with the change they describe.
   */
  constructor(private readonly db: Database) {}

  /**
   * Creates a work order event in the database.
   *
   * @param input - The data required to create the work-order event.
   * @returns The persisted work order event.
   */
  async create(input: CreateWorkOrderEventInput): Promise<WorkOrderEvent> {
    return this.db
      .insertInto("workOrderEvents")
      .values({
        workOrderId: input.workOrderId,
        eventType: input.eventType,
        eventData: JSON.stringify(input.eventData),
      })
      .returning(eventColumns)
      .executeTakeFirstOrThrow();
  }

  /**
   * Lists events associated with a work order.
   *
   * @param workOrderId - The ID of the work order whose events to retrieve.
   * @returns The associated events, ordered by creation time and ID.
   */
  async listByWorkOrderId(workOrderId: WorkOrderId): Promise<WorkOrderEvent[]> {
    return this.db
      .selectFrom("workOrderEvents")
      .select(eventColumns)
      .where("workOrderId", "=", workOrderId)
      .orderBy("createdAt")
      .orderBy("id")
      .execute();
  }
}
