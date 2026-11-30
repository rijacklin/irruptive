import { TRPCClientError } from "@trpc/client";

export function retryQuery(failureCount: number, error: unknown): boolean {
  const httpStatus =
    error instanceof TRPCClientError ? error.data?.httpStatus : undefined;

  if (typeof httpStatus === "number" && httpStatus >= 400 && httpStatus < 500) {
    return false;
  }

  return failureCount < 2;
}
