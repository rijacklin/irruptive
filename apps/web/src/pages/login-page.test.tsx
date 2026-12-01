import "@testing-library/jest-dom/vitest";

import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authClient } from "@/lib/auth-client";
import { renderRoute, testSession } from "@/test/router";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(),
    signIn: {
      email: vi.fn(),
    },
  },
}));

beforeEach(() => {
  vi.mocked(authClient.getSession).mockResolvedValue({
    data: testSession,
    error: null,
  });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function mockSuccessfulSignIn() {
  vi.mocked(authClient.signIn.email).mockResolvedValue({
    data: {
      redirect: false,
      token: "session-token",
      url: undefined,
      user: testSession.user,
    },
    error: null,
  });
}

async function signIn(password = "correct-horse-battery-staple") {
  const user = userEvent.setup();

  await user.type(
    await screen.findByRole("textbox", { name: "Email" }),
    "alex@example.com",
  );
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("LoginPage", () => {
  it("signs in and navigates to work orders", async () => {
    mockSuccessfulSignIn();
    const { router } = renderRoute("/login", { session: null });

    await signIn();

    expect(authClient.signIn.email).toHaveBeenCalledWith({
      email: "alex@example.com",
      password: "correct-horse-battery-staple",
    });
    expect(authClient.getSession).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/work-orders");
    });
  });

  it("returns to the page that required sign-in", async () => {
    mockSuccessfulSignIn();
    const { router } = renderRoute("/login?redirect=%2Fwork-orders%2Fnew", {
      session: null,
    });

    await signIn();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/work-orders/new");
    });
  });

  it("ignores a redirect to another origin", async () => {
    mockSuccessfulSignIn();
    const { router } = renderRoute(
      "/login?redirect=%2F%2Fevil.example%2Fphish",
      { session: null },
    );

    await signIn();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/work-orders");
    });
    expect(router.state.location.href).not.toContain("evil.example");
  });

  it("shows a generic error for invalid credentials", async () => {
    vi.mocked(authClient.signIn.email).mockResolvedValue({
      data: null,
      error: {
        status: 401,
        statusText: "UNAUTHORIZED",
        message: "Invalid email or password",
      },
    });
    renderRoute("/login", { session: null });

    await signIn("incorrect-password");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The email or password is incorrect.",
    );
    expect(authClient.getSession).not.toHaveBeenCalled();
  });
});
