import * as XLSX from "xlsx";

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const REGLAS = [
  ["Ejecución de nómina", ["nomina", "novedad", "liquidacion"]],
  ["Seguridad social", ["seguridad social", "pila", "planilla"]],
  ["Reuniones", ["reunion", "capacitacion"]],
  ["Correos y consultas", ["correo", "consulta", "respuesta"]],
];
export const tipoDe = (texto) => REGLAS.find(([, p]) => p.some((x) => norm(texto).includes(x)))?.[0] ?? "Otra";

function fecha(v) {
  if (typeof v === "number" && v > 45000 && v < 48000)
    return new Date((Math.floor(v) - 25569) * 864e5).toISOString().slice(0, 10);
  const m = String(v ?? "").match(/^\s*(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

function hora(v) {
  let min;
  if (typeof v === "number") min = Math.round((v % 1) * 1440);
  else {
    const m = norm(v).match(/(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*([ap])?/);
    if (!m) return null;
    let h = Number(m[1]);
    if (m[3]) h = (h % 12) + (m[3] === "p" ? 12 : 0);
    min = h * 60 + Number(m[2] || 0);
  }
  if (min >= 1440) return null;
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

function columnas(row) {
  const claves = { cliente: /cliente|empresa/, actividad: /actividad|tarea|descrip/, inicio: /inicio|inicial|desde/, fin: /\bfin|final|hasta|termin/, fecha: /fecha|^dia/ };
  const c = {};
  row.forEach((v, i) => {
    const t = norm(v);
    if (t.length > 35) return;
    const k = Object.keys(claves).find((k) => !(k in c) && claves[k].test(t));
    if (k) c[k] = i;
  });
  return "actividad" in c && "inicio" in c && "fin" in c ? c : null;
}

export function leerExcel(buffer) {
  const wb = XLSX.read(buffer);
  const filas = [];
  let omitidas = 0;
  for (const nombre of wb.SheetNames) {
    let c = null;
    let dia = null;
    for (const r of XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: "" })) {
      const encabezado = columnas(r);
      if (encabezado) { c = encabezado; continue; }
      dia = (c && "fecha" in c ? fecha(r[c.fecha]) : r.map(fecha).find(Boolean)) || dia;
      if (!c) continue;
      const detalle = String(r[c.actividad] ?? "").trim();
      if (!detalle) continue;
      const inicio = r[c.inicio] === "" ? null : hora(r[c.inicio]);
      const fin = r[c.fin] === "" ? null : hora(r[c.fin]);
      if (!dia || !inicio || !fin || fin <= inicio) { omitidas++; continue; }
      filas.push({ dia, inicio, fin, detalle, cliente: String(r[c.cliente] ?? "").trim() || "(sin cliente)" });
    }
  }
  return { filas, omitidas };
}
