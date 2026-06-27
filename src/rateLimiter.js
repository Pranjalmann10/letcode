/**
 * rateLimiter.js
 * --------------
 * Configures express-rate-limit to throttle POST /submit requests.
 *
 * Rules:
 *   - Window: 15 minutes
 *   - Limit:  10 requests per IP per window
 *
 * This guards against brute-force abuse of the Docker execution pipeline,
 * which is intentionally CPU/memory-heavy per request.
 */

const rateLimit = require("express-rate-limit");

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes in milliseconds
  max: 10,                   // max 10 requests per IP per window
  standardHeaders: true,     // send RateLimit-* headers in responses
  legacyHeaders: false,      // disable deprecated X-RateLimit-* headers
  message: {
    error: "Too many submissions. Try again in 15 minutes.",
  },
  // Use the IP address as the key; behind a proxy, set app.set('trust proxy', 1)
  keyGenerator: (req) => req.ip,
});

module.exports = { submitLimiter };
