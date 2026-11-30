import type { UpdateWorkOrderInput, WorkOrder } from "@irruptive/database";
import {
  workOrderStatuses,
  type UserId,
  type UserRole,
  type WorkOrderStatus,
} from "@irruptive/shared";

export interface AuthorizationActor {
  id: UserId;
  role: UserRole;
}

export type WorkOrderPermission =
  "view" | "comment" | "assign" | "reprioritize" | "edit_category" | "delete";

const technicianStatuses = new Set<WorkOrderStatus>([
  "in_progress",
  "blocked",
  "resolved",
]);

function hasElevatedAccess(actor: AuthorizationActor): boolean {
  return actor.role === "supervisor" || actor.role === "admin";
}

function isCreator(actor: AuthorizationActor, workOrder: WorkOrder): boolean {
  return actor.id === workOrder.createdBy;
}

function isAssignedTechnician(
  actor: AuthorizationActor,
  workOrder: WorkOrder,
): boolean {
  return actor.role === "technician" && actor.id === workOrder.assignedTo;
}

export function canCreateWorkOrder(actor: AuthorizationActor): boolean {
  return ["requester", "technician", "supervisor", "admin"].includes(
    actor.role,
  );
}

/**
 * Allows technicians, supervisors, and admins to request paid AI analysis.
 *
 * @param actor - The authenticated user requesting AI analysis.
 * @returns Whether the user's role may request analysis.
 */
export function canRequestAIAnalysis(actor: AuthorizationActor): boolean {
  return ["technician", "supervisor", "admin"].includes(actor.role);
}

export function canListUsers(actor: AuthorizationActor): boolean {
  return hasElevatedAccess(actor);
}

export function getWorkOrderListScope(actor: AuthorizationActor): {
  createdBy?: UserId;
  assignedTo?: UserId;
} {
  if (actor.role === "requester") {
    return { createdBy: actor.id };
  }

  if (actor.role === "technician") {
    return { assignedTo: actor.id };
  }

  return {};
}

export function canAccessWorkOrder(
  actor: AuthorizationActor,
  workOrder: WorkOrder,
  permission: WorkOrderPermission,
): boolean {
  if (actor.role === "admin") {
    return true;
  }

  switch (permission) {
    case "view":
    case "comment":
      return (
        actor.role === "supervisor" ||
        (actor.role === "requester" && isCreator(actor, workOrder)) ||
        isAssignedTechnician(actor, workOrder)
      );
    case "assign":
    case "reprioritize":
    case "edit_category":
      return actor.role === "supervisor";
    case "delete":
      return false;
  }
}

export function canChangeWorkOrderStatus(
  actor: AuthorizationActor,
  workOrder: WorkOrder,
  nextStatus: WorkOrderStatus,
): boolean {
  if (hasElevatedAccess(actor)) {
    return true;
  }

  return (
    isAssignedTechnician(actor, workOrder) && technicianStatuses.has(nextStatus)
  );
}

export function canUpdateWorkOrder(
  actor: AuthorizationActor,
  workOrder: WorkOrder,
  input: UpdateWorkOrderInput,
): boolean {
  const checks: boolean[] = [];

  if (input.status !== undefined) {
    checks.push(canChangeWorkOrderStatus(actor, workOrder, input.status));
  }

  if (input.priority !== undefined) {
    checks.push(canAccessWorkOrder(actor, workOrder, "reprioritize"));
  }

  if (input.category !== undefined) {
    checks.push(canAccessWorkOrder(actor, workOrder, "edit_category"));
  }

  if (input.assignedTo !== undefined) {
    checks.push(canAccessWorkOrder(actor, workOrder, "assign"));
  }

  return checks.length > 0 && checks.every(Boolean);
}

/** What the actor may do with one work order; drives which controls the UI shows. */
export interface WorkOrderPermissions {
  /** Statuses the actor may move the work order to; empty when none. */
  allowedStatuses: WorkOrderStatus[];
  canReprioritize: boolean;
  canEditCategory: boolean;
  canAssign: boolean;
  canComment: boolean;
  canDelete: boolean;
  canRequestAnalysis: boolean;
}

/**
 * Evaluates every work-order policy for the actor, so clients never repeat
 * authorization rules.
 *
 * @param actor - The authenticated user.
 * @param workOrder - A work order the actor may view.
 * @returns The actor's permissions for the work order.
 */
export function getWorkOrderPermissions(
  actor: AuthorizationActor,
  workOrder: WorkOrder,
): WorkOrderPermissions {
  return {
    allowedStatuses: workOrderStatuses.filter((status) =>
      canChangeWorkOrderStatus(actor, workOrder, status),
    ),
    canReprioritize: canAccessWorkOrder(actor, workOrder, "reprioritize"),
    canEditCategory: canAccessWorkOrder(actor, workOrder, "edit_category"),
    canAssign: canAccessWorkOrder(actor, workOrder, "assign"),
    canComment: canAccessWorkOrder(actor, workOrder, "comment"),
    canDelete: canAccessWorkOrder(actor, workOrder, "delete"),
    canRequestAnalysis:
      canAccessWorkOrder(actor, workOrder, "view") &&
      canRequestAIAnalysis(actor),
  };
}
