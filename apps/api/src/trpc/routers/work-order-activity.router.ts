import { workOrderScopedInputSchema } from "../../schemas/work-order.schemas.js";
import { serializeWorkOrderActivityItem } from "../../serializers/work-order-activity.serializer.js";
import { authedProcedure, router } from "../trpc.js";

export const workOrderActivityRouter = router({
  list: authedProcedure
    .input(workOrderScopedInputSchema)
    .query(async ({ ctx, input }) => {
      const activity = await ctx.services.workOrderActivity.list(
        ctx.actor,
        input.workOrderId,
      );

      return activity.map(serializeWorkOrderActivityItem);
    }),
});
