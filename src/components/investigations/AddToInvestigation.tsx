"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  addInvestigationPin,
  canInvestigate,
  createInvestigation,
  getInvestigations,
  getSession,
} from "@/lib/api/client";
import type { Investigation, InvestigationPinKind } from "@/lib/types";
import { Button } from "../ui/Button";
import styles from "../workbench/Workbench.module.css";

export function AddToInvestigation({
  kind,
  refId,
  label,
  service = "",
}: {
  kind: InvestigationPinKind;
  refId: string;
  label: string;
  service?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLSpanElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Investigation[]>([]);
  const [selected, setSelected] = useState("");
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null);
  const [done, setDone] = useState<{ href: string; added: boolean } | null>(null);

  useEffect(() => {
    const session = getSession();
    setAllowed(session ? canInvestigate(session.role) : false);
  }, []);

  function refresh() {
    const list = getInvestigations().filter(
      (item) => item.status === "open" || item.status === "progress",
    );
    setItems(list);
    setSelected((current) => current || list[0]?.id || "new");
  }

  useEffect(() => {
    if (!open) return;
    function placeMenu() {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(280, window.innerWidth * 0.7);
      const height = 220;
      const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      const below = rect.bottom + 4;
      const top =
        below + height > window.innerHeight ? Math.max(8, rect.top - height - 4) : below;
      setPlace({ top, left });
    }
    placeMenu();
    function close() {
      setOpen(false);
    }
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    window.addEventListener("resize", placeMenu);
    window.addEventListener("scroll", close, true);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", placeMenu);
      window.removeEventListener("scroll", close, true);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, selected, items.length]);

  if (!allowed) return null;

  const current = items.find((item) => item.id === selected);
  const already = Boolean(
    current && current.pins.some((pin) => pin.kind === kind && pin.ref === refId),
  );
  const creating = selected === "new" || items.length === 0;

  return (
    <div className={styles.picker} ref={rootRef}>
      <span ref={buttonRef}>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setDone(null);
            refresh();
            setOpen((value) => !value);
          }}
        >
          В расследование
        </Button>
      </span>
      {open ? (
        <div
          className={styles.menu}
          role="dialog"
          aria-label="Закрепить в расследовании"
          style={
            place
              ? {
                  position: "fixed",
                  top: place.top,
                  left: place.left,
                  right: "auto",
                  width: "min(280px, 70vw)",
                }
              : undefined
          }
        >
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            aria-label="Расследование"
          >
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
            <option value="new">Новое расследование</option>
          </select>
          {creating ? (
            <input
              value={title}
              placeholder="Название"
              onChange={(e) => setTitle(e.target.value)}
            />
          ) : null}
          {already && current ? (
            <p className={styles.hint}>
              Уже закреплено. <Link href={`/investigations/${current.id}`}>Открыть</Link>
            </p>
          ) : null}
          <div className={styles.menuActions}>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Закрыть
            </Button>
            <Button type="button" disabled={already} onClick={() => {
              const session = getSession();
              let id = selected;
              if (creating || !id) {
                const created = createInvestigation({
                  title: title.trim() || label,
                  description: "",
                  period: "1 ч",
                  service,
                  ownerId: session?.id ?? "",
                  ownerName: session?.name ?? "",
                });
                id = created.id;
              }
              const result = addInvestigationPin(id, { kind, ref: refId, label });
              if (!result.item) return;
              setDone({ href: `/investigations/${id}`, added: result.added });
              setTitle("");
              setOpen(false);
            }}>
              {already ? "Уже закреплено" : "Закрепить"}
            </Button>
          </div>
        </div>
      ) : null}
      {done ? (
        <p className={done.added ? styles.ok : styles.hint}>
          {done.added ? "Закреплено." : "Уже закреплено."}{" "}
          <Link href={done.href}>Открыть</Link>
        </p>
      ) : null}
    </div>
  );
}
