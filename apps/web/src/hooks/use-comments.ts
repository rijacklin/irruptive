import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { retryQuery } from "./query-retry";

export function useComments(workOrderId: string) {
  const trpc = useTRPC();

  return useQuery(
    trpc.comment.list.queryOptions(
      { workOrderId },
      { enabled: workOrderId.length > 0, retry: retryQuery },
    ),
  );
}
