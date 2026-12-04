import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { EdgeDetail } from "@/components/edges/EdgeDetail";

export default async function EdgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <Suspense fallback={<p>Загрузка…</p>}>
        <EdgeDetail edgeId={id} />
      </Suspense>
    </AppShell>
  );
}
