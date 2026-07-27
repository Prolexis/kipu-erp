const express = require("express");
const prisma = require("../prisma");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/branches", async (req, res) => {
  const branches = await prisma.branch.findMany({ orderBy: { id: "asc" } });
  res.json(branches);
});

router.post("/branches", requireRole("ADMIN"), async (req, res) => {
  const { name, address } = req.body;
  const branch = await prisma.branch.create({ data: { name, address } });
  res.status(201).json(branch);
});

router.get("/categories", async (req, res) => {
  const categories = await prisma.category.findMany({ orderBy: { id: "asc" } });
  res.json(categories);
});

router.post("/categories", requireRole("ADMIN"), async (req, res) => {
  const { name } = req.body;
  const category = await prisma.category.create({ data: { name } });
  res.status(201).json(category);
});

router.get("/audit-log", requireRole("ADMIN"), async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    include: { user: true },
    orderBy: { id: "desc" },
    take: 100,
  });
  res.json(logs);
});

module.exports = router;
