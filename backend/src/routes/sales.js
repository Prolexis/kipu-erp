const express = require("express");
const { z } = require("zod");
const prisma = require("../prisma");
const { requireAuth, requireOwnBranch } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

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

router.get("/", async (req, res) => {
  const where = req.user.role === "ADMIN" ? {} : { branchId: req.user.branchId };
  const sales = await prisma.sale.findMany({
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

  // Verificar stock disponible de todos los items antes de vender
  for (const item of items) {
    const stock = await prisma.stock.findUnique({
      where: { productId_branchId: { productId: item.productId, branchId } },
    });
    if (!stock || stock.quantity < item.quantity) {
      const product = await prisma.product.findUnique({ where: { id: item.productId } });
      return res.status(400).json({
        error: `Stock insuficiente para "${product?.name ?? item.productId}" en esta sucursal`,
      });
    }
  }

  const products = await prisma.product.findMany({
    where: { id: { in: items.map((i) => i.productId) } },
  });

  const total = items.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.productId);
    return sum + Number(product.price) * item.quantity;
  }, 0);

  const sale = await prisma.$transaction(async (tx) => {
    const createdSale = await tx.sale.create({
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

    for (const item of items) {
      await tx.stock.update({
        where: { productId_branchId: { productId: item.productId, branchId } },
        data: { quantity: { decrement: item.quantity } },
      });
    }

    return createdSale;
  });

  await prisma.auditLog.create({
    data: {
      userId: req.user.id,
      action: "REGISTRAR_VENTA",
      details: `Venta #${sale.id} registrada por un total de S/ ${total.toFixed(2)}`,
    },
  });

  res.status(201).json(sale);
});

module.exports = router;
