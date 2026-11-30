import { testId } from "../../test/ids.js";
import { describe, expect, it, vi } from "vitest";
import type { WorkOrder } from "@irruptive/database";
import { createTestApp } from "../../test/create-test-app.js";

const workOrder: WorkOrder = {
  id: testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3"),
  title: "Conveyor intermittently stopping",
  description: "Operator reports grinding before shutdown.",
  status: "open",
  priority: "high",
  category: "Mechanical",
  createdBy: testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd"),
  assignedTo: null,
  createdAt: new Date("2026-08-13T12:00:00.000Z"),
  updatedAt: new Date("2026-08-13T12:00:00.000Z"),
};

describe("aiAnalysis router", () => {
  it("returns an explicit null empty state", async () => {
    const { caller, store, analysisStore } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(analysisStore.findLatestByWorkOrderId).mockResolvedValue(null);

    await expect(
      caller.aiAnalysis.latest({ workOrderId: workOrder.id }),
    ).resolves.toBeNull();
  });

  it("enforces the stricter request policy", async () => {
    const { caller, store, analysisStore } = createTestApp({
      id: workOrder.createdBy,
      role: "requester",
    });
    vi.mocked(store.findById).mockResolvedValue(workOrder);

    await expect(
      caller.aiAnalysis.generate({ workOrderId: workOrder.id }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      cause: expect.objectContaining({ code: "AUTHORIZATION_DENIED" }),
    });
    expect(analysisStore.create).not.toHaveBeenCalled();
  });
});
