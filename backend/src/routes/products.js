/**
 * Rutas de productos — Fase 4 Multi-tenant
 * Usa req.prisma (tenant-scoped) en lugar del prisma global.
 * SKU único por tenant, no globalmente.
 */

const express = require("express");
const { z } = require("zod");
const { requireAuth, requireRole } = require("../middleware/auth");
const { tenantScope } = require("../middleware/tenantScope");

const router = express.Router();
router.use(requireAuth, tenantScope);

const productSchema = z.object({
  name: z.string().min(2),
  sku: z.string().min(2),
  price: z.number().positive(),
  categoryId: z.number().optional().nullable(),
  lowStockAt: z.number().int().nonnegative().optional(),
  initialQuantity: z.number().int().nonnegative().optional(),
  branchId: z.number().int(),
});

/**
 * @openapi
 * /api/products:
 *   get:
 *     summary: Lista todos los productos del tenant con su stock
 *     tags: [Productos]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de productos con stock por sucursal
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Product'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/", async (req, res) => {
  const stocksFilter =
    req.user.role === "ADMIN" ? {} : { where: { branchId: req.user.branchId } };

  const products = await req.prisma.product.findMany({
    include: { category: true, stocks: { ...stocksFilter, include: { branch: true } } },
    orderBy: { id: "desc" },
  });
  res.json(products);
});

/**
 * @openapi
 * /api/products:
 *   post:
 *     summary: Crea un nuevo producto (solo ADMIN)
 *     tags: [Productos]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProductRequest'
 *     responses:
 *       201:
 *         description: Producto creado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Product'
 *       409:
 *         description: SKU ya existe en el tenant
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
// Crear producto (solo admin)
router.post("/", requireRole("ADMIN"), async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { name, sku, price, categoryId, lowStockAt, initialQuantity, branchId } = parsed.data;

  // SKU único por tenant
  const existing = await req.prisma.product.findFirst({ where: { sku } });
  if (existing) {
    return res.status(409).json({ error: "Ya existe un producto con ese SKU en tu empresa" });
  }

  const product = await req.prisma.product.create({
    data: {
      name,
      sku,
      price,
      categoryId: categoryId || null,
      lowStockAt: lowStockAt ?? 5,
      stocks: {
        create: [{ branchId, quantity: initialQuantity ?? 0, tenantId: req.user.tenantId }],
      },
    },
    include: { stocks: true },
  });

  await req.prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "CREAR_PRODUCTO",
      details: `Producto "${name}" (SKU ${sku}) creado con stock inicial ${initialQuantity ?? 0}`,
    },
  });

  res.status(201).json(product);
});

/**
 * @openapi
 * /api/products/{id}:
 *   put:
 *     summary: Edita un producto (solo ADMIN)
 *     tags: [Productos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               price: { type: number }
 *               categoryId: { type: integer, nullable: true }
 *               lowStockAt: { type: integer }
 *     responses:
 *       200:
 *         description: Producto actualizado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Product' }
 *   delete:
 *     summary: Elimina un producto y su stock (solo ADMIN)
 *     tags: [Productos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204:
 *         description: Producto eliminado
 */
// Editar producto (solo admin)
router.put("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = Number(req.params.id);
  const { name, price, categoryId, lowStockAt } = req.body;

  const product = await req.prisma.product.update({
    where: { id },
    data: { name, price, categoryId, lowStockAt },
  });

  await req.prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "EDITAR_PRODUCTO",
      details: `Producto #${id} actualizado`,
    },
  });

  res.json(product);
});

// Eliminar producto (solo admin)
router.delete("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = Number(req.params.id);
  await req.prisma.stock.deleteMany({ where: { productId: id } });
  await req.prisma.product.delete({ where: { id } });

  await req.prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "ELIMINAR_PRODUCTO",
      details: `Producto #${id} eliminado`,
    },
  });

  res.status(204).send();
});

/**
 * @openapi
 * /api/products/{id}/transfer:
 *   post:
 *     summary: Transfiere stock entre sucursales (solo ADMIN)
 *     tags: [Productos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *         description: ID del producto
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fromBranchId, toBranchId, quantity]
 *             properties:
 *               fromBranchId: { type: integer, example: 1 }
 *               toBranchId: { type: integer, example: 2 }
 *               quantity: { type: integer, minimum: 1, example: 5 }
 *     responses:
 *       200:
 *         description: Transferencia exitosa
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok: { type: boolean }
 *       400:
 *         description: Stock insuficiente
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
// Transferir stock entre sucursales (solo admin)
router.post("/:id/transfer", requireRole("ADMIN"), async (req, res) => {
  const productId = Number(req.params.id);
  const { fromBranchId, toBranchId, quantity } = req.body;

  if (!fromBranchId || !toBranchId || !quantity || quantity <= 0) {
    return res.status(400).json({ error: "Datos de transferencia inválidos" });
  }

  const fromStock = await req.prisma.stock.findFirst({
    where: { productId, branchId: fromBranchId },
  });

  if (!fromStock || fromStock.quantity < quantity) {
    return res.status(400).json({ error: "Stock insuficiente en la sucursal de origen" });
  }

  const tenantId = req.user.tenantId;

  // Usar prisma base para transacción (el tenant filtering es por req.prisma wrapper,
  // pero $transaction con array no pasa por el extend — usamos updateMany/upsert explícitos)
  const prismaBase = require("../prisma");
  await prismaBase.$transaction([
    prismaBase.stock.updateMany({
      where: { productId, branchId: fromBranchId, tenantId },
      data: { quantity: { decrement: quantity } },
    }),
    prismaBase.stock.upsert({
      where: { productId_branchId_tenantId: { productId, branchId: toBranchId, tenantId } },
      update: { quantity: { increment: quantity } },
      create: { productId, branchId: toBranchId, tenantId, quantity },
    }),
  ]);

  await req.prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "TRANSFERENCIA_STOCK",
      details: `Producto #${productId}: ${quantity} unidades de sucursal ${fromBranchId} a ${toBranchId}`,
    },
  });

  res.json({ ok: true });
});

module.exports = router;
