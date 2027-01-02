"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { encrypt } from "@/lib/crypto";
import { baseName, type Change, dirName, folderPlan, fromTrash, isFolderPath, isStoredPath, newName, restorePlan, trashPath } from "@/lib/files";
import { changeFiles, checkRepo, createFolder, getConnection, getRepo, listDrive, type Repo } from "@/lib/github";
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

// Every change to the repository goes through here: it checks the login and reports problems to the dialog.
async function change(work: (repo: Repo) => Promise<void>): Promise<State> {
  const user = await requireUser();
  const repo = getRepo(user.id);
  if (!repo) return { error: "Connect GitHub in Settings first." };
  try {
    await work(repo);
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}

// Server actions can be called with any arguments, so every path is checked before it is used.
async function changePaths(paths: string[], valid: (path: string) => unknown, plan: (existing: string[]) => Change[]) {
  await requireUser();
  if (!Array.isArray(paths) || !paths.length || paths.length > 1000 || !paths.every((p) => typeof p === "string" && valid(p))) return { error: "Select between 1 and 1000 files." };
  return change((repo) => changeFiles(repo, plan));
}

export async function removeFiles(paths: string[]) {
  return changePaths(paths, isStoredPath, () => paths.map((from) => ({ from, to: trashPath(from) })));
}

export async function restoreFiles(paths: string[]) {
  return changePaths(paths, fromTrash, (existing) => restorePlan(paths, existing));
}

export async function purgeFiles(paths: string[]) {
  return changePaths(paths, fromTrash, () => paths.map((from) => ({ from, to: null })));
}

export async function moveFiles(paths: string[], folder: string) {
  if (!isFolderPath(String(folder))) return { error: "Choose a folder." };
  return changePaths(paths, isStoredPath, () => paths.map((from) => ({ from, to: `${folder}/${baseName(from)}` })));
}

export async function renameFile(path: string, input: string) {
  const name = newName(String(input));
  if (!name) return { error: "Enter a name." };
  return changePaths([path], isStoredPath, () => [{ from: path, to: `${dirName(path)}/${name}` }]);
}

const join = (parent: string, name: string) => (parent ? `${parent}/${name}` : name);

export async function addFolder(parent: string, input: string): Promise<State> {
  const name = newName(String(input));
  const path = join(String(parent), name ?? "");
  if (!name || !isFolderPath(path)) return { error: "Enter a folder name. Folders can be 8 deep." };
  return change(async (repo) => {
    // Names differing only by case would collide when cloned on Windows or macOS.
    const { folders } = await listDrive(repo);
    if (folders.some((f) => f.toLowerCase() === path.toLowerCase())) throw new Error(`${path} already exists.`);
    await createFolder(repo, path);
  });
}

export async function renameFolder(folder: string, input: string): Promise<State> {
  const name = newName(String(input));
  if (!name || !isFolderPath(String(folder))) return { error: "Enter a name." };
  return change((repo) => changeFiles(repo, (existing) => folderPlan(existing, folder, join(dirName(folder), name))));
}

export async function removeFolder(folder: string): Promise<State> {
  if (!isFolderPath(String(folder))) return { error: "Choose a folder." };
  return change((repo) => changeFiles(repo, (existing) => folderPlan(existing, folder, null)));
}
