"use client";

import { Checkbox } from "./Checkbox";
import { HelpTip } from "./HelpTip";
import styles from "./Field.module.css";

type Common = {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  compact?: boolean;
};

type InputProps = Common &
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & {
    as?: "input";
  };

type SelectProps = Common &
  Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
    as: "select";
    children: React.ReactNode;
  };

type TextAreaProps = Common &
  Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
    as: "textarea";
  };

type Props = InputProps | SelectProps | TextAreaProps;

function wrapClass(compact?: boolean) {
  return `${styles.field} ${compact ? styles.fieldCompact : ""}`;
}

export function Field(props: Props) {
  const { id, label, error, hint, as, compact } = props;
  const className = `${styles.control} ${error ? styles.controlError : ""}`;
  const wrap = wrapClass(compact);

  if (as === "select") {
    const { children, ...rest } = props;
    const {
      id: _i,
      label: _l,
      error: _e,
      hint: _h,
      as: _a,
      compact: _c,
      ...selectProps
    } = rest;
    return (
      <div className={wrap}>
        <span className={styles.labelLine}>
          <label className={styles.label} htmlFor={id}>
            {label}
          </label>
          {hint && !error ? <HelpTip text={hint} /> : null}
        </span>
        <select id={id} className={className} {...selectProps}>
          {children}
        </select>
        {error ? <p className={styles.error}>{error}</p> : null}
      </div>
    );
  }

  if (as === "textarea") {
    const {
      id: _i,
      label: _l,
      error: _e,
      hint: _h,
      as: _a,
      compact: _c,
      ...areaProps
    } = props;
    return (
      <div className={wrap}>
        <span className={styles.labelLine}>
          <label className={styles.label} htmlFor={id}>
            {label}
          </label>
          {hint && !error ? <HelpTip text={hint} /> : null}
        </span>
        <textarea id={id} className={className} {...areaProps} />
        {error ? <p className={styles.error}>{error}</p> : null}
      </div>
    );
  }

  const {
    id: _i,
    label: _l,
    error: _e,
    hint: _h,
    as: _a,
    compact: _c,
    ...inputProps
  } = props;
  return (
    <div className={wrap}>
      <span className={styles.labelLine}>
        <label className={styles.label} htmlFor={id}>
          {label}
        </label>
        {hint && !error ? <HelpTip text={hint} /> : null}
      </span>
      <input id={id} className={className} {...inputProps} />
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}

export function CheckboxField({
  id,
  label,
  checked,
  onChange,
  compact,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`${styles.checkboxRow} ${compact ? styles.checkboxCompact : ""}`}
    >
      <Checkbox id={id} checked={checked} onChange={onChange} compact={compact}>
        {label}
      </Checkbox>
    </div>
  );
}
