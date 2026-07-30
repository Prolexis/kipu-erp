/**
 * Generador de comprobantes electrónicos UBL 2.1 para SUNAT (Perú).
 *
 * Referencias:
 *  - "Especificaciones técnicas del formato digital de los comprobantes de pago" — SUNAT
 *  - UBL 2.1: https://docs.oasis-open.org/ubl/UBL-2.1.html
 *  - Catálogos SUNAT: Catálogo 01 (tipo doc), 06 (tipo doc identidad),
 *                     07 (afectación IGV), 16 (tipo precio)
 *
 * Tipos de comprobante soportados:
 *  - Boleta de Venta (03): para consumidor final, serie B001
 *  - Factura Electrónica (01): para empresas con RUC, serie F001
 *
 * Supuestos de precios:
 *  Los precios en el sistema se almacenan con IGV incluido (18%).
 *  Se calculan los montos base dividiendo por 1.18.
 *
 * Firma digital:
 *  La firma (cac:Signature / ds:Signature) se incluye como estructura
 *  placeholder. En producción se firma con el certificado SOL de la empresa
 *  usando el OSE/PSE contratado (ej: Efact, Nubefact, Digiflow).
 */

const { create } = require("xmlbuilder2");
const { numeroALetras } = require("./numeroALetras");

const IGV_RATE = 0.18;

/** Tipos de documento (Catálogo 01 SUNAT) */
const TIPO_COMPROBANTE = {
  boleta: { code: "03", seriePrefix: "B", profileId: "0101" },
  factura: { code: "01", seriePrefix: "F", profileId: "0101" },
};

/** Tipos de documento de identidad (Catálogo 06 SUNAT) */
const TIPO_DOC_IDENTIDAD = {
  DNI: "1",
  RUC: "6",
  CE: "4",
  PASAPORTE: "7",
};

/**
 * Formatea un número con exactamente N decimales para XML.
 * @param {number} n
 * @param {number} decimals
 */
function fmt(n, decimals = 2) {
  return Number(n).toFixed(decimals);
}

/**
 * Genera el XML UBL 2.1 de un comprobante electrónico SUNAT.
 *
 * @param {Object} params
 * @param {Object} params.sale            - Sale de Prisma (include items.product, branch, user)
 * @param {string} params.tipo            - "boleta" | "factura"
 * @param {Object} params.emisor          - Datos del emisor (tenant)
 * @param {Object} [params.receptor]      - Datos del receptor (para facturas)
 * @param {number} params.correlativo     - Número correlativo (ej: 1 → "00000001")
 * @returns {string} XML string válido UBL 2.1
 */
