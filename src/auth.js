/**
 * auth.js
 * -------
 * Authentication helpers: register, login, and JWT middleware.
 */

"use strict";

const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const { query } = require("./db");

const JWT_SECRET      = process.env.JWT_SECRET || "change-me-in-production";
const JWT_EXPIRES_IN  = "7d";
const BCRYPT_ROUNDS   = 12;

// ─── Core helpers ─────────────────────────────────────────────────────────────

/**
 * registerUser(email, password)
 * Creates a new user. Throws if email already taken.
 * Returns { id, email, createdAt }
 */
async function registerUser(email, password) {
  const existing = await query("SELECT id FROM users WHERE email = $1", [email]);
  if (existing.rows.length > 0) {
    const err = new Error("Email already registered.");
    err.statusCode = 409;
    throw err;
  }

  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const result = await query(
    "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at",
    [email, hash]
  );
  return result.rows[0];
}

/**
 * loginUser(email, password)
 * Validates credentials and returns a signed JWT.
 */
async function loginUser(email, password) {
  const result = await query(
    "SELECT id, email, password_hash FROM users WHERE email = $1",
    [email]
  );
  const user = result.rows[0];
  if (!user) {
    const err = new Error("Invalid email or password.");
    err.statusCode = 401;
    throw err;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    const err = new Error("Invalid email or password.");
    err.statusCode = 401;
    throw err;
  }

  const token = jwt.sign(
    { sub: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );

  return { token, user: { id: user.id, email: user.email } };
}

// ─── Middleware ───────────────────────────────────────────────────────────────

/**
 * authenticate(req, res, next)
 * Verifies the Bearer JWT in the Authorization header.
 * Attaches req.user = { id, email } on success.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token  = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: "Authentication required." });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { id: payload.sub, email: payload.email };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

/**
 * optionalAuthenticate(req, res, next)
 * Like authenticate but doesn't reject — req.user is null if no token.
 */
function optionalAuthenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token  = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (token) {
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = { id: payload.sub, email: payload.email };
    } catch {
      req.user = null;
    }
  } else {
    req.user = null;
  }
  next();
}

module.exports = { registerUser, loginUser, authenticate, optionalAuthenticate };
