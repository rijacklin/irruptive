import { CamelCasePlugin, Kysely, PostgresDialect } from "kysely";
import { Pool, type PoolConfig } from "pg";
import type { DB } from "./generated/database.js";

/** Type-safe query builder over the application schema. */
export type Database = Kysely<DB>;

export function createDatabasePool(config: PoolConfig): Pool {
  return new Pool(config);
}

/**
 * Wraps a pg pool in a Kysely instance.
 *
 * The camel-case plugin maps snake_case columns to camelCase properties, so
 * repositories return domain-shaped rows without hand-written mappers. JSON
 * column contents are left untouched.
 *
 * Destroying the returned instance also ends the pool.
 */
export function createDatabase(pool: Pool): Database {
  return new Kysely<DB>({
    dialect: new PostgresDialect({ pool }),
    plugins: [new CamelCasePlugin({ maintainNestedObjectKeys: true })],
  });
}

export async function checkDatabaseConnection(pool: Pool): Promise<void> {
  await pool.query("select 1");
}
