"use client";

import { CircleHelp, Clock, FolderOpen, Info, Settings, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  ["/dashboard/upload", "Upload", Upload],
  ["/dashboard", "My uploads", FolderOpen],
  ["/dashboard?view=recent", "Recent", Clock],
  ["/dashboard/trash", "Trash", Trash2],
  ["/dashboard/settings", "Settings", Settings],
  ["/help", "Help", CircleHelp],
  ["/dashboard/about", "About", Info],
] as const;

export function Nav() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const path = view === "recent" ? `${pathname}?view=recent` : pathname;
  return (
    <nav className="flex flex-1 justify-around gap-1 md:flex-col md:justify-start" aria-label="Dashboard">
      {links.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={buttonVariants({ variant: label === "Upload" ? "default" : "ghost", className: cn("h-auto min-w-0 flex-auto flex-col gap-1 px-0.5 py-1.5 text-[11px] md:h-9 md:flex-none md:px-2.5 md:flex-row md:justify-start md:gap-2 md:text-sm", label !== "Upload" && "hover:bg-foreground/5", label === "Help" && "md:mt-auto", label !== "Upload" && path === href && "bg-foreground/10 font-semibold hover:bg-foreground/10") })}>
          <Icon aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
