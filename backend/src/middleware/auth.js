const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Token no proporcionado" });
  }

  const token = header.split(" ")[1];
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Token inválido o expirado" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "No tienes permisos para esta acción" });
    }
    next();
  };
}

// Restringe a VENDEDOR a su propia sucursal. ADMIN puede operar en cualquiera.
// Espera que el branchId relevante venga en req.body.branchId o req.query.branchId.
function requireOwnBranch(req, res, next) {
  if (req.user.role === "ADMIN") return next();

  const targetBranchId = Number(req.body.branchId ?? req.query.branchId);
  if (!targetBranchId) {
    return res.status(400).json({ error: "branchId es requerido" });
  }
  if (targetBranchId !== req.user.branchId) {
    return res.status(403).json({ error: "No tienes acceso a esta sucursal" });
  }
  next();
}

module.exports = { requireAuth, requireRole, requireOwnBranch };
