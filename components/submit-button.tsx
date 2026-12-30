"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** For forms that post straight to a server action: spins until it finishes. */
export function SubmitButton(props: React.ComponentProps<typeof Button>) {
  return <Button type="submit" loading={useFormStatus().pending} {...props} />;
}
