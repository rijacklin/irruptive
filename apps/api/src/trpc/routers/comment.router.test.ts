import { testId } from "../../test/ids.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Comment, WorkOrder } from "@irruptive/database";
import { createTestApp } from "../../test/create-test-app.js";

const workOrderId = testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3");
const userId = testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd");

const workOrder: WorkOrder = {
  id: workOrderId,
  title: "Conveyor intermittently stopping",
  description: "Operator reports grinding before shutdown.",
  status: "open",
  priority: "high",
  category: "Mechanical",
  createdBy: userId,
  assignedTo: null,
  createdAt: new Date("2026-08-13T12:00:00.000Z"),
  updatedAt: new Date("2026-08-13T12:00:00.000Z"),
};

const comment: Comment = {
  id: testId.comment("8e33a153-d529-4e22-829e-e83d4f313d38"),
  workOrderId,
  userId,
  body: "The drive bearing is visibly worn.",
  createdAt: new Date("2026-08-13T12:05:00.000Z"),
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("comment.create", () => {
  it("creates a comment with a normalized body", async () => {
    const { caller, store, commentStore } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(commentStore.create).mockResolvedValue(comment);

    await expect(
      caller.comment.create({ workOrderId, body: `  ${comment.body}  ` }),
    ).resolves.toEqual(comment);
    expect(commentStore.create).toHaveBeenCalledWith({
      workOrderId,
      userId,
      body: comment.body,
    });
  });

  it.each([
    {
      name: "a malformed work-order id",
      input: { workOrderId: "not-a-uuid", body: "Valid body" },
    },
    {
      name: "a spoofed user id",
      input: { workOrderId, userId, body: "Valid body" },
    },
    { name: "a blank body", input: { workOrderId, body: "   " } },
  ])("rejects $name", async ({ input }) => {
    const { caller, store, commentStore } = createTestApp();

    await expect(caller.comment.create(input as never)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(store.findById).not.toHaveBeenCalled();
    expect(commentStore.create).not.toHaveBeenCalled();
  });

  it("raises not found when the work order does not exist", async () => {
    const { caller, store, commentStore } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    await expect(
      caller.comment.create({ workOrderId, body: comment.body }),
    ).rejects.toMatchObject({
      cause: expect.objectContaining({ code: "WORK_ORDER_NOT_FOUND" }),
    });
    expect(commentStore.create).not.toHaveBeenCalled();
  });
});

describe("comment.list", () => {
  it("lists serialized comments", async () => {
    const { caller, store, commentStore } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(commentStore.listByWorkOrderId).mockResolvedValue([comment]);

    await expect(caller.comment.list({ workOrderId })).resolves.toEqual([
      comment,
    ]);
    expect(commentStore.listByWorkOrderId).toHaveBeenCalledWith(workOrderId);
  });

  it("raises not found when the work order does not exist", async () => {
    const { caller, store, commentStore } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    await expect(caller.comment.list({ workOrderId })).rejects.toMatchObject({
      cause: expect.objectContaining({ code: "WORK_ORDER_NOT_FOUND" }),
    });
    expect(commentStore.listByWorkOrderId).not.toHaveBeenCalled();
  });
});
