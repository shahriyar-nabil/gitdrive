export const MAX_BYTES = 4 * 1024 * 1024;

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

// Accepts only "<known folder>/<file name>", so requests cannot reach other repo paths.
export function isStoredPath(path: string) {
  const [folder, name, ...rest] = path.split("/");
  return rest.length === 0 && Object.hasOwn(FOLDERS, folder) && !!name && name !== "." && name !== "..";
}
