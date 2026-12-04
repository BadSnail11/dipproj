"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { activateInvite, findInvite } from "@/lib/api/client";
import {
  validateName,
  validatePassword,
  validatePasswordConfirm,
  type FieldErrors,
} from "@/lib/validation";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";

export function ActivateForm({ token }: { token: string }) {
  const router = useRouter();
  const invite = useMemo(() => findInvite(token), [token]);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (!invite) {
    return (
      <p style={{ color: "var(--error)" }}>
        Invite недействителен или уже использован. Запросите новую ссылку у
        администратора.
      </p>
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: FieldErrors = {};
    const eName = validateName(name);
    const ePass = validatePassword(password);
    const eConf = validatePasswordConfirm(password, confirm);
    if (eName) next.name = eName;
    if (ePass) next.password = ePass;
    if (eConf) next.confirm = eConf;
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    const session = activateInvite(token, name.trim(), password);
    if (!session) {
      setFormError("Не удалось активировать invite");
      return;
    }
    router.push("/map");
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Field
        id="invite-email"
        label="Email (из приглашения)"
        value={invite.email}
        disabled
        readOnly
      />
      <Field id="role" label="Роль" value={invite.role} disabled readOnly />
      <Field
        id="name"
        label="Имя"
        value={name}
        error={errors.name}
        onChange={(e) => setName(e.target.value)}
      />
      <Field
        id="password"
        label="Пароль"
        type="password"
        value={password}
        error={errors.password}
        hint="Минимум 8 символов, буквы и цифры"
        onChange={(e) => setPassword(e.target.value)}
      />
      <Field
        id="confirm"
        label="Подтверждение пароля"
        type="password"
        value={confirm}
        error={errors.confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
      {formError ? (
        <p style={{ color: "var(--error)", fontSize: "0.9rem" }}>{formError}</p>
      ) : null}
      <Button type="submit" block>
        Активировать и войти
      </Button>
    </form>
  );
}
