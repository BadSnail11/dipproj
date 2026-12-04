"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  cancelLoginChallenge,
  completeLogin,
  getLoginChallenge,
  login,
} from "@/lib/api/client";
import {
  validateEmail,
  validatePassword,
  type FieldErrors,
} from "@/lib/validation";
import { StandCode } from "./StandCode";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import styles from "./LoginForm.module.css";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("analyst@depmap.local");
  const [password, setPassword] = useState("demo1234");
  const [code, setCode] = useState("");
  const [challengeSecret, setChallengeSecret] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const pending = getLoginChallenge();
    if (!pending?.secret) return;
    setEmail(pending.email);
    setChallengeSecret(pending.secret);
    setStep("code");
  }, []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const next: FieldErrors = {};
    const eEmail = validateEmail(email);
    const ePass = validatePassword(password);
    if (eEmail) next.email = eEmail;
    if (ePass) next.password = ePass;
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    const result = login(email.trim(), password);
    if (result.status === "invalid") {
      setFormError("Неверный логин или пароль, либо учётная запись неактивна");
      return;
    }
    if (result.status === "code") {
      const pending = getLoginChallenge();
      setEmail(result.email);
      setChallengeSecret(pending?.secret ?? "");
      setCode("");
      setStep("code");
      return;
    }
    router.push("/map");
  }

  async function onCode(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const normalized = code.replace(/\s/g, "");
    if (!/^\d{6}$/.test(normalized)) {
      setErrors({ code: "Нужны 6 цифр" });
      return;
    }
    setErrors({});
    setBusy(true);
    const result = await completeLogin(normalized);
    setBusy(false);
    if (!result.ok) {
      setFormError(result.error);
      if (result.expired) {
        setStep("password");
        setCode("");
      }
      return;
    }
    router.push("/map");
  }

  function backToPassword() {
    cancelLoginChallenge();
    setCode("");
    setErrors({});
    setFormError(null);
    setStep("password");
  }

  if (step === "code") {
    return (
      <form onSubmit={onCode} noValidate>
        <p className={styles.note}>
          Для {email} включены коды. Введите 6 цифр — они меняются каждые 30 секунд.
        </p>
        {challengeSecret ? (
          <StandCode secret={challengeSecret} className={styles.standCode} />
        ) : null}
        <Field
          id="otp"
          label="Код"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          maxLength={6}
          error={errors.code}
          onChange={(e) => setCode(e.target.value)}
        />
        {formError ? <p className={styles.error}>{formError}</p> : null}
        <div className={styles.row}>
          <Button type="button" variant="ghost" onClick={backToPassword}>
            Назад
          </Button>
          <Button type="submit" disabled={busy}>
            Войти
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="username"
        value={email}
        error={errors.email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <Field
        id="password"
        label="Пароль"
        type="password"
        autoComplete="current-password"
        value={password}
        error={errors.password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {formError ? <p className={styles.error}>{formError}</p> : null}
      <Button type="submit" block>
        Войти
      </Button>
    </form>
  );
}
