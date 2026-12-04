export type FieldErrors = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function required(value: string, label: string): string | null {
  if (!value.trim()) return `Поле «${label}» обязательно`;
  return null;
}

export function validateEmail(value: string, label = "Email"): string | null {
  const r = required(value, label);
  if (r) return r;
  if (!EMAIL_RE.test(value.trim())) return `Некорректный формат ${label.toLowerCase()}`;
  return null;
}

export function validatePassword(
  value: string,
  label = "Пароль",
  min = 8,
): string | null {
  const r = required(value, label);
  if (r) return r;
  if (value.length < min) return `${label} не короче ${min} символов`;
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return `${label} должен содержать буквы и цифры`;
  }
  return null;
}

export function validateName(value: string, label = "Имя"): string | null {
  const r = required(value, label);
  if (r) return r;
  if (value.trim().length < 2) return `${label} — минимум 2 символа`;
  if (value.trim().length > 80) return `${label} — максимум 80 символов`;
  return null;
}

export function validatePasswordConfirm(
  password: string,
  confirm: string,
): string | null {
  const r = required(confirm, "Подтверждение пароля");
  if (r) return r;
  if (password !== confirm) return "Пароли не совпадают";
  return null;
}

export function validateTtlHours(value: string): string | null {
  const r = required(value, "TTL (часы)");
  if (r) return r;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 168) {
    return "TTL — целое число от 1 до 168 часов";
  }
  return null;
}

export function validatePositiveNumber(
  value: string,
  label: string,
  min: number,
  max: number,
): string | null {
  const r = required(value, label);
  if (r) return r;
  const n = Number(value);
  if (Number.isNaN(n)) return `${label} должно быть числом`;
  if (n < min || n > max) return `${label}: допустимо от ${min} до ${max}`;
  return null;
}

export function validatePeriodDates(
  start: string,
  end: string,
  labelStart: string,
  labelEnd: string,
): FieldErrors {
  const errors: FieldErrors = {};
  const e1 = required(start, labelStart);
  const e2 = required(end, labelEnd);
  if (e1) errors.start = e1;
  if (e2) errors.end = e2;
  if (!e1 && !e2) {
    const a = new Date(start).getTime();
    const b = new Date(end).getTime();
    if (Number.isNaN(a) || Number.isNaN(b)) {
      errors.start = "Некорректная дата";
    } else if (a >= b) {
      errors.end = "Конец периода должен быть позже начала";
    }
  }
  return errors;
}

export function firstError(errors: FieldErrors): string | null {
  const keys = Object.keys(errors);
  return keys.length ? errors[keys[0]] : null;
}
