"use client";

import { useActionState, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Notice } from "@/components/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfile } from "../../actions";

// Shrunk in the browser, so only a small file is sent and stored.
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 256 / Math.max(image.width, image.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function ProfileForm({ email, name: savedName, avatar: savedAvatar }: { email: string; name: string; avatar: string }) {
  const [state, action, pending] = useActionState(updateProfile, {});
  const [name, setName] = useState(savedName);
  const [avatar, setAvatar] = useState(savedAvatar);
  const [problem, setProblem] = useState<string>();
  return (
    <form action={action} className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={name || email} src={avatar} className="size-24 text-3xl" />
        <label className={buttonVariants({ variant: "outline" })}>
          Choose picture
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) shrink(file).then((url) => { setAvatar(url); setProblem(undefined); }, () => setProblem("That picture could not be read."));
            }}
          />
        </label>
        {avatar && <Button type="button" variant="ghost" onClick={() => setAvatar("")}>Remove</Button>}
      </div>
      <input type="hidden" name="avatar" value={avatar} />
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" value={email} readOnly className="text-muted-foreground" />
      </div>
      <Notice error={problem ?? state.error} ok={state.ok} />
      <Button type="submit" size="lg" loading={pending}>{pending ? "Saving…" : "Save profile"}</Button>
    </form>
  );
}
