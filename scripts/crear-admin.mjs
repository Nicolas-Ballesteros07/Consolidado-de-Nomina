import { neon } from "@neondatabase/serverless";
import bcrypt from "bcryptjs";

const [name, email, password] = process.argv.slice(2);
if (!name || !email || !password) {
  console.log('Uso: node --env-file=.env.local scripts/crear-admin.mjs "Nombre" correo clave');
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const hash = await bcrypt.hash(password, 10);
await sql`insert into users (name, email, password_hash, role)
  values (${name}, ${email.toLowerCase()}, ${hash}, 'admin')`;
console.log("Admin creado:", email);
