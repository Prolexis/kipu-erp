/**
 * Rutas de comprobantes electrónicos SUNAT — Fase 5
 *
 * GET  /api/comprobantes/:saleId          → Genera y devuelve XML UBL 2.1
 * GET  /api/comprobantes/:saleId/validate → Valida estructura del XML generado
 */

const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { tenantScope } = require("../middleware/tenantScope");
const { generarComprobante, validarEstructura } = require("../services/sunat/xmlBuilder");
const { generarPdfComprobante } = require("../services/sunat/pdfBuilder");

const router = express.Router();
router.use(requireAuth, tenantScope);

/**
 * @openapi
 * /api/comprobantes/{saleId}:
 *   get:
 *     summary: Genera el XML UBL 2.1 de un comprobante electrónico SUNAT
 *     description: |
 *       Genera un comprobante electrónico (Boleta o Factura) en formato UBL 2.1
 *       válido según el estándar SUNAT Perú. El XML incluye:
 *       - Namespaces oficiales UBL 2.1 y SUNAT SAC
 *       - Cálculo automático de IGV (18%)
 *       - Monto en letras (ej: "DOSCIENTOS TREINTA Y SEIS SOLES CON 00/100")
 *       - Estructura de firma digital (placeholder para sandbox)
 *       - Ítems con precio con y sin IGV (Catálogo 16)
 *     tags: [Comprobantes SUNAT]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: saleId
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID de la venta a comprobantear
 *       - in: query
 *         name: tipo
 *         schema:
 *           type: string
 *           enum: [boleta, factura]
 *           default: boleta
 *         description: Tipo de comprobante. Boleta para B2C, Factura para B2B
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [xml, json]
 *           default: xml
 *         description: Formato de respuesta
 *     responses:
 *       200:
 *         description: XML UBL 2.1 del comprobante
 *         content:
 *           application/xml:
 *             schema:
 *               type: string
 *               example: '<?xml version="1.0" encoding="UTF-8"?><Invoice xmlns=...>'
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 documentId:
 *                   type: string
 *                   example: "B001-00000001"
 *                 tipo:
 *                   type: string
 *                   example: "boleta"
 *                 xml:
 *                   type: string
 *                 totalConIGV:
 *                   type: number
 *                 totalSinIGV:
 *                   type: number
 *                 igv:
 *                   type: number
 *       404:
 *         description: Venta no encontrada
 *       403:
 *         description: La venta no pertenece al tenant del usuario
 */
router.get("/:saleId", async (req, res) => {
  const saleId = Number(req.params.saleId);
  const tipo   = req.query.tipo === "factura" ? "factura" : "boleta";
  const format = req.query.format === "json" ? "json" : "xml";

  const sale = await req.prisma.sale.findFirst({
    where: { id: saleId },
    include: {
      items: { include: { product: true } },
      branch: true,
      user: true,
    },
  });

  if (!sale) {
    return res.status(404).json({ error: `Venta #${saleId} no encontrada en tu empresa` });
  }

  // Datos del emisor basados en el tenant del usuario autenticado
  const emisor = {
    ruc: "20000000000",                         // En producción: RUC real del tenant
    razonSocial: req.user.tenantName || "EMPRESA KIPU ERP S.A.C.",
    direccion: sale.branch?.address || "Lima, Perú",
  };

  const xmlString = generarComprobante({
    sale,
    tipo,
    emisor,
    correlativo: sale.id,
  });

  if (format === "json") {
    const totalConIGV = Number(sale.total);
    const totalSinIGV = totalConIGV / 1.18;
    const igv         = totalConIGV - totalSinIGV;
    const serie       = tipo === "factura" ? "F001" : "B001";
    const documentId  = `${serie}-${String(sale.id).padStart(8, "0")}`;

    return res.json({
      documentId,
      tipo,
      saleId: sale.id,
      issueDate: sale.createdAt,
      totalConIGV: +totalConIGV.toFixed(2),
      totalSinIGV: +totalSinIGV.toFixed(2),
      igv: +igv.toFixed(2),
      emisor: emisor.razonSocial,
      items: sale.items.length,
      xml: xmlString,
    });
  }

  res.set({
    "Content-Type": "application/xml; charset=utf-8",
    "Content-Disposition": `attachment; filename="comprobante-${saleId}-${tipo}.xml"`,
  });
  res.send(xmlString);
});

