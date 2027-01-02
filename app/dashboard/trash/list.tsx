"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Notice } from "@/components/notice";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/lib/files";
import type { TrashedFile } from "@/lib/github";
import { purgeFiles, restoreFiles, type State } from "../../actions";

export function TrashList({ files }: { files: TrashedFile[] }) {
  const [error, setError] = useState<string>();
  const [purging, setPurging] = useState<TrashedFile[]>();
  const [pending, start] = useTransition();

  const run = (action: () => Promise<State>) =>
    start(async () => {
      const result = await action().catch(() => ({ error: "Could not reach the server. Try again." }) as State);
      setError(result.error);
      setPurging(undefined);
    });

  if (!files.length) return <p className="rounded-xl border border-dashed py-12 text-center text-muted-foreground">Trash is empty.</p>;

  return (
    <div className="grid gap-3">
      <Notice error={error} />
      <Button variant="outline" size="sm" className="justify-self-end" disabled={pending} onClick={() => setPurging(files.slice(0, 1000))}>Empty trash</Button>
      <ul className="divide-y border-y text-sm">
        {files.map((f) => (
          <li key={f.path} className="flex items-center gap-2 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium" title={f.original}>{f.original}</span>
              <span className="text-xs text-muted-foreground">
                {formatSize(f.size)} · deleted {new Date(f.deletedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
              </span>
            </span>
            <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => restoreFiles([f.path]))}><RotateCcw aria-hidden />Restore</Button>
            <Button variant="ghost" size="icon-sm" aria-label={`Delete ${f.original} forever`} title="Delete forever" disabled={pending} onClick={() => setPurging([f])}><Trash2 aria-hidden /></Button>
          </li>
        ))}
      </ul>
      {purging && (
        <AlertDialog open onOpenChange={(open) => !open && !pending && setPurging(undefined)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete forever?</AlertDialogTitle>
              <AlertDialogDescription className="break-all">
                {purging.length === 1 ? purging[0].original : `${purging.length} files`} cannot be restored in gitdrive. A copy stays in the repository&apos;s Git history.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
              <Button variant="destructive" loading={pending} onClick={() => run(() => purgeFiles(purging.map((f) => f.path)))}>Delete forever</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
