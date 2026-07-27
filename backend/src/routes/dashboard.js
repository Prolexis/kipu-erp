const express = require("express");
const prisma = require("../prisma");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/summary", async (req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [salesToday, allSaleItems, lowStock, branches] = await Promise.all([
    prisma.sale.findMany({ where: { createdAt: { gte: startOfDay } } }),
    prisma.saleItem.findMany({ include: { product: true } }),
    prisma.stock.findMany({
      include: { product: true, branch: true },
    }),
    prisma.branch.findMany(),
  ]);

  const totalToday = salesToday.reduce((sum, s) => sum + Number(s.total), 0);

  const productTotals = {};
  for (const item of allSaleItems) {
    const key = item.product.name;
    productTotals[key] = (productTotals[key] || 0) + item.quantity;
  }
  const topProducts = Object.entries(productTotals)
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const lowStockAlerts = lowStock
    .filter((s) => s.quantity <= s.product.lowStockAt)
    .map((s) => ({
      product: s.product.name,
      branch: s.branch.name,
      quantity: s.quantity,
      threshold: s.product.lowStockAt,
    }));

  // Ventas de los últimos 7 días para gráfico
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const recentSales = await prisma.sale.findMany({
    where: { createdAt: { gte: sevenDaysAgo } },
  });

  const byDay = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(sevenDaysAgo);
    d.setDate(d.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    byDay[key] = 0;
  }
  for (const s of recentSales) {
    const key = s.createdAt.toISOString().slice(0, 10);
    if (byDay[key] !== undefined) byDay[key] += Number(s.total);
  }
  const salesLast7Days = Object.entries(byDay).map(([date, total]) => ({ date, total }));

  res.json({
    totalToday,
    salesCountToday: salesToday.length,
    topProducts,
    lowStockAlerts,
    salesLast7Days,
    branchesCount: branches.length,
  });
});

module.exports = router;
