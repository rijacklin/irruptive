import { testId } from "../../test/ids.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { workOrderStatuses } from "@irruptive/shared";
import type { WorkOrder } from "@irruptive/database";
import { createTestApp } from "../../test/create-test-app.js";
import { expectValidationError } from "../../test/expect-validation-error.js";

const workOrderId = testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3");
const createdBy = testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd");

const workOrder: WorkOrder = {
  id: workOrderId,
  title: "Conveyor intermittently stopping",
  description: "Operator reports grinding before shutdown.",
  status: "open",
  priority: "high",
  category: "Mechanical",
  createdBy,
  assignedTo: null,
  createdAt: new Date("2026-08-13T12:00:00.000Z"),
  updatedAt: new Date("2026-08-13T12:00:00.000Z"),
};

const validCreateInput = {
  title: "Conveyor intermittently stopping",
  description: "Operator reports grinding before shutdown.",
  priority: "high",
  category: "Mechanical",
} as const;

function validationCase(name: string, input: unknown, expectedPath: string) {
  return { name, input, expectedPath };
}

const invalidCreateCases = [
  validationCase(
    "missing title",
    { description: validCreateInput.description },
    "title",
  ),
  validationCase(
    "title below minimum length",
    { ...validCreateInput, title: "ab" },
    "title",
  ),
  validationCase(
    "title above maximum length",
    { ...validCreateInput, title: "a".repeat(201) },
    "title",
  ),
  validationCase(
    "missing description",
    { title: validCreateInput.title },
    "description",
  ),
  validationCase(
    "description below minimum length",
    { ...validCreateInput, description: "123456789" },
    "description",
  ),
  validationCase(
    "invalid priority",
    { ...validCreateInput, priority: "urgent" },
    "priority",
  ),
  validationCase(
    "blank category",
    { ...validCreateInput, category: "   " },
    "category",
  ),
];

const invalidUpdateCases = [
  validationCase("invalid priority", { priority: "urgent" }, "priority"),
  validationCase("invalid status", { status: "working" }, "status"),
  validationCase("blank category", { category: "   " }, "category"),
  validationCase(
    "invalid assignee",
    { assignedTo: "not-a-uuid" },
    "assignedTo",
  ),
];

const clearFieldCases = [
  { name: "category", changes: { category: null } },
  { name: "assignment", changes: { assignedTo: null } },
];

const invalidPaginationCases = [
  validationCase("limit below minimum", { limit: 0 }, "limit"),
  validationCase("limit above maximum", { limit: 101 }, "limit"),
  validationCase("fractional limit", { limit: 1.5 }, "limit"),
  validationCase("non-numeric limit", { limit: "abc" }, "limit"),
  validationCase("malformed cursor", { cursor: "not-a-uuid" }, "cursor"),
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("workOrder.create", () => {
  it("creates a work order owned by the authenticated actor", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.create).mockResolvedValue(workOrder);

    await expect(caller.workOrder.create(validCreateInput)).resolves.toEqual(
      workOrder,
    );

    expect(store.create).toHaveBeenCalledWith({
      ...validCreateInput,
      createdBy,
    });
  });

  it("rejects unknown input properties", async () => {
    const { caller, store } = createTestApp();

    await expect(
      caller.workOrder.create({
        ...validCreateInput,
        createdBy: "11111111-1111-4111-8111-111111111111",
        status: "closed",
      } as never),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(store.create).not.toHaveBeenCalled();
  });

  it.for(invalidCreateCases)(
    "rejects $name",
    async ({ input, expectedPath }) => {
      const { caller, store } = createTestApp();

      await expectValidationError(
        caller.workOrder.create(input as never),
        expectedPath,
      );
      expect(store.create).not.toHaveBeenCalled();
    },
  );
});

