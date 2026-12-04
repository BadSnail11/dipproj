"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./Field.module.css";
import local from "./DateTimeField.module.css";

const MONTHS = [
  "январь",
  "февраль",
  "март",
  "апрель",
  "май",
  "июнь",
  "июль",
  "август",
  "сентябрь",
  "октябрь",
  "ноябрь",
  "декабрь",
];

const WEEKDAYS = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"];

const POPUP_WIDTH = 252;
const POPUP_HEIGHT = 292;

export function DateTimeField({
  id,
  label,
  value,
  error,
  onChange,
  compact,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const initial = splitLocal(value);
  const [dateText, setDateText] = useState(initial.date);
  const [timeText, setTimeText] = useState(initial.time);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => monthFrom(initial.date));
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const draft = useRef(initial);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const pendingDay = useRef<number | null>(null);
  const popupId = useId();
  draft.current = { date: dateText, time: timeText };

  useEffect(() => {
    const next = splitLocal(value);
    if (value !== "" && !next.date) return;
    const shown = joinLocal(draft.current.date, draft.current.time);
    if (shown === value) return;
    if (value === "" && !draft.current.date && !draft.current.time) return;
    setDateText(next.date);
    setTimeText(next.time);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    function place() {
      const next = calendarPosition();
      if (next) setPos(next);
    }
    function onPointer(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (wrapRef.current?.contains(target)) return;
      if (popupRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    const selected = popupRef.current?.querySelector<HTMLButtonElement>("[data-selected='true']");
    const today = popupRef.current?.querySelector<HTMLButtonElement>("[data-today='true']");
    (selected ?? today)?.focus();
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open || pendingDay.current == null) return;
    const day = pendingDay.current;
    pendingDay.current = null;
    popupRef.current?.querySelector<HTMLButtonElement>(`[data-day="${day}"]`)?.focus();
  }, [open, view]);

  function publish(date: string, time: string) {
    const joined = joinLocal(date, time);
    if (joined) {
      if (joined !== value) onChange(joined);
      return;
    }
    if (!date && !time) {
      if (value !== "") onChange("");
      return;
    }
    const raw = `${date} ${time}`.trim();
    if (raw !== value) onChange(raw);
  }

  function editDate(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const cursor = input.selectionStart ?? input.value.length;
    const digitsBefore = input.value.slice(0, cursor).replace(/\D/g, "").length;
    const next = maskDate(input.value);
    setDateText(next);
    publish(next, timeText);
    placeCaret(input, next, digitsBefore);
  }

  function editTime(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const cursor = input.selectionStart ?? input.value.length;
    const digitsBefore = input.value.slice(0, cursor).replace(/\D/g, "").length;
    const next = maskTime(input.value);
    setTimeText(next);
    publish(dateText, next);
    placeCaret(input, next, digitsBefore);
  }

  function calendarPosition(): { top: number; left: number } | null {
    const anchor = wrapRef.current;
    if (!anchor) return null;
    const rect = anchor.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 4;
    if (left + POPUP_WIDTH > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - 8 - POPUP_WIDTH);
    }
    if (top + POPUP_HEIGHT > window.innerHeight - 8) {
      const above = rect.top - 4 - POPUP_HEIGHT;
      top = above >= 8 ? above : Math.max(8, window.innerHeight - 8 - POPUP_HEIGHT);
    }
    return { top, left };
  }

  function toggleCalendar() {
    if (open) {
      setOpen(false);
      return;
    }
    const next = calendarPosition();
    if (next) setPos(next);
    setView(monthFrom(dateText));
    setOpen(true);
  }

  function choose(day: number) {
    const nextDate = formatEuro(view.year, view.month, day);
    const nextTime = timeText.trim() ? timeText : "00:00";
    setDateText(nextDate);
    if (!timeText.trim()) setTimeText(nextTime);
    publish(nextDate, nextTime);
    setOpen(false);
  }

  function moveDay(day: number, delta: number) {
    const next = new Date(view.year, view.month, day + delta);
    pendingDay.current = next.getDate();
    setView({ year: next.getFullYear(), month: next.getMonth() });
  }

  const control = `${styles.control} ${local.part} ${error ? styles.controlError : ""}`;
  const selected = parseEuro(dateText);
  const today = new Date();
  const cells = monthCells(view.year, view.month);

  return (
    <div className={`${styles.field} ${compact ? styles.fieldCompact : ""}`}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={local.parts}>
        <div className={local.dateWrap} ref={wrapRef}>
          <input
            id={id}
            className={`${control} ${local.date}`}
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            placeholder="дд.мм.гггг"
            aria-label={`${label}, дата`}
            value={dateText}
            onChange={editDate}
          />
          <button
            type="button"
            className={local.calBtn}
            aria-label={`${label}: календарь`}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popupId : undefined}
            onClick={toggleCalendar}
          >
            <CalendarIcon />
          </button>
        </div>
        <input
          className={`${control} ${local.time}`}
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          placeholder="чч:мм"
          aria-label={`${label}, время`}
          value={timeText}
          onChange={editTime}
        />
      </div>
      {open
        ? createPortal(
            <div
          ref={popupRef}
          id={popupId}
          role="dialog"
          aria-label={`${label}: ${MONTHS[view.month]} ${view.year}`}
          className={local.popup}
          style={{ top: pos.top, left: pos.left }}
        >
          <div className={local.calHead}>
            <button
              type="button"
              className={local.navBtn}
              aria-label="Предыдущий месяц"
              onClick={() => setView((current) => shiftMonth(current, -1))}
            >
              ‹
            </button>
            <span className={local.month}>
              {MONTHS[view.month]} {view.year}
            </span>
            <button
              type="button"
              className={local.navBtn}
              aria-label="Следующий месяц"
              onClick={() => setView((current) => shiftMonth(current, 1))}
            >
              ›
            </button>
          </div>
          <div className={local.weekdays}>
            {WEEKDAYS.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <div className={local.days}>
            {cells.map((day, index) =>
              day == null ? (
                <span key={`empty-${index}`} />
              ) : (
                <button
                  key={day}
                  type="button"
                  data-day={day}
                  data-selected={isSameDay(selected, view.year, view.month, day) ? "true" : undefined}
                  data-today={
                    isSameDay(
                      { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() },
                      view.year,
                      view.month,
                      day,
                    )
                      ? "true"
                      : undefined
                  }
                  className={`${local.day} ${
                    isSameDay(selected, view.year, view.month, day) ? local.dayOn : ""
                  } ${
                    isSameDay(
                      { year: today.getFullYear(), month: today.getMonth(), day: today.getDate() },
                      view.year,
                      view.month,
                      day,
                    )
                      ? local.today
                      : ""
                  }`}
                  onClick={() => choose(day)}
                  onKeyDown={(event) => {
                    const delta =
                      event.key === "ArrowLeft"
                        ? -1
                        : event.key === "ArrowRight"
                          ? 1
                          : event.key === "ArrowUp"
                            ? -7
                            : event.key === "ArrowDown"
                              ? 7
                              : 0;
                    if (!delta) return;
                    event.preventDefault();
                    moveDay(day, delta);
                  }}
                >
                  {day}
                </button>
              ),
            )}
          </div>
        </div>,
            document.body,
          )
        : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

function splitLocal(value: string): { date: string; time: string } {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!match) return { date: "", time: "" };
  return { date: `${match[3]}.${match[2]}.${match[1]}`, time: `${match[4]}:${match[5]}` };
}

function joinLocal(date: string, time: string): string | null {
  const day = date.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  const clock = time.match(/^(\d{2}):(\d{2})$/);
  if (!day || !clock) return null;
  const dd = Number(day[1]);
  const mm = Number(day[2]);
  const yyyy = Number(day[3]);
  const hh = Number(clock[1]);
  const min = Number(clock[2]);
  if (mm < 1 || mm > 12 || hh > 23 || min > 59) return null;
  const parsed = new Date(yyyy, mm - 1, dd, hh, min);
  if (parsed.getFullYear() !== yyyy || parsed.getMonth() !== mm - 1 || parsed.getDate() !== dd) {
    return null;
  }
  return `${day[3]}-${day[2]}-${day[1]}T${clock[1]}:${clock[2]}`;
}

function maskDate(raw: string): string {
  const iso = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean);
  return parts.join(".");
}

function maskTime(raw: string): string {
  const iso = raw.trim().match(/T(\d{2}):(\d{2})/);
  if (iso) return `${iso[1]}:${iso[2]}`;
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function placeCaret(input: HTMLInputElement, masked: string, digitsBefore: number) {
  const pos = caretAfterDigits(masked, digitsBefore);
  requestAnimationFrame(() => {
    if (document.activeElement !== input) return;
    input.setSelectionRange(pos, pos);
  });
}

function caretAfterDigits(masked: string, digits: number): number {
  if (digits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < masked.length; i += 1) {
    if (/\d/.test(masked[i])) seen += 1;
    if (seen === digits) return i + 1;
  }
  return masked.length;
}

function parseEuro(value: string): { year: number; month: number; day: number } | null {
  const match = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]) - 1;
  const year = Number(match[3]);
  const parsed = new Date(year, month, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month || parsed.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function monthFrom(date: string): { year: number; month: number } {
  const parsed = parseEuro(date);
  if (parsed) return { year: parsed.year, month: parsed.month };
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

function formatEuro(year: number, month: number, day: number): string {
  return `${String(day).padStart(2, "0")}.${String(month + 1).padStart(2, "0")}.${year}`;
}

function shiftMonth(current: { year: number; month: number }, delta: number) {
  const next = new Date(current.year, current.month + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() };
}

function monthCells(year: number, month: number): (number | null)[] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= count; day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function isSameDay(
  date: { year: number; month: number; day: number } | null,
  year: number,
  month: number,
  day: number,
): boolean {
  return !!date && date.year === year && date.month === month && date.day === day;
}
