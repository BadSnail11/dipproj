import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { UsersList } from "@/components/users/UsersList";

export default function UsersPage() {
  return (
    <AppShell>
      <Suspense fallback={<p>Загрузка…</p>}>
        <UsersList />
      </Suspense>
    </AppShell>
  );
}
