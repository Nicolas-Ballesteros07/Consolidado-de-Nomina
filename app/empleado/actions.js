"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql } from "@/lib/db";
import { requireEmpleado } from "./acceso";
import { CATEGORIAS } from "./listas";

const texto = (form, campo) => String(form.get(campo) ?? "").trim();

export async function crearCarpeta(form) {
  await requireEmpleado();
  const nombre = texto(form, "nombre").replace(/\s+/g, " ").toUpperCase();
  if (!nombre) return;

  // Si la carpeta ya existe, se abre esa misma
  const [carpeta] = await sql`
    insert into carpetas (nombre) values (${nombre})
    on conflict (nombre) do update set nombre = excluded.nombre
    returning id`;
  redirect(`/empleado/${carpeta.id}`);
}

export async function guardarActividad(form) {
  await requireEmpleado();
  const carpetaId = Number(form.get("carpeta"));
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
  await requireEmpleado();
  const id = Number(form.get("id"));
  const carpetaId = Number(form.get("carpeta"));
  await sql`delete from actividades where id = ${id} and carpeta_id = ${carpetaId}`;
  revalidatePath(`/empleado/${carpetaId}`);
}