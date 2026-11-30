import { afterEach, describe, expect, it, vi } from "vitest";
import superjson from "superjson";
import { createTrpcClient } from "./trpc";

const workOrderId = "6efd02fb-37ae-4685-b0c8-d7408afbf3b3";

function batchResponse(body: unknown[], status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createTrpcClient", () => {
  it("sends credentialed requests to the tRPC endpoint and restores dates", async () => {
    const createdAt = new Date("2026-08-14T12:00:00.000Z");
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        batchResponse([
          { result: { data: superjson.serialize({ id: "a", createdAt }) } },
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createTrpcClient().aiAnalysis.latest.query({ workOrderId }),
    ).resolves.toEqual({ id: "a", createdAt });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toMatch(
      /^http:\/\/localhost:3000\/api\/trpc\/aiAnalysis\.latest\?batch=1&input=/,
    );
    expect(init).toMatchObject({ credentials: "include" });
  });

  it("exposes the server message, HTTP status, and app code on failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>().mockResolvedValue(
        batchResponse(
          [
            {
              error: superjson.serialize({
                message:
                  "You do not have permission to perform this operation.",
                code: -32003,
                data: {
                  code: "FORBIDDEN",
                  httpStatus: 403,
                  appCode: "AUTHORIZATION_DENIED",
                  validationIssues: null,
                },
              }),
            },
          ],
          403,
        ),
      ),
    );

    await expect(
      createTrpcClient().aiAnalysis.generate.mutate({ workOrderId }),
    ).rejects.toMatchObject({
      name: "TRPCClientError",
      message: "You do not have permission to perform this operation.",
      data: { httpStatus: 403, appCode: "AUTHORIZATION_DENIED" },
    });
  });
});
