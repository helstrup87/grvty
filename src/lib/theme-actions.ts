"use server";
import { revalidatePath } from "next/cache";
import { auth } from "./auth";
import { db } from "./db";
import { isTheme } from "./theme";

export async function setTheme(formData: FormData) {
  const theme = formData.get("theme");
  if (!isTheme(theme)) return;
  const session = await auth();
  if (!session?.user?.id) return;
  await db.user.update({ where: { id: session.user.id }, data: { theme } });
  revalidatePath("/", "layout");
}
