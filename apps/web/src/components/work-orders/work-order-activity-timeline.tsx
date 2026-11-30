import { useQuery } from "@tanstack/react-query";
import type {
  WorkOrderActivityEventType,
  WorkOrderId,
} from "@irruptive/shared";
import { Button } from "@/components/ui/button";
import { useTRPC, type RouterOutputs } from "@/lib/trpc";

type ActivityItem = RouterOutputs["workOrderActivity"]["list"][number];

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const eventLabels: Record<WorkOrderActivityEventType, string> = {
  work_order_created: "Work order created",
  status_changed: "Status changed",
  priority_changed: "Priority changed",
  category_changed: "Category changed",
  assignment_changed: "Assignee changed",
};

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "None";
  }

  if (typeof value === "string") {
    return value.replaceAll("_", " ");
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  return JSON.stringify(value);
}

function describeEvent(item: Extract<ActivityItem, { kind: "event" }>) {
  const previous = item.eventData.previous;
  const current = item.eventData.current;

  if (previous === undefined && current === undefined) {
    return eventLabels[item.eventType];
  }

  return `${eventLabels[item.eventType]} from ${formatValue(previous)} to ${formatValue(current)}`;
}

interface WorkOrderActivityTimelineProps {
  workOrderId: WorkOrderId;
}

export function WorkOrderActivityTimeline({
  workOrderId,
}: WorkOrderActivityTimelineProps) {
  const trpc = useTRPC();
  const activityQuery = useQuery(
    trpc.workOrderActivity.list.queryOptions({ workOrderId }),
  );

  return (
    <section
      className="rounded-lg border p-5"
      aria-labelledby="activity-heading"
    >
      <h2 id="activity-heading" className="text-xl font-semibold">
        Activity
      </h2>

      {activityQuery.isPending ? (
        <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
          Loading activity…
        </p>
      ) : activityQuery.isError ? (
        <div className="mt-4" role="alert">
          <p className="text-sm font-medium text-destructive">
            Could not load activity
          </p>
          <Button
            className="mt-3"
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void activityQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : activityQuery.data.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No activity yet.</p>
      ) : (
        <ol className="mt-5 border-l pl-5">
          {activityQuery.data.map((item) => (
            <li
              key={`${item.kind}-${item.id}`}
              className="relative pb-5 last:pb-0"
            >
              <span
                className="absolute top-1.5 -left-[1.55rem] size-2 rounded-full bg-foreground"
                aria-hidden="true"
              />
              <p className="font-medium">
                {item.kind === "event" ? describeEvent(item) : "Comment added"}
              </p>
              {item.kind === "comment" ? (
                <>
                  <p className="mt-1 whitespace-pre-wrap leading-6">
                    {item.body}
                  </p>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    By {item.userId}
                  </p>
                </>
              ) : null}
              <time
                className="mt-1 block text-xs text-muted-foreground"
                dateTime={item.createdAt.toISOString()}
              >
                {dateFormatter.format(item.createdAt)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
