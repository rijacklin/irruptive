import type {
  AIAnalysisResult,
  AIProvider,
  AnalyzeWorkOrderInput,
} from "./ai-provider.js";

/**
 * Provides a way to test AI module functionality without accessing a real AI provider api.
 */
export class FakeAIProvider implements AIProvider {
  readonly provider = "fake";
  readonly model = "deterministic-v1";

  analyzeWorkOrder(input: AnalyzeWorkOrderInput): Promise<AIAnalysisResult> {
    return Promise.resolve({
      summary: `Triage requested for: ${input.title}`,
      suggestedCategory: null,
      suggestedPriority: "medium",
      suggestedActions: ["Review the reported symptoms", "Inspect the asset"],
    });
  }
}
