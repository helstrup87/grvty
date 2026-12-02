"use server";
import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";

function safeCallback(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/dashboard";
}

export async function emailSignIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect("/login?error=email");
  try {
    await signIn("nodemailer", { email, redirectTo: safeCallback(formData.get("callbackUrl")) });
  } catch (e) {
    if (e instanceof AuthError) redirect("/login?error=send");
    throw e;
  }
}

export async function oauthSignIn(formData: FormData) {
  const provider = String(formData.get("provider"));
  if (!["google", "microsoft-entra-id"].includes(provider)) redirect("/login");
  await signIn(provider, { redirectTo: safeCallback(formData.get("callbackUrl")) });
}
