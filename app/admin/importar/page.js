import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { leerExcel } from "@/lib/excel";
import "./importar.css";

const palabras = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/\s+/).filter(Boolean);

async function importar(form) {
  "use server";
  await requireRole("admin");
  const userId = Number(form.get("persona"));
  const [user] = await sql`select name from users where id = ${userId}`;
  if (!user) redirect("/admin/importar");
  const { filas, omitidas, personas } = leerExcel(Buffer.from(await form.get("archivo").arrayBuffer()));

  // Frena si el nombre escrito en el archivo no corresponde a la persona elegida
  const esperado = palabras(user.name);
  const ajeno = personas.find((p) => !esperado.every((w) => palabras(p).includes(w)));
  if (ajeno) redirect(`/admin/importar?otro=${encodeURIComponent(ajeno)}`);
  if (!filas.length) redirect(`/admin/importar?ok=0&omitidas=${omitidas}`);

  for (const name of new Set(filas.map((f) => f.cliente))) {
    await sql`insert into clients (name, active) values (${name}, ${name !== "(sin cliente)"}) on conflict do nothing`;
  }
  for (const name of new Set(filas.map((f) => f.tipo))) {
    await sql`insert into activity_types (name) values (${name}) on conflict do nothing`;
  }
  // Reemplaza solo los días que trae el archivo; el resto del historial se conserva
  const dias = [...new Set(filas.map((f) => f.dia))];
  await sql.transaction([
    sql`delete from entries where user_id = ${userId} and imported and work_date = any(${dias}::date[])`,
    ...filas.map((f) => sql`insert into entries (user_id, work_date, start_time, end_time, client_id, activity_type_id, detail, evidence, notes, imported)
      values (${userId}, ${f.dia}, ${f.inicio}, ${f.fin},
        (select id from clients where name = ${f.cliente}),
        (select id from activity_types where name = ${f.tipo}),
        ${f.detalle}, ${f.evidencia}, ${f.observaciones}, true)`),
  ]);
  redirect(`/admin/importar?ok=${filas.length}&omitidas=${omitidas}`);
}

export default async function Importar({ searchParams }) {
  await requireRole("admin");
  const { ok, omitidas, otro } = await searchParams;
  const users = await sql`select id, name from users where role = 'empleado' order by name`;
  return (
    <div className="importar">
      <header>
        <div className="marca">
          <img src="/imagen.png" alt="Logo" />
          <h1>Importar Excel</h1>
        </div>
        <Link href="/admin">Volver al panel</Link>
      </header>

      <main>
        {otro && <p className="aviso error" role="alert">No se importó nada: el archivo dice “{otro}” y no coincide con la persona elegida.</p>}
        {ok && (
          <p className={Number(ok) ? "aviso bien" : "aviso error"} role="status">
            Registros importados: <strong>{ok}</strong>. Filas omitidas por fecha u horario: <strong>{omitidas}</strong>.
          </p>
        )}

        <form action={importar}>
          <p>Sube el archivo con el número más alto de cada persona.</p>
          <label>Persona
            <select name="persona" required>
              <option value="">Selecciona…</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </label>
          <label>Archivo de Excel
            <input type="file" name="archivo" accept=".xlsx,.xls,.xlsm" required />
          </label>
          <button>Importar</button>
        </form>
      </main>
    </div>
  );
}