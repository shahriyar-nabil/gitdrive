import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Notice } from "@/components/notice";
import { PageTitle } from "@/components/page-title";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getRepo, listDrive, type TrashedFile } from "@/lib/github";
import { TrashList } from "./list";

export default async function Trash() {
  const user = await requireUser();
  let trash: TrashedFile[] = [];
  let error = "";
  try {
    const repo = getRepo(user.id);
    if (repo) trash = (await listDrive(repo)).trash.sort((a, b) => b.deletedAt - a.deletedAt);
    else error = "Connect GitHub in Settings first.";
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <>
      <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm", className: "mb-4" })}><ArrowLeft aria-hidden />My uploads</Link>
      <PageTitle eyebrow="Deleted files wait here until you remove them" title="Trash" />
      {error ? <Notice error={error} /> : <TrashList files={trash} />}
    </>
  );
}
