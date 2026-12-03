import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

// One connection pool per server process. In dev, Next.js hot-reloads modules,
// so the pool is kept on globalThis to avoid opening a new pool on every reload.
const globalForDb = globalThis as unknown as { __dbPool?: mysql.Pool };

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  return mysql.createPool({
    uri: url,
    connectionLimit: Number(process.env.DB_POOL_SIZE ?? 10),
    waitForConnections: true,
    enableKeepAlive: true,
    timezone: "Z", // store and read datetimes as UTC
  });
}

function createPoolWithUtc() {
  const p = createPool();
  // Every connection works in UTC, whatever the MySQL server's own timezone is
  // (Laragon/VPS often run on Asia/Dhaka). Without this, CURRENT_TIMESTAMP defaults
  // and JS Dates disagree by 6 hours.
  p.pool.on("connection", (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
  return p;
}

const pool = globalForDb.__dbPool ?? createPoolWithUtc();
if (process.env.NODE_ENV !== "production") globalForDb.__dbPool = pool;

export const db = drizzle(pool, { schema, mode: "default" });
export { schema };
