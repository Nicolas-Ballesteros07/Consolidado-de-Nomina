import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";

// La cookie va firmada con la clave cifrada: no se puede inventar desde el navegador
const firma = (hash, userId, carpetaId) => createHmac("sha256", hash).update(`${userId}:${carpetaId}`).digest("hex");
const nombreCookie = (carpetaId) => `carpeta_${carpetaId}`;

export async function abrirCarpeta(hash, userId, carpetaId) {
  (await cookies()).set(nombreCookie(carpetaId), firma(hash, userId, carpetaId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 8,
  });
}

export async function cerrarCookie(carpetaId) {
  (await cookies()).delete(nombreCookie(carpetaId));
}

export async function tieneAcceso(userId, carpetaId) {
  const [carpeta] = await sql`select clave_hash from carpetas where id = ${carpetaId}`;
  if (!carpeta?.clave_hash) return false;
  const actual = (await cookies()).get(nombreCookie(carpetaId))?.value ?? "";
  const esperada = firma(carpeta.clave_hash, userId, carpetaId);
  return actual.length === esperada.length && timingSafeEqual(Buffer.from(actual), Buffer.from(esperada));
}