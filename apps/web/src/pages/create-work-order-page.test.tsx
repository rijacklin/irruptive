import { testId } from "@/test/ids";
import "@testing-library/jest-dom/vitest";

import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RouterOutputs } from "@/lib/trpc";
import { renderRoute } from "@/test/router";

const createdBy = testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd");
const createdWorkOrder: RouterOutputs["workOrder"]["create"] = {
  id: testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3"),
  title: "Conveyor intermittently stopping",
  description: "Operator reports grinding before shutdown.",
  status: "open",
  priority: "high",
  category: "Mechanical",
  createdBy,
  assignedTo: null,
  createdAt: new Date("2026-08-15T12:00:00.000Z"),
  updatedAt: new Date("2026-08-15T12:00:00.000Z"),
};

const createWorkOrder = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderCreatePage() {
  return renderRoute("/work-orders/new", {
    handlers: { "workOrder.create": createWorkOrder },
  });
}

async function completeRequiredFields() {
  const user = userEvent.setup();

  await screen.findByRole("heading", { name: "Create work order" });
  await user.type(
    screen.getByRole("textbox", { name: "Title" }),
    createdWorkOrder.title,
  );
  await user.type(
    screen.getByRole("textbox", { name: "Description" }),
    createdWorkOrder.description,
  );
  return user;
}

describe("CreateWorkOrderPage", () => {
  it("creates a work order and navigates to its details", async () => {
    createWorkOrder.mockResolvedValue(createdWorkOrder);
    const { router } = renderCreatePage();

    const user = await completeRequiredFields();
    await user.click(screen.getByRole("combobox", { name: "Priority" }));
    await user.click(await screen.findByRole("option", { name: "High" }));
    expect(
      screen.getByRole("combobox", { name: "Priority" }),
    ).toHaveTextContent("High");
    await user.type(
      screen.getByRole("textbox", { name: /Category/ }),
      "  Mechanical  ",
    );
    await user.click(screen.getByRole("button", { name: "Create work order" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        `/work-orders/${createdWorkOrder.id}`,
      );
    });
    expect(createWorkOrder).toHaveBeenCalledWith({
      title: createdWorkOrder.title,
      description: createdWorkOrder.description,
      priority: "high",
      category: "Mechanical",
    });
  });

  it("displays an API failure without navigating away", async () => {
    createWorkOrder.mockRejectedValue(
      new Error("Unable to create work order (500)."),
    );
    renderCreatePage();

    const user = await completeRequiredFields();
    await user.click(screen.getByRole("button", { name: "Create work order" }));

    const alert = await screen.findByRole("alert");

    expect(alert).toHaveTextContent("Could not create work order");
    expect(alert).toHaveTextContent("Unable to create work order (500).");
    expect(
      screen.getByRole("heading", { name: "Create work order" }),
    ).toBeInTheDocument();
    expect(createWorkOrder).toHaveBeenCalledTimes(1);
  });
});
