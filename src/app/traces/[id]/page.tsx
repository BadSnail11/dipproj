import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { TraceTimeline } from "@/components/traces/TraceTimeline";

export default async function TracePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <Suspense fallback={<p>Загрузка…</p>}>
        <TraceTimeline traceId={id} />
      </Suspense>
    </AppShell>
  );
}
