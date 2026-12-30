"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { encrypt } from "@/lib/crypto";
import { FOLDERS, isStoredPath, newName } from "@/lib/files";
import { changeFiles, checkRepo, getConnection, getRepo } from "@/lib/github";
import { createUser, endSession, requireUser, setPassword, signupOpen, startSession, verifyUser } from "@/lib/auth";
import { db } from "@/lib/db";

export type State = { error?: string; ok?: string };

// Slows guessing: 10 failed logins or resets per email in 15 minutes. Cleared on restart.
const failures = new Map<string, { count: number; until: number }>();

// Counted before checking, so parallel requests cannot slip past the limit.
function tooMany(key: string) {
  const now = Date.now();
  let entry = failures.get(key);
  if (!entry || entry.until < now) entry = { count: 0, until: now + 15 * 60 * 1000 };
  if (entry.count >= 10) return true;
  entry.count++;
  failures.set(key, entry);
  return false;
}

export async function authenticate(_: State, form: FormData): Promise<State> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!/^[^@\s]+@[^@\s]+$/.test(email) || email.length > 254) return { error: "Enter a valid email." };
  if (password.length < 8 || password.length > 200) return { error: "Use a password of 8 to 200 characters." };

  let userId: string | null;
  if (form.get("mode") === "signup") {
    if (!signupOpen()) return { error: "Sign-up is closed on this server." };
    userId = await createUser(email, password);
    if (!userId) return { error: "That email is already registered. Log in instead." };
  } else {
    if (tooMany(email)) return { error: "Too many attempts. Try again in 15 minutes." };
    userId = await verifyUser(email, password);
    if (!userId) return { error: "Wrong email or password." };
    failures.delete(email);
  }
  await startSession(userId);
  redirect("/dashboard");
}

// No email service on a self-hosted app, so the proof is a GitHub token that can write to the connected repository.
export async function resetPassword(_: State, form: FormData): Promise<State> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const token = String(form.get("token") ?? "").trim();
  if (password.length < 8 || password.length > 200) return { error: "Use a password of 8 to 200 characters." };
  if (tooMany(`reset:${email}`)) return { error: "Too many attempts. Try again in 15 minutes." };

  const user = db().prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
  const saved = user && getConnection(user.id);
  // One message for every failure, so this page does not say which part was wrong.
  if (!user || !saved || !token || (await checkRepo({ owner: saved.owner, repo: saved.repo, token })))
    return { error: "That email and token do not match an account with a connected repository." };

  await setPassword(user.id, password);
  failures.delete(email);
  await startSession(user.id);
  redirect("/dashboard");
}

export async function updateProfile(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const avatar = String(form.get("avatar") ?? "");
  if (avatar && (avatar.length > 200_000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(avatar))) return { error: "Choose another picture." };
  db().prepare("INSERT INTO profiles VALUES (?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar").run(user.id, name, avatar);
  revalidatePath("/dashboard", "layout");
  return { ok: "Saved." };
}

export async function signOut() {
  await endSession();
  redirect("/");
}

export async function connectRepo(_: State, form: FormData): Promise<State> {
  const user = await requireUser();
  const match = String(form.get("repository") ?? "")
    .trim()
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/(\.git)?\/?$/, "")
    .match(/^([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)$/);
  const token = String(form.get("token") ?? "").trim();
  if (!match || match[2] === "." || match[2] === "..") return { error: "Enter the repository as username/repository." };
  if (!token) return { error: "Paste your GitHub token." };

  const [, owner, repo] = match;
  const problem = await checkRepo({ owner, repo, token });
  if (problem) return { error: problem };

  db()
    .prepare("INSERT OR REPLACE INTO github_connections VALUES (?, ?, ?, ?)")
    .run(user.id, owner, repo, encrypt(token, user.id));
  revalidatePath("/dashboard", "layout");
  return { ok: `Connected to ${owner}/${repo}.` };
}

export async function disconnectRepo() {
  const user = await requireUser();
  db().prepare("DELETE FROM github_connections WHERE user_id = ?").run(user.id);
  revalidatePath("/dashboard", "layout");
}

// Shared by delete, move and rename: checks the paths, commits once and reports problems to the dialog.
async function change(changes: { from: string; to: string | null }[]): Promise<State> {
  const user = await requireUser();
  const valid = changes.every(({ from, to }) => isStoredPath(from) && (to === null || isStoredPath(to)));
  if (!valid || changes.length === 0 || changes.length > 100) return { error: "Select between 1 and 100 files." };
  const repo = getRepo(user.id);
  if (!repo) return { error: "Connect GitHub in Settings first." };
  const real = changes.filter(({ from, to }) => from !== to);
  try {
    if (real.length) await changeFiles(repo, real);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/dashboard");
  return {};
}

export async function removeFiles(paths: string[]) {
  return change(paths.map((from) => ({ from, to: null })));
}

export async function moveFiles(paths: string[], folder: string) {
  if (!Object.hasOwn(FOLDERS, folder)) return { error: "Choose a folder." };
  return change(paths.map((from) => ({ from, to: `${folder}/${from.split("/")[1]}` })));
}

export async function renameFile(path: string, input: string) {
  const name = newName(String(input));
  if (!name) return { error: "Enter a name." };
  return change([{ from: path, to: `${path.split("/")[0]}/${name}` }]);
}
