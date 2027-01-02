import { PageTitle } from "@/components/page-title";
import { isFolderPath } from "@/lib/files";
import { UploadForm } from "./form";

export default async function Upload({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const asked = String((await searchParams).folder ?? "");
  const folder = isFolderPath(asked) ? asked : "";
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="Add files to your repository" title="Upload" />
      <UploadForm key={folder} folder={folder} />
    </div>
  );
}
