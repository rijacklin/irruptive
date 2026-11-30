import { workOrderScopedInputSchema } from "../../schemas/work-order.schemas.js";
import { authedProcedure, router } from "../trpc.js";

export const aiAnalysisRouter = router({
  /** Returns the latest stored analysis, or null when none exists yet. */
  latest: authedProcedure
    .input(workOrderScopedInputSchema)
    .query(({ ctx, input }) =>
      ctx.services.aiAnalyses.getLatest(ctx.actor, input.workOrderId),
    ),

  /** Synchronously generates, stores, and returns a new analysis. */
  generate: authedProcedure
    .input(workOrderScopedInputSchema)
    .mutation(({ ctx, input }) =>
      ctx.services.aiAnalyses.generate(ctx.actor, input.workOrderId),
    ),
});
