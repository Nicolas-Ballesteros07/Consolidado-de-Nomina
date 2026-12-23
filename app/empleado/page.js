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
        <h1>Carpetas de actividades</h1>
      </div>

      <div className="empleado-content">
        <form action={crearCarpeta} className="empleado-card">
          <label className="ancho">
            Tu nombre completo
            <input name="nombre" type="text" maxLength={80} required />
          </label>
          <button className="ancho">Crear mi carpeta</button>
        </form>

        <div className="carpetas">
          {carpetas.map((c) => (
            <Link key={c.id} href={`/empleado/${c.id}`}>📁 {c.nombre}</Link>
          ))}
        </div>
      </div>
    </div>
  );
}