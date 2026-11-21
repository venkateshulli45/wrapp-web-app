import { Pool, type PoolClient } from "pg";

function connectionString() {
  const raw = process.env.DATABASE_URL || "postgresql://placeholder:placeholder@localhost:5432/placeholder";
  try {
    const url = new URL(raw);
    url.searchParams.delete("schema");
    if (url.searchParams.get("sslmode") === "require") {
      url.searchParams.set("sslmode", "verify-full");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

const globalForPg = globalThis as unknown as { wwPool?: Pool };

export const pool =
  globalForPg.wwPool ??
  new Pool({
    connectionString: connectionString(),
    max: 8,
  });

if (process.env.NODE_ENV !== "production") globalForPg.wwPool = pool;

export type Sql = Pool | PoolClient;

export async function withTx<T>(fn: (client: PoolClient) => Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const value = await fn(client);
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
