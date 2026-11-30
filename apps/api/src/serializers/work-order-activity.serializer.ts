import type { WorkOrderActivityItem } from "../services/work-order-activity-service.js";

/**
 * Serializes a stored work order activity record into its API response representation.
 *
 * @param item - Database model to serialize.
 * @returns The API response DTO.
 */
export function serializeWorkOrderActivityItem(item: WorkOrderActivityItem) {
  if (item.kind === "comment") {
    return {
      kind: "comment" as const,
      id: item.comment.id,
      userId: item.comment.userId,
      body: item.comment.body,
      createdAt: item.comment.createdAt,
    };
  }

  return {
    kind: "event" as const,
    id: item.event.id,
    eventType: item.event.eventType,
    eventData: item.event.eventData,
    createdAt: item.event.createdAt,
  };
}
