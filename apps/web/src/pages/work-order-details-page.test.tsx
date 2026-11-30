import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import type { RouterOutputs } from "@/lib/trpc";
import { createTrpcTestProviders, trpcServerError } from "@/test/trpc";
import { WorkOrderDetailsPage } from "./work-order-details-page";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: vi.fn(),
  },
}));

type WorkOrder = RouterOutputs["workOrder"]["byId"];
type Comment = RouterOutputs["comment"]["create"];

const technician: RouterOutputs["user"]["list"][number] = {
  id: "98bbd3ae-d7ab-46f4-b348-9f51b65fbadc",
  name: "Alex Technician",
  email: "alex@example.com",
  role: "technician",
  createdAt: new Date("2026-08-14T11:00:00.000Z"),
};

const workOrder: WorkOrder = {
  id: "6efd02fb-37ae-4685-b0c8-d7408afbf3b3",
  title: "Conveyor intermittently stopping",
  description: "Operator reports a grinding noise before shutdown.",
  status: "open",
  priority: "high",
  category: "Mechanical",
  createdBy: "11111111-1111-4111-8111-111111111111",
  assignedTo: null,
  createdAt: new Date("2026-08-14T12:00:00.000Z"),
  updatedAt: new Date("2026-08-14T12:00:00.000Z"),
};

const updatedWorkOrder: WorkOrder = {
  ...workOrder,
  status: "in_progress",
  priority: "critical",
  updatedAt: new Date("2026-08-15T13:00:00.000Z"),
};

const existingComment: Comment = {
  id: "8e33a153-d529-4e22-829e-e83d4f313d38",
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
      id: "d37786d8-54f1-43f0-8604-82c51d017178",
      eventType: "work_order_created",
      eventData: { status: "open" },
      createdAt: workOrder.createdAt,
    },
  ] satisfies RouterOutputs["workOrderActivity"]["list"]);
  vi.mocked(authClient.useSession).mockReturnValue({
    data: {
      user: {
        id: "55555555-5555-4555-8555-555555555555",
        name: "Sam Supervisor",
        email: "sam@example.com",
        emailVerified: true,
        image: null,
        createdAt: new Date("2026-08-16T12:00:00.000Z"),
        updatedAt: new Date("2026-08-16T12:00:00.000Z"),
        role: "supervisor",
      },
      session: {
        id: "session-id",
        userId: "55555555-5555-4555-8555-555555555555",
        token: "session-token",
        expiresAt: new Date("2026-08-23T12:00:00.000Z"),
        createdAt: new Date("2026-08-16T12:00:00.000Z"),
        updatedAt: new Date("2026-08-16T12:00:00.000Z"),
        ipAddress: null,
        userAgent: null,
      },
    },
    isPending: false,
    isRefetching: false,
    error: null,
    refetch: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderDetailsPage() {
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
      <MemoryRouter initialEntries={[`/work-orders/${workOrder.id}`]}>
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

  it("renders an error when the work order cannot be loaded", async () => {
    procedures.getWorkOrder.mockRejectedValue(
      trpcServerError(
        `Work order ${workOrder.id} does not exist.`,
        404,
        "WORK_ORDER_NOT_FOUND",
      ),
    );

    renderDetailsPage();

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("Could not load work order");
    expect(alert).toHaveTextContent(
      `Work order ${workOrder.id} does not exist.`,
    );
    expect(
      screen.getByRole("link", { name: "Back to work orders" }),
    ).toHaveAttribute("href", "/work-orders");

    expect(procedures.getWorkOrder).toHaveBeenCalledTimes(1);
  });

  it("hides management controls from requesters", async () => {
    vi.mocked(authClient.useSession).mockReturnValue({
      ...vi.mocked(authClient.useSession)(),
      data: {
        ...vi.mocked(authClient.useSession)().data!,
        user: {
          ...vi.mocked(authClient.useSession)().data!.user,
          id: workOrder.createdBy,
          role: "requester",
        },
      },
    });
    procedures.getWorkOrder.mockResolvedValue(workOrder);

    renderDetailsPage();

    expect(
      await screen.findByRole("heading", { name: workOrder.title }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Update work order" }),
    ).not.toBeInTheDocument();
    expect(procedures.listUsers).not.toHaveBeenCalled();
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
      trpcServerError(
        "An unexpected error occurred.",
        500,
        "INTERNAL_SERVER_ERROR",
      ),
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
      id: "1293a583-3b77-46b0-a54e-a490551b2c5e",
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
