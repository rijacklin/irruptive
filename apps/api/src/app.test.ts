import { testId } from "./test/ids.js";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "./test/create-test-app.js";
import { trpcMutation, trpcQuery } from "./test/trpc-http.js";

const workOrderId = testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3");

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /health", () => {
  it("reports that the API is healthy", async () => {
    const { app } = createTestApp();

    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("remains public when application APIs require authentication", async () => {
    const { app } = createTestApp(null);

    const healthResponse = await request(app).get("/health");
    const apiResult = await trpcQuery(request(app), "workOrder.list", {});

    expect(healthResponse.status).toBe(200);
    expect(apiResult.status).toBe(401);
    expect(apiResult.error).toMatchObject({
      message: "Authentication is required.",
      data: { code: "UNAUTHORIZED", appCode: "AUTHENTICATION_REQUIRED" },
    });
  });
});

describe("tRPC HTTP transport", () => {
  it("serializes dates with superjson", async () => {
    const { app, store } = createTestApp();
    const createdAt = new Date("2026-08-13T12:00:00.000Z");
    vi.mocked(store.findById).mockResolvedValue({
      id: workOrderId,
      title: "Conveyor intermittently stopping",
      description: "Operator reports grinding before shutdown.",
      status: "open",
      priority: "high",
      category: null,
      createdBy: testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd"),
      assignedTo: null,
      createdAt,
      updatedAt: createdAt,
    });

    const result = await trpcQuery(request(app), "workOrder.byId", {
      id: workOrderId,
    });

    expect(result.status).toBe(200);
    expect(result.data).toMatchObject({ id: workOrderId, createdAt });
  });

  it("maps application errors to HTTP status and a stable app code", async () => {
    const { app, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    const result = await trpcQuery(request(app), "workOrder.byId", {
      id: workOrderId,
    });

    expect(result.status).toBe(404);
    expect(result.error).toMatchObject({
      message: `Work order ${workOrderId} does not exist.`,
      data: {
        code: "NOT_FOUND",
        appCode: "WORK_ORDER_NOT_FOUND",
        path: "workOrder.byId",
      },
    });
  });

  it("returns validation issues for invalid input", async () => {
    const { app, store } = createTestApp();

    const result = await trpcMutation(request(app), "workOrder.create", {
      title: "ab",
      description: "Operator reports grinding before shutdown.",
    });

    expect(result.status).toBe(400);
    expect(result.error).toMatchObject({
      message: "The request is invalid.",
      data: {
        code: "BAD_REQUEST",
        appCode: "VALIDATION_ERROR",
        validationIssues: [expect.objectContaining({ path: "title" })],
      },
    });
    expect(store.create).not.toHaveBeenCalled();
  });

  it("does not expose unexpected internal errors", async () => {
    const { app, store, logs } = createTestApp();
    vi.mocked(store.findById).mockRejectedValue(
      new Error("database password leaked here"),
    );

    const response = await request(app).get(
      `/api/trpc/workOrder.byId?input=${encodeURIComponent(
        JSON.stringify({ json: { id: workOrderId } }),
      )}`,
    );

    expect(response.status).toBe(500);
    expect(response.body.error.json).toMatchObject({
      message: "An unexpected error occurred.",
      data: { code: "INTERNAL_SERVER_ERROR", appCode: null },
    });
    expect(response.text).not.toContain("database password");
    expect(logs).toContainEqual(
      expect.objectContaining({
        level: 50,
        msg: "procedure failed",
        path: "workOrder.byId",
        requestId: expect.any(String),
        err: expect.objectContaining({
          message: "database password leaked here",
        }),
      }),
    );
  });

  it("rejects malformed JSON", async () => {
    const { app, store } = createTestApp();

    const response = await request(app)
      .post("/api/trpc/workOrder.create")
      .set("Content-Type", "application/json")
      .send('{"json":');

    expect(response.status).toBe(400);
    expect(store.create).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown procedure", async () => {
    const { app } = createTestApp();

    const result = await trpcQuery(request(app), "workOrder.unknown");

    expect(result.status).toBe(404);
    expect(result.error?.data.code).toBe("NOT_FOUND");
  });

  it("returns a structured error for an unknown route", async () => {
    const { app } = createTestApp();

    const response = await request(app).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "ROUTE_NOT_FOUND",
        message: "The requested route does not exist.",
      },
    });
  });
});
