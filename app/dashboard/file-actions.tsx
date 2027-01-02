"use client";

import { useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { baseName } from "@/lib/files";
import type { StoredFile } from "@/lib/github";
import { addFolder, moveFiles, removeFiles, removeFolder, renameFile, renameFolder, type State } from "../actions";

export type Action = { kind: "rename" | "move" | "delete" | "newFolder" | "renameFolder" | "deleteFolder"; files: StoredFile[]; folder?: string };

const TITLES = { rename: "Rename file", move: "Move to folder", delete: "Move to Trash?", newFolder: "New folder", renameFolder: "Rename folder", deleteFolder: "Delete this folder?" };
const BUTTONS = { rename: "Rename", move: "Move", delete: "Move to Trash", newFolder: "Create", renameFolder: "Rename", deleteFolder: "Delete" };

type Props = { action: Action; folders: string[]; onClose: () => void; onDone: (openFolder?: string) => void };

/** The confirmation for every change: to files, or to the folder that is open. */
export function FileActionDialog({ action, folders, onClose, onDone }: Props) {
  const { kind, files, folder: open = "" } = action;
  const [name, setName] = useState(kind === "rename" ? files[0].name : kind === "renameFolder" ? baseName(open) : "");
  const [folder, setFolder] = useState(files[0]?.folder ?? "");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const what = kind === "newFolder" ? `Inside ${open || "All files"}` : kind === "renameFolder" ? open : files.length === 1 ? files[0].name : `${files.length} files`;
  const paths = files.map((f) => f.path);
  const parent = open.slice(0, Math.max(open.lastIndexOf("/"), 0));

  const submit = () =>
    start(async () => {
      const run: Promise<State> =
        kind === "delete" ? removeFiles(paths)
        : kind === "move" ? moveFiles(paths, folder)
        : kind === "rename" ? renameFile(paths[0], name)
        : kind === "newFolder" ? addFolder(open, name)
        : kind === "renameFolder" ? renameFolder(open, name)
        : removeFolder(open);
      const result = await run.catch(() => ({ error: "Could not reach the server. Try again." }) as State);
      if (result.error) return setError(result.error);
      // After renaming or deleting the open folder, go somewhere that still exists.
      onDone(kind === "deleteFolder" || kind === "renameFolder" ? parent : undefined);
    });

  return (
    <AlertDialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <AlertDialogContent>
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{TITLES[kind]}</AlertDialogTitle>
            <AlertDialogDescription className="break-all">
              {kind === "delete" ? `You can restore ${what} from Trash.` : kind === "deleteFolder" ? `The folder ${open} is removed and its files move to Trash.` : what}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {(kind === "rename" || kind === "newFolder" || kind === "renameFolder") && (
            <Input aria-label={kind === "newFolder" ? "Folder name" : "New name"} value={name} onChange={(e) => setName(e.target.value)} required maxLength={150} autoFocus />
          )}
          {kind === "move" && (
            <select aria-label="Folder" value={folder} onChange={(e) => setFolder(e.target.value)} className="h-9 rounded-lg border border-input bg-background px-2.5">
              {folders.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          )}
          <Notice error={error} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button type="submit" variant={kind === "delete" || kind === "deleteFolder" ? "destructive" : "default"} loading={pending}>
              {pending ? "Saving…" : BUTTONS[kind]}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
