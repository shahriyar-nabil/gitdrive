import { GitHubStatus } from "@/components/github-status";
import { PageTitle } from "@/components/page-title";
import { Badge } from "@/components/ui/badge";
import { SubmitButton } from "@/components/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { getConnection } from "@/lib/github";
import { disconnectRepo } from "../../actions";
import { ConnectForm } from "./form";

const link = "font-medium text-foreground underline underline-offset-4";

const steps = [
  {
    title: "Create a private repository",
    body: <>Open <a className={link} href="https://github.com/new" target="_blank" rel="noreferrer">github.com/new ↗</a>, name it, choose <b>Private</b> and tick <b>Add a README file</b>.</>,
  },
  {
    title: "Create a token for that repository only",
    body: <>Open <a className={link} href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">new fine-grained token ↗</a>. Under <b>Repository access</b> pick only your new repository. Set <b>Contents</b> to <b>Read and write</b>, then generate and copy it.</>,
  },
];

export default async function Settings() {
  const user = await requireUser();
  const data = getConnection(user.id);

  const setup = (
    <div className="grid gap-6">
      <ol className="grid gap-4">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            <Badge variant="outline" className="size-6 shrink-0">{i + 1}</Badge>
            <div>
              <h3 className="text-sm">{step.title}</h3>
              <p className="text-sm text-muted-foreground">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="border-t pt-6">
        <ConnectForm />
      </div>
    </div>
  );

  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <PageTitle eyebrow="Your account and storage" title="Settings" />

      <Card>
        <CardHeader>
          <CardTitle>GitHub repository</CardTitle>
          <CardDescription>Where your files are stored.</CardDescription>
        </CardHeader>
        <CardContent>
          {data ? (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                <div className="min-w-0">
                  <div><GitHubStatus userId={user.id} /></div>
                </div>
                <div className="flex gap-2">
                  <a className={buttonVariants({ variant: "outline" })} href={`https://github.com/${data.owner}/${data.repo}`} target="_blank" rel="noreferrer">Open on GitHub ↗</a>
                  <form action={disconnectRepo}><SubmitButton variant="destructive">Disconnect</SubmitButton></form>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Disconnecting removes the saved token. Your files stay in GitHub.</p>
              <details>
                <summary className="cursor-pointer text-sm font-medium">Change repository or token</summary>
                <div className="pt-4">{setup}</div>
              </details>
            </div>
          ) : setup}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription className="break-all">{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <a className="underline underline-offset-4" href="/dashboard/profile">Edit profile</a>
            <a className="underline underline-offset-4" href="/reset">Change password</a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
