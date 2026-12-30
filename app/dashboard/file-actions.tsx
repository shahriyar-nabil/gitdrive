"use client";

import { useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { FOLDERS } from "@/lib/files";
import type { StoredFile } from "@/lib/github";
import { moveFiles, removeFiles, renameFile, type State } from "../actions";

export type Action = { kind: "rename" | "move" | "delete"; files: StoredFile[] };

/** The confirmation for rename, move and delete, for one file or several. */
export function FileActionDialog({ action, onClose, onDone }: { action: Action; onClose: () => void; onDone: () => void }) {
  const { kind, files } = action;
  const [name, setName] = useState(files[0].name);
  const [folder, setFolder] = useState(files[0].folder);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const what = files.length === 1 ? files[0].name : `${files.length} files`;
  const paths = files.map((f) => f.path);

  const submit = () =>
    start(async () => {
      const run: Promise<State> = kind === "delete" ? removeFiles(paths) : kind === "move" ? moveFiles(paths, folder) : renameFile(paths[0], name);
      const result = await run.catch(() => ({ error: "Could not reach the server. Try again." }) as State);
      if (result.error) return setError(result.error);
      onDone();
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <AlertDialogContent>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{kind === "rename" ? "Rename file" : kind === "move" ? "Move to folder" : files.length === 1 ? "Delete this file?" : `Delete ${files.length} files?`}</AlertDialogTitle>
            <AlertDialogDescription className="break-all">
              {kind === "delete" ? `${what} will be removed. Deleted files stay in the repository's Git history.` : what}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {kind === "rename" && <Input aria-label="New name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} autoFocus />}
          {kind === "move" && (
            <select aria-label="Folder" value={folder} onChange={(e) => setFolder(e.target.value)} className="h-9 rounded-lg border border-input bg-background px-2.5 capitalize">
              {Object.keys(FOLDERS).map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          )}
          <Notice error={error} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button type="submit" variant={kind === "delete" ? "destructive" : "default"} loading={pending}>
              {pending ? "Saving…" : kind === "rename" ? "Rename" : kind === "move" ? "Move" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
