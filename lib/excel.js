import * as XLSX from "xlsx";

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const REGLAS = [
  ["Ejecución de nómina", ["nomina", "novedad", "liquidacion"]],
  ["Seguridad social", ["seguridad social", "pila", "planilla"]],
  ["Reuniones", ["reunion", "capacitacion"]],
  ["Correos y consultas", ["correo", "consulta", "respuesta"]],
];
export const tipoDe = (texto) => REGLAS.find(([, p]) => p.some((x) => norm(texto).includes(x)))?.[0] ?? "Otra";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const iso = (a, m, d) => `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

// Acepta fecha de Excel, 04/01/2027 y "lunes, 04 de enero de 2027"
function fecha(v) {
  if (typeof v === "number") {
    return v > 45000 && v < 48000 ? new Date((Math.floor(v) - 25569) * 864e5).toISOString().slice(0, 10) : null;
  }
  const t = norm(v);
  let m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return iso(m[3], m[2], m[1]);
  m = t.match(/^(?:[a-z]+,\s*)?(\d{1,2}) de ([a-z]+) de (\d{4})$/);
  const mes = m ? MESES.indexOf(m[2].slice(0, 3)) + 1 : 0;
  return mes ? iso(m[3], mes, m[1]) : null;
}

// Si la hoja no trae fecha, se toma del nombre ("07-dic"); el año sale de la primera fecha del libro
function fechaDeHoja(nombre, base) {
  const m = norm(nombre).match(/^(\d{1,2})-([a-z]{3})$/);
  const mes = m ? MESES.indexOf(m[2]) + 1 : 0;
  if (!mes || !base) return null;
  const [anio, mesBase] = base.split("-").map(Number);
  return iso(mes < mesBase ? anio + 1 : anio, mes, m[1]);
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
  const claves = {
    cliente: /cliente|empresa/, categoria: /categoria/, evidencia: /evidencia|resultado/, observaciones: /observacion/,
    actividad: /actividad|tarea|descrip/, inicio: /inicio|inicial|desde/, fin: /\bfin|final|hasta|termin/, fecha: /fecha|^dia/,
  };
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
  const hojas = wb.SheetNames.map((nombre) => ({
    nombre,
    rows: XLSX.utils.sheet_to_json(wb.Sheets[nombre], { header: 1, raw: true, defval: "" }),
  }));
  const base = hojas.flatMap((h) => h.rows.slice(0, 6).flatMap((r) => r.map(fecha))).find(Boolean);
  const filas = [];
  const personas = new Set();
  let omitidas = 0;

  for (const { nombre, rows } of hojas) {
    let c = null;
    let dia = null;
    for (const r of rows) {
      const encabezado = columnas(r);
      if (encabezado) { c = encabezado; continue; }
      if (!c) {
        dia = r.map(fecha).find(Boolean) || dia;
        const i = r.findIndex((v) => norm(v).startsWith("nombre de la persona"));
        const persona = i >= 0 && r.slice(i + 1).find((v) => String(v).trim());
        if (persona) personas.add(String(persona).trim());
        continue;
      }
      const texto = (k) => (k in c ? String(r[c[k]] ?? "").trim() : "");
      const detalle = texto("actividad");
      if (!detalle || norm(detalle) === "almuerzo") continue;
      const d = ("fecha" in c ? fecha(r[c.fecha]) : null) || dia || fechaDeHoja(nombre, base);
      const inicio = r[c.inicio] === "" ? null : hora(r[c.inicio]);
      const fin = r[c.fin] === "" ? null : hora(r[c.fin]);
      if (!d || !inicio || !fin || fin <= inicio) { omitidas++; continue; }
      filas.push({
        dia: d, inicio, fin, detalle,
        cliente: texto("cliente") || "(sin cliente)",
        tipo: texto("categoria") || tipoDe(detalle),
        evidencia: texto("evidencia"),
        observaciones: texto("observaciones"),
      });
    }
  }
  return { filas, omitidas, personas: [...personas] };
}