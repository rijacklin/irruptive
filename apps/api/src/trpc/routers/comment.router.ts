import { createCommentSchema } from "../../schemas/comment.schemas.js";
import { workOrderScopedInputSchema } from "../../schemas/work-order.schemas.js";
import { authedProcedure, router } from "../trpc.js";

export const commentRouter = router({
  list: authedProcedure
    .input(workOrderScopedInputSchema)
    .query(({ ctx, input }) =>
      ctx.services.comments.list(ctx.actor, input.workOrderId),
    ),

  create: authedProcedure
    .input(createCommentSchema)
    .mutation(({ ctx, input }) =>
      ctx.services.comments.create(ctx.actor, input),
    ),
});
