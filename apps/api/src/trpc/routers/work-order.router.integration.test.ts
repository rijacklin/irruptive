import { randomUUID } from "node:crypto";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createIntegrationTestApp } from "../../test/create-integration-test-app.js";
import { trpcMutation, trpcQuery } from "../../test/trpc-http.js";
import type { RouterOutputs } from "../router.js";

type WorkOrderOutput = RouterOutputs["workOrder"]["byId"];

let testApp: Awaited<ReturnType<typeof createIntegrationTestApp>>;

function client() {
  return request(testApp.app);
}

beforeAll(async () => {
  testApp = await createIntegrationTestApp();
});

afterEach(async () => {
  vi.restoreAllMocks();

  if (!testApp) {
    return;
  }

  await testApp.pool.query("DELETE FROM comments");
  await testApp.pool.query("DELETE FROM work_orders");
  await testApp.pool.query("DELETE FROM users");
  testApp.setActor(null);
});

afterAll(async () => {
  if (testApp) {
    await testApp.pool.end();
  }
});

async function createUser(): Promise<string> {
  const id = randomUUID();

  await testApp.pool.query(
    `
      INSERT INTO users (id, name, email, role)
      VALUES ($1, $2, $3, $4)
    `,
    [id, "API Integration Requester", `${id}@example.com`, "requester"],
  );

  testApp.setActor({ id, role: "requester" });

  return id;
}

async function createTechnician(): Promise<string> {
  const id = randomUUID();

  await testApp.pool.query(
    `
      INSERT INTO users (id, name, email, role)
      VALUES ($1, $2, $3, 'technician')
    `,
    [id, "API Integration Technician", `${id}@example.com`],
  );

  return id;
}

async function createWorkOrder(
  createdBy: string,
  title: string,
): Promise<WorkOrderOutput> {
  testApp.setActor({ id: createdBy, role: "requester" });
  const result = await trpcMutation<WorkOrderOutput>(
    client(),
    "workOrder.create",
    {
      title,
      description: `${title} requires investigation by a technician.`,
    },
  );

  expect(result.status).toBe(200);
  return result.data!;
}