/**
 * @openapi
 * /api/comprobantes/{saleId}/validate:
 *   get:
 *     summary: Valida la estructura UBL 2.1 del comprobante generado
 *     description: |
 *       Genera el comprobante de la venta y verifica que contiene todos los
 *       nodos obligatorios según el estándar SUNAT UBL 2.1, incluyendo
 *       verificación de namespaces oficiales y código de tributo IGV.
 *     tags: [Comprobantes SUNAT]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: saleId
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: tipo
 *         schema:
 *           type: string
 *           enum: [boleta, factura]
 *           default: boleta
 *     responses:
 *       200:
 *         description: Resultado de la validación estructural
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 valid:
 *                   type: boolean
 *                 nodos:
 *                   type: integer
 *                   description: Nodos obligatorios presentes
 *                 total:
 *                   type: integer
 *                   description: Total de nodos obligatorios verificados
 *                 errores:
 *                   type: array
 *                   items:
 *                     type: string
 */
router.get("/:saleId/validate", async (req, res) => {
  const saleId = Number(req.params.saleId);
  const tipo   = req.query.tipo === "factura" ? "factura" : "boleta";

  const sale = await req.prisma.sale.findFirst({
    where: { id: saleId },
    include: { items: { include: { product: true } }, branch: true, user: true },
  });

  if (!sale) {
    return res.status(404).json({ error: `Venta #${saleId} no encontrada` });
  }

  const emisor = {
    ruc: "20000000000",
    razonSocial: req.user.tenantName || "EMPRESA KIPU ERP S.A.C.",
    direccion: sale.branch?.address || "Lima, Perú",
  };

  const xmlString = generarComprobante({ sale, tipo, emisor, correlativo: sale.id });
  const resultado  = validarEstructura(xmlString);

  res.json({
    ...resultado,
    saleId,
    tipo,
    documentId: `${tipo === "factura" ? "F" : "B"}001-${String(sale.id).padStart(8, "0")}`,
    message: resultado.valid
      ? `✅ XML válido — ${resultado.nodos}/${resultado.total} nodos obligatorios presentes`
      : `❌ XML inválido — ${resultado.errores.length} errores encontrados`,
  });
});

/**
 * @openapi
 * /api/comprobantes/{saleId}/pdf:
 *   get:
 *     summary: Genera la representación impresa (PDF) de un comprobante electrónico SUNAT
 *     description: |
 *       Genera un PDF listo para imprimir o descargar con el formato oficial de SUNAT Perú (Boleta o Factura).
 *       Incluye RUC, razón social, dirección, detalle de productos, base imponible, IGV (18%),
 *       monto en letras y pie de página de representación impresa con resumen hash.
 *     tags: [Comprobantes SUNAT]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: saleId
 *         required: true
 *         schema:
 *           type: integer
 *       - in: query
 *         name: tipo
 *         schema:
 *           type: string
 *           enum: [boleta, factura]
 *           default: boleta
 *     responses:
 *       200:
 *         description: Documento PDF del comprobante
 *         content:
 *           application/pdf:
 *             schema:
 *               type: string
 *               format: binary
 *       404:
 *         description: Venta no encontrada
 */
router.get("/:saleId/pdf", async (req, res) => {
  const saleId = Number(req.params.saleId);
  const tipo   = req.query.tipo === "factura" ? "factura" : "boleta";

  const sale = await req.prisma.sale.findFirst({
    where: { id: saleId },
    include: { items: { include: { product: true } }, branch: true, user: true },
  });

  if (!sale) {
    return res.status(404).json({ error: `Venta #${saleId} no encontrada en tu empresa` });
  }

  const emisor = {
    ruc: "20000000000",
    razonSocial: req.user.tenantName || "EMPRESA KIPU ERP S.A.C.",
    direccion: sale.branch?.address || "Lima, Perú",
  };

  const filename = `comprobante-${saleId}-${tipo}.pdf`;

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);

  generarPdfComprobante({ sale, tipo, emisor, correlativo: sale.id }, res);
});

module.exports = router;

