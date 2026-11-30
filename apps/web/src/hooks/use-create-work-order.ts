import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

export function useCreateWorkOrder() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.workOrder.create.mutationOptions({
      onSuccess: async () => {
        await queryClient.invalidateQueries(trpc.workOrder.list.pathFilter());
      },
    }),
  );
}
