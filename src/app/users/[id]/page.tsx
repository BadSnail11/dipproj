import { redirect } from "next/navigation";

export default async function UserEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/users?user=${encodeURIComponent(id)}`);
}
