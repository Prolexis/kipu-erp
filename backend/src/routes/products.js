const express = require("express");
const { z } = require("zod");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

const productSchema = z.object({
  name: z.string().min(2),
  sku: z.string().min(2),
  price: z.number().positive(),
  categoryId: z.number().optional().nullable(),
  lowStockAt: z.number().int().nonnegative().optional(),
  initialQuantity: z.number().int().nonnegative().optional(),
  branchId: z.number().int(),
});

router.use(requireAuth);

// Listar productos con su stock por sucursal.
// Un VENDEDOR solo ve el stock de su propia sucursal; ADMIN ve todas.
router.get("/", async (req, res) => {
  const stocksFilter =
    req.user.role === "ADMIN" ? {} : { where: { branchId: req.user.branchId } };

  const products = await prisma.product.findMany({
    include: { category: true, stocks: { ...stocksFilter, include: { branch: true } } },
    orderBy: { id: "desc" },
  });
  res.json(products);
});

// Crear producto (solo admin)
router.post("/", requireRole("ADMIN"), async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { name, sku, price, categoryId, lowStockAt, initialQuantity, branchId } = parsed.data;

  const existing = await prisma.product.findUnique({ where: { sku } });
  if (existing) {
    return res.status(409).json({ error: "Ya existe un producto con ese SKU" });
  }

  const product = await prisma.product.create({
    data: {
      name,
      sku,
      price,
      categoryId: categoryId || null,
      lowStockAt: lowStockAt ?? 5,
      stocks: {
        create: [{ branchId, quantity: initialQuantity ?? 0 }],
      },
    },
    include: { stocks: true },
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "CREAR_PRODUCTO",
      details: `Producto "${name}" (SKU ${sku}) creado con stock inicial ${initialQuantity ?? 0}`,
    },
  });

  res.status(201).json(product);
});

// Editar producto (solo admin)
router.put("/:id", requireRole("ADMIN"), async (req, res) => {
  const id = Number(req.params.id);
  const { name, price, categoryId, lowStockAt } = req.body;

  const product = await prisma.product.update({
    where: { id },
    data: { name, price, categoryId, lowStockAt },
  });

  await prisma.auditLog.create({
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
  await prisma.stock.deleteMany({ where: { productId: id } });
  await prisma.product.delete({ where: { id } });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "ELIMINAR_PRODUCTO",
      details: `Producto #${id} eliminado`,
    },
  });

  res.status(204).send();
});

// Transferir stock entre sucursales (solo admin)
router.post("/:id/transfer", requireRole("ADMIN"), async (req, res) => {
  const productId = Number(req.params.id);
  const { fromBranchId, toBranchId, quantity } = req.body;

  if (!fromBranchId || !toBranchId || !quantity || quantity <= 0) {
    return res.status(400).json({ error: "Datos de transferencia inválidos" });
  }

  const fromStock = await prisma.stock.findUnique({
    where: { productId_branchId: { productId, branchId: fromBranchId } },
  });

  if (!fromStock || fromStock.quantity < quantity) {
    return res.status(400).json({ error: "Stock insuficiente en la sucursal de origen" });
  }

  await prisma.$transaction([
    prisma.stock.update({
      where: { productId_branchId: { productId, branchId: fromBranchId } },
      data: { quantity: { decrement: quantity } },
    }),
    prisma.stock.upsert({
      where: { productId_branchId: { productId, branchId: toBranchId } },
      update: { quantity: { increment: quantity } },
      create: { productId, branchId: toBranchId, quantity },
    }),
  ]);

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "TRANSFERENCIA_STOCK",
      details: `Producto #${productId}: ${quantity} unidades de sucursal ${fromBranchId} a ${toBranchId}`,
    },
  });

  res.json({ ok: true });
});

module.exports = router;
