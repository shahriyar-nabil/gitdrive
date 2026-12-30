import { Alert, AlertDescription } from "@/components/ui/alert";

export function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>;
  if (ok) return <Alert role="status"><AlertDescription className="break-words">{ok}</AlertDescription></Alert>;
  return null;
}
