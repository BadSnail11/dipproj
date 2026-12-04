"use client";

import { useEffect } from "react";
import { UserForm } from "./UserForm";
import styles from "./Users.module.css";

export function UserModal({
  userId,
  open,
  onClose,
  onSaved,
}: {
  userId: string | null;
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !userId) return null;

  return (
    <div className={styles.modalRoot} role="presentation">
      <button
        type="button"
        className={styles.modalBackdrop}
        aria-label="Закрыть"
        onClick={onClose}
      />
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
      >
        <div className={styles.modalHead}>
          <h2 id="user-modal-title">Карточка пользователя</h2>
          <button
            type="button"
            className={styles.modalClose}
            onClick={onClose}
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>
        <p className={styles.modalLead}>
          Просмотр и изменение роли, статуса и контактов.
        </p>
        <UserForm
          userId={userId}
          embedded
          onSaved={() => {
            onSaved?.();
            onClose();
          }}
        />
      </div>
    </div>
  );
}
