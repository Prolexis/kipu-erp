const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log("Seed omitido: ya existen datos.");
    return;
  }

  const branchCentro = await prisma.branch.create({
    data: { name: "Sucursal Centro", address: "Av. Principal 123, Trujillo" },
  });
  const branchNorte = await prisma.branch.create({
    data: { name: "Sucursal Norte", address: "Jr. Los Álamos 456, Trujillo" },
  });

  const passwordAdmin = await bcrypt.hash("admin123", 10);
  const passwordVendedor = await bcrypt.hash("vendedor123", 10);

  await prisma.user.create({
    data: {
      name: "Administrador",
      email: "admin@kipu.pe",
      password: passwordAdmin,
      role: "ADMIN",
      branchId: branchCentro.id,
    },
  });

  await prisma.user.create({
    data: {
      name: "Vendedor Demo",
      email: "vendedor@kipu.pe",
      password: passwordVendedor,
      role: "VENDEDOR",
      branchId: branchCentro.id,
    },
  });

  const categoriaAbarrotes = await prisma.category.create({ data: { name: "Abarrotes" } });
  const categoriaLimpieza = await prisma.category.create({ data: { name: "Limpieza" } });

  const productos = [
    { name: "Arroz Costeño 5kg", sku: "ARR-001", price: 24.9, categoryId: categoriaAbarrotes.id, qty: 40 },
    { name: "Aceite Primor 1L", sku: "ACE-001", price: 12.5, categoryId: categoriaAbarrotes.id, qty: 30 },
    { name: "Detergente Bolivar 1kg", sku: "DET-001", price: 9.9, categoryId: categoriaLimpieza.id, qty: 4 },
    { name: "Lejía Clorox 1L", sku: "LEJ-001", price: 6.5, categoryId: categoriaLimpieza.id, qty: 25 },
  ];

  for (const p of productos) {
    await prisma.product.create({
      data: {
        name: p.name,
        sku: p.sku,
        price: p.price,
        categoryId: p.categoryId,
        lowStockAt: 5,
        stocks: {
          create: [
            { branchId: branchCentro.id, quantity: p.qty },
            { branchId: branchNorte.id, quantity: Math.floor(p.qty / 2) },
          ],
        },
      },
    });
  }

  console.log("Seed completado: admin@kipu.pe / admin123, vendedor@kipu.pe / vendedor123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
