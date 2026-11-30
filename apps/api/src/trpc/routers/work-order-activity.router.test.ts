import { testId } from "../../test/ids.js";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../test/create-test-app.js";

const workOrderId = testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3");

describe("workOrderActivity.list", () => {
  it("returns a serialized activity timeline", async () => {
    const { caller, store, commentStore, eventStore } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue({
      id: workOrderId,
      title: "Inspect conveyor",
      description: "Inspect the conveyor drive assembly.",
      status: "open",
      priority: "medium",
      category: null,
      createdBy: testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd"),
      assignedTo: null,
      createdAt: new Date("2026-08-16T12:00:00.000Z"),
      updatedAt: new Date("2026-08-16T12:00:00.000Z"),
    });
    vi.mocked(eventStore.listByWorkOrderId).mockResolvedValue([
      {
        id: testId.event("10000000-0000-4000-8000-000000000000"),
        workOrderId,
        eventType: "work_order_created",
        eventData: { status: "open" },
        createdAt: new Date("2026-08-16T12:00:00.000Z"),
      },
    ]);
    vi.mocked(commentStore.listByWorkOrderId).mockResolvedValue([
      {
        id: testId.comment("20000000-0000-4000-8000-000000000000"),
        workOrderId,
        userId: testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd"),
        body: "Inspection has started.",
        createdAt: new Date("2026-08-16T12:05:00.000Z"),
      },
    ]);

    await expect(
      caller.workOrderActivity.list({ workOrderId }),
    ).resolves.toEqual([
      {
        kind: "event",
        id: "10000000-0000-4000-8000-000000000000",
        eventType: "work_order_created",
        eventData: { status: "open" },
        createdAt: new Date("2026-08-16T12:00:00.000Z"),
      },
      {
        kind: "comment",
        id: "20000000-0000-4000-8000-000000000000",
        userId: "234173b3-13a5-43c8-baf7-bf06640cf7fd",
        body: "Inspection has started.",
        createdAt: new Date("2026-08-16T12:05:00.000Z"),
      },
    ]);
  });

  it("raises not found for a missing work order", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    await expect(
      caller.workOrderActivity.list({ workOrderId }),
    ).rejects.toMatchObject({
      cause: expect.objectContaining({ code: "WORK_ORDER_NOT_FOUND" }),
    });
  });
});
