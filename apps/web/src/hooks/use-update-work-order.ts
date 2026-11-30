import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

export function useUpdateWorkOrder() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();

  return useMutation(
    trpc.workOrder.update.mutationOptions({
      onSuccess: async (workOrder) => {
        queryClient.setQueryData(
          trpc.workOrder.byId.queryKey({ id: workOrder.id }),
          workOrder,
        );
        await queryClient.invalidateQueries(trpc.workOrder.list.pathFilter());
        await queryClient.invalidateQueries(
          trpc.workOrderActivity.list.queryFilter({
            workOrderId: workOrder.id,
          }),
        );
      },
    }),
  );
}
