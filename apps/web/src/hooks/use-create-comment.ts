import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

export function useCreateComment() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.comment.create.mutationOptions({
      onSuccess: async (comment, { workOrderId }) => {
        queryClient.setQueryData(
          trpc.comment.list.queryKey({ workOrderId }),
          (current) => [...(current ?? []), comment],
        );
        await queryClient.invalidateQueries(
          trpc.workOrderActivity.list.queryFilter({ workOrderId }),
        );
      },
    }),
  );
}
