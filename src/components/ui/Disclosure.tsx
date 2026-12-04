"use client";

import { useState } from "react";
import { HelpTip } from "./HelpTip";
import styles from "./Disclosure.module.css";

export function Disclosure({
  title,
  hint,
  children,
  defaultOpen = false,
  open,
  onOpenChange,
  className = "",
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;

  return (
    <details
      className={`${styles.disclosure} ${className}`}
      open={isOpen}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        if (open === undefined) setInner(next);
        onOpenChange?.(next);
      }}
    >
      <summary className={styles.summary}>
        <span className={styles.chevron} aria-hidden>
          ▾
        </span>
        <span className={styles.title}>{title}</span>
        {hint ? <HelpTip className={styles.hintMark} text={hint} /> : null}
      </summary>
      <div className={styles.body}>{children}</div>
    </details>
  );
}
