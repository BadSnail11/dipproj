"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { canManageUsers, getSession, getUsers } from "@/lib/api/client";
import type { User } from "@/lib/types";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { InviteModal } from "./InviteModal";
import { UserCard } from "./UserCard";
import { UserModal } from "./UserModal";
import styles from "./Users.module.css";

export function UsersList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [canManage, setCanManage] = useState(false);
  const [queryError, setQueryError] = useState<string | undefined>();
  const [inviteOpen, setInviteOpen] = useState(false);

  const selectedUserId = searchParams.get("user");

  const refreshUsers = useCallback(() => {
    setUsers(getUsers());
  }, []);

  useEffect(() => {
    refreshUsers();
    const s = getSession();
    setCanManage(s ? canManageUsers(s.role) : false);
  }, [refreshUsers]);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !(
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      if (role && u.role !== role) return false;
      return true;
    });
  }, [users, query, role]);

  function onQueryChange(v: string) {
    setQuery(v);
    if (v.length > 80) {
      setQueryError("Поиск — максимум 80 символов");
    } else {
      setQueryError(undefined);
    }
  }

  function openUser(userId: string) {
    const p = new URLSearchParams(searchParams.toString());
    p.set("user", userId);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  }

  function closeUser() {
    const p = new URLSearchParams(searchParams.toString());
    p.delete("user");
    const q = p.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <div>
          <h1>Карточки пользователей</h1>
          <p>Управление учётными записями стенда и invite-онбординг.</p>
        </div>
        {canManage ? (
          <Button type="button" onClick={() => setInviteOpen(true)}>
            Создать invite
          </Button>
        ) : null}
      </div>

      <div className={styles.row}>
        <div style={{ flex: 1, minWidth: 180 }}>
          <Field
            compact
            id="search"
            label="Поиск"
            value={query}
            error={queryError}
            hint="Имя или email"
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>
        <div style={{ minWidth: 140 }}>
          <Field
            compact
            as="select"
            id="role-filter"
            label="Роль"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">Все</option>
            <option value="admin">admin</option>
            <option value="analyst">analyst</option>
            <option value="viewer">viewer</option>
          </Field>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p style={{ color: "var(--text-muted)", fontSize: "var(--font-ui)" }}>
          Пользователи не найдены. Измените фильтр или создайте invite.
        </p>
      ) : (
        <div className={styles.list}>
          {filtered.map((u) => (
            <UserCard key={u.id} user={u} onOpen={openUser} />
          ))}
        </div>
      )}

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onCreated={refreshUsers}
      />
      <UserModal
        userId={selectedUserId}
        open={Boolean(selectedUserId)}
        onClose={closeUser}
        onSaved={refreshUsers}
      />
    </div>
  );
}
