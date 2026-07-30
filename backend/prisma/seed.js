/**
 * Seed para desarrollo — Fase 4 Multi-tenant
 *
 * Crea 2 tenants con datos completamente aislados:
 *
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │ TENANT 1: Empresa Alpha (Plan FREE — máx 2 sucursales)              │
 * │   admin: admin@alpha.pe / admin123                                  │
 * │   vendedor: vendedor@alpha.pe / vendedor123                         │
 * │   sucursales: Centro Alpha, Norte Alpha                             │
 * │   productos: Arroz, Aceite, Detergente, Lejía                       │
 * ├─────────────────────────────────────────────────────────────────────┤
 * │ TENANT 2: Empresa Beta (Plan PRO — ilimitado)                       │
 * │   admin: admin@beta.pe / admin123                                   │
 * │   vendedor: vendedor@beta.pe / vendedor123                          │
 * │   sucursales: Beta Central, Beta Norte, Beta Sur                    │
 * │   productos: Laptop Pro, Mouse Gamer, Teclado Mecánico              │
 * └─────────────────────────────────────────────────────────────────────┘
 *
 * Los dos tenants no comparten ningún dato. Úsalos para verificar
 * que el aislamiento multi-tenant funciona correctamente.
 */

const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const existingTenants = await prisma.tenant.count();
  if (existingTenants > 0) {
    console.log("Seed omitido: ya existen datos.");
    return;
  }

  const passwordAdmin = await bcrypt.hash("admin123", 10);
  const passwordVendedor = await bcrypt.hash("vendedor123", 10);

  // ── TENANT 1: Empresa Alpha (FREE) ─────────────────────────────────────────
  console.log("Creando Tenant 1: Empresa Alpha (FREE)...");
  const tenantAlpha = await prisma.tenant.create({
    data: { name: "Empresa Alpha", slug: "empresa-alpha", plan: "FREE" },
  });

  const branchAlphaCentro = await prisma.branch.create({
    data: { tenantId: tenantAlpha.id, name: "Sucursal Centro Alpha", address: "Av. Principal 123, Lima" },
  });
  const branchAlphaNorte = await prisma.branch.create({
    data: { tenantId: tenantAlpha.id, name: "Sucursal Norte Alpha", address: "Jr. Los Álamos 456, Lima" },
  });

  await prisma.user.create({
    data: {
      tenantId: tenantAlpha.id,
      name: "Admin Alpha",
      email: "admin@alpha.pe",
      password: passwordAdmin,
      role: "ADMIN",
      branchId: branchAlphaCentro.id,
    },
  });
  await prisma.user.create({
    data: {
      tenantId: tenantAlpha.id,
      name: "Vendedor Alpha",
      email: "vendedor@alpha.pe",
      password: passwordVendedor,
      role: "VENDEDOR",
      branchId: branchAlphaCentro.id,
    },
  });

  const catAbarrotes = await prisma.category.create({
    data: { tenantId: tenantAlpha.id, name: "Abarrotes" },
  });
  const catLimpieza = await prisma.category.create({
    data: { tenantId: tenantAlpha.id, name: "Limpieza" },
  });

  const productosAlpha = [
    { name: "Arroz Costeño 5kg", sku: "ARR-001", price: 24.9, categoryId: catAbarrotes.id, qty: 40 },
    { name: "Aceite Primor 1L", sku: "ACE-001", price: 12.5, categoryId: catAbarrotes.id, qty: 30 },
    { name: "Detergente Bolivar 1kg", sku: "DET-001", price: 9.9, categoryId: catLimpieza.id, qty: 4 },
    { name: "Lejía Clorox 1L", sku: "LEJ-001", price: 6.5, categoryId: catLimpieza.id, qty: 25 },
  ];

  for (const p of productosAlpha) {
    await prisma.product.create({
      data: {
        tenantId: tenantAlpha.id,
        name: p.name,
        sku: p.sku,
        price: p.price,
        categoryId: p.categoryId,
        lowStockAt: 5,
        stocks: {
          create: [
            { branchId: branchAlphaCentro.id, quantity: p.qty, tenantId: tenantAlpha.id },
            { branchId: branchAlphaNorte.id, quantity: Math.floor(p.qty / 2), tenantId: tenantAlpha.id },
          ],
        },
      },
    });
  }

  // ── TENANT 2: Empresa Beta (PRO) ───────────────────────────────────────────
  console.log("Creando Tenant 2: Empresa Beta (PRO)...");
  const tenantBeta = await prisma.tenant.create({
    data: { name: "Empresa Beta", slug: "empresa-beta", plan: "PRO" },
  });

  const branchBetaCentral = await prisma.branch.create({
    data: { tenantId: tenantBeta.id, name: "Beta Central", address: "Jr. Comercio 789, Arequipa" },
  });
  const branchBetaNorte = await prisma.branch.create({
    data: { tenantId: tenantBeta.id, name: "Beta Norte", address: "Av. Industrial 321, Arequipa" },
  });
  const branchBetaSur = await prisma.branch.create({
    data: { tenantId: tenantBeta.id, name: "Beta Sur", address: "Calle Tech 999, Arequipa" },
  });

  await prisma.user.create({
    data: {
      tenantId: tenantBeta.id,
      name: "Admin Beta",
      email: "admin@beta.pe",
      password: passwordAdmin,
      role: "ADMIN",
      branchId: branchBetaCentral.id,
    },
  });
  await prisma.user.create({
    data: {
      tenantId: tenantBeta.id,
      name: "Vendedor Beta",
      email: "vendedor@beta.pe",
      password: passwordVendedor,
      role: "VENDEDOR",
      branchId: branchBetaCentral.id,
    },
  });

  const catElectronicos = await prisma.category.create({
    data: { tenantId: tenantBeta.id, name: "Electrónicos" },
  });
  const catPerifericos = await prisma.category.create({
    data: { tenantId: tenantBeta.id, name: "Periféricos" },
  });

  const productosBeta = [
    { name: "Laptop Pro 15", sku: "LAP-001", price: 2599.0, categoryId: catElectronicos.id, qty: 10 },
    { name: "Mouse Gamer X200", sku: "MOU-001", price: 89.9, categoryId: catPerifericos.id, qty: 3 },
    { name: "Teclado Mecánico RGB", sku: "TEC-001", price: 199.9, categoryId: catPerifericos.id, qty: 15 },
    { name: "Monitor 24\" Full HD", sku: "MON-001", price: 799.0, categoryId: catElectronicos.id, qty: 8 },
  ];

  for (const p of productosBeta) {
    await prisma.product.create({
      data: {
        tenantId: tenantBeta.id,
        name: p.name,
        sku: p.sku,
        price: p.price,
        categoryId: p.categoryId,
        lowStockAt: 3,
        stocks: {
          create: [
            { branchId: branchBetaCentral.id, quantity: p.qty, tenantId: tenantBeta.id },
            { branchId: branchBetaNorte.id, quantity: Math.floor(p.qty / 2), tenantId: tenantBeta.id },
            { branchId: branchBetaSur.id, quantity: Math.floor(p.qty / 3), tenantId: tenantBeta.id },
          ],
        },
      },
    });
  }

  console.log(`
╔══════════════════════════════════════════════════════════════╗
║          SEED COMPLETADO — Multi-tenant Kipu ERP             ║
╠══════════════════════════════════════════════════════════════╣
║ Tenant 1: Empresa Alpha (Plan FREE)                          ║
║   admin@alpha.pe / admin123                                  ║
║   vendedor@alpha.pe / vendedor123                            ║
║   Sucursales: Centro Alpha, Norte Alpha                      ║
╠══════════════════════════════════════════════════════════════╣
║ Tenant 2: Empresa Beta (Plan PRO)                            ║
║   admin@beta.pe / admin123                                   ║
║   vendedor@beta.pe / vendedor123                             ║
║   Sucursales: Beta Central, Beta Norte, Beta Sur             ║
╚══════════════════════════════════════════════════════════════╝
  `);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
