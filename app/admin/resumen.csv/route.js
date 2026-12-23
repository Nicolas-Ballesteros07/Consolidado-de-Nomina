import { getUser } from "@/lib/auth";
import { getEntries } from "@/lib/resumen";

export async function GET(req) {
  if ((await getUser())?.role !== "admin") return new Response("No autorizado", { status: 403 });
  const rows = await getEntries(Object.fromEntries(new URL(req.url).searchParams));
  const cols = ["persona", "fecha", "inicio", "fin", "cliente", "actividad", "detalle", "evidencia", "minutos", "extra"];
  // El apóstrofo evita que Excel ejecute texto como fórmula
  const cell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const csv = [cols.join(";"), ...rows.map((r) => cols.map((c) => cell(r[c])).join(";"))].join("\r\n");
  return new Response("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="actividades.csv"',
    },
  });
}
