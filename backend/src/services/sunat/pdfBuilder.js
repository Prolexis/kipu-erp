/**
 * Generador de PDF para comprobantes electrónicos SUNAT (Boleta y Factura).
 * Usa PDFKit para producir documentos A4 limpios y bien formateados
 * compatibles con el estándar de representación impresa de SUNAT Perú.
 */

const PDFDocument = require("pdfkit");
const { numeroALetras } = require("./numeroALetras");

const IGV_RATE = 0.18;

/**
 * Genera un PDF de comprobante electrónico y lo escribe directamente al res (Stream) de Express.
 *
 * @param {Object} params
 * @param {Object} params.sale        - Sale model with items, product, branch, user
 * @param {string} params.tipo        - "boleta" | "factura"
 * @param {Object} params.emisor      - { ruc, razonSocial, direccion }
 * @param {Object} [params.receptor]  - { numDoc, razonSocial, direccion }
 * @param {number} params.correlativo - Number
 * @param {Stream} res                - Express res object
 */
function generarPdfComprobante({ sale, tipo = "boleta", emisor, receptor, correlativo = 1 }, res) {
  const isFactura = tipo === "factura";
  const serie = isFactura ? "F001" : "B001";
  const documentId = `${serie}-${String(correlativo).padStart(8, "0")}`;
  const tituloDoc = isFactura ? "FACTURA ELECTRÓNICA" : "BOLETA DE VENTA ELECTRÓNICA";

  const totalConIGV = Number(sale.total);
  const totalSinIGV = totalConIGV / (1 + IGV_RATE);
  const totalIGV = totalConIGV - totalSinIGV;
  const montoEnLetras = numeroALetras(totalConIGV);

  const em = {
    ruc: emisor?.ruc || "20000000000",
    razonSocial: emisor?.razonSocial || emisor?.name || "EMPRESA KIPU ERP S.A.C.",
    direccion: emisor?.direccion || sale.branch?.address || "AV. PRINCIPAL 123, LIMA - PERÚ",
  };

  const rec = {
    tipoDocLabel: isFactura ? "RUC" : "DNI",
    numDoc: receptor?.numDoc || (isFactura ? "20000000001" : "00000000"),
    razonSocial: receptor?.razonSocial || (isFactura ? "CLIENTE EMPRESA S.A.C." : "CONSUMIDOR FINAL"),
    direccion: receptor?.direccion || "LIMA, PERÚ",
  };

  const issueDate = sale.createdAt
    ? new Date(sale.createdAt).toLocaleDateString("es-PE", { year: "numeric", month: "2-digit", day: "2-digit" })
    : new Date().toLocaleDateString("es-PE");

  const doc = new PDFDocument({ size: "A4", margin: 40 });

  // Stream directly to HTTP response
  doc.pipe(res);

  // Colors
  const primaryColor = "#12172B";
  const goldColor = "#C9A227";
  const darkGray = "#333333";
  const lightBg = "#F8F9FA";

  // ── 1. HEADER (Emisor info left, Comprobante Box right) ─────────────────────
  // Left: Emisor Info
  doc.fillColor(goldColor).fontSize(24).font("Helvetica-Bold").text("kipu erp", 40, 40);
  doc.fillColor(primaryColor).fontSize(12).font("Helvetica-Bold").text(em.razonSocial, 40, 70);
  doc.fillColor(darkGray).fontSize(9).font("Helvetica").text(`RUC: ${em.ruc}`, 40, 85);
  doc.text(`Sucursal: ${sale.branch?.name || "Principal"}`, 40, 98);
  doc.text(`Dirección: ${em.direccion}`, 40, 111);

  // Right: RUC & Document Box
  doc.rect(370, 35, 185, 90).lineWidth(1.5).strokeColor(goldColor).stroke();
  doc.fillColor(primaryColor).fontSize(11).font("Helvetica-Bold").text(`R.U.C. N° ${em.ruc}`, 370, 50, { width: 185, align: "center" });
  doc.fillColor(goldColor).fontSize(12).font("Helvetica-Bold").text(tituloDoc, 370, 70, { width: 185, align: "center" });
  doc.fillColor(primaryColor).fontSize(13).font("Helvetica-Bold").text(documentId, 370, 95, { width: 185, align: "center" });

  doc.lineWidth(0.5).strokeColor("#CCCCCC").moveTo(40, 140).lineTo(555, 140).stroke();

  // ── 2. DATOS DEL CLIENTE / FECHA ──────────────────────────────────────────
  doc.rect(40, 150, 515, 55).fillAndStroke(lightBg, "#EEEEEE");

  doc.fillColor(darkGray).fontSize(9).font("Helvetica-Bold").text("Señor(es):", 50, 158);
  doc.font("Helvetica").text(rec.razonSocial, 110, 158);

  doc.font("Helvetica-Bold").text(`${rec.tipoDocLabel}:`, 50, 172);
  doc.font("Helvetica").text(rec.numDoc, 110, 172);

  doc.font("Helvetica-Bold").text("Fecha de Emisión:", 350, 158);
  doc.font("Helvetica").text(issueDate, 440, 158);

  doc.font("Helvetica-Bold").text("Moneda:", 350, 172);
  doc.font("Helvetica").text("SOLES (PEN)", 440, 172);

  // ── 3. TABLA DE PRODUCTOS ──────────────────────────────────────────────────
  const tableTop = 220;
  doc.rect(40, tableTop, 515, 20).fill(primaryColor);
  doc.fillColor("#FFFFFF").fontSize(9).font("Helvetica-Bold");
  doc.text("CANT.", 45, tableTop + 5, { width: 40, align: "center" });
  doc.text("CÓDIGO", 90, tableTop + 5, { width: 70, align: "left" });
  doc.text("DESCRIPCIÓN", 165, tableTop + 5, { width: 220, align: "left" });
  doc.text("P. UNIT", 390, tableTop + 5, { width: 70, align: "right" });
  doc.text("TOTAL", 470, tableTop + 5, { width: 75, align: "right" });

  let y = tableTop + 25;
  const items = sale.items || [];

  items.forEach((item, index) => {
    const productName = item.product?.name || `Producto #${item.productId}`;
    const productSku = item.product?.sku || `SKU-${item.productId}`;
    const unitPrice = Number(item.unitPrice);
    const lineTotal = unitPrice * item.quantity;

    if (index % 2 === 1) {
      doc.rect(40, y - 3, 515, 18).fill("#FAFAFA");
    }

    doc.fillColor(darkGray).fontSize(9).font("Helvetica");
    doc.text(String(item.quantity), 45, y, { width: 40, align: "center" });
    doc.text(productSku, 90, y, { width: 70, align: "left" });
    doc.text(productName, 165, y, { width: 220, align: "left" });
    doc.text(`S/ ${unitPrice.toFixed(2)}`, 390, y, { width: 70, align: "right" });
    doc.text(`S/ ${lineTotal.toFixed(2)}`, 470, y, { width: 75, align: "right" });

    y += 20;
  });

  doc.lineWidth(0.5).strokeColor("#CCCCCC").moveTo(40, y + 5).lineTo(555, y + 5).stroke();
  y += 15;

  // ── 4. RESUMEN DE TOTALES Y MONTO EN LETRAS ───────────────────────────────
  // Monto en letras (Left)
  doc.rect(40, y, 320, 45).fillAndStroke(lightBg, "#EEEEEE");
  doc.fillColor(darkGray).fontSize(8).font("Helvetica-Bold").text("SON:", 45, y + 6);
  doc.font("Helvetica").fontSize(8).text(montoEnLetras, 70, y + 6, { width: 280 });

  // Totales Box (Right)
  doc.fillColor(darkGray).fontSize(9).font("Helvetica-Bold").text("Op. Gravada:", 370, y);
  doc.font("Helvetica").text(`S/ ${totalSinIGV.toFixed(2)}`, 470, y, { width: 75, align: "right" });

  doc.font("Helvetica-Bold").text("IGV (18%):", 370, y + 15);
  doc.font("Helvetica").text(`S/ ${totalIGV.toFixed(2)}`, 470, y + 15, { width: 75, align: "right" });

  doc.rect(370, y + 30, 185, 22).fill(goldColor);
  doc.fillColor(primaryColor).fontSize(10).font("Helvetica-Bold").text("TOTAL A PAGAR:", 375, y + 36);
  doc.text(`S/ ${totalConIGV.toFixed(2)}`, 470, y + 36, { width: 75, align: "right" });

  // ── 5. PIE DE PÁGINA SUNAT ────────────────────────────────────────────────
  const footerY = 720;
  doc.lineWidth(0.5).strokeColor("#CCCCCC").moveTo(40, footerY).lineTo(555, footerY).stroke();

  // QR Code representation Box
  doc.rect(40, footerY + 10, 50, 50).lineWidth(1).strokeColor("#888888").stroke();
  doc.fillColor("#666666").fontSize(6).font("Helvetica").text("CÓDIGO QR SUNAT", 43, footerY + 30, { width: 44, align: "center" });

  doc.fillColor(darkGray).fontSize(8).font("Helvetica-Bold").text("Representación Impresa del Comprobante de Pago Electrónico", 100, footerY + 15);
  doc.font("Helvetica").fontSize(7).fillColor("#666666").text("Consulte su comprobante en nuestro portal web usando su RUC/DNI y el número correlativo.", 100, footerY + 28);
  doc.text(`Hash Hash: ${Buffer.from(documentId + totalConIGV).toString("hex").slice(0, 28).toUpperCase()}`, 100, footerY + 40);

  doc.fillColor(goldColor).fontSize(8).font("Helvetica-Bold").text("Kipu ERP — Sistema ERP Multi-Tenant para Pymes Peruanas", 40, 780, { width: 515, align: "center" });

  doc.end();
}

module.exports = { generarPdfComprobante };
