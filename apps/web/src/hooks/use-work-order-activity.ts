import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";

export function useWorkOrderActivity(workOrderId: string) {
  const trpc = useTRPC();

  return useQuery(
    trpc.workOrderActivity.list.queryOptions(
      { workOrderId },
      { enabled: workOrderId.length > 0 },
    ),
  );
}
