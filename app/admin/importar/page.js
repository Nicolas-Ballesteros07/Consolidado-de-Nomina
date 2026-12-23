import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { leerExcel, tipoDe } from "@/lib/excel";

async function importar(form) {
  "use server";
  await requireRole("admin");
  const userId = Number(form.get("persona"));
  const { filas, omitidas } = leerExcel(Buffer.from(await form.get("archivo").arrayBuffer()));
  if (!filas.length) redirect(`/admin/importar?ok=0&omitidas=${omitidas}`);

  for (const name of new Set(filas.map((f) => f.cliente))) {
    await sql`insert into clients (name, active) values (${name}, ${name !== "(sin cliente)"}) on conflict do nothing`;
  }
  // Reemplaza lo importado antes para esa persona (el último archivo trae el acumulado)
  await sql.transaction([
    sql`delete from entries where user_id = ${userId} and imported`,
    ...filas.map((f) => sql`insert into entries (user_id, work_date, start_time, end_time, client_id, activity_type_id, detail, imported)
      values (${userId}, ${f.dia}, ${f.inicio}, ${f.fin},
        (select id from clients where name = ${f.cliente}),
        (select id from activity_types where name = ${tipoDe(f.detalle)}),
        ${f.detalle}, true)`),
  ]);
  redirect(`/admin/importar?ok=${filas.length}&omitidas=${omitidas}`);
}

export default async function Importar({ searchParams }) {
  await requireRole("admin");
  const { ok, omitidas } = await searchParams;
  const users = await sql`select id, name from users where role = 'empleado' order by name`;
  return (
    <main>
      <h1>Importar Excel</h1>
      <p>Sube el archivo con el número más alto de cada persona.</p>
      <form action={importar}>
        <label>Persona
          <select name="persona" required>
            <option value="">Selecciona…</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
        <label>Archivo<input type="file" name="archivo" accept=".xlsx,.xls,.xlsm" required /></label>
        <button>Importar</button>
      </form>
      {ok && <p>Registros importados: {ok}. Filas omitidas por fecha u horario: {omitidas}.</p>}
      <p><Link href="/admin">Volver al panel</Link></p>
    </main>
  );
}
