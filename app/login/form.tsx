"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Notice } from "@/components/notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authenticate } from "../actions";

export function AuthForm({ mode, canSignUp }: { mode: "login" | "signup"; canSignUp: boolean }) {
  const [state, action, pending] = useActionState(authenticate, {});
  const [email, setEmail] = useState("");
  const signup = mode === "signup";
  return (
    <Card className="px-2 py-6">
      <CardContent>
        <form action={action} className="grid gap-4">
          <div>
            <p className="mb-1 font-mono text-xs tracking-widest text-muted-foreground uppercase">{signup ? "New account" : "Welcome back"}</p>
            <h2 className="text-2xl">{signup ? "Create your account" : "Log in"}</h2>
          </div>
          <input type="hidden" name="mode" value={mode} />
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" minLength={8} autoComplete={signup ? "new-password" : "current-password"} required />
          </div>
          <Notice error={state.error} ok={state.ok} />
          <Button type="submit" size="lg" loading={pending}>{pending ? "Please wait…" : signup ? "Sign up" : "Log in"}</Button>
          {!signup && <Link className={buttonVariants({ variant: "link" })} href="/reset">Forgot password?</Link>}
          {canSignUp && <Link className={buttonVariants({ variant: "link" })} href={signup ? "/login" : "/login?mode=signup"}>
            {signup ? "Already have an account? Log in" : "No account? Sign up"}
          </Link>}
        </form>
      </CardContent>
    </Card>
  );
}