describe("workOrder.byId", () => {
  it("returns an existing work order", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(workOrder);

    await expect(caller.workOrder.byId({ id: workOrderId })).resolves.toEqual({
      ...workOrder,
      permissions: {
        allowedStatuses: [...workOrderStatuses],
        canReprioritize: true,
        canEditCategory: true,
        canAssign: true,
        canComment: true,
        canDelete: true,
        canRequestAnalysis: true,
      },
    });
    expect(store.findById).toHaveBeenCalledWith(workOrderId);
  });

  it("rejects a malformed work-order id", async () => {
    const { caller, store } = createTestApp();

    await expectValidationError(
      caller.workOrder.byId({ id: "not-a-uuid" }),
      "id",
    );
    expect(store.findById).not.toHaveBeenCalled();
  });

  it("raises not found when the work order does not exist", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    await expect(
      caller.workOrder.byId({ id: workOrderId }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
      cause: expect.objectContaining({ code: "WORK_ORDER_NOT_FOUND" }),
      message: `Work order ${workOrderId} does not exist.`,
    });
  });
});

describe("workOrder.list", () => {
  it("uses default pagination", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.list).mockResolvedValue({ items: [], nextCursor: null });

    await expect(caller.workOrder.list({})).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    expect(store.list).toHaveBeenCalledWith({ limit: 20 });
  });

  it("passes the page size and cursor through", async () => {
    const { caller, store } = createTestApp();
    const page = { items: [workOrder], nextCursor: workOrderId };
    vi.mocked(store.list).mockResolvedValue(page);

    await expect(
      caller.workOrder.list({ limit: 10, cursor: workOrderId }),
    ).resolves.toEqual(page);
    expect(store.list).toHaveBeenCalledWith({
      limit: 10,
      cursor: workOrderId,
    });
  });

  it("accepts the input shape tRPC infinite queries send", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.list).mockResolvedValue({ items: [], nextCursor: null });

    await caller.workOrder.list({
      limit: 20,
      cursor: null,
      direction: "forward",
    });

    expect(store.list).toHaveBeenCalledWith({ limit: 20, cursor: null });
  });

  it.for(invalidPaginationCases)(
    "rejects $name",
    async ({ input, expectedPath }) => {
      const { caller, store } = createTestApp();

      await expectValidationError(
        caller.workOrder.list(input as never),
        expectedPath,
      );
      expect(store.list).not.toHaveBeenCalled();
    },
  );

  it("rejects unknown input properties", async () => {
    const { caller, store } = createTestApp();

    await expect(
      caller.workOrder.list({ limti: 10 } as never),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(store.list).not.toHaveBeenCalled();
  });
});

