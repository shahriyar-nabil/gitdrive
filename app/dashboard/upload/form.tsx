"use client";

import { Check, CircleAlert, CloudUpload, LoaderCircle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { folderFor, MAX_BYTES } from "@/lib/files";

type Item = { id: number; name: string; percent: number; done?: string; error?: string };

export function UploadForm({ folder }: { folder: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const nextId = useRef(0);
  // One at a time: parallel commits to the same branch conflict on GitHub.
  const queue = useRef(Promise.resolve());
  const cancels = useRef(new Map<number, () => void>());
  const cancelled = useRef(new Set<number>());

  const update = (id: number, change: Partial<Item>) =>
    setItems((list) => list.map((item) => (item.id === id ? { ...item, ...change } : item)));

  // Closing or reloading now would lose the files still waiting.
  const busy = items.some((item) => !item.done && !item.error);
  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    document.body.dataset.uploading = "1"; // the Windows app waits for this before it restarts to update
    return () => {
      window.removeEventListener("beforeunload", warn);
      delete document.body.dataset.uploading;
    };
  }, [busy]);

  function send(id: number, file: File) {
    return new Promise<void>((resolve) => {
      if (cancelled.current.has(id)) return resolve();
      const xhr = new XMLHttpRequest();
      cancels.current.set(id, () => xhr.abort());
      xhr.upload.onprogress = (e) => update(id, { percent: Math.round((e.loaded / e.total) * 100) });
      xhr.onload = () => {
        let body: { path?: string; error?: string } = {};
        try { body = JSON.parse(xhr.responseText); } catch {}
        if (body.path) {
          update(id, { done: body.path });
          router.refresh();
        } else update(id, { error: body.error ?? "Upload failed." });
      };
      xhr.onerror = () => update(id, { error: "Upload failed. Check your connection." });
      xhr.onloadend = () => resolve();
      const data = new FormData();
      data.set("file", file);
      data.set("folder", folder);
      xhr.open("POST", "/api/file");
      xhr.send(data);
    });
  }

  function add(files: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      const id = nextId.current++;
      const error = file.size > MAX_BYTES ? `Larger than ${MAX_BYTES / 1024 / 1024} MB` : undefined;
      setItems((list) => [...list, { id, name: file.name, percent: 0, error }]);
      if (!error) queue.current = queue.current.then(() => send(id, file));
    }
  }

  function dismiss(id: number) {
    cancelled.current.add(id);
    cancels.current.get(id)?.();
    setItems((list) => list.filter((item) => item.id !== id));
  }

  return (
    <div className="grid gap-3">
      <div className="grid gap-3">
          {/* A label, so a click or Enter on the hidden input opens the file picker. */}
          <label
            className={`grid cursor-pointer justify-items-center gap-1 rounded-xl border border-dashed bg-muted/30 px-6 py-16 text-center transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/50 ${dragging ? "border-brand bg-brand-soft" : "border-foreground/20"}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
            onDrop={(e) => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files); }}
          >
            <span className="mb-3 grid size-10 place-items-center rounded-lg border bg-background">
              <CloudUpload aria-hidden className="size-5" />
            </span>
            <span className="text-sm font-medium">{dragging ? "Drop to upload" : "Drag and drop files here"}</span>
            <span className="text-xs text-muted-foreground">or select them from your device</span>
            <span className={buttonVariants({ variant: "outline", className: "mt-3" })}>Browse files</span>
            <input type="file" multiple className="sr-only" aria-label="Choose files" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="break-all">{folder ? `Uploading into ${folder}/` : "Sorted into folders by file type"}</span>
            <Badge variant="secondary">Upload limit: {MAX_BYTES / 1024 / 1024} MB per file</Badge>
          </div>
      </div>
      <ul className="grid gap-2" aria-live="polite">
        {items.map((item) => {
          // Once every byte has reached the server it commits to GitHub, which cannot be cancelled.
          const saving = !item.done && !item.error && item.percent === 100;
          const Icon = item.done ? Check : item.error ? CircleAlert : LoaderCircle;
          return (
            <li key={item.id} className="flex items-center gap-3 rounded-xl border bg-card p-2 pr-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
                <Icon aria-hidden className={`size-4 ${Icon === LoaderCircle ? "animate-spin" : item.error ? "text-destructive" : "text-brand"}`} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{item.name}</p>
                <p className={`truncate text-xs ${item.error ? "text-destructive" : "text-muted-foreground"}`}>
                  {item.error ?? (item.done ? `Saved to ${item.done}` : saving ? "Saving to GitHub…" : item.percent ? `Uploading · ${item.percent}%` : `Waiting · ${folder || folderFor(item.name)}/`)}
                </p>
              </div>
              {!saving && (
                <Button variant="ghost" size="icon" aria-label={`${item.done || item.error ? "Dismiss" : "Cancel"} ${item.name}`} onClick={() => dismiss(item.id)}>
                  <X />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
