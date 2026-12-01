import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { Button, buttonVariants } from "@/components/ui/button";
import { WorkOrderTable } from "@/components/work-orders/work-order-table";
import { useTRPC } from "@/lib/trpc";
import type { RouterContext } from "@/lib/router-context";

const pageSize = 20;

/** Shared by the page and its route loader so both use the same cache key. */
export function workOrderListQueryOptions(trpc: RouterContext["trpc"]) {
  return trpc.workOrder.list.infiniteQueryOptions(
    { limit: pageSize },
    { getNextPageParam: (lastPage) => lastPage.nextCursor },
  );
}

export function WorkOrderListPage() {
  const trpc = useTRPC();
  const workOrdersQuery = useInfiniteQuery(workOrderListQueryOptions(trpc));

  const workOrders =
    workOrdersQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Operations
          </p>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              Work orders
            </h1>
            <p className="mt-1 text-base text-muted-foreground">
              Review and track operational issues.
            </p>
          </div>
        </div>

        <Link to="/work-orders/new" className={buttonVariants()}>
          Create work order
        </Link>
      </header>

      {workOrdersQuery.isError ? (
        <div
          className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
          role="alert"
        >
          <div>
            <p className="font-medium">Could not load work orders</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {workOrdersQuery.error.message}
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void workOrdersQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="relative">
            {workOrdersQuery.isFetching &&
            !workOrdersQuery.isPending &&
            !workOrdersQuery.isFetchingNextPage ? (
              <p className="absolute -top-5 right-0 text-xs text-muted-foreground">
                Updating…
              </p>
            ) : null}

            <WorkOrderTable
              workOrders={workOrders}
              isLoading={workOrdersQuery.isPending}
            />
          </div>

          {workOrdersQuery.hasNextPage ? (
            <div className="flex justify-center">
              <Button
                variant="outline"
                onClick={() => void workOrdersQuery.fetchNextPage()}
                disabled={workOrdersQuery.isFetchingNextPage}
              >
                {workOrdersQuery.isFetchingNextPage
                  ? "Loading…"
                  : "Load more work orders"}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
