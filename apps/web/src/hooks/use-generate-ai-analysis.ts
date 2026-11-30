import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

/**
 * Requests a new AI analysis and stores the result as the latest analysis.
 */
export function useGenerateAIAnalysis() {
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
