import { useSuspenseQuery } from "@tanstack/react-query";
import {
  Link,
  getRouteApi,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  WorkOrderPriorityBadge,
  WorkOrderStatusBadge,
} from "@/components/work-orders/work-order-badges";
import {
  WorkOrderUpdateForm,
  canEditWorkOrder,
} from "@/components/work-orders/work-order-update-form";
import { WorkOrderComments } from "@/components/work-orders/work-order-comments";
import { WorkOrderActivityTimeline } from "@/components/work-orders/work-order-activity-timeline";
import { AIAnalysisPanel } from "@/components/work-orders/ai-analysis-panel";
import { getApiErrorCode, useTRPC } from "@/lib/trpc";

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const route = getRouteApi("/_authenticated/work-orders/$id");

/** Shown when the URL's ID is not a valid work-order ID. */
export function InvalidWorkOrderLink() {
  return (
    <WorkOrderUnavailable
      title="Work order not found"
      message="The link does not point to a valid work order."
    />
  );
}

export function WorkOrderDetailsPending() {
  return (
    <main
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8"
      aria-busy="true"
      aria-label="Loading work order"
    >
      <Skeleton className="h-5 w-28" />
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-48 w-full" />
    </main>
  );
}

/** Shown when the route loader cannot load the work order. */
export function WorkOrderDetailsError({ error }: ErrorComponentProps) {
  const router = useRouter();

  switch (getApiErrorCode(error)) {
    case "WORK_ORDER_NOT_FOUND":
      return (
        <WorkOrderUnavailable
          title="Work order not found"
          message="It may have been deleted."
        />
      );
    case "AUTHORIZATION_DENIED":
      return (
        <WorkOrderUnavailable
          title="Work order unavailable"
          message="You do not have access to this work order."
        />
      );
    default:
      return (
        <WorkOrderUnavailable
          title="Could not load work order"
          message={
            error instanceof Error
              ? error.message
              : "An unexpected error occurred."
          }
          onRetry={() => void router.invalidate()}
        />
      );
  }
}

function WorkOrderUnavailable({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div
        className="flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4"
        role="alert"
      >
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
        </div>

        <div className="flex gap-2">
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          ) : null}
          <Link
            to="/work-orders"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Back to work orders
          </Link>
        </div>
      </div>
    </main>
  );
}

export function WorkOrderDetailsPage() {
  const { id } = route.useParams();
  const trpc = useTRPC();
  // The route loader has already loaded the work order; this subscribes to
  // it so mutations' invalidations re-render the page.
  const workOrderQuery = useSuspenseQuery(
    trpc.workOrder.byId.queryOptions({ id }),
  );

  const workOrder = workOrderQuery.data;
  const { permissions } = workOrder;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-4">
        <Link
          to="/work-orders"
          className="w-fit text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to work orders
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Work order
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              {workOrder.title}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <WorkOrderStatusBadge status={workOrder.status} />
            <WorkOrderPriorityBadge priority={workOrder.priority} />
          </div>
        </div>
      </header>

      {canEditWorkOrder(permissions) ? (
        <WorkOrderUpdateForm
          id={workOrder.id}
          status={workOrder.status}
          priority={workOrder.priority}
          assignedTo={workOrder.assignedTo}
          permissions={permissions}
        />
      ) : null}

      <section
        className="rounded-lg border p-5"
        aria-labelledby="description-heading"
      >
        <h2 id="description-heading" className="text-xl font-semibold">
          Description
        </h2>
        <p className="mt-3 whitespace-pre-wrap text-base leading-7">
          {workOrder.description}
        </p>
      </section>

      <section
        className="rounded-lg border p-5"
        aria-labelledby="details-heading"
      >
        <h2 id="details-heading" className="text-xl font-semibold">
          Details
        </h2>

        <dl className="mt-4 grid gap-4 text-base sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Category</dt>
            <dd className="mt-1 font-medium">
              {workOrder.category ?? "Uncategorized"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Assignee</dt>
            <dd className="mt-1 font-medium">
              {workOrder.assignedTo ?? "Unassigned"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Created by</dt>
            <dd className="mt-1 break-all font-medium">
              {workOrder.createdBy}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Created</dt>
            <dd className="mt-1 font-medium">
              {dateFormatter.format(workOrder.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last updated</dt>
            <dd className="mt-1 font-medium">
              {dateFormatter.format(workOrder.updatedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">ID</dt>
            <dd className="mt-1 break-all font-mono text-xs">{workOrder.id}</dd>
          </div>
        </dl>
      </section>

      <AIAnalysisPanel
        workOrderId={workOrder.id}
        canRequest={permissions.canRequestAnalysis}
      />

      <WorkOrderActivityTimeline workOrderId={workOrder.id} />

      <WorkOrderComments
        workOrderId={workOrder.id}
        canComment={permissions.canComment}
      />
    </main>
  );
}
