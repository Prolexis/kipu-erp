/**
 * Dashboard — Fase 4 Multi-tenant
 * Usa req.prisma (tenant-scoped): solo devuelve datos del tenant del usuario autenticado.
 */

const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { tenantScope } = require("../middleware/tenantScope");

const router = express.Router();
router.use(requireAuth, tenantScope);

/**
 * @openapi
 * /api/dashboard/summary:
 *   get:
 *     summary: Resumen ejecutivo del dashboard
 *     description: |
 *       Devuelve KPIs del tenant: ventas del día, top 5 productos, alertas de
 *       stock bajo, ventas de los últimos 7 días y nombre/plan del tenant.
 *       ADMIN ve datos de todas las sucursales; VENDEDOR solo ve su sucursal.
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Resumen del dashboard
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalToday: { type: number, description: 'Total de ventas hoy en PEN' }
 *                 salesCountToday: { type: integer, description: 'Número de ventas hoy' }
 *                 topProducts:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name: { type: string }
 *                       quantity: { type: integer }
 *                 lowStockAlerts:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       product: { type: string }
 *                       branch: { type: string }
 *                       quantity: { type: integer }
 *                       threshold: { type: integer }
 *                 salesLast7Days:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       date: { type: string, format: date }
 *                       total: { type: number }
 *                 branchesCount: { type: integer }
 *                 tenantPlan: { type: string, enum: [FREE, PRO] }
 *                 tenantName: { type: string }
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 */
router.get("/summary", async (req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const isAdmin = req.user.role === "ADMIN";
  const userBranchId = req.user.branchId;

  const [salesToday, allSaleItems, lowStock, branches] = await Promise.all([
    req.prisma.sale.findMany({
      where: {
        createdAt: { gte: startOfDay },
        ...(isAdmin ? {} : { branchId: userBranchId }),
      },
    }),
    req.prisma.sale.findMany({
      where: isAdmin ? {} : { branchId: userBranchId },
      include: { items: { include: { product: true } } },
    }),
    req.prisma.stock.findMany({
      where: isAdmin ? {} : { branchId: userBranchId },
      include: { product: true, branch: true },
    }),
    req.prisma.branch.findMany({
      where: isAdmin ? {} : { id: userBranchId },
    }),
  ]);

  const totalToday = salesToday.reduce((sum, s) => sum + Number(s.total), 0);

  const productTotals = {};
  for (const sale of allSaleItems) {
    for (const item of sale.items) {
      if (!item.product) continue;
      const key = item.product.name;
      productTotals[key] = (productTotals[key] || 0) + item.quantity;
    }
  }
  const topProducts = Object.entries(productTotals)
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 5);

  const lowStockAlerts = lowStock
    .filter((s) => s.product && s.quantity <= s.product.lowStockAt)
    .map((s) => ({
      product: s.product.name,
      branch: s.branch.name,
      quantity: s.quantity,
      threshold: s.product.lowStockAt,
    }));

  // Ventas últimos 7 días
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const recentSales = await req.prisma.sale.findMany({
    where: {
      createdAt: { gte: sevenDaysAgo },
      ...(isAdmin ? {} : { branchId: userBranchId }),
    },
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
    tenantPlan: req.user.tenantPlan,
    tenantName: req.user.tenantName,
  });
});

module.exports = router;
