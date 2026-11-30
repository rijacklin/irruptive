/** Removes `undefined` from each property while keeping optional modifiers. */
export type WithoutUndefined<T extends object> = {
  [Key in keyof T]: Exclude<T[Key], undefined>;
};

/**
 * Drops properties whose value is `undefined`.
 *
 * Zod infers optional fields as `T | undefined`, but the repository inputs use
 * `exactOptionalPropertyTypes`, where an omitted field and an explicit
 * `undefined` differ.
 *
 * @param input - Validated procedure input.
 * @returns A copy without undefined-valued properties.
 */
export function withoutUndefined<T extends object>(
  input: T,
): WithoutUndefined<T> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined),
  ) as WithoutUndefined<T>;
}
