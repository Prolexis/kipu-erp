/**
 * Singleton de la conexión Redis (ioredis) compartida entre
 * el servidor Express y el Worker de BullMQ.
 */
require("dotenv").config();
const Redis = require("ioredis");

const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

// maxRetriesPerRequest: null es requerido por BullMQ
const connection = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  maxRetriesPerRequest: null,
  retryStrategy(times) {
    if (process.env.NODE_ENV === "test" && times > 2) return null;
    return Math.min(times * 100, 2000);
  },
});

connection.on("connect", () => console.log("[Redis] Conectado"));
connection.on("error", (err) => {
  if (process.env.NODE_ENV !== "test") console.error("[Redis] Error:", err.message);
});

module.exports = connection;
