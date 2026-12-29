import { sql } from "./db";

// Junta lo de las carpetas con lo que ya había en entries (Excel importados).
// Horas extra: minutos trabajados después de las 17:30. El almuerzo no cuenta.
export function getEntries({ desde, hasta, persona }) {
  const who = persona || null;
  return sql`
    select persona, fecha, inicio, fin, cliente, tipo, actividad, detalle, evidencia, minutos, extra
    from (
      select upper(u.name) as persona, to_char(e.work_date,'YYYY-MM-DD') as fecha,
        to_char(e.start_time,'HH24:MI') as inicio, to_char(e.end_time,'HH24:MI') as fin,
        c.name as cliente, a.name as tipo, coalesce(nullif(e.detail,''), a.name) as actividad,
        e.notes as detalle, e.evidence as evidencia,
        (extract(epoch from e.end_time - e.start_time)/60)::int as minutos,
        greatest(0, extract(epoch from e.end_time - greatest(e.start_time, time '17:30'))/60)::int as extra
      from entries e
      join users u on u.id = e.user_id
      join clients c on c.id = e.client_id
      join activity_types a on a.id = e.activity_type_id
      where upper(trim(coalesce(e.detail,''))) <> 'ALMUERZO'

      union all

      select upper(p.nombre), to_char(x.fecha,'YYYY-MM-DD'),
        to_char(x.inicio,'HH24:MI'), to_char(x.fin,'HH24:MI'),
        x.cliente, null, x.actividad, x.observaciones, x.resultado,
        x.minutos,
        greatest(0, (extract(epoch from x.inicio)/60)::int + x.minutos
          - greatest((extract(epoch from x.inicio)/60)::int, 1050))
      from actividades x
      join carpetas p on p.id = x.carpeta_id
      where upper(trim(coalesce(x.actividad,''))) <> 'ALMUERZO'
        -- no contar dos veces lo que ya está en entries
        and not exists (
          select 1 from entries e join users u on u.id = e.user_id
          where upper(u.name) = upper(p.nombre) and e.work_date = x.fecha and e.start_time = x.inicio
        )
    ) t
    where fecha between ${desde || "2026-12-01"} and ${hasta || "2100-01-01"}
      and (${who}::text is null or persona = ${who}::text)
    order by persona, fecha, inicio`;
}

export function getPersonas() {
  return sql`
    select upper(name) as name from users u where exists (select 1 from entries e where e.user_id = u.id)
    union
    select upper(nombre) from carpetas
    order by 1`;
}

export function agrupar(rows, key) {
  const m = new Map();
  for (const r of rows) {
    const g = m.get(r[key]) ?? { nombre: r[key], minutos: 0, extra: 0 };
    g.minutos += r.minutos;
    g.extra += r.extra;
    m.set(r[key], g);
  }
  return [...m.values()].sort((a, b) => b.minutos - a.minutos);
}

export const horas = (min) => (min / 60).toFixed(2);