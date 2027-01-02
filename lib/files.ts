export const MAX_BYTES = 50 * 1024 * 1024; // GitHub refuses 100 MB and warns above 50 MB

// Folder in the repository -> extensions that go into it. Edit to change the layout.
export const FOLDERS: Record<string, string[]> = {
  pdf: ["pdf"],
  documents: ["doc", "docx", "odt", "rtf", "txt", "md"],
  spreadsheets: ["xls", "xlsx", "ods", "csv", "tsv"],
  presentations: ["ppt", "pptx", "odp"],
  images: ["png", "jpg", "jpeg", "gif", "webp", "svg", "heic"],
  archives: ["zip", "rar", "7z", "tar", "gz"],
  other: [],
};

// Types safe to open in the browser. Never add HTML or SVG: they can run scripts on this site.
const PREVIEW_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  csv: "text/plain; charset=utf-8",
};

export function previewType(name: string) {
  const ext = name.split(".").pop()!.toLowerCase();
  return name.includes(".") && Object.hasOwn(PREVIEW_TYPES, ext) ? PREVIEW_TYPES[ext] : undefined;
}

export const formatSize = (n: number) => (n < 1024 * 1024 ? `${Math.ceil(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export function folderFor(name: string) {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return Object.keys(FOLDERS).find((f) => FOLDERS[f].includes(ext)) ?? "other";
}

/** Removes path separators, control characters and whatever Windows cannot check out. */
export function safeName(name: string) {
  const clean = name.normalize("NFC").replace(/[\/\\\x00-\x1f\x7f<>:"|?*]/g, "_").replace(/^\.+/, "").replace(/[. ]+$/, "").trim();
  return clean.slice(-150) || "file";
}

/** A name a person typed, or null if it is empty. */
export const newName = (input: string) => (input.trim() ? safeName(input) : null);

// Hidden names are refused, so a request cannot reach .github, .git or the trash. "." and ".." start with a dot too.
const isPart = (part: string) => !!part && !part.startsWith(".") && !/[\\\x00-\x1f\x7f]/.test(part);
const parts = (path: string) => path.split("/");

export const isFolderPath = (path: string) => parts(path).length <= 8 && parts(path).every(isPart);
/** A file a request may touch: inside at least one folder, so README and other root files stay out. */
export const isStoredPath = (path: string) => path.includes("/") && parts(path).length <= 9 && parts(path).every(isPart);

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const dirName = (path: string) => path.slice(0, Math.max(path.lastIndexOf("/"), 0));

/** Git keeps no empty folders, so a new folder holds this file. */
export const KEEP = ".gitkeep";

// A deleted file waits at .trash/<time deleted, base 36>/<its old path>.
export const trashPath = (path: string, at = Date.now()) => `.trash/${at.toString(36)}/${path}`;

/** Where a trashed file came from and when it was deleted, or null if this is not a trash path. */
export function fromTrash(path: string) {
  const [, stamp, original] = path.match(/^\.trash\/([0-9a-z]+)\/(.+)$/) ?? [];
  return original && isStoredPath(original) ? { original, deletedAt: parseInt(stamp, 36) } : null;
}

/** name.ext, or name-<suffix>.ext when something already has that name. */
export function freePath(path: string, taken: Set<string>) {
  if (!taken.has(path.toLowerCase())) return path;
  const name = baseName(path);
  const dot = name.lastIndexOf(".");
  const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  for (let i = 2; ; i++) {
    const next = `${dirName(path)}/${base}-${i}${ext}`;
    if (!taken.has(next.toLowerCase())) return next;
  }
}

export type Change = { from: string; to: string | null };

/** Puts trashed files back where they were, never over a newer file. `existing` is every path in the repository. */
export function restorePlan(paths: string[], existing: string[]): Change[] {
  const taken = new Set(existing.map((p) => p.toLowerCase()));
  return paths.map((from) => {
    const to = freePath(fromTrash(from)!.original, taken);
    taken.add(to.toLowerCase());
    return { from, to };
  });
}

/** Renames a folder (`to` set), or moves its files to the trash (`to` null). */
export function folderPlan(existing: string[], folder: string, to: string | null): Change[] {
  const inside = existing.filter((p) => p.startsWith(`${folder}/`));
  if (!inside.length) throw new Error("That folder is no longer there. Reload the page.");
  if (to === null)
    // Only our own placeholder and visible files. Other hidden files in the folder are left alone.
    return inside.flatMap((from): Change[] => (baseName(from) === KEEP ? [{ from, to: null }] : isStoredPath(from) ? [{ from, to: trashPath(from) }] : []));
  const prefix = `${to.toLowerCase()}/`;
  if (existing.some((p) => !p.startsWith(`${folder}/`) && (p.toLowerCase() === to.toLowerCase() || p.toLowerCase().startsWith(prefix))))
    throw new Error(`${to} already exists.`);
  return inside.map((from) => ({ from, to: to + from.slice(folder.length) }));
}
