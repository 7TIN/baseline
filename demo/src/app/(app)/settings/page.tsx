import type { Metadata } from "next";
import { NotificationForm, PasswordForm, ProfileForm } from "@/components/settings-forms";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage your profile, notification preferences, and password. Each section saves independently."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileForm name={user.name} email={user.email} />
        <NotificationForm notifications={user.notifications} />
        <div className="lg:col-span-2">
          <PasswordForm />
        </div>
      </div>
    </>
  );
}
