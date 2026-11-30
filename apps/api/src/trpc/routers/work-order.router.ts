import {
  createWorkOrderSchema,
  listWorkOrdersSchema,
  updateWorkOrderSchema,
  workOrderIdInputSchema,
} from "../../schemas/work-order.schemas.js";
import { serializeWorkOrder } from "../../serializers/work-order.serializer.js";
import { authedProcedure, router } from "../trpc.js";
import { withoutUndefined } from "../without-undefined.js";

export const workOrderRouter = router({
  list: authedProcedure
    .input(listWorkOrdersSchema)
    .query(async ({ ctx, input }) => {
      const workOrders = await ctx.services.workOrders.list(ctx.actor, input);

      return {
        items: workOrders.map(serializeWorkOrder),
        pagination: input,
      };
    }),

  byId: authedProcedure
    .input(workOrderIdInputSchema)
    .query(async ({ ctx, input }) =>
      serializeWorkOrder(
        await ctx.services.workOrders.getById(ctx.actor, input.id),
      ),
    ),

  create: authedProcedure
    .input(createWorkOrderSchema)
    .mutation(async ({ ctx, input }) =>
      serializeWorkOrder(
        await ctx.services.workOrders.create(
          ctx.actor,
          withoutUndefined(input),
        ),
      ),
    ),

  update: authedProcedure
    .input(updateWorkOrderSchema)
    .mutation(async ({ ctx, input: { id, ...changes } }) =>
      serializeWorkOrder(
        await ctx.services.workOrders.update(
          ctx.actor,
          id,
          withoutUndefined(changes),
        ),
      ),
    ),

  delete: authedProcedure
    .input(workOrderIdInputSchema)
    .mutation(async ({ ctx, input }) => {
      await ctx.services.workOrders.delete(ctx.actor, input.id);
    }),
});
