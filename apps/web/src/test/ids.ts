import {
  aiAnalysisIdSchema,
  commentIdSchema,
  userIdSchema,
  workOrderEventIdSchema,
  workOrderIdSchema,
} from "@irruptive/shared";

/** Parses fixture UUIDs into branded IDs. */
export const testId = {
  user: (value: string) => userIdSchema.parse(value),
  workOrder: (value: string) => workOrderIdSchema.parse(value),
  comment: (value: string) => commentIdSchema.parse(value),
  event: (value: string) => workOrderEventIdSchema.parse(value),
  analysis: (value: string) => aiAnalysisIdSchema.parse(value),
};
