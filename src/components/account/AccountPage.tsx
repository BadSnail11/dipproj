"use client";

import { useEffect, useMemo, useState } from "react";
import {
  changePassword,
  getNotificationPrefs,
  getSession,
  getUser,
  saveNotificationPrefs,
  type NotificationPrefs,
} from "@/lib/api/client";
import type { User } from "@/lib/types";
import {
  validatePassword,
  validatePasswordConfirm,
  type FieldErrors,
} from "@/lib/validation";
import { Button } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { Field } from "../ui/Field";
import styles from "./Account.module.css";
import { TwoFactorSection } from "./TwoFactorSection";

const statusLabel: Record<User["status"], string> = {
  active: "активен",
  invited: "приглашён",
  disabled: "отключён",
};

const statusClass: Record<User["status"], string> = {
  active: styles.statusActive,
  invited: styles.statusInvited,
  disabled: styles.statusDisabled,
};

const NOTIF_ITEMS: {
  key: keyof NotificationPrefs;
  title: string;
  hint: string;
}[] = [
  {
    key: "thresholdViolations",
    title: "Нарушения порогов",
    hint: "Когда рёбра или сервисы выходят за warn/bad по latency или error rate",
  },
  {
    key: "slowEdges",
    title: "Медленные рёбра",
    hint: "Появление деградаций в топе медленных зависимостей",
  },
  {
    key: "periodDigest",
    title: "Сводка за период",
    hint: "Краткий digest по карте и сравнению периодов (на стенде — локально)",
  },
  {
    key: "system",
    title: "Системные сообщения",
    hint: "Обслуживание стенда, сброс layout, важные изменения конфигурации",
  },
];

