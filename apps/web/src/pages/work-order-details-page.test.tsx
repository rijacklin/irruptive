import { testId } from "@/test/ids";
import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RouterOutputs } from "@/lib/trpc";
import { createTrpcTestProviders, trpcServerError } from "@/test/trpc";
import { WorkOrderDetailsPage } from "./work-order-details-page";

type WorkOrder = RouterOutputs["workOrder"]["byId"];
type Permissions = WorkOrder["permissions"];

const supervisorPermissions: Permissions = {
  allowedStatuses: [
    "open",
    "assigned",
    "in_progress",
    "blocked",
    "resolved",
    "closed",
  ],
  canReprioritize: true,
  canEditCategory: true,
  canAssign: true,
  canComment: true,
  canDelete: false,
  canRequestAnalysis: true,
};

const requesterPermissions: Permissions = {
  allowedStatuses: [],
  canReprioritize: false,
  canEditCategory: false,
  canAssign: false,
  canComment: true,
  canDelete: false,
  canRequestAnalysis: false,
};
type Comment = RouterOutputs["comment"]["create"];

const technician: RouterOutputs["user"]["list"][number] = {
  id: testId.user("98bbd3ae-d7ab-46f4-b348-9f51b65fbadc"),
  name: "Alex Technician",
  email: "alex@example.com",
  role: "technician",
  createdAt: new Date("2026-08-14T11:00:00.000Z"),
};

const workOrder: WorkOrder = {
  id: testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3"),
  title: "Conveyor intermittently stopping",
  description: "Operator reports a grinding noise before shutdown.",
  status: "open",
  priority: "high",
  category: "Mechanical",
  createdBy: testId.user("11111111-1111-4111-8111-111111111111"),
  assignedTo: null,
  createdAt: new Date("2026-08-14T12:00:00.000Z"),
  updatedAt: new Date("2026-08-14T12:00:00.000Z"),
  permissions: supervisorPermissions,
};

const updatedWorkOrder: WorkOrder = {
  ...workOrder,
  status: "in_progress",
  priority: "critical",
  updatedAt: new Date("2026-08-15T13:00:00.000Z"),
};

const existingComment: Comment = {
  id: testId.comment("8e33a153-d529-4e22-829e-e83d4f313d38"),
  workOrderId: workOrder.id,
  userId: workOrder.createdBy,
  body: "The drive bearing is visibly worn.",
  createdAt: new Date("2026-08-14T12:05:00.000Z"),
};

const procedures = {
  getWorkOrder: vi.fn(),
  updateWorkOrder: vi.fn(),
  listComments: vi.fn(),
  createComment: vi.fn(),
  listUsers: vi.fn(),
  listActivity: vi.fn(),
  getAIAnalysis: vi.fn(),
  createAIAnalysis: vi.fn(),
};

