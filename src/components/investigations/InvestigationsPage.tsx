"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  canInvestigate,
  createInvestigation,
  getInvestigations,
  getSession,
} from "@/lib/api/client";
import {
  formatInvestigationTime,
  investigationPeriods,
  investigationStatusLabel,
} from "@/lib/investigation";
import type { Investigation, InvestigationStatus, SessionUser } from "@/lib/types";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import { InvestigationDetail } from "./InvestigationDetail";
import styles from "./Investigations.module.css";

const REVEAL_MS = 280;

function revealMs(): number {
  if (typeof window === "undefined") return REVEAL_MS;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : REVEAL_MS;
}

function CaseReveal({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const live = useRef(open);

  useEffect(() => {
    if (open) {
      live.current = true;
      setMounted(true);
      if (revealMs() === 0) {
        setShown(true);
        return;
      }
      let second = 0;
      const first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(first);
        cancelAnimationFrame(second);
      };
    }
    setShown(false);
    if (!live.current) return;
    const wait = revealMs();
    const timer = window.setTimeout(() => {
      live.current = false;
      setMounted(false);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!mounted) return null;
  return (
    <div className={`${styles.collapse}${shown ? ` ${styles.collapseOpen}` : ""}`}>
      <div className={styles.collapseInner}>{children}</div>
    </div>
  );
}

export function InvestigationsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const id = pathname.startsWith("/investigations/")
    ? decodeURIComponent(pathname.slice("/investigations/".length).split("/")[0] || "") || undefined
    : undefined;
  const [session, setSession] = useState<SessionUser | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [items, setItems] = useState<Investigation[]>([]);
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("");
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [service, setService] = useState("");
  const [period, setPeriod] = useState<string>(investigationPeriods[1]);

  function reload() {
    setItems(getInvestigations());
  }

  useEffect(() => {
    const current = getSession();
    setSession(current);
    setAllowed(current ? canInvestigate(current.role) : false);
    reload();
  }, []);

  useEffect(() => {
    if (!id) return;
    document.getElementById(`inv-${id}`)?.scrollIntoView({ block: "nearest" });
  }, [id]);

  const owners = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      if (!item.ownerName) continue;
      map.set(item.ownerId || item.ownerName, item.ownerName);
    }
    return [...map.entries()];
  }, [items]);

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        if (status && item.status !== status) return false;
        if (owner && (item.ownerId || item.ownerName) !== owner) return false;
        const q = query.trim().toLowerCase();
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.service.toLowerCase().includes(q) ||
          item.ownerName.toLowerCase().includes(q)
        );
      }),
    [items, status, query, owner],
  );

  const selectedVisible = id ? filtered.some((item) => item.id === id) : false;

  return (
    <div className={styles.page}>
      <div className={styles.sheet}>
        <header className={styles.intro}>
          <h1>Расследования</h1>
        </header>
        <div className={styles.filters}>
          <Field
            id="inv-query"
            label="Поиск"
            value={query}
            placeholder="Название, сервис, автор"
            onChange={(e) => setQuery(e.target.value)}
          />
          <Field
            id="inv-status"
            as="select"
            label="Статус"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">все</option>
            {(Object.keys(investigationStatusLabel) as InvestigationStatus[]).map((key) => (
              <option key={key} value={key}>
                {investigationStatusLabel[key]}
              </option>
            ))}
          </Field>
          <Field
            id="inv-owner"
            as="select"
            label="Ответственный"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          >
            <option value="">все</option>
            {owners.map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </Field>
          {allowed ? (
            <Button
              type="button"
              variant={creating ? "ghost" : "primary"}
              onClick={() => setCreating((value) => !value)}
            >
              {creating ? "Скрыть" : "Новое"}
            </Button>
          ) : null}
        </div>
        {creating ? (
          <form
            className={styles.create}
            onSubmit={(e) => {
              e.preventDefault();
              if (!title.trim() || !session) return;
              const created = createInvestigation({
                title,
                description,
                period,
                service,
                ownerId: session.id,
                ownerName: session.name,
              });
              setTitle("");
              setDescription("");
              setService("");
              setPeriod(investigationPeriods[1]);
              setCreating(false);
              reload();
              router.push(`/investigations/${created.id}`);
            }}
          >
            <Field
              id="inv-title"
              label="Название"
              value={title}
              required
              onChange={(e) => setTitle(e.target.value)}
            />
            <Field
              id="inv-service"
              label="Сервис"
              value={service}
              placeholder="payment"
              onChange={(e) => setService(e.target.value)}
            />
            <Field
              id="inv-period"
              as="select"
              label="Период"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {investigationPeriods.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Field>
            <div className={styles.createWide}>
              <Field
                id="inv-description"
                as="textarea"
                label="Описание"
                value={description}
                rows={2}
                placeholder="Что случилось и что уже проверено"
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className={styles.createActions}>
              <Button type="button" variant="ghost" onClick={() => setCreating(false)}>
                Отмена
              </Button>
              <Button type="submit">Создать</Button>
            </div>
          </form>
        ) : null}
        <div className={styles.board}>
          <div className={styles.cols}>
            <span>Дело</span>
            <span>Статус</span>
            <span>Сервис</span>
            <span>Объекты</span>
            <span>Обновлено</span>
          </div>
          {filtered.length === 0 ? (
            <p className={styles.empty}>Расследований по фильтру нет.</p>
          ) : (
            filtered.map((item) => {
              const active = item.id === id;
              return (
                <article
                  key={item.id}
                  id={`inv-${item.id}`}
                  className={`${styles.case}${active ? ` ${styles.caseOn}` : ""}`}
                >
                  <Link
                    href={active ? "/investigations" : `/investigations/${item.id}`}
                    className={styles.caseRow}
                    aria-current={active ? "page" : undefined}
                    aria-expanded={active}
                  >
                    <span className={styles.caseTitle}>{item.title}</span>
                    <span className={`${styles.chip} ${styles[`chip_${item.status}`]}`}>
                      {investigationStatusLabel[item.status]}
                    </span>
                    <span className={styles.caseMeta}>{item.service || "—"}</span>
                    <span className={styles.caseMeta}>{item.pins.length}</span>
                    <time className={styles.caseMeta} dateTime={item.updatedAt}>
                      {formatInvestigationTime(item.updatedAt)}
                    </time>
                  </Link>
                  <CaseReveal open={active}>
                    <InvestigationDetail id={item.id} embedded onChanged={reload} />
                  </CaseReveal>
                </article>
              );
            })
          )}
        </div>
        {id && !selectedVisible ? (
          <div className={styles.board}>
            <InvestigationDetail id={id} onChanged={reload} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
