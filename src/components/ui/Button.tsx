"use client";

import styles from "./Button.module.css";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  children,
  variant = "primary",
  block,
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  block?: boolean;
}) {
  return (
    <button
      className={`${styles.btn} ${styles[variant]} ${block ? styles.block : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
