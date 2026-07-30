/**
 * Express middleware: Tenant Scope
 *
 * Debe aplicarse DESPUÉS de requireAuth.
 * Lee req.user.tenantId (inyectado por el JWT) y crea req.prisma,
 * un cliente Prisma automáticamente filtrado por el tenantId del usuario.
 *
 * Las rutas usan req.prisma en lugar de importar prisma directamente,
 * garantizando aislamiento total entre tenants.
 */

const { createTenantPrisma } = require("../lib/tenantPrisma");

function tenantScope(req, res, next) {
  if (!req.user?.tenantId) {
    return res.status(401).json({ error: "No hay contexto de tenant para este usuario" });
  }
  req.prisma = createTenantPrisma(req.user.tenantId);
  next();
}

module.exports = { tenantScope };
