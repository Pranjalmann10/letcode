/**
 * migrate.js
 * ----------
 * Runs the SQL migration files against the configured DATABASE_URL.
 * Called once before server start in production: `node migrate.js`
 * Idempotent — uses IF NOT EXISTS, safe to run multiple times.
 */

"use strict";

require("dotenv").config();
const { readFileSync } = require("fs");
const { join }         = require("path");
const { Pool }         = require("pg");

async function migrate() {
  if (!process.env.DATABASE_URL) {
    console.warn("[migrate] No DATABASE_URL set — skipping migrations.");
    return;
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
  });

  try {
    const sql = readFileSync(join(__dirname, "migrations", "001_init.sql"), "utf8");
    await pool.query(sql);
    console.log("[migrate] ✅ Database migrations applied.");
  } catch (err) {
    console.error("[migrate] ❌ Migration failed:", err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
