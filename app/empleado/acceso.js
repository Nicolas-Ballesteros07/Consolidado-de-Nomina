import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

export async function requireEmpleado() {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.role === "admin") redirect("/admin");
  return user;
}