import "@testing-library/jest-dom/vitest";

import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderRoute } from "@/test/router";
import { testId } from "@/test/ids";

const workOrderId = testId.workOrder("6efd02fb-37ae-4685-b0c8-d7408afbf3b3");
const emptyList = () => ({ items: [], nextCursor: null });

afterEach(() => {
  cleanup();
});

describe("route guards", () => {
  it("sends a signed-out user to login and remembers the destination", async () => {
    const { router } = renderRoute(`/work-orders/${workOrderId}?tab=1`, {
      session: null,
    });

    expect(
      await screen.findByRole("heading", { name: "Sign in to Irruptive" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toEqual({
      redirect: `/work-orders/${workOrderId}?tab=1`,
    });
  });

  it("sends a signed-in user away from login", async () => {
    const { router } = renderRoute("/login", {
      handlers: { "workOrder.list": emptyList },
    });

    expect(
      await screen.findByRole("heading", { name: "Work orders" }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/work-orders");
  });

  it("redirects the root and unknown paths to work orders", async () => {
    const { router } = renderRoute("/", {
      handlers: { "workOrder.list": emptyList },
    });

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/work-orders");
    });

    await router.navigate({ href: "/no-such-page" });

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/work-orders");
    });
  });
});
