import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { createSession } from "@/lib/auth";

export async function POST(req) {
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const rol = String(form.get("rol") ?? "");

  const [user] = await sql`select id, password_hash, rol from users where email = ${email} and active`;

  if (!user || !(await bcrypt.compare(password, user.password_hash)) || user.rol !== rol) {
    return NextResponse.redirect(new URL("/login?error=1", req.url), 303);
  }

  await createSession(user.id);
  const destino = user.rol === "admin" ? "/admin" : "/empleado";
  return NextResponse.redirect(new URL(destino, req.url), 303);
}