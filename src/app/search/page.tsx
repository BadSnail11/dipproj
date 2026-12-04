import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { TraceSearchPage } from "@/components/search/TraceSearchPage";

export default function SearchPage() {
  return (
    <AppShell>
      <Suspense fallback={<p>Загрузка…</p>}>
        <TraceSearchPage />
      </Suspense>
    </AppShell>
  );
}
