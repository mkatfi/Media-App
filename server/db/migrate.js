import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../connect.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(here, "..", "migrations");
const LOCK_ID = 727274; // advisory lock: only one process migrates at a time

// Applies every migrations/NNN_name.sql file that is not yet recorded in schema_migrations.
// Each file runs in its own transaction, so a failed migration leaves no partial change.
export async function runMigrations() {
  const client = await db.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_ID]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version     VARCHAR(100) PRIMARY KEY,
        "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);

    const { rows } = await client.query("SELECT version FROM schema_migrations");
    const applied = new Set(rows.map((r) => r.version));

    const files = (await fs.readdir(MIGRATIONS_DIR))
      .filter((f) => /^\d+_[\w-]+\.sql$/.test(f))
      .sort();

    for (const file of files) {
      const version = file.replace(/\.sql$/, "");
      if (applied.has(version)) continue;
      const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [version]);
        await client.query("COMMIT");
        console.log(`[migrate] applied ${version}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${version} failed: ${err.message}`);
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [LOCK_ID]).catch(() => {});
    client.release();
  }
}
