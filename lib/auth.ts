import "server-only";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { promisify } from "node:util";
import { db } from "./db";
import { INSERT_USER } from "./signup";

export type User = { id: string; email: string; name: string; avatar: string };

const COOKIE = "session";
const LIFETIME = 30 * 24 * 60 * 60; // seconds
const derive = promisify(scrypt) as (password: string, salt: Buffer, length: number) => Promise<Buffer>;
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

async function hashPassword(password: string, salt = randomBytes(16)) {
  return `${salt.toString("base64")}:${(await derive(password, salt, 64)).toString("base64")}`;
}

const openToAll = () => process.env.ALLOW_SIGNUP === "on";

/** Only the first account can be created, unless ALLOW_SIGNUP=on. */
export function signupOpen() {
  return openToAll() || !db().prepare("SELECT 1 FROM users LIMIT 1").get();
}

/** Returns the new user's id, or null if the account was not created. */
export async function createUser(email: string, password: string) {
  const id = randomUUID();
  const result = db()
    .prepare(INSERT_USER)
    .run(id, email, await hashPassword(password), openToAll() ? 1 : 0);
  return result.changes ? id : null;
}

/** Sets a new password and signs the account out everywhere. */
export async function setPassword(userId: string, password: string) {
  db().prepare("UPDATE users SET password = ? WHERE id = ?").run(await hashPassword(password), userId);
  db().prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
}

/** Returns the user's id, or null if the email or password is wrong. */
export async function verifyUser(email: string, password: string) {
  const row = db().prepare("SELECT id, password FROM users WHERE email = ?").get(email) as
    | { id: string; password: string }
    | undefined;
  // Hash even for unknown emails, so response time does not reveal which accounts exist.
  const salt = row ? Buffer.from(row.password.split(":")[0], "base64") : randomBytes(16);
  const actual = Buffer.from(await hashPassword(password, salt));
  const expected = Buffer.from(row?.password ?? "");
  return row && actual.length === expected.length && timingSafeEqual(actual, expected) ? row.id : null;
}

// Only a hash of the session token is stored, so a leaked database cannot be used to log in.
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  db().prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(sha256(token), userId, now + LIFETIME);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    maxAge: LIFETIME,
    path: "/",
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
  store.delete(COOKIE);
}

export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare(
      `SELECT users.id, users.email, coalesce(profiles.name, '') AS name, coalesce(profiles.avatar, '') AS avatar
       FROM sessions JOIN users ON users.id = sessions.user_id LEFT JOIN profiles ON profiles.user_id = users.id WHERE token_hash = ? AND expires_at > ?`,
    )
    .get(sha256(token), Math.floor(Date.now() / 1000)) as User | undefined;
  return row ? { ...row } : null;
}

export async function requireUser() {
  return (await getUser()) ?? redirect("/login");
}
