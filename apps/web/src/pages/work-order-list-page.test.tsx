import "@testing-library/jest-dom/vitest";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RouterOutputs } from "@/lib/trpc";
import { testId } from "@/test/ids";
import { createTrpcTestProviders } from "@/test/trpc";
import { WorkOrderListPage } from "./work-order-list-page";

type WorkOrder = RouterOutputs["workOrder"]["list"]["items"][number];

function workOrder(id: string, title: string): WorkOrder {
  return {
    id: testId.workOrder(id),
    title,
    description: "A sufficiently detailed work-order description.",
    status: "open",
    priority: "medium",
    category: null,
    createdBy: testId.user("11111111-1111-4111-8111-111111111111"),
    assignedTo: null,
    createdAt: new Date("2026-08-14T12:00:00.000Z"),
    updatedAt: new Date("2026-08-14T12:00:00.000Z"),
  };
}

const first = workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3", "Inspect pump");
const second = workOrder(
  "7efd02fb-37ae-4685-b0c8-d7408afbf3b3",
  "Replace belt",
);

afterEach(() => {
  cleanup();
});

describe("WorkOrderListPage", () => {
  it("loads the next page with the previous page's cursor", async () => {
    const listWorkOrders = vi.fn((input: unknown) =>
      (input as { cursor?: string | null }).cursor
        ? { items: [second], nextCursor: null }
        : { items: [first], nextCursor: first.id },
    );
    const { Providers } = createTrpcTestProviders({
      "workOrder.list": listWorkOrders,
    });

    render(
      <Providers>
        <MemoryRouter>
          <WorkOrderListPage />
        </MemoryRouter>
      </Providers>,
    );

    expect(await screen.findByText(first.title)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Load more work orders" }),
    );

    expect(await screen.findByText(second.title)).toBeInTheDocument();
    expect(screen.getByText(first.title)).toBeInTheDocument();
    expect(listWorkOrders).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 20, cursor: first.id }),
    );
    expect(
      screen.queryByRole("button", { name: "Load more work orders" }),
    ).not.toBeInTheDocument();
  });
});
