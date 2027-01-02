import "server-only";
import { decrypt } from "./crypto";
import { db } from "./db";
import { baseName, type Change, dirName, fromTrash, isFolderPath, isStoredPath, KEEP } from "./files";
import { datesFromCommits, movedLine } from "./history";

const API = process.env.GITHUB_API_URL ?? "https://api.github.com";

export type Repo = { owner: string; repo: string; token: string };
export type StoredFile = { path: string; folder: string; name: string; size: number };
export type TrashedFile = { path: string; original: string; deletedAt: number; size: number };

export function github(token: string, path: string, init: RequestInit = {}) {
  return fetch(API + path, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "gitdrive",
      ...init.headers,
    },
  });
}

const contents = ({ owner, repo }: Repo, path: string) =>
  `/repos/${owner}/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;

export function getConnection(userId: string) {
  return db()
    .prepare("SELECT owner, repo, token_encrypted FROM github_connections WHERE user_id = ?")
    .get(userId) as { owner: string; repo: string; token_encrypted: string } | undefined;
}

export function getRepo(userId: string): Repo | null {
  const row = getConnection(userId);
  return row ? { owner: row.owner, repo: row.repo, token: decrypt(row.token_encrypted, userId) } : null;
}

/** Returns an error message, or null when the repository is private and writable. */
export async function checkRepo({ owner, repo, token }: Repo) {
  const res = await github(token, `/repos/${owner}/${repo}`);
  if (res.status === 401) return "GitHub rejected the token. Check that you copied all of it.";
  if (!res.ok) return "Repository not found. Check the name and that the token has access to it.";
  const info = await res.json();
  if (!info.private) return "That repository is public. Make it private first.";
  if (!info.permissions?.push) return "The token cannot write to that repository.";
  return null;
}

// Uploads must never land in a repository that has since been made public.
export async function listDrive(r: Repo): Promise<{ files: StoredFile[]; folders: string[]; trash: TrashedFile[] }> {
  const res = await github(r.token, `/repos/${r.owner}/${r.repo}/git/trees/HEAD?recursive=1`);
  if (res.status === 409 || res.status === 404) {
    const problem = await checkRepo(r);
    if (problem) throw new Error(problem);
    return { files: [], folders: [], trash: [] }; // empty repository
  }
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
  const { tree } = (await res.json()) as { tree: { path: string; type: string; size?: number }[] };
  const blobs = tree.filter((t) => t.type === "blob");
  return {
    files: blobs.filter((t) => isStoredPath(t.path)).map((t) => ({ path: t.path, folder: dirName(t.path), name: baseName(t.path), size: t.size ?? 0 })),
    folders: tree.filter((t) => t.type === "tree" && isFolderPath(t.path)).map((t) => t.path).sort(),
    trash: blobs.flatMap((t) => {
      const from = fromTrash(t.path);
      return from ? [{ path: t.path, size: t.size ?? 0, ...from }] : [];
    }),
  };
}

export const listFiles = async (r: Repo) => (await listDrive(r)).files;

export async function createFolder(r: Repo, folder: string) {
  const problem = await checkRepo(r);
  if (problem) throw new Error(problem);
  const res = await github(r.token, contents(r, `${folder}/${KEEP}`), { method: "PUT", body: JSON.stringify({ message: `Create folder ${folder}`, content: "" }) });
  if (res.status === 422) throw new Error(`${folder} already exists.`);
  if (!res.ok) throw new Error(`GitHub error ${res.status}`);
}

export async function uploadFile(r: Repo, folder: string, name: string, data: Buffer) {
  const problem = await checkRepo(r);
  if (problem) throw new Error(problem);

  const dot = name.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  let path = `${folder}/${name}`;
  // 422: a file already has this name, so keep both copies. 409: another commit landed first, so just retry.
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await github(r.token, contents(r, path), {
      method: "PUT",
      body: JSON.stringify({ message: `Upload ${path}`, content: data.toString("base64") }),
    });
    if (res.ok) return path;
    if (res.status !== 422 && res.status !== 409) throw new Error(`GitHub error ${res.status}`);
    if (res.status === 422) path = `${folder}/${base}-${Date.now().toString(36)}${ext}`;
  }
  throw new Error("Could not save the file. Please try again.");
}

export function readFile(r: Repo, path: string) {
  return github(r.token, contents(r, path), { headers: { Accept: "application/vnd.github.raw+json" } });
}

async function api<T>(r: Repo, path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await github(r.token, `/repos/${r.owner}/${r.repo}${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!res.ok) throw Object.assign(new Error(`GitHub error ${res.status}`), { status: res.status });
  return res.json() as Promise<T>;
}

