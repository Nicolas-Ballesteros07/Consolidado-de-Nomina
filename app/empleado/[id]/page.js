import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireEmpleado } from "../acceso";
import { cerrarCarpeta, eliminarActividad, eliminarCarpeta, entrarCarpeta, guardarActividad } from "../actions";
import { tieneAcceso } from "../clave";
import { CATEGORIAS, CLIENTES } from "../listas";
import "../empleado.css";

function Encabezado({ nombre }) {
  return (
    <div className="empleado-head">
      <div className="marca">
        <img src="/imagen.png" alt="Logo" />
        <h1>{nombre}</h1>
      </div>
      <nav>
        <Link href="/empleado">← Carpetas</Link>
        <form action="/api/logout" method="post"><button className="salir">Cerrar sesión</button></form>
      </nav>
    </div>
  );
}

export default async function Carpeta({ params, searchParams }) {
  const user = await requireEmpleado();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
  const { fecha: pedida, error } = await searchParams;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(pedida ?? "") ? pedida : hoy;

  const [carpeta] = await sql`select nombre, clave_hash is not null as protegida from carpetas where id = ${id}`;
  if (!carpeta) notFound();

  if (!(await tieneAcceso(user.id, id))) {
    return (
      <div className="empleado">
        <Encabezado nombre={carpeta.nombre} />
        <div className="empleado-content">
          <form action={entrarCarpeta} className="empleado-card crear">
            <input type="hidden" name="carpeta" value={id} />
            <label className="ancho">
              {carpeta.protegida ? "Clave de la carpeta" : "Crea la clave de tu carpeta (mínimo 6 caracteres)"}
              <input name="clave" type="password" minLength={carpeta.protegida ? undefined : 6}
                autoComplete={carpeta.protegida ? "current-password" : "new-password"} required />
            </label>
            {!carpeta.protegida && (
              <label className="ancho">
                Repite la clave
                <input name="repetir" type="password" minLength={6} autoComplete="new-password" required />
              </label>
            )}
            {error && <p className="ancho nota" role="alert">{carpeta.protegida ? "Clave incorrecta." : "Las claves no coinciden."}</p>}
            <button className="ancho">{carpeta.protegida ? "Abrir carpeta" : "Guardar clave y abrir"}</button>
          </form>
        </div>
      </div>
    );
  }

  const filas = await sql`
    select id, to_char(inicio, 'HH24:MI') as inicio, to_char(fin, 'HH24:MI') as fin,
           actividad, cliente, categoria, resultado, observaciones, minutos
    from actividades
    where carpeta_id = ${id} and fecha = ${fecha}
    order by actividades.inicio`;

  const total = filas.reduce((suma, f) => suma + f.minutos, 0);
  const almuerzo = filas.filter((f) => f.actividad === "ALMUERZO").reduce((suma, f) => suma + f.minutos, 0);

  return (
    <div className="empleado">
      <Encabezado nombre={carpeta.nombre} />

      <div className="empleado-content">
        <form action={cerrarCarpeta}>
          <input type="hidden" name="carpeta" value={id} />
          <button className="secundario">Cerrar carpeta</button>
        </form>

        <form method="get" className="fecha">
          <label>
            Fecha
            <input key={fecha} name="fecha" type="date" defaultValue={fecha} required />
          </label>
          <button>Ver día</button>
        </form>

        <form action={guardarActividad} className="empleado-card" key={`${fecha}-${filas.length}`}>
          <input type="hidden" name="carpeta" value={id} />
          <input type="hidden" name="fecha" value={fecha} />

          <label>
            Hora inicio
            <input name="inicio" type="time" defaultValue={filas.at(-1)?.fin ?? "08:00"} required />
          </label>
          <label>
            Hora fin
            <input name="fin" type="time" required />
          </label>
          <label className="ancho">
            Actividad ejecutada
            <textarea name="actividad" rows={2} required />
          </label>
          <label>
            Cliente
            <input name="cliente" list="clientes" placeholder="Elige o escribe" required />
            <datalist id="clientes">
              {CLIENTES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </label>
          <label>
            Categoría
            <select name="categoria" defaultValue="" required>
              <option value="" disabled>Selecciona</option>
              {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="ancho">
            Resultado / Evidencia
            <textarea name="resultado" rows={2} required />
          </label>
          <label className="ancho">
            Observaciones
            <textarea name="observaciones" rows={2} />
          </label>
          <button>Guardar actividad</button>
          <button name="almuerzo" className="secundario" formNoValidate>Guardar como almuerzo</button>
          <p className="ancho nota">Para el almuerzo solo llena las horas.</p>
        </form>

        <p className="total">
          Minutos registrados: <strong>{total}</strong> (sin almuerzo: {total - almuerzo})
        </p>

        <div className="tabla">
          <table>
            <thead>
              <tr>
                <th>Inicio</th><th>Fin</th><th>Actividad</th><th>Cliente</th><th>Categoría</th>
                <th>Resultado / Evidencia</th><th>Observaciones</th><th>Minutos</th><th></th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id}>
                  <td>{f.inicio}</td><td>{f.fin}</td><td>{f.actividad}</td><td>{f.cliente}</td><td>{f.categoria}</td>
                  <td>{f.resultado}</td><td>{f.observaciones}</td><td>{f.minutos}</td>
                  <td>
                    <form action={eliminarActividad}>
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="carpeta" value={id} />
                      <button className="secundario">Eliminar</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="borrar">
          <summary>Eliminar esta carpeta</summary>
          <form action={eliminarCarpeta}>
            <input type="hidden" name="carpeta" value={id} />
            <p>Se borran la carpeta y todas sus actividades, también del panel del administrador. No se puede deshacer.</p>
            <button>Sí, eliminar carpeta</button>
          </form>
        </details>
      </div>
    </div>
  );
}