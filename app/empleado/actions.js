"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireEmpleado } from "./acceso";
import { abrirCarpeta, cerrarCookie, tieneAcceso } from "./clave";
import { CATEGORIAS } from "./listas";

const texto = (form, campo) => String(form.get(campo) ?? "").trim();

export async function crearCarpeta(form) {
  const user = await requireEmpleado();
  const nombre = texto(form, "nombre").replace(/\s+/g, " ").toUpperCase();
  const clave = String(form.get("clave") ?? "");
  if (!nombre || clave.length < 6) return;

  const hash = await bcrypt.hash(clave, 10);
  const [nueva] = await sql`
    insert into carpetas (nombre, clave_hash) values (${nombre}, ${hash})
    on conflict (nombre) do nothing
    returning id`;
  if (nueva) {
    await abrirCarpeta(hash, user.id, nueva.id);
    redirect(`/empleado/${nueva.id}`);
  }
  // Ya existía: se abre esa, sin cambiarle la clave
  const [vieja] = await sql`select id from carpetas where nombre = ${nombre}`;
  redirect(`/empleado/${vieja.id}`);
}

export async function entrarCarpeta(form) {
  const user = await requireEmpleado();
  const id = Number(form.get("carpeta"));
  const clave = String(form.get("clave") ?? "");
  let [carpeta] = await sql`select clave_hash from carpetas where id = ${id}`;
  if (!carpeta) redirect("/empleado");

  if (!carpeta.clave_hash) {
    // Carpeta antigua sin clave: se crea ahora
    if (clave.length < 6 || clave !== String(form.get("repetir") ?? "")) redirect(`/empleado/${id}?error=1`);
    const hash = await bcrypt.hash(clave, 10);
    [carpeta] = await sql`update carpetas set clave_hash = ${hash} where id = ${id} and clave_hash is null returning clave_hash`;
    if (!carpeta) redirect(`/empleado/${id}?error=1`);
  } else if (!(await bcrypt.compare(clave, carpeta.clave_hash))) {
    redirect(`/empleado/${id}?error=1`);
  }

  await abrirCarpeta(carpeta.clave_hash, user.id, id);
  redirect(`/empleado/${id}`);
}

export async function cerrarCarpeta(form) {
  await requireEmpleado();
  await cerrarCookie(Number(form.get("carpeta")));
  redirect("/empleado");
}

export async function guardarActividad(form) {
  const user = await requireEmpleado();
  const carpetaId = Number(form.get("carpeta"));
  if (!(await tieneAcceso(user.id, carpetaId))) redirect(`/empleado/${carpetaId}`);

  const fecha = texto(form, "fecha");
  const inicio = texto(form, "inicio");
  const fin = texto(form, "fin");
  const almuerzo = form.has("almuerzo");

  const actividad = almuerzo ? "ALMUERZO" : texto(form, "actividad");
  const cliente = almuerzo ? null : texto(form, "cliente").replace(/\s+/g, " ").toUpperCase();
  const categoria = almuerzo ? null : texto(form, "categoria");
  const resultado = almuerzo ? null : texto(form, "resultado");
  const observaciones = almuerzo ? null : texto(form, "observaciones");

  if (!carpetaId || !fecha || !inicio || !fin || !actividad) return;
  if (!almuerzo && (!cliente || !CATEGORIAS.includes(categoria) || !resultado)) return;

  await sql`
    insert into actividades (carpeta_id, fecha, inicio, fin, actividad, cliente, categoria, resultado, observaciones)
    values (${carpetaId}, ${fecha}, ${inicio}, ${fin}, ${actividad}, ${cliente}, ${categoria}, ${resultado}, ${observaciones})`;
  revalidatePath(`/empleado/${carpetaId}`);
}

export async function eliminarActividad(form) {
  const user = await requireEmpleado();
  const id = Number(form.get("id"));
  const carpetaId = Number(form.get("carpeta"));
  if (!(await tieneAcceso(user.id, carpetaId))) redirect(`/empleado/${carpetaId}`);
  await sql`delete from actividades where id = ${id} and carpeta_id = ${carpetaId}`;
  revalidatePath(`/empleado/${carpetaId}`);
}

export async function eliminarCarpeta(form) {
  const user = await requireEmpleado();
  const carpetaId = Number(form.get("carpeta"));
  if (!(await tieneAcceso(user.id, carpetaId))) redirect(`/empleado/${carpetaId}`);
  await sql.transaction([
    sql`delete from actividades where carpeta_id = ${carpetaId}`,
    sql`delete from carpetas where id = ${carpetaId}`,
  ]);
  await cerrarCookie(carpetaId);
  redirect("/empleado");
}