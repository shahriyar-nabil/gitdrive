"use client";

import { useActionState, useState } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { connectRepo } from "../../actions";

export function ConnectForm() {
  const [state, action, pending] = useActionState(connectRepo, {});
  const [repository, setRepository] = useState("");
  return (
    <form action={action} className="grid gap-3">
      <div className="grid gap-2">
        <Label htmlFor="repository">Repository</Label>
        <Input id="repository" name="repository" placeholder="username/my-files" required value={repository} onChange={(e) => setRepository(e.target.value)} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="token">Token</Label>
        <Input id="token" name="token" type="password" placeholder="github_pat_…" autoComplete="off" required />
      </div>
      <Notice error={state.error} ok={state.ok} />
      <Button type="submit" size="lg" loading={pending}>{pending ? "Checking…" : "Connect"}</Button>
      <p className="text-xs text-muted-foreground">The token is encrypted before it is saved.</p>
    </form>
  );
}
