import type { InvestigationPinKind, InvestigationStatus } from "./types";

export const investigationStatusLabel: Record<InvestigationStatus, string> = {
  open: "открыто",
  progress: "в работе",
  resolved: "решено",
  closed: "закрыто",
};

export const pinKindLabel: Record<InvestigationPinKind, string> = {
  edge: "зависимость",
  trace: "трасса",
  violation: "нарушение",
  compare: "сравнение",
};

export const investigationPeriods = ["15 мин", "1 ч", "6 ч", "24 ч", "7 д"] as const;

export function periodChoices(current: string): string[] {
  const known = investigationPeriods as readonly string[];
  if (!current || known.includes(current)) return [...investigationPeriods];
  return [current, ...investigationPeriods];
}

export function formatInvestigationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const STAMP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const LOCAL_DT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function formatStamp(value: string): string {
  const match = value.match(STAMP);
  if (!match) return value;
  return `${match[3]}.${match[2]} ${match[4]}:${match[5]}`;
}

export type CompareBounds = {
  aStart: string;
  aEnd: string;
  bStart: string;
  bEnd: string;
};

export function comparePinRef(bounds: CompareBounds): string {
  return [bounds.aStart, bounds.aEnd, bounds.bStart, bounds.bEnd].join("|");
}

export function parseComparePinRef(ref: string): CompareBounds | null {
  const [aStart, aEnd, bStart, bEnd] = ref.split("|");
  if (![aStart, aEnd, bStart, bEnd].every((part) => !!part && LOCAL_DT.test(part))) {
    return null;
  }
  return { aStart, aEnd, bStart, bEnd };
}

export function parseCompareQuery(params: {
  get(name: string): string | null;
}): CompareBounds | null {
  return parseComparePinRef(
    ["aStart", "aEnd", "bStart", "bEnd"].map((key) => params.get(key) ?? "").join("|"),
  );
}

function formatRange(start: string, end: string): string {
  const left = start.match(STAMP);
  const right = end.match(STAMP);
  if (!left || !right) return `${formatStamp(start)}–${formatStamp(end)}`;
  const sameDay = left[1] === right[1] && left[2] === right[2] && left[3] === right[3];
  if (!sameDay) return `${formatStamp(start)}–${formatStamp(end)}`;
  return `${left[3]}.${left[2]} ${left[4]}:${left[5]}–${right[4]}:${right[5]}`;
}

export function comparePinLabel(bounds: CompareBounds): string {
  return `Сравнение ${formatRange(bounds.aStart, bounds.aEnd)} / ${formatRange(bounds.bStart, bounds.bEnd)}`;
}

export function comparePinHref(ref: string): string {
  const bounds = parseComparePinRef(ref);
  if (!bounds) return "/compare";
  return `/compare?${new URLSearchParams(bounds).toString()}`;
}

export function investigationPinHref(pin: {
  kind: InvestigationPinKind;
  ref: string;
}): string {
  if (pin.kind === "edge" || pin.kind === "violation") return `/edges/${pin.ref}`;
  if (pin.kind === "trace") return `/traces/${pin.ref}`;
  if (pin.kind === "compare") return comparePinHref(pin.ref);
  return "/map";
}
