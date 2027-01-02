import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getUser } from "@/lib/auth";
import { FOLDERS, MAX_BYTES } from "@/lib/files";
import { Header } from "../header";

export const metadata: Metadata = { title: "Help · gitdrive" };

const limit = `${MAX_BYTES / 1024 / 1024} MB`;
const link = "font-medium text-foreground underline underline-offset-4";
const out = { className: link, target: "_blank", rel: "noreferrer" };

const sections: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "what",
    title: "What gitdrive is",
    body: (
      <>
        <p>gitdrive is a place to keep your documents. Every file you upload is saved in <b>your own private GitHub repository</b>, so you keep control of it and can reach it on GitHub without gitdrive.</p>
        <p>Three words help: a <b>repository</b> is a folder on GitHub that remembers its history. A <b>commit</b> is one saved change. A <b>token</b> is a special password that lets an app do only what you allow.</p>
      </>
    ),
  },
  {
    id: "start",
    title: "Getting started",
    body: (
      <ol className="list-decimal space-y-2 pl-5">
        <li>Create an account here with your email and a password of at least 8 characters. Only the first account can be created unless the owner opens sign-up.</li>
        <li>Create a <a {...out} href="https://github.com/new">new GitHub repository</a>. Choose <b>Private</b> and tick <b>Add a README file</b>.</li>
        <li>Create a <a {...out} href="https://github.com/settings/personal-access-tokens/new">fine-grained token</a>. Under <b>Repository access</b> pick only that repository, and set <b>Contents</b> to <b>Read and write</b>.</li>
        <li>Open <b>Settings</b>, enter the repository as <code className="font-mono">username/repository</code>, paste the token and select <b>Connect</b>.</li>
      </ol>
    ),
  },
  {
    id: "upload",
    title: "Uploading",
    body: (
      <>
        <p>Open <b>Upload</b>, then drag files in or select <b>Browse files</b>. You can add several at once. Each file can be up to <b>{limit}</b>.</p>
        <p>Keep the page open until they finish. A file with a name that already exists is saved under a new name, so nothing is overwritten.</p>
        <p>Files are sorted into folders by type:</p>
        <ul className="list-disc pl-5">
          {Object.entries(FOLDERS).map(([folder, types]) => (
            <li key={folder}><code className="font-mono">{folder}/</code> {types.length ? types.join(", ") : "everything else"}</li>
          ))}
        </ul>
      </>
    ),
  },
  {
    id: "find",
    title: "Finding and opening files",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li><b>Search</b> matches file names, types and folders, not the text inside files. Press <kbd className="font-mono">/</kbd> to start and <kbd className="font-mono">Esc</kbd> to clear.</li>
        <li>Select a folder card to open it. Use the list or grid button to change the view.</li>
        <li>Use <b>New folder</b> to make your own. <b>Upload here</b> saves into the folder you have open, and the buttons next to it rename or delete it.</li>
        <li><b>Recent</b> shows the newest uploads first. Older files may have no date.</li>
        <li>PDFs, PNG, JPG, GIF, WebP and text files open in the browser. Other types download.</li>
        <li>The <b>⋯</b> button has Preview, Download, Rename, Move and Delete.</li>
        <li>Drag files onto a folder to move them. Ticked files move together.</li>
        <li>Tick several files to download them as one zip, move them or delete them together.</li>
        <li>Deleted files wait on the <b>Trash</b> page. Restore them, or remove them for good.</li>
      </ul>
    ),
  },
  {
    id: "safety",
    title: "Privacy and safety",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li><b>Deleting is not erasing.</b> A deleted file goes to Trash, and stays in the repository&apos;s Git history even after you remove it from there. Never upload anything that must be destroyable.</li>
        <li>Your password is stored only as a scrambled hash. Your token is encrypted.</li>
        <li>Whoever runs this copy of gitdrive holds the encryption key and could use your token. Only use a copy run by someone you trust, and give the token one repository only.</li>
        <li>Keep the repository private. Uploads are refused if it is public.</li>
        <li>Forgot your password? Select <b>Forgot password?</b> on the login page and confirm with a GitHub token for your repository.</li>
        <li>Disconnecting removes the saved token here. To cancel it completely, also delete it <a {...out} href="https://github.com/settings/personal-access-tokens">on GitHub</a>.</li>
      </ul>
    ),
  },
  {
    id: "limits",
    title: "Limits",
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>{limit} per file.</li>
        <li>GitHub is meant for code, not as a general file store. It suits personal documents. Aim to keep the repository under 1 GB.</li>
        <li>GitHub limits how many requests you can make each hour. Very large batches, or opening grid view many times, can reach it. Wait a while and try again.</li>
      </ul>
    ),
  },
  {
    id: "trouble",
    title: "When something goes wrong",
    body: (
      <dl className="space-y-3">
        {[
          ["GitHub rejected the token", "Copy the whole token again. It may also have expired, so create a new one."],
          ["Repository not found", "Check the spelling, and that the token has access to that repository."],
          ["That repository is public", "Change it to private in the repository's settings on GitHub."],
          ["The token cannot write", "Set Contents to Read and write."],
          ["Too many attempts", "Wait 15 minutes before logging in again."],
          ["Forgot your password", "Use Forgot password? on the login page, with a GitHub token for your connected repository."],
        ].map(([problem, fix]) => (
          <div key={problem}>
            <dt className="font-medium text-foreground">{problem}</dt>
            <dd>{fix}</dd>
          </div>
        ))}
      </dl>
    ),
  },
  {
    id: "disclaimer",
    title: "Open source and disclaimer",
    body: (
      <>
        <p>gitdrive is an open source project built by <a {...out} href="https://shahriyar-nabil.pages.dev/">Shahriyar Nabil</a> and released under the <a {...out} href="https://github.com/shahriyar-nabil/gitdrive/blob/main/LICENSE">MIT license</a>. You are free to use, copy and change it.</p>
        <p><b>It is provided “as is”, without warranty of any kind.</b> You use it at your own risk. To the extent the law allows, the developer is not responsible for any loss or damage from using it, including lost or exposed files, a leaked token, or interrupted access.</p>
        <p>Keep your own backup of important files, protect your GitHub token, and follow GitHub’s terms of service. gitdrive is not affiliated with GitHub.</p>
      </>
    ),
  },
];

export default async function Help() {
  const user = await getUser();
  return (
    <>
      <Header>
        <Link className={buttonVariants({ variant: "outline" })} href={user ? "/dashboard" : "/login"}>{user ? "Back to my files" : "Log in"}</Link>
      </Header>
      <main className="mx-auto max-w-3xl px-5 pt-10 pb-20">
        <h1 className="mb-2 text-3xl">How gitdrive works</h1>
        <p className="mb-6 text-muted-foreground">Everything you need to use it safely.</p>
        <nav className="mb-6 flex flex-wrap gap-2" aria-label="On this page">
          {sections.map((s) => <a key={s.id} href={`#${s.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>{s.title}</a>)}
        </nav>
        <div className="grid gap-4">
          {sections.map((s) => (
            <Card key={s.id} id={s.id} className="scroll-mt-20">
              <CardContent className="space-y-3 text-muted-foreground [&_b]:text-foreground">
                <h2 className="text-lg text-foreground">{s.title}</h2>
                {s.body}
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="mt-6 text-muted-foreground">Running gitdrive yourself? <a {...out} href="https://github.com/shahriyar-nabil/gitdrive/blob/main/docs/GUIDE.md">Read the installation guide</a>.</p>
      </main>
    </>
  );
}
