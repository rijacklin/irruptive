import { TRPCError } from "@trpc/server";
import { expect } from "vitest";
import { ZodError } from "zod";

/**
 * Asserts that a direct procedure call failed input validation at a path.
 *
 * @param call - The pending procedure call.
 * @param expectedPath - Dot-separated input path expected among the issues.
 */
export async function expectValidationError(
  call: Promise<unknown>,
  expectedPath: string,
): Promise<void> {
  const error = await call.then(
    () => null,
    (reason: unknown) => reason,
  );

  expect(error).toBeInstanceOf(TRPCError);
  expect(error).toMatchObject({ code: "BAD_REQUEST" });

  const cause = (error as TRPCError).cause;
  expect(cause).toBeInstanceOf(ZodError);
  expect(
    (cause as ZodError).issues.map((issue) => issue.path.join(".")),
  ).toContain(expectedPath);
}
