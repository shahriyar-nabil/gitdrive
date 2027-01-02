"use client";

import { ArrowDown, ArrowUp, Download, File, FileArchive, FileImage, FileSpreadsheet, FileText, Folder, FolderInput, FolderPlus, LayoutGrid, List, Pencil, Presentation, Search, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { baseName, dirName, formatSize, previewType } from "@/lib/files";
import type { StoredFile } from "@/lib/github";
import { matches, ranges } from "@/lib/search";
import { type Action, FileActionDialog } from "./file-actions";
import { FileMenu } from "./file-menu";
import { Notice } from "@/components/notice";
import { moveFiles } from "../actions";

const href = (path: string, preview = false) => `/api/file?${preview ? "preview&" : ""}path=${encodeURIComponent(path)}`;
// The size is part of the address, so a replaced file does not show its old cached cover.
const cover = (f: StoredFile) => `${href(f.path, true)}&v=${f.size}`;
const ICONS: Record<string, typeof File> = { pdf: FileText, documents: FileText, spreadsheets: FileSpreadsheet, presentations: Presentation, images: FileImage, archives: FileArchive };
// Covers are only drawn for small files, so the grid does not download very large ones.
const COVER_LIMIT = 5 * 1024 * 1024;
// The type folders keep their icons, including folders made inside them.
const iconFor = (folder: string) => {
  const top = folder.split("/")[0];
  return Object.hasOwn(ICONS, top) ? ICONS[top] : undefined;
};
const extension = (name: string) => (name.includes(".") ? name.split(".").pop()!.toUpperCase() : "FILE");

type SortKey = "name" | "type" | "size" | "date";
type Props = { files: StoredFile[]; folders: string[]; folder?: string; query: string; recent: boolean; dates: Record<string, string> };

// Searches and sorts the list already on the page, so results appear as you type.
export function Drive({ files, folders, folder: initialFolder, query: initialQuery, recent, dates }: Props) {
  const [query, setQuery] = useState(initialQuery);
  const [folder, setFolder] = useState(initialFolder ?? "");
  const [grid, setGrid] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: recent ? "date" : "name", down: recent });
  const input = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<Action | null>(null);
  const [dragged, setDragged] = useState<string[]>([]);
  const [over, setOver] = useState("");
  const [moved, setMoved] = useState<{ error?: string; ok?: string }>({});

  // Remember the chosen layout. Read after mount, so server and client first render match.
  useEffect(() => setGrid(localStorage.getItem("layout") === "grid"), []);
  const layout = (value: boolean) => {
    setGrid(value);
    localStorage.setItem("layout", value ? "grid" : "list");
  };

  // A sidebar link drops the search from the address without remounting this list, so follow it.
  const params = useSearchParams();
  useEffect(() => {
    if (params.has("q") || params.has("folder")) return;
    setQuery("");
    setFolder("");
  }, [params]);

  // "/" jumps to search, unless you are already typing somewhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || (e.target as HTMLElement).closest("input, textarea, [role=alertdialog]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keep the address bar in step, so reload and bookmarks keep the search.
  useEffect(() => {
    const params = new URLSearchParams();
    if (recent) params.set("view", "recent");
    if (folder) params.set("folder", folder);
    if (query) params.set("q", query);
    window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
  }, [recent, folder, query]);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = files.filter((f) => matches(f.path, words));
  const value = (f: StoredFile) =>
    sort.key === "size" ? f.size : sort.key === "date" ? (dates[f.path] ?? "") : sort.key === "type" ? extension(f.name) : f.name.toLowerCase();
  const shown = found
    // The top level lists everything. Inside a folder, a search also looks in the folders below it.
    .filter((f) => !folder || f.folder === folder || (words.length > 0 && f.folder.startsWith(`${folder}/`)))
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      return (x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name)) * (sort.down ? -1 : 1);
    });
  const inside = recent ? [] : folders.filter((name) => dirName(name) === folder);
  // Only what is on screen can be acted on, so a filter never hides part of a bulk delete.
  const picked = shown.filter((f) => selected.has(f.path));
  const toggle = (path: string) =>
    setSelected((old) => {
      const next = new Set(old);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  const downloadPicked = () => {
    window.location.href = picked.length === 1 ? href(picked[0].path) : `/api/zip?${new URLSearchParams(picked.map((f) => ["path", f.path]))}`;
  };
  const checkbox = (f: StoredFile) => (
    <input type="checkbox" className="size-4 shrink-0 cursor-pointer accent-brand" checked={selected.has(f.path)} onChange={() => toggle(f.path)} aria-label={`Select ${f.name}`} />
  );
  // Dragging a ticked file takes all ticked files with it.
  const draggable = (f: StoredFile) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      const paths = picked.some((p) => p.path === f.path) ? picked.map((p) => p.path) : [f.path];
      setDragged(paths);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", paths.join("\n"));
    },
    onDragEnd: () => { setDragged([]); setOver(""); },
  });
  const dropTarget = (target: string) => ({
    onDragOver: (e: React.DragEvent) => { if (dragged.length) { e.preventDefault(); setOver(target); } },
    onDragLeave: () => setOver(""),
    onDrop: async (e: React.DragEvent) => {
      e.preventDefault();
      const paths = dragged.filter((p) => dirName(p) !== target);
      setDragged([]);
      setOver("");
      if (!paths.length) return;
      setMoved({ ok: `Moving to ${target}…` });
      const result = await moveFiles(paths, target).catch(() => ({ error: "Could not reach the server. Try again." }));
      setSelected(new Set());
      setMoved("error" in result && result.error ? { error: result.error } : { ok: `Moved ${paths.length === 1 ? baseName(paths[0]) : `${paths.length} files`} to ${target}.` });
    },
  });
  const clear = () => {
    setQuery("");
    input.current?.focus();
  };

  const heading = (key: SortKey, label: string, className = "") => (
    <th className={`py-2 pr-3 font-normal ${className}`} aria-sort={sort.key === key ? (sort.down ? "descending" : "ascending") : "none"}>
      <button className="flex items-center gap-1" onClick={() => setSort({ key, down: sort.key === key && !sort.down })}>
        {label}
        {sort.key === key && (sort.down ? <ArrowDown aria-hidden className="size-3" /> : <ArrowUp aria-hidden className="size-3" />)}
      </button>
    </th>
  );
  const open = (f: StoredFile) => ({ href: href(f.path, !!previewType(f.name)), target: previewType(f.name) ? "_blank" : undefined, rel: "noreferrer" });
  const menu = (f: StoredFile) => <FileMenu name={f.name} download={href(f.path)} preview={previewType(f.name) ? href(f.path, true) : undefined} onAction={(kind) => setAction({ kind, files: [f] })} />;

  return (
    <>
      <div className="mb-5 flex gap-2">
        <div className="relative flex-1" role="search">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")} placeholder="Search files" aria-label="Search files" className="h-9 px-9" />
          {query && <Button variant="ghost" size="icon-sm" aria-label="Clear search" onClick={clear} className="absolute top-1/2 right-1 -translate-y-1/2"><X aria-hidden /></Button>}
        </div>
        <div className="flex gap-1 rounded-lg border p-0.5" role="group" aria-label="Layout">
          <Button variant={grid ? "ghost" : "secondary"} size="icon-sm" aria-label="List view" aria-pressed={!grid} onClick={() => layout(false)}><List aria-hidden /></Button>
          <Button variant={grid ? "secondary" : "ghost"} size="icon-sm" aria-label="Grid view" aria-pressed={grid} onClick={() => layout(true)}><LayoutGrid aria-hidden /></Button>
        </div>
      </div>

      {!recent && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <nav aria-label="Folder path" className="mr-auto flex min-w-0 flex-wrap items-center gap-1 text-sm">
              <button className="text-muted-foreground hover:text-foreground" onClick={() => setFolder("")}>{folder ? "All files" : "Folders"}</button>
              {folder.split("/").filter(Boolean).map((part, i, all) => (
                <span key={i} className="flex min-w-0 items-center gap-1">
                  <span aria-hidden className="text-muted-foreground">/</span>
                  <button {...dropTarget(all.slice(0, i + 1).join("/"))} className={`truncate rounded-sm font-medium ${over === all.slice(0, i + 1).join("/") ? "bg-brand-soft" : ""}`} aria-current={i === all.length - 1 ? "page" : undefined} onClick={() => setFolder(all.slice(0, i + 1).join("/"))}>{part}</button>
                </span>
              ))}
            </nav>
            {folder && (
              <>
                <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={`/dashboard/upload?folder=${encodeURIComponent(folder)}`}><Upload aria-hidden />Upload here</Link>
                <Button variant="ghost" size="icon-sm" aria-label="Rename folder" title="Rename folder" onClick={() => setAction({ kind: "renameFolder", files: [], folder })}><Pencil aria-hidden /></Button>
                <Button variant="ghost" size="icon-sm" aria-label="Delete folder" title="Delete folder" onClick={() => setAction({ kind: "deleteFolder", files: [], folder })}><Trash2 aria-hidden /></Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => setAction({ kind: "newFolder", files: [], folder })}><FolderPlus aria-hidden />New folder</Button>
          </div>
          <div className="mb-6 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
            {inside.map((name) => {
              const Icon = iconFor(name) ?? Folder;
              const count = found.filter((f) => f.folder === name || f.folder.startsWith(`${name}/`)).length;
              return (
                <button key={name} onClick={() => setFolder(name)} {...dropTarget(name)} className={`min-w-0 rounded-xl border p-3 text-left hover:bg-muted/50 ${over === name ? "border-brand bg-brand-soft" : ""}`}>
                  <Icon aria-hidden className="mb-2 size-5" />
                  <span className="block truncate text-sm font-medium" title={baseName(name)}>{baseName(name)}</span>
                  <span className="text-xs text-muted-foreground">{count} {count === 1 ? "file" : "files"}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {(moved.ok || moved.error) && <div className="mb-3"><Notice error={moved.error} ok={moved.ok} /></div>}

      {words.length > 0 && <p className="mb-3 text-sm text-muted-foreground" role="status">{shown.length} {shown.length === 1 ? "result" : "results"} for “{query.trim()}”</p>}

      {picked.length > 0 && (
        <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-lg border bg-background p-2 text-sm" role="toolbar" aria-label="Selected files">
          <span className="mr-auto px-1 font-medium" role="status">{picked.length} selected</span>
          {picked.length < shown.length && <Button variant="ghost" size="sm" onClick={() => setSelected(new Set(shown.map((f) => f.path)))}>Select all</Button>}
          <Button variant="outline" size="sm" onClick={downloadPicked}><Download aria-hidden />Download</Button>
          <Button variant="outline" size="sm" onClick={() => setAction({ kind: "move", files: picked })}><FolderInput aria-hidden />Move</Button>
          <Button variant="destructive" size="sm" onClick={() => setAction({ kind: "delete", files: picked })}><Trash2 aria-hidden />Delete</Button>
          <Button variant="ghost" size="icon-sm" aria-label="Clear selection" onClick={() => setSelected(new Set())}><X aria-hidden /></Button>
        </div>
      )}
      {action && <FileActionDialog action={action} folders={folders} onClose={() => setAction(null)} onDone={(next) => { setAction(null); setSelected(new Set()); if (next !== undefined) setFolder(next); }} />}

      {shown.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed py-12 text-center">
          <p className="text-muted-foreground">{words.length ? "No matching files." : folder ? "This folder has no files." : "No files yet."}</p>
          {words.length || folder ? (
            <Button variant="outline" onClick={() => { setFolder(""); clear(); }}>Show all files</Button>
          ) : (
            <Link className={buttonVariants()} href="/dashboard/upload">Upload your first file ↗</Link>
          )}
        </div>
      ) : grid ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
          {shown.map((f) => {
            const type = previewType(f.name);
            return (
              <li key={f.path} className="min-w-0" {...draggable(f)}>
                <Card size="sm">
                  <CardContent className="grid min-w-0 grid-cols-1 gap-1">
                    <a {...open(f)} draggable={false} aria-label={`${type ? "Preview" : "Download"} ${f.name}`} className="mb-1 grid h-32 grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden rounded-lg bg-brand-soft">
                      {f.size > COVER_LIMIT ? (
                        <span className="font-mono font-medium text-brand">{extension(f.name)}</span>
                      ) : type?.startsWith("image/") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img draggable={false} className="size-full object-cover" src={cover(f)} alt="" loading="lazy" />
                      ) : type ? (
                        // The browser draws the first page itself. Some mobile browsers leave this blank.
                        <iframe className="pointer-events-none h-full w-[calc(100%+18px)] justify-self-start border-0 bg-white [color-scheme:light]" src={`${cover(f)}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`} title="" tabIndex={-1} loading="lazy" aria-hidden />
                      ) : (
                        <span className="font-mono font-medium text-brand">{extension(f.name)}</span>
                      )}
                    </a>
                    <div className="flex items-center gap-2">
                      {checkbox(f)}
                      <span className="min-w-0 flex-1 truncate font-medium" title={f.name}><Highlight text={f.name} words={words} /></span>
                      {menu(f)}
                    </div>
                    <span className="text-xs text-muted-foreground">{f.folder} · {formatSize(f.size)}</span>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <table className="w-full table-fixed text-left text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="w-8">
                <input type="checkbox" className="size-4 cursor-pointer accent-brand align-middle" aria-label="Select all" checked={picked.length === shown.length} onChange={(e) => setSelected(new Set(e.target.checked ? shown.map((f) => f.path) : []))} />
              </th>
              {heading("name", "Name")}
              {recent && heading("date", "Uploaded", "hidden w-28 sm:table-cell")}
              {heading("type", "Type", "hidden w-20 sm:table-cell")}
              {heading("size", "Size", "w-20")}
              <th className="w-10"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((f) => {
              const Icon = iconFor(f.folder) ?? File;
              return (
                <tr key={f.path} {...draggable(f)} className={`border-b hover:bg-muted/50 ${selected.has(f.path) ? "bg-brand-soft" : ""}`}>
                  <td className="align-middle">{checkbox(f)}</td>
                  <td className="py-2 pr-3">
                    <a {...open(f)} draggable={false} className="flex items-center gap-2" title={f.name}>
                      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate font-medium"><Highlight text={f.name} words={words} /></span>
                    </a>
                  </td>
                  {recent && <td className="hidden text-muted-foreground sm:table-cell">{dates[f.path] ? new Date(dates[f.path]).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "—"}</td>}
                  <td className="hidden text-muted-foreground sm:table-cell">{extension(f.name)}</td>
                  <td className="text-muted-foreground">{formatSize(f.size)}</td>
                  <td className="text-right">{menu(f)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}

function Highlight({ text, words }: { text: string; words: string[] }) {
  let end = 0;
  const parts = ranges(text, words).flatMap(([from, to]) => {
    const before = text.slice(end, from);
    end = to;
    return [before, <mark key={from} className="rounded-sm bg-brand/30 text-inherit">{text.slice(from, to)}</mark>];
  });
  return <>{parts}{text.slice(end)}</>;
}
