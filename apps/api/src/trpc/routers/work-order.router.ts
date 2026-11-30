import { getWorkOrderPermissions } from "../../authorization/work-order-authorization.js";
import {
  createWorkOrderSchema,
  listWorkOrdersSchema,
  updateWorkOrderSchema,
  workOrderIdInputSchema,
} from "../../schemas/work-order.schemas.js";
import { authedProcedure, router } from "../trpc.js";

export const workOrderRouter = router({
  /** Pages through visible work orders, newest first. */
  list: authedProcedure.input(listWorkOrdersSchema).query(({ ctx, input }) =>
    ctx.services.workOrders.list(ctx.actor, {
      limit: input.limit,
      cursor: input.cursor,
    }),
  ),

  /** Returns a work order with the actor's permissions for it. */
  byId: authedProcedure
    .input(workOrderIdInputSchema)
    .query(async ({ ctx, input }) => {
      const workOrder = await ctx.services.workOrders.getById(
        ctx.actor,
        input.id,
      );

      return {
        ...workOrder,
        permissions: getWorkOrderPermissions(ctx.actor, workOrder),
      };
    }),

  create: authedProcedure
    .input(createWorkOrderSchema)
    .mutation(({ ctx, input }) =>
      ctx.services.workOrders.create(ctx.actor, input),
    ),

  update: authedProcedure
    .input(updateWorkOrderSchema)
    .mutation(async ({ ctx, input: { id, ...changes } }) => {
      const workOrder = await ctx.services.workOrders.update(
        ctx.actor,
        id,
        changes,
      );

      return {
        ...workOrder,
        permissions: getWorkOrderPermissions(ctx.actor, workOrder),
      };
    }),

  delete: authedProcedure
    .input(workOrderIdInputSchema)
    .mutation(async ({ ctx, input }) => {
      await ctx.services.workOrders.delete(ctx.actor, input.id);
    }),
});
