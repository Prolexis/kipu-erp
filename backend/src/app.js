/**
 * Express Application Setup — Kipu ERP
 * Exporta la instancia de app para su uso en servidor y en tests de integración con Supertest.
 */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./swagger");

const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const salesRoutes = require("./routes/sales");
const dashboardRoutes = require("./routes/dashboard");
const metaRoutes = require("./routes/meta");
const comprobantesRoutes = require("./routes/comprobantes");

const app = express();

// ── Middlewares ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Swagger UI ────────────────────────────────────────────────────────────────
app.use(
  "/api/docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customCss: `.swagger-ui .topbar { background: #12172B; }`,
    customSiteTitle: "Kipu ERP — API Docs",
    swaggerOptions: { persistAuthorization: true, tryItOutEnabled: true },
  })
);

app.get("/api/docs.json", (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.send(swaggerSpec);
});

// ── Health Check ──────────────────────────────────────────────────────────────
app.get("/health", (req, res) => res.json({ status: "ok", service: "kipu-erp-backend" }));

// ── Rutas API ─────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/comprobantes", comprobantesRoutes);
app.use("/api", metaRoutes);

// ── Manejo Centralizado de Errores ───────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error("[ErrorHandler]", err.stack || err.message || err);
  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    error: err.message || "Error interno del servidor",
    ...(process.env.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
});

module.exports = app;
