"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <Card>
      <CardContent className="grid justify-items-start gap-3">
        <p>Something went wrong. Check your connection in Settings and try again.</p>
        <Button onClick={reset}>Try again</Button>
      </CardContent>
    </Card>
  );
}
