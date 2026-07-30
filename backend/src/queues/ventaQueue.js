/**
 * Cola BullMQ "ventas" — punto de entrada compartido.
 * El servidor Express encola trabajos aquí.
 * El Worker los consume desde aquí.
 */
const { Queue } = require("bullmq");
const redisConnection = require("../lib/redis");

const ventaQueue = new Queue("ventas", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

module.exports = ventaQueue;
