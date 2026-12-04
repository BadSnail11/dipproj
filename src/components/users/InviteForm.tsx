"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { canManageUsers, createInvite, getSession } from "@/lib/api/client";
import {
  validateEmail,
  validateTtlHours,
  type FieldErrors,
} from "@/lib/validation";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { shellStyles as styles } from "../layout/AppShell";
import uStyles from "./Users.module.css";

export function InviteForm({
  embedded = false,
  onCreated,
}: {
  /** Без заголовка страницы — для модалки */
  embedded?: boolean;
  onCreated?: () => void;
}) {
  const [allowed, setAllowed] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"viewer" | "analyst">("viewer");
  const [ttl, setTtl] = useState("48");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [link, setLink] = useState<string | null>(null);

  useEffect(() => {
    const s = getSession();
    setAllowed(s ? canManageUsers(s.role) : false);
  }, []);

  if (!allowed) {
    if (embedded) {
      return (
        <p style={{ color: "var(--warning)", margin: 0 }}>
          Создавать invite может только администратор.
        </p>
      );
    }
    return (
      <div className={styles.panel}>
        <h1>Недостаточно прав</h1>
        <p>Создавать invite может только администратор стенда.</p>
      </div>
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: FieldErrors = {};
    const eEmail = validateEmail(email);
    const eTtl = validateTtlHours(ttl);
    if (eEmail) next.email = eEmail;
    if (eTtl) next.ttl = eTtl;
    if (!role) next.role = "Выберите роль";
    setErrors(next);
    if (Object.keys(next).length) return;

    const invite = createInvite(email.trim(), role, Number(ttl));
    setLink(`/invite/${invite.token}`);
    onCreated?.();
  }

  const form = (
    <>
      <form onSubmit={onSubmit} noValidate>
        <Field
          id="email"
          label="Email приглашённого"
          type="email"
          value={email}
          error={errors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          as="select"
          id="role"
          label="Роль"
          value={role}
          error={errors.role}
          onChange={(e) => setRole(e.target.value as "viewer" | "analyst")}
        >
          <option value="viewer">viewer</option>
          <option value="analyst">analyst</option>
        </Field>
        <Field
          id="ttl"
          label="TTL, часы"
          type="number"
          value={ttl}
          error={errors.ttl}
          hint="От 1 до 168"
          onChange={(e) => setTtl(e.target.value)}
        />
        <Button type="submit">Создать ссылку</Button>
      </form>
      {link ? (
        <div className={uStyles.inviteBox}>
          Одноразовая ссылка: <Link href={link}>{link}</Link>
        </div>
      ) : null}
    </>
  );

  if (embedded) {
    return <div className={uStyles.inviteFormBody}>{form}</div>;
  }

  return (
    <div className={styles.panel} style={{ maxWidth: 560 }}>
      <h1>Новый invite</h1>
      {form}
    </div>
  );
}
