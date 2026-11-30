import { z } from "zod";
import { workOrderPriorities, workOrderStatuses } from "@irruptive/shared";

export const workOrderIdSchema = z.uuid();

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
    priority: z.enum(workOrderPriorities).optional(),
    category: z.string().trim().min(1).nullable().optional(),
  })
  .strict();

export const listWorkOrdersSchema = z
  .object({
    limit: z.number().int().min(1).max(100).default(20),
    offset: z.number().int().min(0).default(0),
  })
  .strict();

export const updateWorkOrderSchema = z
  .object({
    id: workOrderIdSchema,
    status: z.enum(workOrderStatuses).optional(),
    priority: z.enum(workOrderPriorities).optional(),
    category: z.string().trim().min(1).nullable().optional(),
    assignedTo: z.uuid().nullable().optional(),
  })
  .strict()
  .refine(
    (input) =>
      Object.entries(input).some(
        ([key, value]) => key !== "id" && value !== undefined,
      ),
    { message: "At least one field must be supplied." },
  );
