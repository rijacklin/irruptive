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
import type { Pool } from "pg";
import type { AIProvider } from "../../ai/ai-provider.js";
import type { AuthorizationActor } from "../../authorization/work-order-authorization.js";
import { createIntegrationTestApp } from "../../test/create-integration-test-app.js";
import { trpcMutation, trpcQuery } from "../../test/trpc-http.js";
import { testId } from "../../test/ids.js";
import type { RouterOutputs } from "../router.js";

const provider: AIProvider = {
  provider: "integration-fake",
  model: "integration-v1",
  analyzeWorkOrder: vi.fn(),
};

let testApp: Awaited<ReturnType<typeof createIntegrationTestApp>>;
let pool: Pool;

beforeAll(async () => {
  testApp = await createIntegrationTestApp({ aiProvider: provider });
  pool = testApp.pool;
});

afterEach(async () => {
  vi.mocked(provider.analyzeWorkOrder).mockReset();
  await pool.query("DELETE FROM work_orders");
  await pool.query("DELETE FROM users");
});

afterAll(async () => {
  await testApp.close();
});

async function createFixture(role: AuthorizationActor["role"] = "supervisor") {
  const userId = randomUUID();
  const workOrderId = randomUUID();
  await pool.query(
    "INSERT INTO users (id, name, email, role) VALUES ($1, $2, $3, $4)",
    [userId, "AI Integration Tester", `${userId}@example.com`, role],
  );
  await pool.query(
    `INSERT INTO work_orders (id, title, description, created_by)
     VALUES ($1, $2, $3, $4)`,
    [
      workOrderId,
      "Inspect conveyor",
      "Grinding noise before shutdown.",
      userId,
    ],
  );
  const actor: AuthorizationActor = { id: testId.user(userId), role };
  testApp.setActor(actor);
  return { actor, workOrderId };
}

describe("AI analysis API integration", () => {
  it("stores a generated analysis and returns it as the latest", async () => {
    const { workOrderId } = await createFixture();
    vi.mocked(provider.analyzeWorkOrder).mockResolvedValue({
      summary: "Likely a worn drive bearing.",
      suggestedCategory: "Mechanical",
      suggestedPriority: "high",
      suggestedActions: ["Inspect the drive bearing."],
    });

    const emptyResult = await trpcQuery(
      request(testApp.app),
      "aiAnalysis.latest",
      {
        workOrderId,
      },
    );
    const generateResult = await trpcMutation<
      RouterOutputs["aiAnalysis"]["generate"]
    >(request(testApp.app), "aiAnalysis.generate", { workOrderId });
    const latestResult = await trpcQuery<RouterOutputs["aiAnalysis"]["latest"]>(
      request(testApp.app),
      "aiAnalysis.latest",
      { workOrderId },
    );

    expect(emptyResult).toMatchObject({ status: 200, data: null });
    expect(generateResult.status).toBe(200);
    expect(generateResult.data).toMatchObject({
      workOrderId,
      provider: "integration-fake",
      model: "integration-v1",
      promptVersion: "work-order-analysis-v1",
      summary: "Likely a worn drive bearing.",
      createdAt: expect.any(Date),
    });
    expect(latestResult.data).toEqual(generateResult.data);
  });

  it("leaves the work order intact and stores nothing after invalid output", async () => {
    const { workOrderId } = await createFixture();
    const before = await pool.query("SELECT * FROM work_orders WHERE id = $1", [
      workOrderId,
    ]);
    vi.mocked(provider.analyzeWorkOrder).mockResolvedValue({
      summary: "Invalid",
      suggestedPriority: "urgent",
    } as never);

    const result = await trpcMutation(
      request(testApp.app),
      "aiAnalysis.generate",
      { workOrderId },
    );
    const after = await pool.query("SELECT * FROM work_orders WHERE id = $1", [
      workOrderId,
    ]);
    const analyses = await pool.query(
      "SELECT id FROM ai_analyses WHERE work_order_id = $1",
      [workOrderId],
    );

    expect(result.status).toBe(502);
    expect(result.error?.data.appCode).toBe("AI_PROVIDER_INVALID_OUTPUT");
    expect(after.rows).toEqual(before.rows);
    expect(analyses.rows).toEqual([]);
  });
});
