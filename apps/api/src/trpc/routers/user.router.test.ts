import { testId } from "../../test/ids.js";
import { describe, expect, it, vi } from "vitest";
import type { User } from "@irruptive/database";
import { createTestApp } from "../../test/create-test-app.js";

const technician: User = {
  id: testId.user("98bbd3ae-d7ab-46f4-b348-9f51b65fbadc"),
  name: "Alex Technician",
  email: "alex@example.com",
  role: "technician",
  createdAt: new Date("2026-08-16T12:00:00.000Z"),
};

describe("user.list", () => {
  it("lists users filtered by role", async () => {
    const { caller, userStore } = createTestApp();
    vi.mocked(userStore.list).mockResolvedValue([technician]);

    await expect(caller.user.list({ role: "technician" })).resolves.toEqual([
      technician,
    ]);
    expect(userStore.list).toHaveBeenCalledWith({ role: "technician" });
  });

  it("rejects an invalid role", async () => {
    const { caller, userStore } = createTestApp();

    await expect(
      caller.user.list({ role: "operator" } as never),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(userStore.list).not.toHaveBeenCalled();
  });

  it("rejects user-directory access for requesters", async () => {
    const { caller, userStore } = createTestApp({
      id: testId.user("234173b3-13a5-43c8-baf7-bf06640cf7fd"),
      role: "requester",
    });

    await expect(
      caller.user.list({ role: "technician" }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      cause: expect.objectContaining({ code: "AUTHORIZATION_DENIED" }),
    });
    expect(userStore.list).not.toHaveBeenCalled();
  });
});