function generarComprobante({ sale, tipo = "boleta", emisor, receptor, correlativo = 1 }) {
  const tipoDoc = TIPO_COMPROBANTE[tipo] || TIPO_COMPROBANTE.boleta;

  // ── Cálculo de totales ────────────────────────────────────────────────────
  const totalConIGV = Number(sale.total);                              // total almacenado (con IGV)
  const totalSinIGV = totalConIGV / (1 + IGV_RATE);                  // base imponible (ex IGV)
  const totalIGV    = totalConIGV - totalSinIGV;                      // IGV total

  // ── Identificadores ───────────────────────────────────────────────────────
  const serie      = `${tipoDoc.seriePrefix}001`;
  const correlativoStr = String(correlativo).padStart(8, "0");
  const documentId = `${serie}-${correlativoStr}`;

  const issueDate  = sale.createdAt
    ? new Date(sale.createdAt).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const issueTime  = sale.createdAt
    ? new Date(sale.createdAt).toISOString().slice(11, 19)
    : new Date().toISOString().slice(11, 19);

  // ── Emisor defaults ────────────────────────────────────────────────────────
  const em = {
    ruc: emisor?.ruc || "20000000000",
    razonSocial: emisor?.razonSocial || emisor?.name || "EMPRESA KIPU ERP S.A.C.",
    direccion: emisor?.direccion || "AV. PRINCIPAL 123, LIMA",
  };

  // ── Receptor defaults ──────────────────────────────────────────────────────
  const rec = {
    tipoDoc: tipo === "factura" ? TIPO_DOC_IDENTIDAD.RUC : TIPO_DOC_IDENTIDAD.DNI,
    numDoc: receptor?.numDoc || (tipo === "factura" ? "20000000001" : "00000000"),
    razonSocial: receptor?.razonSocial || (tipo === "factura" ? "CLIENTE EMPRESA S.A.C." : "CONSUMIDOR FINAL"),
    direccion: receptor?.direccion || "",
  };

  // ── Monto en letras ───────────────────────────────────────────────────────
  const montoEnLetras = numeroALetras(totalConIGV);

  // ── Construir XML con xmlbuilder2 ─────────────────────────────────────────
  const root = create({ version: "1.0", encoding: "UTF-8" }).ele("Invoice", {
    xmlns:      "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
    "xmlns:cac":"urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
    "xmlns:cbc":"urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
    "xmlns:ds": "http://www.w3.org/2000/09/xmldsig#",
    "xmlns:ext":"urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
    "xmlns:sac":"urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1",
    "xmlns:xsi":"http://www.w3.org/2001/XMLSchema-instance",
  });

  // ── ext:UBLExtensions ─────────────────────────────────────────────────────
  const ublExt = root.ele("ext:UBLExtensions");

  // Extension 1: Firma digital (placeholder para sandbox)
  ublExt.ele("ext:UBLExtension")
    .ele("ext:ExtensionContent")
      .ele("ds:Signature", { Id: "SignatureKG" })
      .up()
    .up()
  .up();

  // Extension 2: Información adicional SUNAT
  const sac = ublExt.ele("ext:UBLExtension")
    .ele("ext:ExtensionContent")
      .ele("sac:AdditionalInformation");

  // Monto gravado (código 1001 = operaciones gravadas con IGV)
  sac.ele("sac:AdditionalMonetaryTotal")
    .ele("cbc:ID").txt("1001").up()
    .ele("cbc:PayableAmount", { currencyID: "PEN" }).txt(fmt(totalSinIGV)).up()
  .up();

  // Monto gratuito (0 en este caso, pero obligatorio)
  sac.ele("sac:AdditionalMonetaryTotal")
    .ele("cbc:ID").txt("1002").up()
    .ele("cbc:PayableAmount", { currencyID: "PEN" }).txt("0.00").up()
  .up();

  // Monto en letras (obligatorio para SUNAT)
  sac.ele("sac:AdditionalProperty")
    .ele("cbc:ID").txt("1000").up()
    .ele("cbc:Value").dat(montoEnLetras).up()
  .up();

  // ── Datos del documento ───────────────────────────────────────────────────
  root.ele("cbc:UBLVersionID").txt("2.1").up();
  root.ele("cbc:CustomizationID").txt("2.0").up();
  root.ele("cbc:ProfileID", {
    schemeAgencyName: "PE:SUNAT",
    schemeName: "Tipo de Operacion",
  }).txt(tipoDoc.profileId).up();

  root.ele("cbc:ID").txt(documentId).up();
  root.ele("cbc:IssueDate").txt(issueDate).up();
  root.ele("cbc:IssueTime").txt(issueTime).up();

  root.ele("cbc:InvoiceTypeCode", {
    listAgencyName: "PE:SUNAT",
    listID: "0101",
    listName: "Tipo de Documento",
    listURI: "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo01",
  }).txt(tipoDoc.code).up();

  root.ele("cbc:Note", { languageLocaleID: "1000" }).dat(montoEnLetras).up();
  root.ele("cbc:DocumentCurrencyCode").txt("PEN").up();

  // ── cac:Signature (referencia a la firma) ─────────────────────────────────
  root.ele("cac:Signature")
    .ele("cbc:ID").txt("SignatureKG").up()
    .ele("cac:SignatoryParty")
      .ele("cac:PartyIdentification")
        .ele("cbc:ID").txt(em.ruc).up()
      .up()
      .ele("cac:PartyName")
        .ele("cbc:Name").dat(em.razonSocial).up()
      .up()
    .up()
    .ele("cac:DigitalSignatureAttachment")
      .ele("cac:ExternalReference")
        .ele("cbc:URI").txt("#SignatureKG").up()
      .up()
    .up()
  .up();

  // ── Emisor (AccountingSupplierParty) ──────────────────────────────────────
  root.ele("cac:AccountingSupplierParty")
    .ele("cac:Party")
      .ele("cac:PartyIdentification")
        .ele("cbc:ID", {
          schemeAgencyName: "PE:SUNAT",
          schemeID: "6",
          schemeName: "Documento de Identidad",
          schemeURI: "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo06",
        }).txt(em.ruc).up()
      .up()
      .ele("cac:PartyName")
        .ele("cbc:Name").dat(em.razonSocial).up()
      .up()
      .ele("cac:PartyTaxScheme")
        .ele("cbc:RegistrationName").dat(em.razonSocial).up()
        .ele("cac:TaxScheme")
          .ele("cbc:ID").txt("RUC").up()
        .up()
      .up()
      .ele("cac:PartyLegalEntity")
        .ele("cbc:RegistrationName").dat(em.razonSocial).up()
        .ele("cac:RegistrationAddress")
          .ele("cbc:AddressLine")
            .ele("cbc:Line").dat(em.direccion).up()
          .up()
        .up()
      .up()
    .up()
  .up();

  // ── Receptor (AccountingCustomerParty) ────────────────────────────────────
  const customerParty = root.ele("cac:AccountingCustomerParty")
    .ele("cac:Party")
      .ele("cac:PartyIdentification")
        .ele("cbc:ID", {
          schemeAgencyName: "PE:SUNAT",
          schemeID: rec.tipoDoc,
          schemeName: "Documento de Identidad",
          schemeURI: "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo06",
        }).txt(rec.numDoc).up()
      .up()
      .ele("cac:PartyLegalEntity")
        .ele("cbc:RegistrationName").dat(rec.razonSocial).up()
      .up();

  if (rec.direccion) {
    customerParty
      .ele("cac:PostalAddress")
        .ele("cbc:AddressLine")
          .ele("cbc:Line").dat(rec.direccion).up()
        .up()
      .up();
  }
  customerParty.up().up(); // close Party, AccountingCustomerParty

  // ── TaxTotal (totales de impuesto) ────────────────────────────────────────
  root.ele("cac:TaxTotal")
    .ele("cbc:TaxAmount", { currencyID: "PEN" }).txt(fmt(totalIGV)).up()
    .ele("cac:TaxSubtotal")
      .ele("cbc:TaxableAmount", { currencyID: "PEN" }).txt(fmt(totalSinIGV)).up()
      .ele("cbc:TaxAmount", { currencyID: "PEN" }).txt(fmt(totalIGV)).up()
      .ele("cac:TaxCategory")
        .ele("cbc:ID", {
          schemeAgencyName: "United Nations Economic Commission for Europe",
          schemeID: "UN/ECE 5305",
          schemeName: "Tax Category Identifier",
        }).txt("S").up()
        .ele("cbc:Percent").txt("18.00").up()
        .ele("cbc:TaxExemptionReasonCode", {
          listAgencyName: "PE:SUNAT",
          listName: "Afectacion del IGV",
          listURI: "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo07",
        }).txt("10").up()
        .ele("cac:TaxScheme")
          .ele("cbc:ID").txt("1000").up()
          .ele("cbc:Name").txt("IGV").up()
          .ele("cbc:TaxTypeCode").txt("VAT").up()
        .up()
      .up()
    .up()
  .up();

  // ── LegalMonetaryTotal ────────────────────────────────────────────────────
  root.ele("cac:LegalMonetaryTotal")
    .ele("cbc:LineExtensionAmount", { currencyID: "PEN" }).txt(fmt(totalSinIGV)).up()
    .ele("cbc:TaxExclusiveAmount",  { currencyID: "PEN" }).txt(fmt(totalSinIGV)).up()
    .ele("cbc:TaxInclusiveAmount",  { currencyID: "PEN" }).txt(fmt(totalConIGV)).up()
    .ele("cbc:PayableAmount",       { currencyID: "PEN" }).txt(fmt(totalConIGV)).up()
  .up();

  // ── InvoiceLines (ítems de venta) ─────────────────────────────────────────
  const items = sale.items || [];
  items.forEach((item, idx) => {
    const qty          = item.quantity;
    const unitPriceInc = Number(item.unitPrice);              // precio con IGV (almacenado)
    const unitPriceEx  = unitPriceInc / (1 + IGV_RATE);      // precio sin IGV
    const lineTotal    = unitPriceEx * qty;                   // subtotal sin IGV
    const lineIGV      = lineTotal * IGV_RATE;                // IGV del ítem
    const productName  = item.product?.name ?? `Producto ${item.productId}`;
    const productSku   = item.product?.sku ?? `SKU-${item.productId}`;

    root.ele("cac:InvoiceLine")
      .ele("cbc:ID").txt(String(idx + 1)).up()
      .ele("cbc:InvoicedQuantity", {
        unitCode: "NIU",
        unitCodeListAgencyName: "United Nations Economic Commission for Europe",
        unitCodeListID: "UN/ECE rec 20",
      }).txt(String(qty)).up()
      .ele("cbc:LineExtensionAmount", { currencyID: "PEN" }).txt(fmt(lineTotal)).up()

      // Precio con IGV incluido (precio de lista, Catálogo 16 código 01)
      .ele("cac:PricingReference")
        .ele("cac:AlternativeConditionPrice")
          .ele("cbc:PriceAmount", { currencyID: "PEN" }).txt(fmt(unitPriceInc)).up()
          .ele("cbc:PriceTypeCode", {
            listAgencyName: "PE:SUNAT",
            listName: "Tipo de Precio",
            listURI: "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo16",
          }).txt("01").up()
        .up()
      .up()

      // IGV del ítem
      .ele("cac:TaxTotal")
        .ele("cbc:TaxAmount", { currencyID: "PEN" }).txt(fmt(lineIGV)).up()
        .ele("cac:TaxSubtotal")
          .ele("cbc:TaxableAmount", { currencyID: "PEN" }).txt(fmt(lineTotal)).up()
          .ele("cbc:TaxAmount",     { currencyID: "PEN" }).txt(fmt(lineIGV)).up()
          .ele("cac:TaxCategory")
            .ele("cbc:ID", {
              schemeAgencyName: "United Nations Economic Commission for Europe",
              schemeID: "UN/ECE 5305",
              schemeName: "Tax Category Identifier",
            }).txt("S").up()
            .ele("cbc:Percent").txt("18.00").up()
            .ele("cbc:TaxExemptionReasonCode", {
              listAgencyName: "PE:SUNAT",
              listName: "Afectacion del IGV",
              listURI: "urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo07",
            }).txt("10").up()
            .ele("cac:TaxScheme")
              .ele("cbc:ID").txt("1000").up()
              .ele("cbc:Name").txt("IGV").up()
              .ele("cbc:TaxTypeCode").txt("VAT").up()
            .up()
          .up()
        .up()
      .up()

      // Descripción del ítem
      .ele("cac:Item")
        .ele("cbc:Description").dat(productName).up()
        .ele("cac:SellersItemIdentification")
          .ele("cbc:ID").txt(productSku).up()
        .up()
      .up()

      // Precio unitario sin IGV
      .ele("cac:Price")
        .ele("cbc:PriceAmount", { currencyID: "PEN" }).txt(fmt(unitPriceEx)).up()
        .ele("cbc:BaseQuantity", { unitCode: "NIU" }).txt("1").up()
      .up()

    .up(); // close InvoiceLine
  });

  return root.end({ prettyPrint: true });
}

