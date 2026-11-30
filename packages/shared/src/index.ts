/**
 * Domain vocabulary shared by the browser and server.
 *
 * API request and response types are inferred from the tRPC router
 * (`@irruptive/api/trpc`), so only runtime constants and their unions live here.
 */

export const userRoles = [
  "requester",
  "technician",
  "supervisor",
  "admin",
] as const;
export type UserRole = (typeof userRoles)[number];

export const workOrderStatuses = [
  "open",
  "assigned",
  "in_progress",
  "blocked",
  "resolved",
  "closed",
] as const;
export type WorkOrderStatus = (typeof workOrderStatuses)[number];

export const workOrderPriorities = [
  "low",
  "medium",
  "high",
  "critical",
] as const;
export type WorkOrderPriority = (typeof workOrderPriorities)[number];

export const workOrderActivityEventTypes = [
  "work_order_created",
  "status_changed",
  "priority_changed",
  "category_changed",
  "assignment_changed",
] as const;

export type WorkOrderActivityEventType =
  (typeof workOrderActivityEventTypes)[number];

export * from "./ids.js";
