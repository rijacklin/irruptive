import { describe, expect, it } from "vitest";
import { TRPCClientError } from "@trpc/client";
import { retryQuery } from "./query-retry";

function serverError(httpStatus: number) {
  return TRPCClientError.from({
    error: {
      message: "Rejected",
      code: -32600,
      data: { code: "BAD_REQUEST", httpStatus },
    },
  });
}

describe("retryQuery", () => {
  it.each([400, 401, 403, 404, 422, 429, 499])(
    "does not retry HTTP %s",
    (status) => {
      expect(retryQuery(0, serverError(status))).toBe(false);
    },
  );

  it.each([serverError(503), new TypeError("Failed to fetch")])(
    "allows at most two retries for transient failures: %s",
    (error) => {
      expect(retryQuery(0, error)).toBe(true);
      expect(retryQuery(1, error)).toBe(true);
      expect(retryQuery(2, error)).toBe(false);
    },
  );
});
