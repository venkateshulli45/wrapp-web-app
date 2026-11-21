import { pool, runMigrations } from "./migrate.mjs";
import { runSeed } from "./seed.mjs";

await runMigrations();
await runSeed(pool);
await pool.end();
