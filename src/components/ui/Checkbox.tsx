"use client";

import styles from "./Checkbox.module.css";

type Props = {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: React.ReactNode;
  className?: string;
  compact?: boolean;
  disabled?: boolean;
};

export function Checkbox({
  id,
  checked,
  onChange,
  children,
  className = "",
  compact,
  disabled,
}: Props) {
  return (
    <label
      className={`${styles.root} ${compact ? styles.compact : ""} ${className}`}
      htmlFor={id}
    >
      <input
        id={id}
        className={styles.input}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={styles.box} aria-hidden />
      {children != null ? <span className={styles.label}>{children}</span> : null}
    </label>
  );
}
