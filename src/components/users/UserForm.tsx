"use client";

import { useEffect, useState } from "react";
import {
  canManageUsers,
  getSession,
  getUser,
  updateUser,
} from "@/lib/api/client";
import {
  validateEmail,
  validateName,
  type FieldErrors,
} from "@/lib/validation";
import type { Role, User, UserStatus } from "@/lib/types";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { shellStyles as styles } from "../layout/AppShell";

export function UserForm({
  userId,
  embedded = false,
  onSaved,
}: {
  userId: string;
  embedded?: boolean;
  onSaved?: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [status, setStatus] = useState<UserStatus>("active");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const s = getSession();
    setAllowed(s ? canManageUsers(s.role) : false);
    const found = getUser(userId);
    setUser(found);
    if (found) {
      setName(found.name);
      setEmail(found.email);
      setRole(found.role);
      setStatus(found.status);
    }
    setSaved(false);
    setErrors({});
    setReady(true);
  }, [userId]);

  if (!ready) {
    return embedded ? (
      <p>Загрузка…</p>
    ) : (
      <div className={styles.panel}>Загрузка…</div>
    );
  }

  if (!user) {
    return embedded ? (
      <p>Пользователь не найден.</p>
    ) : (
      <div className={styles.panel}>
        <h1>Пользователь не найден</h1>
      </div>
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!allowed) return;

    const next: FieldErrors = {};
    if (status === "invited") {
      if (name.trim()) {
        const n = validateName(name);
        if (n) next.name = n;
      }
    } else {
      const n = validateName(name);
      if (n) next.name = n;
    }

    const eEmail = validateEmail(email);
    if (eEmail) next.email = eEmail;
    if (!role) next.role = "Выберите роль";
    if (!status) next.status = "Выберите статус";
    setErrors(next);
    if (Object.keys(next).length) return;

    const updated = updateUser(userId, {
      name: name.trim(),
      email: email.trim(),
      role,
      status,
    });
    if (updated) {
      setUser(updated);
      setSaved(true);
      onSaved?.();
    }
  }

  const form = (
    <>
      {!allowed ? (
        <p style={{ color: "var(--warning)" }}>
          Режим просмотра: изменять карточку может только admin.
        </p>
      ) : null}
      <form onSubmit={onSubmit} noValidate>
        <Field
          id="name"
          label="Имя"
          value={name}
          error={errors.name}
          disabled={!allowed}
          hint={
            status === "invited" ? "Может быть пустым до активации" : undefined
          }
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          id="email"
          label="Email"
          type="email"
          value={email}
          error={errors.email}
          disabled={!allowed}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          as="select"
          id="role"
          label="Роль"
          value={role}
          error={errors.role}
          disabled={!allowed}
          onChange={(e) => setRole(e.target.value as Role)}
        >
          <option value="viewer">viewer</option>
          <option value="analyst">analyst</option>
          <option value="admin">admin</option>
        </Field>
        <Field
          as="select"
          id="status"
          label="Статус"
          value={status}
          error={errors.status}
          disabled={!allowed}
          onChange={(e) => setStatus(e.target.value as UserStatus)}
        >
          <option value="active">активен</option>
          <option value="invited">приглашён</option>
          <option value="disabled">отключён</option>
        </Field>
        <Button type="submit" disabled={!allowed}>
          Сохранить
        </Button>
        {saved && !embedded ? (
          <p style={{ color: "var(--success)", marginTop: "0.75rem" }}>
            Изменения сохранены.
          </p>
        ) : null}
      </form>
    </>
  );

  if (embedded) {
    return <div>{form}</div>;
  }

  return (
    <div className={styles.panel} style={{ maxWidth: 560 }}>
      <h1>Карточка пользователя</h1>
      {form}
    </div>
  );
}
