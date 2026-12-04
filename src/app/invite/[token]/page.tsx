import { AuthLayout } from "@/components/layout/AppShell";
import { ActivateForm } from "@/components/auth/ActivateForm";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <AuthLayout title="Активация по invite-ссылке">
      <ActivateForm token={token} />
    </AuthLayout>
  );
}
