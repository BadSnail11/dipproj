"use client";

import { useEffect } from "react";
import { InviteForm } from "./InviteForm";
import styles from "./Users.module.css";

export function InviteModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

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
        aria-labelledby="invite-modal-title"
      >
        <div className={styles.modalHead}>
          <h2 id="invite-modal-title">Новый invite</h2>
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
          Создайте одноразовую ссылку для онбординга пользователя.
        </p>
        <InviteForm embedded onCreated={onCreated} />
      </div>
    </div>
  );
}
