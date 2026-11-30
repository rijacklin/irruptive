import { describe, expect, it, vi } from "vitest";
import { TRPCClientError } from "@trpc/client";
import { createQueryClient, retryQuery } from "./query-client";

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

describe("createQueryClient", () => {
  it("reports an expired session from any query", async () => {
    const onUnauthenticated = vi.fn();
    const queryClient = createQueryClient({ onUnauthenticated });

    await queryClient
      .query({
        queryKey: ["example"],
        queryFn: () => Promise.reject(serverError(401)),
      })
      .catch(() => undefined);

    expect(onUnauthenticated).toHaveBeenCalledOnce();
  });

  it("ignores other failures", async () => {
    const onUnauthenticated = vi.fn();
    const queryClient = createQueryClient({ onUnauthenticated });

    await queryClient
      .query({
        queryKey: ["example"],
        queryFn: () => Promise.reject(serverError(403)),
      })
      .catch(() => undefined);

    expect(onUnauthenticated).not.toHaveBeenCalled();
  });
});