export function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [okMessage, setOkMessage] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      setUser(null);
      return;
    }
    setUser(
      getUser(session.id) ?? {
        id: session.id,
        name: session.name,
        email: session.email,
        role: session.role,
        status: "active",
      },
    );
    setPrefs(getNotificationPrefs(session.id));
  }, []);

  const greeting = useMemo(() => {
    if (!user) return "";
    const first = user.name.trim().split(/\s+/)[0];
    return first || user.email;
  }, [user]);

  function resetPasswordForm() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setErrors({});
    setFormError(null);
  }

  function togglePasswordChange() {
    if (passwordOpen) {
      resetPasswordForm();
      setPasswordOpen(false);
      return;
    }
    setOkMessage(null);
    setPrefsSaved(false);
    resetPasswordForm();
    setPasswordOpen(true);
  }

  function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setOkMessage(null);
    setFormError(null);

    const session = getSession();
    if (!session) {
      setFormError("Сессия истекла — войдите снова");
      return;
    }

    const next: FieldErrors = {};
    const eCur = validatePassword(currentPassword, "Текущий пароль");
    const eNew = validatePassword(newPassword, "Новый пароль");
    const eConf = validatePasswordConfirm(newPassword, confirmPassword);
    if (eCur) next.currentPassword = eCur;
    if (eNew) next.newPassword = eNew;
    if (eConf) next.confirmPassword = eConf;
    setErrors(next);
    if (Object.keys(next).length) return;

    const result = changePassword(session.id, currentPassword, newPassword);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    resetPasswordForm();
    setPasswordOpen(false);
    setOkMessage("Пароль успешно обновлён");
  }

  function togglePref(key: keyof NotificationPrefs) {
    if (!prefs) return;
    setPrefs({ ...prefs, [key]: !prefs[key] });
    setPrefsSaved(false);
  }

  function onSavePrefs() {
    const session = getSession();
    if (!session || !prefs) return;
    saveNotificationPrefs(session.id, prefs);
    setPrefsSaved(true);
  }

  if (!user || !prefs) {
    return <div className={styles.page}>Загрузка…</div>;
  }

  return (
    <div className={styles.page}>
      <div className={styles.sheet}>
        <header className={styles.intro}>
          <h1>Здравствуйте, {greeting}</h1>
          <p>Профиль, уведомления и сведения о продукте.</p>
        </header>

        <section className={styles.step}>
          <h2>Учётная запись</h2>
          <p className={styles.note}>
            Основные данные профиля. Роль и статус задаёт администратор стенда.
          </p>
          <div className={styles.facts}>
            <div className={styles.fact}>
              <span>Имя</span>
              <b>{user.name || "—"}</b>
            </div>
            <div className={styles.fact}>
              <span>Email</span>
              <b>{user.email}</b>
            </div>
            <div className={styles.fact}>
              <span>Роль</span>
              <b>{user.role}</b>
            </div>
            <div className={styles.fact}>
              <span>Статус</span>
              <b className={statusClass[user.status]}>{statusLabel[user.status]}</b>
            </div>
          </div>

          <div
            className={`${styles.passwordAccordion}${
              passwordOpen ? ` ${styles.passwordAccordionOpen}` : ""
            }`}
          >
            <button
              type="button"
              className={styles.passwordToggle}
              aria-expanded={passwordOpen}
              aria-controls="account-password-panel"
              onClick={togglePasswordChange}
            >
              <span className={styles.passwordChevron} aria-hidden>
                ▾
              </span>
              Сменить пароль
              <span className={styles.passwordChevron} aria-hidden>
                ▾
              </span>
            </button>
            {okMessage && !passwordOpen ? (
              <p className={styles.ok}>{okMessage}</p>
            ) : null}
            <div
              id="account-password-panel"
              className={styles.passwordCollapse}
              role="region"
              aria-hidden={!passwordOpen}
              inert={!passwordOpen ? true : undefined}
            >
              <div className={styles.passwordCollapseInner}>
                {formError ? <p className={styles.err}>{formError}</p> : null}
                <form
                  className={styles.form}
                  onSubmit={onChangePassword}
                  noValidate
                >
                  <div className={styles.formFull}>
                    <Field
                      id="current-password"
                      label="Текущий пароль"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      error={errors.currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </div>
                  <Field
                    id="new-password"
                    label="Новый пароль"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    error={errors.newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <Field
                    id="confirm-password"
                    label="Подтверждение"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    error={errors.confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <p className={styles.hint}>
                    Новый пароль — не короче 8 символов, буквы и цифры.
                  </p>
                  <div className={styles.actions}>
                    <Button type="submit">Сохранить пароль</Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>

        <TwoFactorSection />

        <section className={styles.step}>
          <h2>Уведомления</h2>
          <p className={styles.note}>
            О чём DepMap сообщает на этом стенде. Почта и Telegram не
            подключены: выбор сохраняется локально.
          </p>
          <div className={styles.prefs}>
            {NOTIF_ITEMS.map((item) => (
              <Checkbox
                key={item.key}
                id={`pref-${item.key}`}
                className={styles.prefRow}
                checked={prefs[item.key]}
                onChange={() => togglePref(item.key)}
              >
                <span className={styles.prefText}>
                  <strong>{item.title}</strong>
                  <span>{item.hint}</span>
                </span>
              </Checkbox>
            ))}
          </div>
          <div className={styles.actions}>
            <Button type="button" onClick={onSavePrefs}>
              Сохранить настройки
            </Button>
            {prefsSaved ? <p className={styles.ok}>Сохранено</p> : null}
          </div>
        </section>

        <section className={styles.step}>
          <h2>О DepMap</h2>
          <p className={styles.note}>
            Навигатор зависимостей микросервисов: карта вызовов, поиск трасс,
            RED и сравнение периодов на одном стенде.
          </p>
          <p className={styles.note}>Какие вопросы закрывает:</p>
          <ul className={styles.aboutList}>
            <li>какие сервисы зависят друг от друга и где узкое место;</li>
            <li>какие рёбра нарушают пороги задержки и доли ошибок;</li>
            <li>как выглядела деградация до и после изменения.</li>
          </ul>
          <p className={styles.note}>
            Сейчас данные отдаются локальными заглушками — для демо интерфейса
            до подключения сервера.
          </p>
        </section>
      </div>
    </div>
  );
}
