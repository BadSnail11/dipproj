import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { MapPage } from "@/components/map/MapPage";

export default function Page() {
  return (
    <AppShell>
      <Suspense fallback={<p>Загрузка карты…</p>}>
        <MapPage />
      </Suspense>
    </AppShell>
  );
}
