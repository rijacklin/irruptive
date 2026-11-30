import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { retryQuery } from "./query-retry";

/**
 * Queries the latest stored AI analysis for a work order.
 *
 * @param workOrderId - ID of associated work order.
 * @returns A query whose data is the latest analysis, or null when none exists.
 */
export function useAIAnalysis(workOrderId: string) {
  const trpc = useTRPC();

  return useQuery(
    trpc.aiAnalysis.latest.queryOptions({ workOrderId }, { retry: retryQuery }),
  );
}

/**
 * Requests a new AI analysis and stores the result as the latest analysis.
 *
 * @returns A TanStack Query mutation for the generate-analysis procedure.
 */
export function useCreateAIAnalysis() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.aiAnalysis.generate.mutationOptions({
      onSuccess: (analysis, { workOrderId }) => {
        queryClient.setQueryData(
          trpc.aiAnalysis.latest.queryKey({ workOrderId }),
          analysis,
        );
      },
    }),
  );
}
