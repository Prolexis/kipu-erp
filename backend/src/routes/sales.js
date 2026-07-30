/**
 * Rutas de ventas — Fase 3 (event-driven) + Fase 4 (multi-tenant)
 *
 * POST /api/sales:
 *  1. Verifica stock (req.prisma → auto-filtrado por tenant)
 *  2. Crea Sale + SaleItems
 *  3. Publica evento "VentaRealizada" a BullMQ (incluye tenantId para el worker)
 */

const express = require("express");
const { z } = require("zod");
const { requireAuth, requireOwnBranch } = require("../middleware/auth");
const { tenantScope } = require("../middleware/tenantScope");
const ventaQueue = require("../queues/ventaQueue");

const router = express.Router();
router.use(requireAuth, tenantScope);

const saleSchema = z.object({
  branchId: z.number().int(),
  items: z
    .array(
      z.object({
        productId: z.number().int(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

/**
 * @openapi
 * /api/sales:
 *   get:
 *     summary: Lista las ventas del tenant
 *     description: ADMIN ve todas las ventas; VENDEDOR solo ve las de su sucursal.
 *     tags: [Ventas]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de ventas
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Sale'
 *   post:
 *     summary: Registra una nueva venta
 *     description: |
 *       Crea la venta y la encola en BullMQ. El worker asíncrono descuenta
 *       el stock, registra en auditoría y emite evento Socket.io al dashboard.
 *     tags: [Ventas]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateSaleRequest'
 *     responses:
 *       201:
 *         description: Venta registrada
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Sale'
 *       400:
 *         description: Stock insuficiente
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/", async (req, res) => {
  const where = req.user.role === "ADMIN" ? {} : { branchId: req.user.branchId };
  const sales = await req.prisma.sale.findMany({
    where,
    include: { items: { include: { product: true } }, branch: true, user: true },
    orderBy: { id: "desc" },
    take: 100,
  });
  res.json(sales);
});

router.post("/", requireOwnBranch, async (req, res) => {
  const parsed = saleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { branchId, items } = parsed.data;

  // Verificar stock disponible (auto-filtrado por tenant vía req.prisma)
  for (const item of items) {
    const stock = await req.prisma.stock.findFirst({
      where: { productId: item.productId, branchId },
    });
    if (!stock || stock.quantity < item.quantity) {
      const product = await req.prisma.product.findFirst({ where: { id: item.productId } });
      return res.status(400).json({
        error: `Stock insuficiente para "${product?.name ?? item.productId}" en esta sucursal`,
      });
    }
  }

  const products = await req.prisma.product.findMany({
    where: { id: { in: items.map((i) => i.productId) } },
  });

  const total = items.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId);
    return sum + Number(product.price) * item.quantity;
  }, 0);

  // Crear la venta (el worker descuenta stock y audita)
  const sale = await req.prisma.sale.create({
    data: {
      branchId,
      userId: req.user.id,
      total,
      items: {
        create: items.map((item) => {
          const product = products.find((p) => p.id === item.productId);
          return {
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: product.price,
          };
        }),
      },
    },
    include: { items: true },
  });

  // Publicar a la cola BullMQ — incluir tenantId para que el worker pueda filtrar correctamente
  await ventaQueue.add("VentaRealizada", {
    saleId: sale.id,
    branchId,
    userId: req.user.id,
    tenantId: req.user.tenantId,
    items,
    total,
  });

  console.log(`[API] Venta #${sale.id} (tenant ${req.user.tenantId}) → cola 'ventas'`);

  res.status(201).json(sale);
});

module.exports = router;