describe("work-order API integration", () => {
  it("creates and retrieves a persisted work order", async () => {
    const createdBy = await createUser();

    const createResult = await trpcMutation<WorkOrderOutput>(
      client(),
      "workOrder.create",
      {
        title: "Conveyor intermittently stopping",
        description: "Operator reports grinding before shutdown.",
      },
    );

    expect(createResult.status).toBe(200);
    expect(createResult.data).toMatchObject({
      id: expect.any(String),
      title: "Conveyor intermittently stopping",
      description: "Operator reports grinding before shutdown.",
      status: "open",
      priority: "medium",
      category: null,
      createdBy,
      assignedTo: null,
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });

    const workOrderId = createResult.data!.id;
    const getResult = await trpcQuery(client(), "workOrder.byId", {
      id: workOrderId,
    });

    expect(getResult.status).toBe(200);
    expect(getResult.data).toEqual(createResult.data);

    const persisted = await testApp.pool.query<{ id: string }>(
      "SELECT id FROM work_orders WHERE id = $1",
      [workOrderId],
    );

    expect(persisted.rows).toEqual([{ id: workOrderId }]);

    const events = await testApp.pool.query<{
      event_type: string;
      event_data: Record<string, unknown>;
    }>(
      `
        SELECT event_type, event_data
        FROM work_order_events
        WHERE work_order_id = $1
      `,
      [workOrderId],
    );

    expect(events.rows).toEqual([
      expect.objectContaining({
        event_type: "work_order_created",
        event_data: expect.objectContaining({
          title: "Conveyor intermittently stopping",
          createdBy,
        }),
      }),
    ]);
  });

  it("lists persisted work orders with pagination", async () => {
    const createdBy = await createUser();
    const first = await createWorkOrder(createdBy, "Inspect conveyor guard");
    const second = await createWorkOrder(createdBy, "Check motor current");

    const firstPage = await trpcQuery<RouterOutputs["workOrder"]["list"]>(
      client(),
      "workOrder.list",
      { limit: 1, offset: 0 },
    );
    const secondPage = await trpcQuery<RouterOutputs["workOrder"]["list"]>(
      client(),
      "workOrder.list",
      { limit: 1, offset: 1 },
    );

    expect(firstPage.status).toBe(200);
    expect(firstPage.data?.pagination).toEqual({ limit: 1, offset: 0 });
    expect(firstPage.data?.items).toHaveLength(1);
    expect(secondPage.status).toBe(200);
    expect(secondPage.data?.pagination).toEqual({ limit: 1, offset: 1 });
    expect(secondPage.data?.items).toHaveLength(1);

    const returnedIds = [
      firstPage.data?.items[0]?.id,
      secondPage.data?.items[0]?.id,
    ];

    expect(new Set(returnedIds)).toEqual(new Set([first.id, second.id]));
  });

  it("limits requester visibility to work orders they created", async () => {
    const firstRequester = await createUser();
    const first = await createWorkOrder(firstRequester, "Inspect first pump");
    const secondRequester = await createUser();
    const second = await createWorkOrder(
      secondRequester,
      "Inspect second pump",
    );

    testApp.setActor({ id: firstRequester, role: "requester" });
    const listResult = await trpcQuery<RouterOutputs["workOrder"]["list"]>(
      client(),
      "workOrder.list",
      {},
    );
    const getResult = await trpcQuery(client(), "workOrder.byId", {
      id: second.id,
    });

    expect(listResult.status).toBe(200);
    expect(listResult.data?.items.map((item) => item.id)).toEqual([first.id]);
    expect(getResult.status).toBe(403);
    expect(getResult.error?.data.appCode).toBe("AUTHORIZATION_DENIED");
  });

  it("updates persisted status and priority", async () => {
    const createdBy = await createUser();
    const workOrder = await createWorkOrder(
      createdBy,
      "Replace worn drive bearing",
    );

    testApp.setActor({ id: randomUUID(), role: "supervisor" });

    const result = await trpcMutation(client(), "workOrder.update", {
      id: workOrder.id,
      status: "in_progress",
      priority: "critical",
    });

    expect(result.status).toBe(200);
    expect(result.data).toMatchObject({
      id: workOrder.id,
      status: "in_progress",
      priority: "critical",
    });

    const persisted = await testApp.pool.query<{
      status: string;
      priority: string;
    }>("SELECT status, priority FROM work_orders WHERE id = $1", [
      workOrder.id,
    ]);

    expect(persisted.rows).toEqual([
      { status: "in_progress", priority: "critical" },
    ]);

    const events = await testApp.pool.query<{
      event_type: string;
      event_data: Record<string, unknown>;
    }>(
      `
        SELECT event_type, event_data
        FROM work_order_events
        WHERE work_order_id = $1
        ORDER BY created_at, id
      `,
      [workOrder.id],
    );

    expect(events.rows.slice(1)).toEqual(
      expect.arrayContaining([
        {
          event_type: "status_changed",
          event_data: { previous: "open", current: "in_progress" },
        },
        {
          event_type: "priority_changed",
          event_data: { previous: "medium", current: "critical" },
        },
      ]),
    );
    expect(events.rows.slice(1)).toHaveLength(2);
  });

  it("allows assigned technicians to update status but not priority", async () => {
    const createdBy = await createUser();
    const technicianId = await createTechnician();
    const workOrder = await createWorkOrder(createdBy, "Inspect assigned pump");

    testApp.setActor({ id: randomUUID(), role: "supervisor" });
    await trpcMutation(client(), "workOrder.update", {
      id: workOrder.id,
      assignedTo: technicianId,
    });

    testApp.setActor({ id: technicianId, role: "technician" });
    const statusResult = await trpcMutation<WorkOrderOutput>(
      client(),
      "workOrder.update",
      { id: workOrder.id, status: "in_progress" },
    );
    const priorityResult = await trpcMutation(client(), "workOrder.update", {
      id: workOrder.id,
      priority: "critical",
    });

    expect(statusResult.status).toBe(200);
    expect(statusResult.data?.status).toBe("in_progress");
    expect(priorityResult.status).toBe(403);
    expect(priorityResult.error?.data.appCode).toBe("AUTHORIZATION_DENIED");
  });

  it("lists technicians and assigns one to a work order", async () => {
    const createdBy = await createUser();
    const technicianId = await createTechnician();
    const workOrder = await createWorkOrder(createdBy, "Inspect drive motor");

    testApp.setActor({ id: randomUUID(), role: "supervisor" });

    const usersResult = await trpcQuery(client(), "user.list", {
      role: "technician",
    });

    expect(usersResult.status).toBe(200);
    expect(usersResult.data).toEqual([
      expect.objectContaining({
        id: technicianId,
        role: "technician",
      }),
    ]);

    const assignmentResult = await trpcMutation<WorkOrderOutput>(
      client(),
      "workOrder.update",
      { id: workOrder.id, assignedTo: technicianId },
    );

    expect(assignmentResult.status).toBe(200);
    expect(assignmentResult.data?.assignedTo).toBe(technicianId);

    const persisted = await testApp.pool.query<{ assigned_to: string }>(
      "SELECT assigned_to FROM work_orders WHERE id = $1",
      [workOrder.id],
    );
    expect(persisted.rows).toEqual([{ assigned_to: technicianId }]);
  });

  it("rejects assigning a requester", async () => {
    const createdBy = await createUser();
    const workOrder = await createWorkOrder(createdBy, "Inspect belt tension");

    testApp.setActor({ id: randomUUID(), role: "supervisor" });

    const result = await trpcMutation(client(), "workOrder.update", {
      id: workOrder.id,
      assignedTo: createdBy,
    });

    expect(result.status).toBe(422);
    expect(result.error?.data.appCode).toBe("ASSIGNEE_NOT_ELIGIBLE");
  });

  it("deletes a persisted work order", async () => {
    const createdBy = await createUser();
    const workOrder = await createWorkOrder(
      createdBy,
      "Remove damaged belt section",
    );

    testApp.setActor({ id: randomUUID(), role: "admin" });

    const deleteResult = await trpcMutation(client(), "workOrder.delete", {
      id: workOrder.id,
    });

    expect(deleteResult.status).toBe(200);
    expect(deleteResult.data).toBeUndefined();

    const getResult = await trpcQuery(client(), "workOrder.byId", {
      id: workOrder.id,
    });
    expect(getResult.status).toBe(404);
    expect(getResult.error?.data.appCode).toBe("WORK_ORDER_NOT_FOUND");

    const persisted = await testApp.pool.query<{ id: string }>(
      "SELECT id FROM work_orders WHERE id = $1",
      [workOrder.id],
    );
    expect(persisted.rows).toEqual([]);
  });

  it("rejects invalid input without persisting a work order", async () => {
    testApp.setActor({ id: randomUUID(), role: "requester" });
    const result = await trpcMutation(client(), "workOrder.create", {
      title: "x",
      description: "This description is otherwise sufficiently detailed.",
    });

    expect(result.status).toBe(400);
    expect(result.error?.data.appCode).toBe("VALIDATION_ERROR");
    expect(result.error?.data.validationIssues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: "title" })]),
    );

    const persisted = await testApp.pool.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM work_orders",
    );
    expect(persisted.rows).toEqual([{ count: "0" }]);
  });

  it("does not expose database failure details", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    testApp.setActor({ id: randomUUID(), role: "requester" });
    const response = await client()
      .post("/api/trpc/workOrder.create")
      .set("Content-Type", "application/json")
      .send({
        json: {
          title: "Inspect unregistered equipment",
          description:
            "The authenticated user no longer exists in the database.",
        },
      });

    expect(response.status).toBe(500);
    expect(response.body.error.json).toMatchObject({
      message: "An unexpected error occurred.",
      data: { appCode: "INTERNAL_SERVER_ERROR" },
    });
    expect(response.text).not.toContain("foreign key");
    expect(response.text).not.toContain("work_orders_created_by_fk");
    expect(consoleError).toHaveBeenCalledOnce();

    const persisted = await testApp.pool.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM work_orders",
    );
    expect(persisted.rows).toEqual([{ count: "0" }]);
  });

  it("creates and lists persisted comments chronologically", async () => {
    const createdBy = await createUser();
    const workOrder = await createWorkOrder(
      createdBy,
      "Inspect conveyor drive bearing",
    );

    const firstResult = await trpcMutation<RouterOutputs["comment"]["create"]>(
      client(),
      "comment.create",
      {
        workOrderId: workOrder.id,
        body: "Bearing wear confirmed during inspection.",
      },
    );
    const secondResult = await trpcMutation<RouterOutputs["comment"]["create"]>(
      client(),
      "comment.create",
      {
        workOrderId: workOrder.id,
        body: "Replacement bearing has been ordered.",
      },
    );

    expect(firstResult.status).toBe(200);
    expect(secondResult.status).toBe(200);

    await testApp.pool.query(
      `
        UPDATE comments
        SET created_at = CASE id
          WHEN $1 THEN $3::timestamptz
          WHEN $2 THEN $4::timestamptz
        END
        WHERE id IN ($1, $2)
      `,
      [
        firstResult.data?.id,
        secondResult.data?.id,
        "2026-08-16T14:00:00.000Z",
        "2026-08-16T15:00:00.000Z",
      ],
    );

    const listResult = await trpcQuery<RouterOutputs["comment"]["list"]>(
      client(),
      "comment.list",
      { workOrderId: workOrder.id },
    );

    expect(listResult.status).toBe(200);
    expect(listResult.data?.map((item) => item.body)).toEqual([
      "Bearing wear confirmed during inspection.",
      "Replacement bearing has been ordered.",
    ]);

    const persisted = await testApp.pool.query<{ count: string }>(
      "SELECT COUNT(*) AS count FROM comments WHERE work_order_id = $1",
      [workOrder.id],
    );
    expect(persisted.rows).toEqual([{ count: "2" }]);

    const activityResult = await trpcQuery(client(), "workOrderActivity.list", {
      workOrderId: workOrder.id,
    });

    expect(activityResult.status).toBe(200);
    expect(activityResult.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "event",
          eventType: "work_order_created",
        }),
        expect.objectContaining({
          kind: "comment",
          body: "Bearing wear confirmed during inspection.",
        }),
        expect.objectContaining({
          kind: "comment",
          body: "Replacement bearing has been ordered.",
        }),
      ]),
    );
    expect(activityResult.data).toHaveLength(3);
  });
});