beforeEach(() => {
  procedures.getAIAnalysis.mockResolvedValue(null);
  procedures.createAIAnalysis.mockRejectedValue(
    new Error("Unexpected analysis request"),
  );
  procedures.listComments.mockResolvedValue([]);
  procedures.listUsers.mockResolvedValue([technician]);
  procedures.listActivity.mockResolvedValue([
    {
      kind: "event",
      id: testId.event("d37786d8-54f1-43f0-8604-82c51d017178"),
      eventType: "work_order_created",
      eventData: { status: "open" },
      createdAt: workOrder.createdAt,
    },
  ] satisfies RouterOutputs["workOrderActivity"]["list"]);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderDetailsPage(path = `/work-orders/${workOrder.id}`) {
  const { Providers } = createTrpcTestProviders({
    "workOrder.byId": procedures.getWorkOrder,
    "workOrder.update": procedures.updateWorkOrder,
    "comment.list": procedures.listComments,
    "comment.create": procedures.createComment,
    "user.list": procedures.listUsers,
    "workOrderActivity.list": procedures.listActivity,
    "aiAnalysis.latest": procedures.getAIAnalysis,
    "aiAnalysis.generate": procedures.createAIAnalysis,
  });

  render(
    <Providers>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/work-orders/:id" element={<WorkOrderDetailsPage />} />
        </Routes>
      </MemoryRouter>
    </Providers>,
  );
}

describe("WorkOrderDetailsPage", () => {
  it("renders the requested work order", async () => {
    procedures.getWorkOrder.mockResolvedValue(workOrder);

    renderDetailsPage();

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Conveyor intermittently stopping",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByText("Operator reports a grinding noise before shutdown."),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(
      "Open",
    );
    expect(
      screen.getByRole("combobox", { name: "Priority" }),
    ).toHaveTextContent("High");
    expect(screen.getByText("Mechanical")).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Assignee" }),
    ).toHaveTextContent("Unassigned");
    expect(
      screen.getByRole("heading", { name: "Activity" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Work order created")).toBeInTheDocument();

    expect(procedures.getWorkOrder).toHaveBeenCalledWith({ id: workOrder.id });
  });

  it("explains a missing work order without offering a retry", async () => {
    procedures.getWorkOrder.mockRejectedValue(
      trpcServerError(
        `Work order ${workOrder.id} does not exist.`,
        404,
        "WORK_ORDER_NOT_FOUND",
      ),
    );

    renderDetailsPage();

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("Work order not found");
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to work orders" }),
    ).toHaveAttribute("href", "/work-orders");

    expect(procedures.getWorkOrder).toHaveBeenCalledTimes(1);
  });

  it("offers a retry for unexpected load failures", async () => {
    procedures.getWorkOrder.mockRejectedValue(
      trpcServerError("An unexpected error occurred.", 500, null),
    );

    renderDetailsPage();

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("Could not load work order");
    expect(alert).toHaveTextContent("An unexpected error occurred.");
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("rejects a malformed work-order link without calling the API", async () => {
    renderDetailsPage("/work-orders/not-a-uuid");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The link does not point to a valid work order.",
    );
    expect(procedures.getWorkOrder).not.toHaveBeenCalled();
  });

  it("hides controls the server does not permit", async () => {
    procedures.getWorkOrder.mockResolvedValue({
      ...workOrder,
      permissions: requesterPermissions,
    });

    renderDetailsPage();

    expect(
      await screen.findByRole("heading", { name: workOrder.title }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Update work order" }),
    ).not.toBeInTheDocument();
    expect(procedures.listUsers).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: "Generate analysis" }),
    ).not.toBeInTheDocument();
  });

  it("updates the status and priority", async () => {
    procedures.getWorkOrder.mockResolvedValue(workOrder);
    procedures.updateWorkOrder.mockResolvedValue(updatedWorkOrder);
    renderDetailsPage();

    const user = userEvent.setup();
    const statusSelect = await screen.findByRole("combobox", {
      name: "Status",
    });
    const prioritySelect = screen.getByRole("combobox", {
      name: "Priority",
    });
    const saveButton = screen.getByRole("button", { name: "Save changes" });

    expect(saveButton).toBeDisabled();

    await user.click(statusSelect);
    await user.click(screen.getByRole("option", { name: "In progress" }));
    await user.click(prioritySelect);
    await user.click(screen.getByRole("option", { name: "Critical" }));
    await user.click(saveButton);

    expect(procedures.updateWorkOrder).toHaveBeenCalledWith({
      id: workOrder.id,
      status: "in_progress",
      priority: "critical",
    });
    expect(await screen.findByText("Work order updated.")).toBeInTheDocument();
    expect(statusSelect).toHaveTextContent("In progress");
    expect(prioritySelect).toHaveTextContent("Critical");
    expect(saveButton).toBeDisabled();
  });

  it("displays an update failure and preserves the selected values", async () => {
    procedures.getWorkOrder.mockResolvedValue(workOrder);
    procedures.updateWorkOrder.mockRejectedValue(
      trpcServerError("An unexpected error occurred.", 500, null),
    );
    renderDetailsPage();

    const user = userEvent.setup();
    const statusSelect = await screen.findByRole("combobox", {
      name: "Status",
    });

    await user.click(statusSelect);
    await user.click(screen.getByRole("option", { name: "Blocked" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("Could not update work order");
    expect(alert).toHaveTextContent("An unexpected error occurred.");
    expect(statusSelect).toHaveTextContent("Blocked");
    expect(procedures.updateWorkOrder).toHaveBeenCalledWith({
      id: workOrder.id,
      status: "blocked",
    });
  });

  it("assigns a technician", async () => {
    procedures.getWorkOrder.mockResolvedValue(workOrder);
    procedures.updateWorkOrder.mockResolvedValue({
      ...workOrder,
      assignedTo: technician.id,
      updatedAt: new Date("2026-08-15T13:00:00.000Z"),
    } satisfies WorkOrder);
    renderDetailsPage();

    const user = userEvent.setup();
    const assigneeSelect = await screen.findByRole("combobox", {
      name: "Assignee",
    });

    await user.click(assigneeSelect);
    await user.click(screen.getByRole("option", { name: technician.name }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(procedures.updateWorkOrder).toHaveBeenCalledWith({
      id: workOrder.id,
      assignedTo: technician.id,
    });
    expect(await screen.findByText("Work order updated.")).toBeInTheDocument();
    expect(assigneeSelect).toHaveTextContent(technician.name);
  });

  it("renders comments and adds a normalized comment", async () => {
    const addedComment: Comment = {
      ...existingComment,
      id: testId.comment("1293a583-3b77-46b0-a54e-a490551b2c5e"),
      body: "Replacement bearing has been ordered.",
      createdAt: new Date("2026-08-14T12:10:00.000Z"),
    };
    procedures.getWorkOrder.mockResolvedValue(workOrder);
    procedures.listComments.mockResolvedValue([existingComment]);
    procedures.createComment.mockResolvedValue(addedComment);
    renderDetailsPage();

    expect(await screen.findByText(existingComment.body)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.type(
      screen.getByRole("textbox", { name: "Add a comment" }),
      `  ${addedComment.body}  `,
    );
    await user.click(screen.getByRole("button", { name: "Add comment" }));

    expect(procedures.createComment).toHaveBeenCalledWith({
      workOrderId: workOrder.id,
      body: addedComment.body,
    });
    expect(await screen.findByText(addedComment.body)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Comment added.");
    expect(screen.getByRole("textbox", { name: "Add a comment" })).toHaveValue(
      "",
    );
  });
});

describe("AIAnalysisPanel", () => {
  it("generates an analysis and labels it as AI-generated", async () => {
    procedures.getWorkOrder.mockResolvedValue(workOrder);
    procedures.createAIAnalysis.mockResolvedValue({
      id: testId.analysis("0b6d3f0e-6f43-4b8b-9a36-5b1c3c1f2e10"),
      workOrderId: workOrder.id,
      provider: "openai",
      model: "test-model",
      promptVersion: "work-order-analysis-v1",
      summary: "Likely a worn drive bearing.",
      suggestedPriority: "high",
      suggestedCategory: "Mechanical",
      suggestedActions: ["Inspect the drive bearing."],
      createdAt: new Date("2026-08-14T13:00:00.000Z"),
    } satisfies RouterOutputs["aiAnalysis"]["generate"]);
    renderDetailsPage();

    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Generate analysis" }),
    );

    expect(
      await screen.findByText("Likely a worn drive bearing."),
    ).toBeInTheDocument();
    expect(screen.getByText("AI-generated")).toBeInTheDocument();
    expect(procedures.createAIAnalysis).toHaveBeenCalledWith({
      workOrderId: workOrder.id,
    });
  });

  it("explains an unconfigured AI provider", async () => {
    procedures.getWorkOrder.mockResolvedValue(workOrder);
    procedures.createAIAnalysis.mockRejectedValue(
      trpcServerError(
        "AI analysis is not configured or is currently unavailable.",
        503,
        "AI_PROVIDER_UNAVAILABLE",
      ),
    );
    renderDetailsPage();

    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Generate analysis" }),
    );

    expect(
      await screen.findByText(
        "AI analysis isn't configured for this environment.",
      ),
    ).toBeInTheDocument();
  });
});
