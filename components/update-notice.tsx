import { Alert, AlertDescription } from "@/components/ui/alert";
import { availableUpdate } from "@/lib/update";

export async function UpdateNotice() {
  const version = await availableUpdate();
  if (!version) return null;
  return (
    <Alert role="status" className="mb-4">
      <AlertDescription>
        gitdrive {version} is available.{" "}
        {process.env.GITDRIVE_DOCKER ? (
          <>Run <code className="font-mono">git pull</code>, <code className="font-mono">docker compose pull</code>, then <code className="font-mono">docker compose up -d</code>.</>
        ) : (
          <>Stop the app, run <code className="font-mono">npm run update</code>, then start it again.</>
        )}{" "}
        <a href="https://github.com/shahriyar-nabil/gitdrive/commits/main" target="_blank" rel="noreferrer">See what changed ↗</a>
      </AlertDescription>
    </Alert>
  );
}