/** Moves files (`to` set) or deletes them (`to` null) in one commit, without re-uploading anything. */
export async function changeFiles(r: Repo, plan: (existing: string[]) => Change[]) {
  const problem = await checkRepo(r);
  if (problem) throw new Error(problem);
  const { default_branch: branch } = await api<{ default_branch: string }>(r, "");

  for (let attempt = 0; attempt < 3; attempt++) {
    const head = (await api<{ object: { sha: string } }>(r, `/git/ref/heads/${branch}`)).object.sha;
    const base = (await api<{ tree: { sha: string } }>(r, `/git/commits/${head}`)).tree.sha;
    const { tree } = await api<{ tree: { path: string; sha: string; mode: string }[] }>(r, `/git/trees/${base}?recursive=1`);
    const existing = new Map(tree.filter((t) => t.mode !== "040000").map((t) => [t.path, t]));
    const changes = plan([...existing.keys()]).filter(({ from, to }) => from !== to);
    if (!changes.length) return;
    // Names differing only by case would collide when cloned on Windows or macOS.
    const taken = new Set(tree.map((t) => t.path.toLowerCase()));
    for (const { from } of changes) taken.delete(from.toLowerCase());

    const entries: { path: string; mode: string; type: "blob"; sha: string | null }[] = [];
    for (const { from, to } of changes) {
      const file = existing.get(from);
      if (!file) throw new Error("That file is no longer there. Reload the page.");
      entries.push({ path: from, mode: file.mode, type: "blob", sha: null });
      if (!to) continue;
      if (taken.has(to.toLowerCase())) throw new Error(`${to} already exists.`);
      taken.add(to.toLowerCase());
      entries.push({ path: to, mode: file.mode, type: "blob", sha: file.sha });
    }

    const { from, to } = changes[0];
    const verb = to === null ? "Remove" : to.startsWith(".trash/") ? "Delete" : from.startsWith(".trash/") ? "Restore" : "Move";
    const title = `${verb} ${changes.length === 1 ? from : `${changes.length} files`}`;
    const moved = changes.flatMap(({ from, to }) => (to ? [movedLine(from, to)] : []));
    const next = await api<{ sha: string }>(r, "/git/trees", "POST", { base_tree: base, tree: entries });
    const commit = await api<{ sha: string }>(r, "/git/commits", "POST", { message: [title, "", ...moved].join("\n").trim(), tree: next.sha, parents: [head] });
    try {
      await api(r, `/git/refs/heads/${branch}`, "PATCH", { sha: commit.sha });
      return;
    } catch (e) {
      // 422: something else was committed meanwhile. Start again from the new head.
      if ((e as { status?: number }).status !== 422) throw e;
    }
  }
  throw new Error("The repository is busy. Please try again.");
}

/** When each file was uploaded, read from gitdrive's own "Upload <path>" commits in one request. */
export async function uploadDates(r: Repo): Promise<Record<string, string>> {
  // ponytail: last 100 commits only, so older files have no date. Paginate if that matters.
  const res = await github(r.token, `/repos/${r.owner}/${r.repo}/commits?per_page=100`);
  if (!res.ok) return {};
  const commits = (await res.json()) as { commit: { message: string; committer: { date: string } } }[];
  return datesFromCommits(commits.map(({ commit }) => ({ message: commit.message, date: commit.committer.date })));
}
