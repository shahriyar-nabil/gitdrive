"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Download, Eye, FolderInput, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { Action } from "./file-actions";

export function FileMenu({ name, download, preview, onAction }: { name: string; download: string; preview?: string; onAction: (kind: Action["kind"]) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${name}`} />}>
        <MoreHorizontal aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {preview && <DropdownMenuItem render={<a href={preview} target="_blank" rel="noreferrer" />}><Eye aria-hidden />Preview</DropdownMenuItem>}
        <DropdownMenuItem render={<a href={download} />}><Download aria-hidden />Download</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction("rename")}><Pencil aria-hidden />Rename</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onAction("move")}><FolderInput aria-hidden />Move</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => onAction("delete")}><Trash2 aria-hidden />Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
