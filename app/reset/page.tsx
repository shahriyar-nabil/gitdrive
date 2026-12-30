import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Header } from "../header";
import { ResetForm } from "./form";

export const metadata: Metadata = { title: "Reset password · gitdrive" };

export default function Reset() {
  return (
    <>
      <Header>
        <Link className={buttonVariants({ variant: "ghost" })} href="/login">Back</Link>
      </Header>
      <main className="mx-auto max-w-md px-5 pt-10 pb-20">
        <ResetForm />
      </main>
    </>
  );
}
