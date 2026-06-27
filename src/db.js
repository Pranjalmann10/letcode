/**
 * db.js
 * -----
 * PostgreSQL connection pool.
 * Uses the DATABASE_URL environment variable (set in .env for local dev,
 * or in Render's dashboard for production).
 */

"use strict";

const { Pool } = require("pg");

let pool;

function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // Render PostgreSQL requires SSL in production
      ssl: process.env.NODE_ENV === "production"
        ? { rejectUnauthorized: false }
        : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    pool.on("error", (err) => {
      console.error("[db] Unexpected pool error:", err.message);
    });
  }
  return pool;
}

/**
 * query(sql, params)
 * Runs a parameterised SQL query and returns the result rows.
 */
async function query(sql, params = []) {
  const client = await getPool().connect();
  try {
    const result = await client.query(sql, params);
    return result;
  } finally {
    client.release();
  }
}

module.exports = { query, getPool };
