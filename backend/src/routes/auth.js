/**
 * Rutas de autenticación — Fase 4 Multi-tenant
 *
 * POST /api/auth/register-tenant  → Crea empresa + primer ADMIN (público)
 * POST /api/auth/login            → Devuelve JWT con tenantId, tenantPlan
 */

require("dotenv").config();
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../prisma");

const router = express.Router();

// ── Registro de nueva empresa (público) ───────────────────────────────────────
/**
 * @openapi
 * /api/auth/register-tenant:
 *   post:
 *     summary: Registra una nueva empresa (tenant)
 *     description: Crea el tenant + primer usuario ADMIN en una sola transacción. No requiere autenticación.
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterTenantRequest'
 *     responses:
 *       201:
 *         description: Empresa creada exitosamente
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message: { type: string }
 *                 tenantId: { type: integer }
 *                 plan: { type: string, enum: [FREE, PRO] }
 *       409:
 *         description: El correo electrónico ya está registrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.post("/register-tenant", async (req, res) => {
  const { companyName, adminName, adminEmail, adminPassword, plan } = req.body;

  if (!companyName || !adminName || !adminEmail || !adminPassword) {
    return res.status(400).json({ error: "Todos los campos son requeridos" });
  }

  const selectedPlan = plan === "PRO" ? "PRO" : "FREE";

  // Generar slug único de la empresa
  const baseSlug = companyName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const uniqueSlug = `${baseSlug}-${Date.now()}`;

  // Verificar email no duplicado
  const existingUser = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (existingUser) {
    return res.status(409).json({ error: "Ya existe una cuenta con ese correo electrónico" });
  }

  const hashedPassword = await bcrypt.hash(adminPassword, 10);

  try {
    // Crear tenant + admin en una sola transacción
    const tenant = await prisma.$transaction(async (tx) => {
      const newTenant = await tx.tenant.create({
        data: { name: companyName, slug: uniqueSlug, plan: selectedPlan },
      });

      await tx.user.create({
        data: {
          tenantId: newTenant.id,
          name: adminName,
          email: adminEmail,
          password: hashedPassword,
          role: "ADMIN",
        },
      });

      return newTenant;
    });

    console.log(`[Auth] Nuevo tenant registrado: ${companyName} (${selectedPlan}) — slug: ${uniqueSlug}`);
    res.status(201).json({
      message: `Empresa "${companyName}" registrada. Ya puedes iniciar sesión.`,
      tenantId: tenant.id,
      plan: selectedPlan,
    });
  } catch (err) {
    console.error("[Auth] Error al registrar tenant:", err.message);
    res.status(500).json({ error: "Error al crear la empresa. Intenta de nuevo." });
  }
});

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Inicia sesión y obtiene el token JWT
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login exitoso
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LoginResponse'
 *       401:
 *         description: Credenciales inválidas
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Error' }
 */
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email y contraseña son requeridos" });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: { tenant: true },
  });

  if (!user) {
    return res.status(401).json({ error: "Credenciales inválidas" });
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    return res.status(401).json({ error: "Credenciales inválidas" });
  }

  const token = jwt.sign(
    {
      id: user.id,
      role: user.role,
      branchId: user.branchId,
      name: user.name,
      tenantId: user.tenantId,
      tenantPlan: user.tenant.plan,
      tenantName: user.tenant.name,
    },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
      tenantId: user.tenantId,
      tenantPlan: user.tenant.plan,
      tenantName: user.tenant.name,
    },
  });
});

router.get("/me", (req, res) => res.json({ ok: true }));

module.exports = router;
