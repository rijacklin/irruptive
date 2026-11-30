import { z } from "zod";
import {
  userIdSchema,
  workOrderIdSchema,
  workOrderPriorities,
  workOrderStatuses,
} from "@irruptive/shared";

/** Input for procedures that act on one work order. */
export const workOrderIdInputSchema = z
  .object({
    id: workOrderIdSchema,
  })
  .strict();

/** Input for procedures that act on a work order's child resources. */
export const workOrderScopedInputSchema = z
  .object({
    workOrderId: workOrderIdSchema,
  })
  .strict();

export const createWorkOrderSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10),
    priority: z.enum(workOrderPriorities).exactOptional(),
    category: z.string().trim().min(1).nullable().exactOptional(),
  })
  .strict();

export const listWorkOrdersSchema = z
  .object({
    limit: z.number().int().min(1).max(100).default(20),
    /** ID of the last work order on the previous page. */
    cursor: workOrderIdSchema.nullish(),
    /**
     * Added to every input by tRPC's infinite queries. Only forward paging is
     * supported, so it is accepted and ignored.
     */
    direction: z.enum(["forward", "backward"]).exactOptional(),
  })
  .strict();

export const updateWorkOrderSchema = z
  .object({
    id: workOrderIdSchema,
    status: z.enum(workOrderStatuses).exactOptional(),
    priority: z.enum(workOrderPriorities).exactOptional(),
    category: z.string().trim().min(1).nullable().exactOptional(),
    assignedTo: userIdSchema.nullable().exactOptional(),
  })
  .strict()
  // exactOptional rejects explicit undefined, so any extra key is a change.
  .refine((input) => Object.keys(input).some((key) => key !== "id"), {
    message: "At least one field must be supplied.",
  });
