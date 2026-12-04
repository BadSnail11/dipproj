import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { CompareView } from "@/components/compare/CompareForm";

export default function ComparePage() {
  return (
    <AppShell>
      <Suspense fallback={null}>
        <CompareView />
      </Suspense>
    </AppShell>
  );
}
