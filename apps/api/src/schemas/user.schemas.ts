import { z } from "zod";
import { userRoles } from "@irruptive/shared";

export const listUsersSchema = z
  .object({
    role: z.enum(userRoles).optional(),
  })
  .strict();
