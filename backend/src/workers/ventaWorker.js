/**
 * Worker de BullMQ — Fase 3 (event-driven) + Fase 4 (multi-tenant)
 *
 * Recibe jobs "VentaRealizada" con { saleId, branchId, userId, tenantId, items, total }.
 * Crea un cliente Prisma scoped al tenantId del job para garantizar
 * que el procesamiento asíncrono también respeta el aislamiento de datos.
 */

require("dotenv").config();
const { Worker } = require("bullmq");
const redisConnection = require("../lib/redis");
const { createTenantPrisma } = require("../lib/tenantPrisma");

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || "http://backend:4000";
const { io: ioClient } = require("socket.io-client");

const socket = ioClient(BACKEND_URL, { reconnection: true, reconnectionDelay: 1000 });
socket.on("connect", () => console.log("[Worker] Socket.io conectado al backend"));
socket.on("connect_error", (e) => console.error("[Worker] Socket.io error:", e.message));

const worker = new Worker(
  "ventas",
  async (job) => {
    const { saleId, branchId, userId, tenantId, items, total } = job.data;

    if (!tenantId) {
      throw new Error(`Job ${job.id}: tenantId no proporcionado`);
    }

    console.log(`[Worker] Job ${job.id} — Venta #${saleId} (tenant ${tenantId})`);

    // Cliente Prisma scoped al tenant del job
    const db = createTenantPrisma(tenantId);

    const lowStockItems = [];

    // 1. Descontar stock en transacción tenant-scoped
    await db.$transaction(async (tx) => {
      for (const item of items) {
        // Buscar el stock con findFirst (auto-filtrado por tenant)
        const currentStock = await tx.stock.findFirst({
          where: { productId: item.productId, branchId },
          include: { product: true, branch: true },
        });

        if (!currentStock) {
          console.warn(`[Worker] Stock no encontrado: product=${item.productId} branch=${branchId}`);
          continue;
        }

        // Descontar
        const updatedQty = currentStock.quantity - item.quantity;
        await tx.stock.updateMany({
          where: { productId: item.productId, branchId, tenantId },
          data: { quantity: updatedQty },
        });

        // Detectar alerta de stock bajo
        if (updatedQty <= currentStock.product.lowStockAt) {
          lowStockItems.push({
            product: currentStock.product.name,
            branch: currentStock.branch.name,
            quantity: updatedQty,
            threshold: currentStock.product.lowStockAt,
          });
        }
      }
    });

    // 2. Registrar en AuditLog (tenant-scoped)
    await db.auditLog.create({
      data: {
        userId,
        action: "REGISTRAR_VENTA",
        details: `Venta #${saleId} registrada por un total de S/ ${Number(total).toFixed(2)}`,
      },
    });

    console.log(`[Worker] Venta #${saleId} procesada. Alertas: ${lowStockItems.length}`);

    // 3. Emitir eventos al dashboard vía Socket.io
    socket.emit("worker:venta_procesada", {
      saleId,
      total,
      tenantId,
      lowStockAlerts: lowStockItems,
    });
  },
  {
    connection: redisConnection,
    concurrency: 3,
  }
);

worker.on("completed", (job) => console.log(`[Worker] Job ${job.id} completado`));
worker.on("failed", (job, err) =>
  console.error(`[Worker] Job ${job?.id} falló: ${err.message}`)
);

console.log("[Worker] ventaWorker iniciado — escuchando cola 'ventas'");
