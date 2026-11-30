import { workOrderScopedInputSchema } from "../../schemas/work-order.schemas.js";
import { serializeAIAnalysis } from "../../serializers/ai-analysis.serializer.js";
import { authedProcedure, router } from "../trpc.js";

export const aiAnalysisRouter = router({
  /** Returns the latest stored analysis, or null when none exists yet. */
  latest: authedProcedure
    .input(workOrderScopedInputSchema)
    .query(async ({ ctx, input }) => {
      const analysis = await ctx.services.aiAnalyses.getLatest(
        ctx.actor,
        input.workOrderId,
      );

      return analysis ? serializeAIAnalysis(analysis) : null;
    }),

  /** Synchronously generates, stores, and returns a new analysis. */
  generate: authedProcedure
    .input(workOrderScopedInputSchema)
    .mutation(async ({ ctx, input }) =>
      serializeAIAnalysis(
        await ctx.services.aiAnalyses.generate(ctx.actor, input.workOrderId),
      ),
    ),
});
