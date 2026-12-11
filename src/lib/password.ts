/**
 * Valgfri adgangskode. Login-link pr. e-mail er stadig standard; en adgangskode er et
 * supplement, som brugeren selv vælger under Konto.
 *
 * - Hash: scrypt (Node crypto) med tilfældigt salt, gemt som "scrypt$N$r$p$salt$hash".
 * - Låsning: 5 forkerte forsøg låser kontoen i 15 minutter.
 * - Session: oprettes direkte i Session-tabellen (samme som Auth.js' database-sessioner),
 *   så 2FA-kravet i requireUser gælder uændret.
 */
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "./db";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number, opts: { N: number; r: number; p: number; maxmem: number }) => Promise<Buffer>;
const N = 16384;
const R = 8;
const P = 1;
const LEN = 64;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;
export const MAX_FAILED = 5;
export const LOCK_MINUTES = 15;
const SESSION_DAYS = 30;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(pw.normalize("NFKC"), salt, LEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const got = await scryptAsync(pw.normalize("NFKC"), Buffer.from(salt, "base64"), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** En fast hash, så et ukendt e-mail tager lige så lang tid som et forkert kodeord. */
let dummy: Promise<string> | null = null;
export function dummyHash() {
  dummy ??= hashPassword("grvty-dummy-password");
  return dummy;
}

export type PasswordProblem = "short" | "long" | "email" | "mismatch";

/** Regler for en ny adgangskode. Længde frem for tegnkrav (NIST 800-63B). */
export function checkNewPassword(pw: string, repeat: string, email: string): PasswordProblem | null {
  if (pw !== repeat) return "mismatch";
  if (pw.length < PASSWORD_MIN) return "short";
  if (pw.length > PASSWORD_MAX) return "long";
  const local = email.split("@")[0]?.toLowerCase();
  if (pw.toLowerCase() === email.toLowerCase() || (local && local.length >= 4 && pw.toLowerCase().includes(local))) return "email";
  return null;
}

function secureCookies() {
  return (process.env.APP_URL ?? process.env.AUTH_URL ?? "").startsWith("https://");
}

/** Opretter en database-session som Auth.js og sætter cookien. */
export async function createSession(userId: string) {
  const sessionToken = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000);
  await db.session.create({ data: { sessionToken, userId, expires } });
  const secure = secureCookies();
  const jar = await cookies();
  jar.set(secure ? "__Secure-authjs.session-token" : "authjs.session-token", sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires,
  });
}

// ── Nulstilling via e-mail ───────────────────────────────────────
// Token gemmes kun som SHA-256 i VerificationToken med identifier "pwreset:<e-mail>".

const RESET_MINUTES = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createResetToken(email: string) {
  const token = randomBytes(32).toString("base64url");
  const identifier = `pwreset:${email}`;
  await db.verificationToken.deleteMany({ where: { identifier } });
  await db.verificationToken.create({ data: { identifier, token: sha(token), expires: new Date(Date.now() + RESET_MINUTES * 60000) } });
  return token;
}

/** Returnerer e-mailen, hvis tokenet er gyldigt. `consume` sletter det. */
export async function readResetToken(token: string, consume = false) {
  if (!token) return null;
  const row = await db.verificationToken.findUnique({ where: { token: sha(token) } });
  if (!row || !row.identifier.startsWith("pwreset:")) return null;
  if (row.expires < new Date()) {
    await db.verificationToken.delete({ where: { token: row.token } }).catch(() => {});
    return null;
  }
  if (consume) await db.verificationToken.delete({ where: { token: row.token } });
  return row.identifier.slice("pwreset:".length);
}