describe("workOrder.update", () => {
  it("updates allowed fields", async () => {
    const { caller, store } = createTestApp();
    const updated = {
      ...workOrder,
      status: "in_progress",
      priority: "critical",
      updatedAt: new Date("2026-08-13T13:00:00.000Z"),
    } satisfies WorkOrder;

    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(store.update).mockResolvedValue(updated);

    await expect(
      caller.workOrder.update({
        id: workOrderId,
        status: "in_progress",
        priority: "critical",
      }),
    ).resolves.toMatchObject(updated);

    expect(store.update).toHaveBeenCalledWith(workOrderId, {
      status: "in_progress",
      priority: "critical",
    });
  });

  it("rejects an update without changes", async () => {
    const { caller, store } = createTestApp();

    await expect(
      caller.workOrder.update({ id: workOrderId }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(store.update).not.toHaveBeenCalled();
  });

  it("assigns an eligible technician", async () => {
    const { caller, store, userStore } = createTestApp();
    const assignedTo = testId.user("98bbd3ae-d7ab-46f4-b348-9f51b65fbadc");

    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(userStore.findAssignableById).mockResolvedValue({
      id: assignedTo,
      name: "Alex Technician",
      email: "alex@example.com",
      role: "technician",
      createdAt: new Date("2026-08-13T12:00:00.000Z"),
    });
    vi.mocked(store.update).mockResolvedValue({ ...workOrder, assignedTo });

    const result = await caller.workOrder.update({
      id: workOrderId,
      assignedTo,
    });

    expect(result.assignedTo).toBe(assignedTo);
    expect(store.update).toHaveBeenCalledWith(workOrderId, { assignedTo });
  });

  it("rejects an ineligible assignee", async () => {
    const { caller, store, userStore } = createTestApp();
    const assignedTo = testId.user("98bbd3ae-d7ab-46f4-b348-9f51b65fbadc");
    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(userStore.findAssignableById).mockResolvedValue(null);

    await expect(
      caller.workOrder.update({ id: workOrderId, assignedTo }),
    ).rejects.toMatchObject({
      code: "UNPROCESSABLE_CONTENT",
      cause: expect.objectContaining({ code: "ASSIGNEE_NOT_ELIGIBLE" }),
    });
    expect(store.update).not.toHaveBeenCalled();
  });

  it("rejects unsupported fields", async () => {
    const { caller, store } = createTestApp();

    await expect(
      caller.workOrder.update({ id: workOrderId, createdBy } as never),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(store.update).not.toHaveBeenCalled();
  });

  it("raises not found when updating a missing work order", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    await expect(
      caller.workOrder.update({ id: workOrderId, priority: "critical" }),
    ).rejects.toMatchObject({
      cause: expect.objectContaining({ code: "WORK_ORDER_NOT_FOUND" }),
    });
  });

  it.for(invalidUpdateCases)(
    "rejects $name",
    async ({ input, expectedPath }) => {
      const { caller, store } = createTestApp();

      await expectValidationError(
        caller.workOrder.update({
          id: workOrderId,
          ...(input as object),
        }),
        expectedPath,
      );
      expect(store.update).not.toHaveBeenCalled();
    },
  );

  it.for(clearFieldCases)("accepts clearing $name", async ({ changes }) => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(store.update).mockResolvedValue({ ...workOrder, ...changes });

    await caller.workOrder.update({ id: workOrderId, ...changes });

    expect(store.update).toHaveBeenCalledWith(workOrderId, changes);
  });
});

describe("workOrder.delete", () => {
  it("deletes an existing work order", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(workOrder);
    vi.mocked(store.delete).mockResolvedValue(true);

    await expect(
      caller.workOrder.delete({ id: workOrderId }),
    ).resolves.toBeUndefined();
    expect(store.delete).toHaveBeenCalledWith(workOrderId);
  });

  it("raises not found when deleting a missing work order", async () => {
    const { caller, store } = createTestApp();
    vi.mocked(store.findById).mockResolvedValue(null);

    await expect(
      caller.workOrder.delete({ id: workOrderId }),
    ).rejects.toMatchObject({
      cause: expect.objectContaining({ code: "WORK_ORDER_NOT_FOUND" }),
    });
  });
});

describe("authentication", () => {
  it("rejects calls without an authenticated actor", async () => {
    const { caller, store } = createTestApp(null);

    await expect(caller.workOrder.list({})).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      cause: expect.objectContaining({ code: "AUTHENTICATION_REQUIRED" }),
    });
    expect(store.list).not.toHaveBeenCalled();
  });
});

describe("workOrder permissions", () => {
  it("returns the permissions a requester has on their own work order", async () => {
    const { caller, store } = createTestApp({
      id: createdBy,
      role: "requester",
    });
    vi.mocked(store.findById).mockResolvedValue(workOrder);

    const result = await caller.workOrder.byId({ id: workOrderId });

    expect(result.permissions).toEqual({
      allowedStatuses: [],
      canReprioritize: false,
      canEditCategory: false,
      canAssign: false,
      canComment: true,
      canDelete: false,
      canRequestAnalysis: false,
    });
  });

  it("limits an assigned technician to work statuses", async () => {
    const technicianId = testId.user("98bbd3ae-d7ab-46f4-b348-9f51b65fbadc");
    const { caller, store } = createTestApp({
      id: technicianId,
      role: "technician",
    });
    vi.mocked(store.findById).mockResolvedValue({
      ...workOrder,
      assignedTo: technicianId,
    });

    const result = await caller.workOrder.byId({ id: workOrderId });

    expect(result.permissions).toMatchObject({
      allowedStatuses: ["in_progress", "blocked", "resolved"],
      canReprioritize: false,
      canAssign: false,
      canRequestAnalysis: true,
    });
  });
});
