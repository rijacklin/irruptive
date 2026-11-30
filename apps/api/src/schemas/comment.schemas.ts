import { z } from "zod";
import { workOrderIdSchema } from "@irruptive/shared";

export const createCommentSchema = z
  .object({
    workOrderId: workOrderIdSchema,
    body: z.string().trim().min(1),
  })
  .strict();
