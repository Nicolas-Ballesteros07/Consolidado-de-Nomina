import Link from "next/link";
import { sql } from "@/lib/db";
import { requireEmpleado } from "./acceso";
import { crearCarpeta } from "./actions";
import "./empleado.css";

export default async function Carpetas() {
  await requireEmpleado();
  const carpetas = await sql`select id, nombre from carpetas order by nombre`;

  return (
    <div className="empleado">
      <div className="empleado-head">
        <div className="marca">
          <img src="/imagen.png" alt="Logo" />
          <h1>Carpetas de actividades</h1>
        </div>
        <form action="/api/logout" method="post"><button className="salir">Cerrar sesión</button></form>
      </div>

      <div className="empleado-content">
        <form action={crearCarpeta} className="empleado-card crear">
          <label className="ancho">
            Tu nombre completo
            <input name="nombre" type="text" maxLength={80} required />
          </label>
          <label className="ancho">
            Crea una clave (mínimo 6 caracteres)
            <input name="clave" type="password" minLength={6} autoComplete="new-password" required />
          </label>
          <button className="ancho">Crear mi carpeta</button>
        </form>

        <div className="carpetas">
          {carpetas.map((c) => (
            <Link key={c.id} href={`/empleado/${c.id}`}>📁 {c.nombre}</Link>
          ))}
          {!carpetas.length && <p className="nota">Todavía no hay carpetas. Crea la tuya arriba.</p>}
        </div>
      </div>
    </div>
  );
}