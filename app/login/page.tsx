import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { getUser, signupOpen } from "@/lib/auth";
import { Header } from "../header";
import { AuthForm } from "./form";

const steps = [
  ["Sign up", "Create an account with an email and password."],
  ["Connect GitHub", "Link a private repository with a token limited to it."],
  ["Upload", "Each file is committed to a folder for its type."],
];

export default async function Login({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  if (await getUser()) redirect("/dashboard");
  const canSignUp = signupOpen();
  const mode = canSignUp && (await searchParams).mode === "signup" ? "signup" : "login";
  return (
    <>
      <Header>
        <Link className={buttonVariants({ variant: "ghost" })} href="/help">How it works</Link>
      </Header>
      <main className="mx-auto grid max-w-6xl content-start gap-x-16 px-5 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_400px] lg:[grid-template-areas:'intro_auth'_'how_auth'] lg:pt-16">
        <section className="lg:[grid-area:intro]">
          <p className="mb-4 font-mono text-xs tracking-widest text-muted-foreground uppercase">Open source · Self-hosted</p>
          <h1 className="mb-6 text-4xl font-extrabold sm:text-6xl">Your documents, stored in your own GitHub.</h1>
          <p className="max-w-lg text-lg text-muted-foreground">gitdrive commits every upload to your private repository. No storage bill and no lock-in.</p>
        </section>
        <div className="mt-7 self-center lg:mt-0 lg:[grid-area:auth]">
          <AuthForm key={mode} mode={mode} canSignUp={canSignUp} />
        </div>
        <ol className="mt-10 lg:[grid-area:how]">
          {steps.map(([title, text], i) => (
            <li key={title} className="flex gap-4 border-t py-4">
              <Badge className="size-7 bg-brand-soft font-mono text-brand">{i + 1}</Badge>
              <div>
                <h3 className="text-lg">{title}</h3>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
