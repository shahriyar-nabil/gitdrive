import type { Metadata } from "next";
import { DM_Mono, DM_Sans, Manrope } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const sans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });
const display = Manrope({ subsets: ["latin"], variable: "--font-manrope" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-dm-mono" });

export const metadata: Metadata = {
  title: "gitdrive: your files in your own GitHub",
  description: "Open-source document vault that stores uploads in your private GitHub repository.",
};

// Runs before the first paint, so the page never flashes the wrong theme. Follows the system until you choose.
const theme = `try{var t=localStorage.getItem("theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn(sans.variable, display.variable, mono.variable)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
