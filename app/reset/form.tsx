"use client";

import { useActionState, useState } from "react";
import { Notice } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPassword } from "../actions";

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPassword, {});
  const [email, setEmail] = useState("");
  return (
    <Card className="px-2 py-6">
      <CardContent>
        <form action={action} className="grid gap-4">
          <div>
            <h1 className="mb-1 text-2xl">Reset password</h1>
            <p className="text-muted-foreground">
              Prove it is your account with a GitHub token for your connected repository. A{" "}
              <a className="underline underline-offset-4" href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">new token</a>{" "}
              works too, with access to that repository.
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="token">GitHub token</Label>
            <Input id="token" name="token" type="password" placeholder="github_pat_…" autoComplete="off" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">New password</Label>
            <Input id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
          </div>
          <Notice error={state.error} />
          <Button type="submit" size="lg" loading={pending}>{pending ? "Checking…" : "Reset password"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
