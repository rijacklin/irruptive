import { sql, type Selectable } from "kysely";
import type {
  UserId,
  WorkOrderId,
  WorkOrderPriority,
  WorkOrderStatus,
} from "@irruptive/shared";
import type { Database } from "../database.js";
import type { WorkOrders } from "../generated/database.js";
import {
  WorkOrderEventRepository,
  type WorkOrderEventType,
} from "./work-order-event.repository.js";

export type WorkOrder = Selectable<WorkOrders>;

export interface CreateWorkOrderInput {
  title: string;
  description: string;
  priority?: WorkOrderPriority;
  category?: string | null;
  createdBy: UserId;
  assignedTo?: UserId | null;
}

export interface ListWorkOrdersInput {
  limit: number;
  /** ID of the last work order on the previous page; absent for the first page. */
  cursor?: WorkOrderId | null | undefined;
  createdBy?: UserId;
  assignedTo?: UserId;
}

export interface WorkOrderPage {
  items: WorkOrder[];
  /** Cursor for the following page, or null on the last page. */
  nextCursor: WorkOrderId | null;
}

export interface UpdateWorkOrderInput {
  status?: WorkOrderStatus;
  priority?: WorkOrderPriority;
  category?: string | null;
  assignedTo?: UserId | null;
}

const workOrderColumns = [
  "id",
  "title",
  "description",
  "status",
  "priority",
  "category",
  "createdBy",
  "assignedTo",
  "createdAt",
  "updatedAt",
] as const;

const trackedChanges = [
  ["status", "status_changed"],
  ["priority", "priority_changed"],
  ["category", "category_changed"],
  ["assignedTo", "assignment_changed"],
] as const satisfies ReadonlyArray<
  readonly [keyof UpdateWorkOrderInput, WorkOrderEventType]
>;

export class WorkOrderRepository {
  constructor(private readonly db: Database) {}

  /**
   * Creates a work order and its creation event in one transaction.
   *
   * @param input - The data required to create a work order.
   * @returns The persisted work order.
   */
  async create(input: CreateWorkOrderInput): Promise<WorkOrder> {
    return this.db.transaction().execute(async (trx) => {
      const workOrder = await trx
        .insertInto("workOrders")
        .values({
          title: input.title,
          description: input.description,
          priority: input.priority,
          category: input.category ?? null,
          createdBy: input.createdBy,
          assignedTo: input.assignedTo ?? null,
        })
        .returning(workOrderColumns)
        .executeTakeFirstOrThrow();

      await new WorkOrderEventRepository(trx).create({
        workOrderId: workOrder.id,
        eventType: "work_order_created",
        eventData: {
          title: workOrder.title,
          description: workOrder.description,
          status: workOrder.status,
          priority: workOrder.priority,
          category: workOrder.category,
          createdBy: workOrder.createdBy,
          assignedTo: workOrder.assignedTo,
        },
      });

      return workOrder;
    });
  }

  /**
   * Returns the requested work order from the database.
   *
   * @param id - Work order identifier.
   * @returns The requested work order, or null if it doesn't exist.
   */
  async findById(id: WorkOrderId): Promise<WorkOrder | null> {
    const workOrder = await this.db
      .selectFrom("workOrders")
      .select(workOrderColumns)
      .where("id", "=", id)
      .executeTakeFirst();

    return workOrder ?? null;
  }

  /**
   * Returns one page of work orders, newest first, using keyset pagination.
   *
   * The cursor is the last work order ID from the previous page; its
   * `(created_at, id)` pair is read in SQL so microsecond timestamps are
   * compared exactly. If the cursor row has been deleted, the page is empty.
   *
   * @param input - Page size, optional cursor, and visibility filters.
   * @returns The page of work orders and the cursor for the next page.
   */
  async list(input: ListWorkOrdersInput): Promise<WorkOrderPage> {
    const { cursor, createdBy, assignedTo } = input;
    let query = this.db
      .selectFrom("workOrders")
      .select(workOrderColumns)
      .orderBy("createdAt", "desc")
      .orderBy("id", "desc")
      .limit(input.limit + 1);

    if (createdBy !== undefined) {
      query = query.where("createdBy", "=", createdBy);
    }

    if (assignedTo !== undefined) {
      query = query.where("assignedTo", "=", assignedTo);
    }

    if (cursor !== undefined && cursor !== null) {
      query = query.where((eb) =>
        eb(
          eb.refTuple("workOrders.createdAt", "workOrders.id"),
          "<",
          eb
            .selectFrom("workOrders as cursorRow")
            .select(["cursorRow.createdAt", "cursorRow.id"])
            .where("cursorRow.id", "=", cursor)
            .$asTuple("createdAt", "id"),
        ),
      );
    }

    const rows = await query.execute();
    const items = rows.slice(0, input.limit);
    const last = items.at(-1);

    return {
      items,
      nextCursor: rows.length > input.limit && last ? last.id : null,
    };
  }

  /**
   * Updates fields on an existing work order and records an event for each
   * changed field, all in one transaction.
   *
   * @param id - Work order identifier.
   * @param input - Fields to update; undefined fields are left unchanged.
   * @returns The updated work order, or null if the work order does not exist.
   * @throws Error if no fields are provided.
   */
  async update(
    id: WorkOrderId,
    input: UpdateWorkOrderInput,
  ): Promise<WorkOrder | null> {
    if (Object.values(input).every((value) => value === undefined)) {
      throw new Error("Update requires at least one field");
    }

    return this.db.transaction().execute(async (trx) => {
      const existing = await trx
        .selectFrom("workOrders")
        .select(workOrderColumns)
        .where("id", "=", id)
        .forUpdate()
        .executeTakeFirst();

      if (!existing) {
        return null;
      }

      const updated = await trx
        .updateTable("workOrders")
        .set({ ...input, updatedAt: sql<Date>`now()` })
        .where("id", "=", id)
        .returning(workOrderColumns)
        .executeTakeFirstOrThrow();

      const events = new WorkOrderEventRepository(trx);

      for (const [field, eventType] of trackedChanges) {
        if (existing[field] === updated[field]) {
          continue;
        }

        await events.create({
          workOrderId: id,
          eventType,
          eventData: { previous: existing[field], current: updated[field] },
        });
      }

      return updated;
    });
  }

  /**
   * Deletes a work order from the database.
   *
   * @param id - Work order identifier.
   * @returns True if a work order was deleted, false if none existed.
   */
  async delete(id: WorkOrderId): Promise<boolean> {
    const result = await this.db
      .deleteFrom("workOrders")
      .where("id", "=", id)
      .executeTakeFirst();

    return result.numDeletedRows === 1n;
  }
}
