import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sql } from "./db";

const secret = () => {
  if (!process.env.AUTH_SECRET) throw new Error("Falta AUTH_SECRET en .env.local");
  return new TextEncoder().encode(process.env.AUTH_SECRET);
};

export async function createSession(userId) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("8h")
    .sign(secret());
  (await cookies()).set("session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function getUser() {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  let uid;
  try {
    uid = (await jwtVerify(token, secret())).payload.uid;
  } catch {
    return null;
  }
  const [user] = await sql`select id, name, role from users where id = ${uid} and active`;
  return user ?? null;
}

export async function requireRole(role) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect("/");
  return user;
}
