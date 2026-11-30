import { z } from "zod";
import { workOrderIdSchema } from "./work-order.schemas.js";

export const createCommentSchema = z
  .object({
    workOrderId: workOrderIdSchema,
    body: z.string().trim().min(1),
  })
  .strict();
