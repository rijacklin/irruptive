import { useQuery } from "@tanstack/react-query";
import type { WorkOrderId } from "@irruptive/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGenerateAIAnalysis } from "@/hooks/use-generate-ai-analysis";
import { getApiErrorCode, useTRPC, type ApiErrorCode } from "@/lib/trpc";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

/** User-facing explanations for AI failures; other errors use the server message. */
function describeGenerationError(
  code: ApiErrorCode | null,
  fallback: string,
): string {
  switch (code) {
    case "AI_PROVIDER_UNAVAILABLE":
      return "AI analysis isn't configured for this environment.";
    case "AI_PROVIDER_TIMEOUT":
      return "The AI provider took too long to respond. Try again shortly.";
    case "AI_PROVIDER_RATE_LIMITED":
      return "Too many analysis requests right now. Try again in a minute.";
    case "AI_PROVIDER_INVALID_OUTPUT":
    case "AI_PROVIDER_FAILURE":
      return "The AI provider returned an unusable response. Try again.";
    default:
      return fallback;
  }
}

interface AIAnalysisPanelProps {
  workOrderId: WorkOrderId;
  /** Whether the server permits this user to request a (paid) analysis. */
  canRequest: boolean;
}

export function AIAnalysisPanel({
  workOrderId,
  canRequest,
}: AIAnalysisPanelProps) {
  const trpc = useTRPC();
  const analysisQuery = useQuery(
    trpc.aiAnalysis.latest.queryOptions({ workOrderId }),
  );
  const createAnalysis = useGenerateAIAnalysis();
  const analysis = analysisQuery.data;

  return (
    <section
      className="rounded-lg border p-5"
      aria-labelledby="ai-analysis-heading"
      aria-busy={analysisQuery.isPending || createAnalysis.isPending}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="ai-analysis-heading" className="text-xl font-semibold">
              AI analysis
            </h2>
            <Badge variant="secondary">AI-generated</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Recommendations only. Work-order fields are unchanged.
          </p>
        </div>

        {canRequest ? (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              createAnalysis.mutate({ workOrderId });
            }}
            disabled={createAnalysis.isPending}
          >
            {createAnalysis.isPending
              ? "Generating…"
              : analysis
                ? "Generate again"
                : "Generate analysis"}
          </Button>
        ) : null}
      </div>

      {analysisQuery.isPending ? (
        <div className="mt-5 space-y-3" aria-label="Loading AI analysis">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : analysisQuery.isError ? (
        <div className="mt-5" role="alert">
          <p className="font-medium">Could not load AI analysis</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {analysisQuery.error.message}
          </p>
          <Button
            className="mt-3"
            variant="outline"
            size="sm"
            onClick={() => void analysisQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : analysis === null || analysis === undefined ? (
        <p className="mt-5 text-sm text-muted-foreground">
          No AI analysis has been generated for this work order.
        </p>
      ) : (
        <div className="mt-5 space-y-5">
          <div>
            <h3 className="font-medium">Summary</h3>
            <p className="mt-1 whitespace-pre-wrap leading-6">
              {analysis.summary}
            </p>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">
                Suggested category
              </dt>
              <dd className="mt-1 font-medium">
                {analysis.suggestedCategory ?? "No suggestion"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                Suggested priority
              </dt>
              <dd className="mt-1 font-medium capitalize">
                {analysis.suggestedPriority ?? "No suggestion"}
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="font-medium">Suggested troubleshooting actions</h3>
            {analysis.suggestedActions.length === 0 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                No actions suggested.
              </p>
            ) : (
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                {analysis.suggestedActions.map((action, index) => (
                  <li key={`${index}-${action}`}>{action}</li>
                ))}
              </ol>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Generated{" "}
            <time dateTime={analysis.createdAt.toISOString()}>
              {dateFormatter.format(analysis.createdAt)}
            </time>{" "}
            by {analysis.provider} / {analysis.model} ({analysis.promptVersion})
          </p>
        </div>
      )}

      {createAnalysis.isError ? (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {describeGenerationError(
            getApiErrorCode(createAnalysis.error),
            createAnalysis.error.message,
          )}
        </p>
      ) : null}
    </section>
  );
}
