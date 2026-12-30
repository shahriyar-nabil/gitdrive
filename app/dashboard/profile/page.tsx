import { PageTitle } from "@/components/page-title";
import { Card, CardContent } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "./form";

export const metadata = { title: "Profile" };

export default async function Profile() {
  const user = await requireUser();
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <PageTitle eyebrow="Your name and picture" title="Profile" />
      <Card>
        <CardContent>
          <ProfileForm email={user.email} name={user.name} avatar={user.avatar} />
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        These are saved only on this copy of gitdrive. <a className="underline underline-offset-4" href="/reset">Change password</a>
      </p>
    </div>
  );
}
