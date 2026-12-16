import fs from "node:fs";
import path from "node:path";
import { PGDATA_DIR, ROOT_DIR, bootstrapSupabaseBase, openLocalDb } from "./lib.mjs";

const args = process.argv.slice(2);
const resetFs = args.includes("--hard") || !args.includes("--no-hard");
const migrationFlagIdx = args.indexOf("--file");
const targetMigration =
  migrationFlagIdx !== -1 && args[migrationFlagIdx + 1]
    ? path.resolve(ROOT_DIR, args[migrationFlagIdx + 1])
    : null;

if (resetFs && fs.existsSync(PGDATA_DIR)) {
  fs.rmSync(PGDATA_DIR, { recursive: true, force: true });
}

const db = await openLocalDb();
try {
  await bootstrapSupabaseBase(db);
  console.log("[local-db] Bootstrapped PostgreSQL 17 base + auth schema + pg_trgm");

  if (targetMigration) {
    if (!fs.existsSync(targetMigration)) {
      throw new Error(`Migration file not found: ${targetMigration}`);
    }
    const sql = fs.readFileSync(targetMigration, "utf8");
    await db.exec(sql);
    console.log(`[local-db] Applied migration: ${path.relative(ROOT_DIR, targetMigration)}`);
  } else {
    const migDir = path.join(ROOT_DIR, "supabase", "migrations");
    const v2Files = fs.existsSync(migDir)
      ? fs.readdirSync(migDir).filter((f) => f.startsWith("202612") && f.endsWith(".sql")).sort()
      : [];
    for (const file of v2Files) {
      const sql = fs.readFileSync(path.join(migDir, file), "utf8");
      await db.exec(sql);
      console.log(`[local-db] Applied v2 migration: ${file}`);
    }
  }
} finally {
  await db.close();
}
