import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { retryQuery } from "./query-retry";

export function useWorkOrder(id: string) {
  const trpc = useTRPC();

  return useQuery(
    trpc.workOrder.byId.queryOptions({ id }, { retry: retryQuery }),
  );
}
