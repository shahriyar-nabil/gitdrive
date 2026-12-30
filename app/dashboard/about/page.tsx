import { ArrowUpRight, Bug, ExternalLink, Tag } from "lucide-react";
import { Logo } from "@/components/logo";
import { PageTitle } from "@/components/page-title";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import pkg from "@/package.json";
import photo from "./developer.jpg";

export const metadata = { title: "About" };

const profile = "https://github.com/shahriyar-nabil";
const source = `${profile}/gitdrive`;
const out = { target: "_blank", rel: "noreferrer" };
// The public contacts listed on the developer's portfolio.
const socials = [
  ["Email", "contact.shahriyar.nabil@gmail.com", "mailto:contact.shahriyar.nabil@gmail.com"],
  ["GitHub", "shahriyar-nabil", profile],
  ["LinkedIn", "shahriyar-nabil", "https://www.linkedin.com/in/shahriyar-nabil-541725316"],
  ["Facebook", "shahriyar.nabil.95", "https://www.facebook.com/shahriyar.nabil.95"],
  ["WhatsApp", "shahriyar.nabil", "https://wa.me/shahriyar.nabil"],
];

export default function About() {
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <PageTitle eyebrow="The app and its author" title="About" />

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Logo />
            <span className="text-sm text-muted-foreground">Version {pkg.version}</span>
          </div>
          <p className="text-muted-foreground">A self-hosted document drive that keeps your files in your own private GitHub repository. Free and open source under the MIT license.</p>
          <div className="flex flex-wrap gap-2">
            <a {...out} className={buttonVariants({ variant: "outline" })} href={source}><ExternalLink aria-hidden />Source code</a>
            <a {...out} className={buttonVariants({ variant: "outline" })} href={`${source}/releases`}><Tag aria-hidden />What’s new</a>
            <a {...out} className={buttonVariants({ variant: "outline" })} href={`${source}/issues`}><Bug aria-hidden />Report a problem</a>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-5">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            {/* A plain img: it is already sized, and the Windows app then needs no image optimiser. */}
            <img src={photo.src} alt="" width={96} height={96} className="size-24 rounded-full ring-1 ring-border" />
            <div className="sm:mr-auto">
              <p className="text-xs text-muted-foreground">Developer</p>
              <h2 className="text-xl">Shahriyar Nabil</h2>
              <p className="text-sm text-muted-foreground">CSE student and AI-assisted product builder</p>
            </div>
            <a {...out} className={buttonVariants()} href="https://shahriyar-nabil.pages.dev/">View portfolio<ArrowUpRight aria-hidden /></a>
          </div>
          <ul className="divide-y border-t text-sm">
            {socials.map(([label, handle, href]) => (
              <li key={label}>
                <a {...out} href={href} className="group flex items-center gap-3 rounded-md px-2 py-3 hover:bg-muted">
                  <span className="w-20 shrink-0 text-muted-foreground">{label}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">{handle}</span>
                  <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                </a>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">© 2026 Shahriyar Nabil · gitdrive is not affiliated with GitHub.</p>
    </div>
  );
}
