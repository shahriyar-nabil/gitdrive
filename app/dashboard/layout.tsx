import { SubmitButton } from "@/components/submit-button";
import { LogOut, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";
import { Suspense } from "react";
import { UpdateNotice } from "@/components/update-notice";
import { GitHubStatus } from "@/components/github-status";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { signOut } from "../actions";
import { Nav } from "./nav";

// App shell: the window never scrolls, only the content pane. The sidebar is a bottom bar on phones.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex h-dvh flex-col-reverse overflow-hidden md:flex-row">
      <aside className="flex shrink-0 flex-col gap-1 border-t bg-muted/50 p-2 md:w-60 md:gap-4 md:border-t-0 md:border-r md:p-3">
        <Link href="/dashboard" className="hidden px-2 pt-1 md:block"><Logo /></Link>
        <Nav />
        {/* One row under the tabs on phones; stacked at the bottom of the sidebar on larger screens. */}
        <div className="flex items-center justify-between gap-2 md:mt-auto md:flex-col md:items-stretch md:gap-4">
          <GitHubStatus userId={user.id} />
          {/* Only in the Windows app, which answers this link with its update window. */}
          {process.env.GITDRIVE_DESKTOP && (
            <a href="/desktop/update" className={buttonVariants({ variant: "ghost", size: "sm", className: "md:justify-start" })} aria-label="Check for updates" title="Check for updates">
              <RefreshCw aria-hidden /><span className="hidden md:inline">Check for updates</span>
            </a>
          )}
          <div className="flex items-center gap-2 md:border-t md:pt-3">
          <Link href="/dashboard/profile" className="flex min-w-0 items-center gap-2 rounded-lg p-1 hover:bg-foreground/5 md:flex-1" aria-label="Your profile" title={user.email}>
            <Avatar name={user.name || user.email} src={user.avatar} className="size-8 text-sm" />
            <span className="hidden min-w-0 md:block">
              <span className="block truncate text-sm font-medium">{user.name || "Add your name"}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          </Link>
          <ThemeToggle />
          <form action={signOut}><SubmitButton variant="ghost" size="icon" aria-label="Log out" title="Log out"><LogOut aria-hidden /></SubmitButton></form>
          </div>
        </div>
      </aside>
      <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
        {/* Streams in later, so a slow check never delays the page. */}
        <Suspense>
          <UpdateNotice />
        </Suspense>
        {children}
      </main>
    </div>
  );
}
