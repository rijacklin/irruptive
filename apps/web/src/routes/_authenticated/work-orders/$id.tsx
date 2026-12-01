import { createFileRoute, notFound } from "@tanstack/react-router";
import { workOrderIdSchema } from "@irruptive/shared";
import {
  InvalidWorkOrderLink,
  WorkOrderDetailsError,
  WorkOrderDetailsPage,
  WorkOrderDetailsPending,
} from "@/pages/work-order-details-page";

function ignoreError() {
  // The section's own query reports the failure when it renders.
}

export const Route = createFileRoute("/_authenticated/work-orders/$id")({
  params: {
    parse: ({ id }) => {
      const parsed = workOrderIdSchema.safeParse(id);

      if (!parsed.success) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router control flow
        throw notFound();
      }

      return { id: parsed.data };
    },
    stringify: ({ id }) => ({ id }),
  },
  loader: async ({ context: { queryClient, trpc }, params: { id } }) => {
    // Start the sections' requests in parallel rather than after the work
    // order renders; each section handles its own loading and errors.
    void queryClient
      .query(trpc.comment.list.queryOptions({ workOrderId: id }))
      .catch(ignoreError);
    void queryClient
      .query(trpc.workOrderActivity.list.queryOptions({ workOrderId: id }))
      .catch(ignoreError);
    void queryClient
      .query(trpc.aiAnalysis.latest.queryOptions({ workOrderId: id }))
      .catch(ignoreError);

    await queryClient.query({
      ...trpc.workOrder.byId.queryOptions({ id }),
      // Use cached data if present; the page's query refreshes it in the
      // background when stale.
      staleTime: "static",
    });
  },
  pendingComponent: WorkOrderDetailsPending,
  errorComponent: WorkOrderDetailsError,
  notFoundComponent: InvalidWorkOrderLink,
  component: WorkOrderDetailsPage,
});
