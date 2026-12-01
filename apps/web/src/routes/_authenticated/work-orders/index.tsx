import { createFileRoute } from "@tanstack/react-router";
import {
  WorkOrderListPage,
  workOrderListQueryOptions,
} from "@/pages/work-order-list-page";

export const Route = createFileRoute("/_authenticated/work-orders/")({
  loader: ({ context: { queryClient, trpc } }) => {
    // Not awaited: the page renders its own loading and error states.
    void queryClient
      .infiniteQuery(workOrderListQueryOptions(trpc))
      .catch(() => {
        // The page's own query reports the failure.
      });
  },
  component: WorkOrderListPage,
});
