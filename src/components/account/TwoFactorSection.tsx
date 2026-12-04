"use client";

import { useEffect, useState } from "react";
import {
  cancelTwoFactorSetup,
  confirmTwoFactor,
  disableTwoFactor,
  getSession,
  getTwoFactorState,
  startTwoFactorSetup,
  type TwoFactorState,
} from "@/lib/api/client";
import { formatTotpSecret } from "@/lib/totp";
import { StandCode } from "../auth/StandCode";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import styles from "./Account.module.css";

export function TwoFactorSection() {
  const [state, setState] = useState<TwoFactorState | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const session = getSession();
    setState(session ? getTwoFactorState(session.id) : { status: "off" });
  }, []);

  function refresh() {
    const session = getSession();
    setState(session ? getTwoFactorState(session.id) : { status: "off" });
    setCode("");
    setError("");
    setCopied(false);
  }

  function onStart() {
    const session = getSession();
    if (!session) return;
    startTwoFactorSetup(session.id);
    refresh();
  }

  function onCancel() {
    const session = getSession();
    if (!session) return;
    cancelTwoFactorSetup(session.id);
    refresh();
  }

  async function onConfirm(e: React.FormEvent) {
    e.preventDefault();
    const session = getSession();
    if (!session) return;
    setBusy(true);
    const result = await confirmTwoFactor(session.id, code);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    refresh();
  }

  async function onDisable(e: React.FormEvent) {
    e.preventDefault();
    const session = getSession();
    if (!session) return;
    setBusy(true);
    const result = await disableTwoFactor(session.id, code);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    refresh();
  }

  async function onCopy(secret: string) {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className={styles.step}>
      <h2>Двухфакторная защита</h2>
      <p className={styles.note}>
        После пароля вход спрашивает 6 цифр. Код обновляется каждые 30 секунд.
        На стенде он считается в браузере, секрет хранится локально.
      </p>
      {state === null ? null : state.status === "off" ? (
        <div className={styles.actions}>
          <Button type="button" onClick={onStart}>
            Включить
          </Button>
        </div>
      ) : (
        <div className={styles.twoFactor}>
          {state.status === "pending" ? (
            <>
              <p className={styles.note}>Введите текущий код, чтобы включить защиту.</p>
              <p className={styles.secret} aria-label="Секрет">
                {formatTotpSecret(state.secret)}
              </p>
              <div className={styles.actions}>
                <Button type="button" variant="secondary" onClick={() => onCopy(state.secret)}>
                  {copied ? "Скопировано" : "Скопировать секрет"}
                </Button>
              </div>
            </>
          ) : (
            <p className={styles.ok}>Защита включена. Чтобы выключить, введите текущий код.</p>
          )}
          <StandCode secret={state.secret} className={styles.standCode} />
          <form
            className={styles.twoForm}
            onSubmit={state.status === "pending" ? onConfirm : onDisable}
            noValidate
          >
            <Field
              id="totp-code"
              label="Код"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              maxLength={6}
              error={error || undefined}
              onChange={(e) => {
                setCode(e.target.value);
                setError("");
              }}
            />
            <div className={styles.actions}>
              {state.status === "pending" ? (
                <>
                  <Button type="submit" disabled={busy}>
                    Подтвердить
                  </Button>
                  <Button type="button" variant="ghost" onClick={onCancel}>
                    Отмена
                  </Button>
                </>
              ) : (
                <Button type="submit" variant="secondary" disabled={busy}>
                  Выключить
                </Button>
              )}
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
