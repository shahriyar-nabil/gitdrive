import Link from "next/link";
import { Suspense } from "react";
import { checkRepo, getRepo } from "@/lib/github";

// Asks GitHub rather than trusting the saved row, so an expired or revoked token shows up.
export function GitHubStatus({ userId }: { userId: string }) {
  return (
    <Suspense fallback={<Status dot="bg-muted-foreground animate-pulse" text="Checking GitHub…" />}>
      <Check userId={userId} />
    </Suspense>
  );
}

async function Check({ userId }: { userId: string }) {
  let repo = null;
  let problem: string | null = null;
  try {
    repo = getRepo(userId);
    if (repo) problem = await checkRepo(repo);
  } catch {
    problem = "Could not reach GitHub, or the saved token cannot be read.";
  }
  if (problem) return <Status dot="bg-destructive" text="GitHub problem" detail={problem} />;
  if (!repo) return <Status dot="bg-muted-foreground" text="GitHub not connected" detail="Select to connect" />;
  return <Status dot="bg-green-500" text="GitHub connected" detail={`${repo.owner}/${repo.repo}`} />;
}

function Status({ dot, text, detail }: { dot: string; text: string; detail?: string }) {
  return (
    <Link href="/dashboard/settings" role="status" title={detail ?? text} className="flex min-w-0 items-center gap-2 rounded-lg border bg-background p-2 text-xs hover:bg-muted">
      <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${dot}`} />
      <span className="sr-only md:not-sr-only md:min-w-0">
        <span className="block truncate font-medium">{text}</span>
        {detail && <span className="block truncate text-muted-foreground">{detail}</span>}
      </span>
    </Link>
  );
}
