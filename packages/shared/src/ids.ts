import { z } from "zod";

/**
 * Branded identifier schemas.
 *
 * All IDs are UUID strings at runtime, but the brands stop one kind of ID from
 * being passed where another is expected (for example, a user ID as a work-order
 * ID). Parse untrusted strings with these schemas to obtain a branded value.
 */

export const userIdSchema = z.uuid().brand<"UserId">();
export type UserId = z.infer<typeof userIdSchema>;

export const workOrderIdSchema = z.uuid().brand<"WorkOrderId">();
export type WorkOrderId = z.infer<typeof workOrderIdSchema>;

export const commentIdSchema = z.uuid().brand<"CommentId">();
export type CommentId = z.infer<typeof commentIdSchema>;

export const workOrderEventIdSchema = z.uuid().brand<"WorkOrderEventId">();
export type WorkOrderEventId = z.infer<typeof workOrderEventIdSchema>;

export const aiAnalysisIdSchema = z.uuid().brand<"AIAnalysisId">();
export type AIAnalysisId = z.infer<typeof aiAnalysisIdSchema>;
