import type { Selectable } from "kysely";
import type { UserId, UserRole } from "@irruptive/shared";
import type { Database } from "../database.js";
import type { Users } from "../generated/database.js";

const userColumns = ["id", "name", "email", "role", "createdAt"] as const;

/** Application view of a user; auth-only columns are not selected. */
export type User = Pick<Selectable<Users>, (typeof userColumns)[number]>;

export interface ListUsersInput {
  role?: UserRole;
}

export class UserRepository {
  constructor(private readonly db: Database) {}

  /**
   * Finds an assignable technician by ID.
   *
   * @param id - The ID of the user to find.
   * @returns The user, or null if the user doesn't exist or is not a technician.
   */
  async findAssignableById(id: UserId): Promise<User | null> {
    const user = await this.db
      .selectFrom("users")
      .select(userColumns)
      .where("id", "=", id)
      .where("role", "=", "technician")
      .executeTakeFirst();

    return user ?? null;
  }

  /**
   * Lists users matching provided criteria.
   *
   * @param input - Filter criteria for the user list.
   * @returns The matching users ordered by name.
   */
  async list(input: ListUsersInput): Promise<User[]> {
    let query = this.db
      .selectFrom("users")
      .select(userColumns)
      .orderBy("name")
      .orderBy("id");

    if (input.role !== undefined) {
      query = query.where("role", "=", input.role);
    }

    return query.execute();
  }
}
