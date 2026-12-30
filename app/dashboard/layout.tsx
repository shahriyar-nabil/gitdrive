import { SubmitButton } from "@/components/submit-button";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Suspense } from "react";
import { UpdateNotice } from "@/components/update-notice";
import { GitHubStatus } from "@/components/github-status";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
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
          <div className="flex items-center gap-2 md:border-t md:pt-3">
          <span className="hidden min-w-0 flex-1 truncate px-1 text-xs text-muted-foreground md:block" title={user.email}>{user.email}</span>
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
