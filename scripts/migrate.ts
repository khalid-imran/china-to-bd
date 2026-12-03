// Apply SQL migrations from ./drizzle to the database in DATABASE_URL.
// Usage: npm run db:migrate
import "dotenv/config";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (copy .env.example to .env).");
  const conn = await mysql.createConnection({ uri: url, multipleStatements: true, timezone: "Z" });
  await conn.query("SET time_zone = '+00:00'");
  await migrate(drizzle(conn), { migrationsFolder: "./drizzle" });
  await conn.end();
  console.log("✔ Migrations applied");
}

main().catch((err) => {
  console.error("✖ Migration failed:", err.message);
  process.exit(1);
});
