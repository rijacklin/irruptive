import { createCommentSchema } from "../../schemas/comment.schemas.js";
import { workOrderScopedInputSchema } from "../../schemas/work-order.schemas.js";
import { serializeComment } from "../../serializers/comment.serializer.js";
import { authedProcedure, router } from "../trpc.js";

export const commentRouter = router({
  list: authedProcedure
    .input(workOrderScopedInputSchema)
    .query(async ({ ctx, input }) => {
      const comments = await ctx.services.comments.list(
        ctx.actor,
        input.workOrderId,
      );

      return comments.map(serializeComment);
    }),

  create: authedProcedure
    .input(createCommentSchema)
    .mutation(async ({ ctx, input }) =>
      serializeComment(await ctx.services.comments.create(ctx.actor, input)),
    ),
});
