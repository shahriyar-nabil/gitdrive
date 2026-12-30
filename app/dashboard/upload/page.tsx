import { PageTitle } from "@/components/page-title";
import { UploadForm } from "./form";

export default function Upload() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle eyebrow="Add files to your repository" title="Upload" />
      <UploadForm />
    </div>
  );
}
