import { Trash2 } from "lucide-react";
import Link from "next/link";
import { Notice } from "@/components/notice";
import { Avatar } from "@/components/avatar";
import { PageTitle } from "@/components/page-title";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatSize } from "@/lib/files";
import { getRepo, listDrive, type StoredFile, uploadDates } from "@/lib/github";
import { requireUser } from "@/lib/auth";
import { Drive } from "./drive";

export default async function Uploads({ searchParams }: { searchParams: Promise<{ folder?: string; q?: string; view?: string }> }) {
  const { folder, q = "", view } = await searchParams;
  const recent = view === "recent";
  const user = await requireUser();
  let files: StoredFile[] = [];
  let folders: string[] = [];
  let repo = null;
  let dates: Record<string, string> = {};
  let error = "";
  try {
    repo = getRepo(user.id);
    if (repo) [{ files, folders }, dates] = await Promise.all([listDrive(repo), recent ? uploadDates(repo) : {}]);
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <>
      {!recent && (
        <Link href="/dashboard/profile" className="mb-4 flex w-fit max-w-full items-center gap-3 rounded-lg">
          <Avatar name={user.name || user.email} src={user.avatar} className="size-12 text-lg" />
          <span className="min-w-0">
            <span className="block truncate font-medium">{user.name ? `Welcome, ${user.name}` : "Welcome"}</span>
            <span className="block truncate text-sm text-muted-foreground">{user.name ? user.email : "Add your name and picture"}</span>
          </span>
        </Link>
      )}
      <PageTitle
        eyebrow={repo ? `${repo.owner}/${repo.repo} · ${files.length} ${files.length === 1 ? "file" : "files"} · ${formatSize(files.reduce((sum, f) => sum + f.size, 0))}` : "Not connected"}
        title={recent ? "Recent" : "My uploads"}
      />
      {error && (
        <div className="grid justify-items-start gap-3">
          <Notice error={error} />
          <Link className={buttonVariants({ variant: "outline" })} href="/dashboard/settings">Check Settings</Link>
        </div>
      )}
      {!error && !repo && <Empty text="Connect your private GitHub repository to start saving files." href="/dashboard/settings" action="Connect GitHub ↗" />}
      {!error && repo && (
        <>
          <Link href="/dashboard/trash" className={buttonVariants({ variant: "outline", size: "sm", className: "mb-4" })}><Trash2 aria-hidden />Trash</Link>
          <Drive key={view ?? "all"} files={files} folders={folders} folder={folder} query={String(q)} recent={recent} dates={dates} />
        </>
      )}
    </>
  );
}

function Empty({ text, href, action }: { text: string; href: string; action: string }) {
  return (
    <Card>
      <CardContent className="grid justify-items-start gap-3">
        <p>{text}</p>
        <Link className={buttonVariants()} href={href}>{action}</Link>
      </CardContent>
    </Card>
  );
}
