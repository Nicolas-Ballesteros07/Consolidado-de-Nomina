import bcrypt from "bcryptjs";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getEntries, getPersonas, agrupar, horas } from "@/lib/resumen";
import { tipoDe } from "@/lib/excel";
import "./admin.css";

async function crearEmpleado(form) {
  "use server";
  await requireRole("admin");
  const hash = await bcrypt.hash(String(form.get("password")), 10);
  await sql`insert into users (name, email, password_hash, role)
    values (${form.get("name")}, ${String(form.get("email")).trim().toLowerCase()}, ${hash}, 'empleado')
    on conflict (email) do nothing`;
  revalidatePath("/admin");
}

async function crearCliente(form) {
  "use server";
  await requireRole("admin");
  await sql`insert into clients (name) values (${String(form.get("name")).trim()}) on conflict do nothing`;
  revalidatePath("/admin");
}

async function crearActividad(form) {
  "use server";
  await requireRole("admin");
  await sql`insert into activity_types (name) values (${String(form.get("name")).trim()}) on conflict do nothing`;
  revalidatePath("/admin");
}

const RESUMENES = [
  ["cliente", "Por cliente"],
  ["tipo", "Por actividad"],
  ["fecha", "Por día"],
];

const ESTILOS = `
  .admin .carpetas { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .admin .carpetas a { padding: 10px 14px; border: 1px solid var(--gris-borde); border-radius: 8px; color: var(--azul); text-decoration: none; font-weight: 600; }
  .admin .carpetas a.activa { background: var(--azul); color: var(--blanco); }
  .admin .persona { display: grid; gap: 16px; }
  .admin .persona summary { cursor: pointer; font-size: 18px; font-weight: 700; }
  .admin .persona[open] summary { margin-bottom: 16px; }
  .admin .detalle thead th, .admin .detalle tbody td { text-align: left; vertical-align: top; }
`;

export default async function Admin({ searchParams }) {
  await requireRole("admin");
  const filtros = await searchParams;
  const rows = (await getEntries(filtros)).map((r) => ({
    ...r,
    tipo: r.tipo ?? tipoDe(r.actividad),
  }));
  const users = await getPersonas();
  const query = new URLSearchParams(filtros).toString();
  const sumar = (lista, campo) => lista.reduce((t, r) => t + r[campo], 0);
  const personas = [...new Set(rows.map((r) => r.persona))];
  const enlace = (persona) => `/admin?${new URLSearchParams({ ...filtros, persona })}`;

  return (
    <div className="admin">
      <style>{ESTILOS}</style>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img src="/imagen.png" alt="Logo" style={{ height: 40, width: "auto" }} />
          <h1>Consolidado de nómina</h1>
        </div>
        <nav>
          <Link href="/admin/importar">Importar Excel</Link>
          <form action="/api/logout" method="post"><button className="ghost">Cerrar sesión</button></form>
        </nav>
      </header>

      <div className="content">
        <form className="card filtros" key={query}>
          <label>Desde<input type="date" name="desde" defaultValue={filtros.desde || "2026-12-01"} /></label>
          <label>Hasta<input type="date" name="hasta" defaultValue={filtros.hasta} /></label>
          <label>Persona
            <select name="persona" defaultValue={filtros.persona || ""}>
              <option value="">Todas</option>
              {users.map((u) => <option key={u.name} value={u.name}>{u.name}</option>)}
            </select>
          </label>
          <button>Filtrar</button>
          <a className="descargar" href={`/admin/resumen.csv?${query}`}>Descargar CSV</a>
        </form>

        <section className="card">
          <h2>Carpetas</h2>
          <div className="carpetas">
            <Link href={enlace("")} className={filtros.persona ? "" : "activa"}>Todas</Link>
            {users.map((u) => (
              <Link key={u.name} href={enlace(u.name)} className={filtros.persona === u.name ? "activa" : ""}>
                📁 {u.name}
              </Link>
            ))}
          </div>
        </section>

        {!rows.length && <p>Sin registros en estas fechas.</p>}

        {personas.map((persona) => {
          const suyas = rows.filter((r) => r.persona === persona);
          return (
            <details className="card persona" key={`${persona}-${query}`} open={filtros.persona === persona}>
              <summary>{persona} · {horas(sumar(suyas, "minutos"))} horas</summary>

              <div className="totales">
                <div className="card"><span>Horas registradas</span><strong>{horas(sumar(suyas, "minutos"))}</strong></div>
                <div className="card extra"><span>Horas extra</span><strong>{horas(sumar(suyas, "extra"))}</strong></div>
                <div className="card"><span>Actividades</span><strong>{suyas.length}</strong></div>
              </div>

              <div className="resumenes">
                {RESUMENES.map(([k, titulo]) => (
                  <section className="card" key={k}>
                    <h2>{titulo}</h2>
                    <div className="scroll">
                      <table>
                        <thead><tr><th>Nombre</th><th>Horas</th><th>Extra</th></tr></thead>
                        <tbody>
                          {agrupar(suyas, k).map((g) => (
                            <tr key={g.nombre}><td>{g.nombre}</td><td>{horas(g.minutos)}</td><td>{horas(g.extra)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>

              <section className="card">
                <h2>Detalle de actividades</h2>
                <div className="scroll">
                  <table className="detalle">
                    <thead>
                      <tr>
                        <th>Fecha</th><th>Inicio</th><th>Fin</th><th>Cliente</th>
                        <th>Actividad</th><th>Resultado / Evidencia</th><th>Observaciones</th><th>Horas</th><th>Extra</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suyas.map((r, i) => (
                        <tr key={i}>
                          <td>{r.fecha}</td><td>{r.inicio}</td><td>{r.fin}</td><td>{r.cliente}</td>
                          <td>{r.actividad}</td><td>{r.evidencia}</td><td>{r.detalle}</td>
                          <td>{horas(r.minutos)}</td><td>{horas(r.extra)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </details>
          );
        })}

        <div className="nuevos">
          <form action={crearEmpleado} className="card">
            <h2>Nuevo empleado</h2>
            <input name="name" placeholder="Nombre" required />
            <input name="email" type="email" placeholder="Correo" required />
            <input name="password" type="password" placeholder="Clave (mín. 8)" minLength={8} required />
            <button>Crear empleado</button>
          </form>
          <form action={crearCliente} className="card">
            <h2>Nuevo cliente</h2>
            <input name="name" placeholder="Cliente" required />
            <button>Agregar cliente</button>
          </form>
          <form action={crearActividad} className="card">
            <h2>Nuevo tipo de actividad</h2>
            <input name="name" placeholder="Actividad" required />
            <button>Agregar actividad</button>
          </form>
        </div>
      </div>
    </div>
  );
}