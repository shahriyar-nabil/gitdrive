"use client";

import { CircleHelp, Clock, FolderOpen, Settings, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  ["/dashboard/upload", "Upload", Upload],
  ["/dashboard", "My uploads", FolderOpen],
  ["/dashboard?view=recent", "Recent", Clock],
  ["/dashboard/settings", "Settings", Settings],
  ["/help", "Help", CircleHelp],
] as const;

export function Nav() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const path = view === "recent" ? `${pathname}?view=recent` : pathname;
  return (
    <nav className="flex flex-1 justify-around gap-1 md:flex-none md:flex-col" aria-label="Dashboard">
      {links.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={buttonVariants({ variant: label === "Upload" ? "default" : "ghost", className: cn("h-auto flex-col gap-1 py-1.5 text-xs md:h-9 md:flex-row md:justify-start md:gap-2 md:text-sm", label !== "Upload" && "hover:bg-foreground/5", label !== "Upload" && path === href && "bg-foreground/10 font-semibold hover:bg-foreground/10") })}>
          <Icon aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