/**
 * Valida que el XML generado contiene todos los nodos obligatorios SUNAT.
 * Devuelve { valid: boolean, errors: string[] }.
 *
 * @param {string} xmlString
 */
function validarEstructura(xmlString) {
  const camposObligatorios = [
    "UBLVersionID",
    "CustomizationID",
    "ID",
    "IssueDate",
    "IssueTime",
    "InvoiceTypeCode",
    "DocumentCurrencyCode",
    "Note",
    "AccountingSupplierParty",
    "AccountingCustomerParty",
    "TaxTotal",
    "LegalMonetaryTotal",
    "InvoiceLine",
    "UBLExtensions",
  ];

  const errores = [];
  for (const campo of camposObligatorios) {
    if (!xmlString.includes(campo)) {
      errores.push(`Falta nodo obligatorio: ${campo}`);
    }
  }

  // Verificar namespaces UBL 2.1
  if (!xmlString.includes("urn:oasis:names:specification:ubl:schema:xsd:Invoice-2")) {
    errores.push("Falta namespace principal UBL Invoice-2");
  }
  if (!xmlString.includes("urn:sunat:names:specification:ubl:peru:schema:xsd:SunatAggregateComponents-1")) {
    errores.push("Falta namespace SUNAT (sac)");
  }

  // Verificar IGV
  if (!xmlString.includes("1000")) {
    errores.push("Falta código de tributo IGV (1000)");
  }

  return {
    valid: errores.length === 0,
    errores,
    nodos: camposObligatorios.filter(c => xmlString.includes(c)).length,
    total: camposObligatorios.length,
  };
}

module.exports = { generarComprobante, validarEstructura };
