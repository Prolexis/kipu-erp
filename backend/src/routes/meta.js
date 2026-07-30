/**
 * Rutas meta: branches, categories, audit-log — Fase 4 Multi-tenant
 *
 * Branch creation incluye validación de límite de plan:
 *   FREE → máximo 2 sucursales
 *   PRO  → ilimitado
 */

const express = require("express");
const { requireAuth, requireRole } = require("../middleware/auth");
const { tenantScope } = require("../middleware/tenantScope");

const router = express.Router();
router.use(requireAuth, tenantScope);

// ── Sucursales ────────────────────────────────────────────────────────────────

/**
 * @openapi
 * /api/branches:
 *   get:
 *     summary: Lista las sucursales del tenant
 *     tags: [Sucursales]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de sucursales
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Branch'
 *   post:
 *     summary: Crea una nueva sucursal (solo ADMIN)
 *     description: Plan FREE permite máximo 2 sucursales. Plan PRO es ilimitado.
 *     tags: [Sucursales]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: 'Sucursal Sur' }
 *               address: { type: string, example: 'Av. Sur 456, Lima' }
 *     responses:
 *       201:
 *         description: Sucursal creada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Branch' }
 *       403:
 *         description: Límite de plan FREE alcanzado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PlanLimitError' }
 */
router.get("/branches", async (req, res) => {
  const branches = await req.prisma.branch.findMany({ orderBy: { id: "asc" } });
  res.json(branches);
});

router.post("/branches", requireRole("ADMIN"), async (req, res) => {
  const { name, address } = req.body;

  if (!name) return res.status(400).json({ error: "El nombre de la sucursal es requerido" });

  // Verificar límite de plan FREE
  if (req.user.tenantPlan === "FREE") {
    const count = await req.prisma.branch.count();
    if (count >= 2) {
      return res.status(403).json({
        error: "Plan FREE limitado a 2 sucursales. Actualiza a PRO para crear más.",
        planLimit: true,
        currentPlan: "FREE",
      });
    }
  }

  const branch = await req.prisma.branch.create({ data: { name, address } });
  res.status(201).json(branch);
});

/**
 * @openapi
 * /api/categories:
 *   get:
 *     summary: Lista las categorías del tenant
 *     tags: [Categorías]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de categorías
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: integer }
 *                   name: { type: string }
 *   post:
 *     summary: Crea una categoría (solo ADMIN)
 *     tags: [Categorías]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: 'Abarrotes' }
 *     responses:
 *       201:
 *         description: Categoría creada
 */

// ── Categorías ────────────────────────────────────────────────────────────────

router.get("/categories", async (req, res) => {
  const categories = await req.prisma.category.findMany({ orderBy: { id: "asc" } });
  res.json(categories);
});

router.post("/categories", requireRole("ADMIN"), async (req, res) => {
  const { name } = req.body;
  const category = await req.prisma.category.create({ data: { name } });
  res.status(201).json(category);
});

// ── Auditoría ─────────────────────────────────────────────────────────────────

/**
 * @openapi
 * /api/audit-log:
 *   get:
 *     summary: Historial de acciones del sistema (solo ADMIN)
 *     description: Devuelve los últimos 100 registros de auditoría del tenant.
 *     tags: [Auditoría]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Lista de eventos de auditoría
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id: { type: integer }
 *                   action: { type: string, example: 'REGISTRAR_VENTA' }
 *                   details: { type: string }
 *                   createdAt: { type: string, format: date-time }
 *                   user:
 *                     type: object
 *                     properties:
 *                       name: { type: string }
 *                       email: { type: string }
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */

router.get("/audit-log", requireRole("ADMIN"), async (req, res) => {
  const logs = await req.prisma.auditLog.findMany({
    include: { user: true },
    orderBy: { id: "desc" },
    take: 100,
  });
  res.json(logs);
});

module.exports = router;
