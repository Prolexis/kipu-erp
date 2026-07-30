/**
 * Prisma multi-tenant scoping via $extends (Prisma v5+).
 *
 * Uso:
 *   const db = createTenantPrisma(req.user.tenantId);
 *   const products = await db.product.findMany();  // WHERE tenantId = X aplicado automáticamente
 *
 * Operaciones cubiertas:
 *   - findMany / findFirst / findFirstOrThrow / count / aggregate / groupBy → where.tenantId
 *   - create → data.tenantId
 *   - update / updateMany / delete / deleteMany / upsert → where.tenantId
 *   - findUnique / findUniqueOrThrow → post-verifica que el resultado sea del tenant correcto
 *
 * Modelos sin tenantId (SaleItem) son ignorados por el filtro.
 */

const prisma = require("../prisma");

const TENANT_MODELS = new Set([
  "User",
  "Branch",
  "Product",
  "Category",
  "Sale",
  "Stock",
  "AuditLog",
]);

/**
 * @param {number} tenantId
 * @returns Prisma extended client with automatic tenant scoping
 */
function createTenantPrisma(tenantId) {
  if (!tenantId) throw new Error("createTenantPrisma: tenantId es requerido");

  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          // Skip models without tenantId (e.g. SaleItem, Tenant itself)
          if (!TENANT_MODELS.has(model)) {
            return query(args);
          }

          const readOps = ["findMany", "findFirst", "findFirstOrThrow", "count", "aggregate", "groupBy"];
          const writeWhereOps = ["update", "delete", "updateMany", "deleteMany"];

          // Inject tenantId into WHERE clause for read operations
          if (readOps.includes(operation)) {
            args.where = { ...(args.where || {}), tenantId };
            return query(args);
          }

          // Inject tenantId into WHERE clause for update/delete operations
          if (writeWhereOps.includes(operation)) {
            args.where = { ...(args.where || {}), tenantId };
            return query(args);
          }

          // Inject tenantId into data for create operations
          if (operation === "create") {
            if (args.data && typeof args.data === "object") {
              args.data = { ...args.data, tenantId };
            }
            return query(args);
          }

          // For createMany: inject tenantId into each item
          if (operation === "createMany") {
            if (Array.isArray(args.data)) {
              args.data = args.data.map((item) => ({ ...item, tenantId }));
            }
            return query(args);
          }

          // For upsert: inject into both create.data and where
          if (operation === "upsert") {
            args.where = { ...(args.where || {}), tenantId };
            if (args.create) args.create = { ...args.create, tenantId };
            return query(args);
          }

          // For findUnique/findUniqueOrThrow: run query then verify tenant
          if (operation === "findUnique" || operation === "findUniqueOrThrow") {
            const result = await query(args);
            if (result && result.tenantId !== undefined && result.tenantId !== tenantId) {
              if (operation === "findUniqueOrThrow") {
                throw new Error(`Registro no encontrado para el tenant ${tenantId}`);
              }
              return null;
            }
            return result;
          }

          return query(args);
        },
      },
    },
  });
}

module.exports = { createTenantPrisma };
