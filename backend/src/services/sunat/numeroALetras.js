/**
 * Convierte un monto numérico a su representación en letras según el
 * formato requerido por SUNAT para el campo <cbc:Note> del comprobante.
 *
 * Ejemplo:
 *   numeroALetras(236.50) → "DOSCIENTOS TREINTA Y SEIS SOLES CON 50/100"
 *   numeroALetras(1001.00) → "MIL UN SOLES CON 00/100"
 */

const UNIDADES = [
  "", "UN", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE",
  "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS",
  "DIECISIETE", "DIECIOCHO", "DIECINUEVE",
];

const DECENAS = [
  "", "", "VEINTE", "TREINTA", "CUARENTA", "CINCUENTA",
  "SESENTA", "SETENTA", "OCHENTA", "NOVENTA",
];

const CENTENAS = [
  "", "CIEN", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS",
  "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS",
];

function convertirCentenas(n) {
  if (n === 0) return "";
  if (n === 100) return "CIEN";

  let resultado = "";
  const c = Math.floor(n / 100);
  const resto = n % 100;

  if (c > 0) resultado += CENTENAS[c];
  if (resto === 0) return resultado;
  if (resultado) resultado += " ";

  if (resto < 20) {
    resultado += UNIDADES[resto];
  } else {
    const d = Math.floor(resto / 10);
    const u = resto % 10;
    if (resto === 20) {
      resultado += "VEINTE";
    } else if (resto < 30) {
      resultado += "VEINTI" + UNIDADES[u];
    } else {
      resultado += DECENAS[d];
      if (u > 0) resultado += " Y " + UNIDADES[u];
    }
  }

  return resultado;
}

function convertirMiles(n) {
  if (n === 0) return "";

  const miles = Math.floor(n / 1000);
  const resto = n % 1000;

  let resultado = "";

  if (miles === 1) {
    resultado = "MIL";
  } else if (miles > 1) {
    resultado = convertirCentenas(miles) + " MIL";
  }

  if (resto > 0) {
    resultado += (resultado ? " " : "") + convertirCentenas(resto);
  }

  return resultado;
}

function convertirMillones(n) {
  if (n === 0) return "CERO";

  const millones = Math.floor(n / 1000000);
  const resto = n % 1000000;

  let resultado = "";

  if (millones === 1) {
    resultado = "UN MILLÓN";
  } else if (millones > 1) {
    resultado = convertirCentenas(millones) + " MILLONES";
  }

  const restoStr = convertirMiles(resto);
  if (restoStr) resultado += (resultado ? " " : "") + restoStr;

  return resultado || "CERO";
}

/**
 * @param {number} monto - Monto en soles (ej: 236.50)
 * @returns {string} Monto en letras para SUNAT (ej: "DOSCIENTOS TREINTA Y SEIS SOLES CON 50/100")
 */
function numeroALetras(monto) {
  if (isNaN(monto) || monto < 0) return "CERO SOLES CON 00/100";

  const entero = Math.floor(monto);
  const decimal = Math.round((monto - entero) * 100);

  const parteEntera = convertirMillones(entero);
  const parteDecimal = String(decimal).padStart(2, "0");

  return `${parteEntera} SOLES CON ${parteDecimal}/100`;
}

module.exports = { numeroALetras };
