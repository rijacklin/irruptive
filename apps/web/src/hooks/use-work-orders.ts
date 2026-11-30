import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTRPC, type RouterInputs } from "@/lib/trpc";

export function useWorkOrders(params: RouterInputs["workOrder"]["list"]) {
  const trpc = useTRPC();

  return useQuery(
    trpc.workOrder.list.queryOptions(params, {
      placeholderData: keepPreviousData,
    }),
  );
}
