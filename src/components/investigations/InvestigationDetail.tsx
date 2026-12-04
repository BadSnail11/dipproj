"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  canInvestigate,
  getInvestigation,
  getSession,
  removeInvestigationPin,
  setInvestigationStatus,
  updateInvestigation,
} from "@/lib/api/client";
import {
  formatInvestigationTime,
  investigationPinHref,
  investigationStatusLabel,
  periodChoices,
  pinKindLabel,
} from "@/lib/investigation";
import type { Investigation, InvestigationStatus, SessionUser } from "@/lib/types";
import { Button } from "../ui/Button";
import { Field } from "../ui/Field";
import styles from "./Investigations.module.css";

export function InvestigationDetail({
  id,
  embedded = false,
  onChanged,
}: {
  id: string;
  embedded?: boolean;
  onChanged: () => void;
}) {
  const [item, setItem] = useState<Investigation | null | undefined>(undefined);
  const [session, setSession] = useState<SessionUser | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftService, setDraftService] = useState("");
  const [draftPeriod, setDraftPeriod] = useState("1 ч");
  const [saveError, setSaveError] = useState("");
  const [copied, setCopied] = useState(false);

  function reload() {
    setItem(getInvestigation(id));
    onChanged();
  }

  useEffect(() => {
    const current = getSession();
    setSession(current);
    setAllowed(current ? canInvestigate(current.role) : false);
    setEditing(false);
    setItem(getInvestigation(id));
  }, [id]);

  if (item === undefined) {
    return <p className={styles.detailNote}>Загрузка…</p>;
  }

  if (!item) {
    return <p className={styles.detailNote}>Расследование не найдено</p>;
  }

  return (
    <div className={styles.detail}>
      {editing ? (
        <form
          className={styles.edit}
          onSubmit={(e) => {
            e.preventDefault();
            const next = updateInvestigation(id, {
              title: draftTitle,
              description: draftDescription,
              period: draftPeriod,
              service: draftService,
            });
            if (!next) {
              setSaveError("Укажите название");
              return;
            }
            setSaveError("");
            setEditing(false);
            reload();
          }}
        >
          <Field
            id={`edit-title-${id}`}
            label="Название"
            value={draftTitle}
            required
            onChange={(e) => setDraftTitle(e.target.value)}
          />
          <Field
            id={`edit-service-${id}`}
            label="Сервис"
            value={draftService}
            placeholder="payment"
            onChange={(e) => setDraftService(e.target.value)}
          />
          <Field
            id={`edit-period-${id}`}
            as="select"
            label="Период"
            value={draftPeriod}
            onChange={(e) => setDraftPeriod(e.target.value)}
          >
            {periodChoices(draftPeriod).map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Field>
          <div className={styles.editWide}>
            <Field
              id={`edit-description-${id}`}
              as="textarea"
              label="Описание"
              value={draftDescription}
              rows={2}
              placeholder="Что случилось и что уже проверено"
              onChange={(e) => setDraftDescription(e.target.value)}
            />
          </div>
          {saveError ? <p className={styles.error}>{saveError}</p> : null}
          <div className={styles.editActions}>
            <Button type="submit">Сохранить</Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
              Отмена
            </Button>
          </div>
        </form>
      ) : (
        <>
          {embedded ? null : <h2 className={styles.detailTitle}>{item.title}</h2>}
          <dl className={styles.facts}>
            <div>
              <dt>Сервис</dt>
              <dd>{item.service || "не указан"}</dd>
            </div>
            <div>
              <dt>Период</dt>
              <dd>{item.period}</dd>
            </div>
            <div>
              <dt>Ответственный</dt>
              <dd>{item.ownerName || "не указан"}</dd>
            </div>
            <div>
              <dt>Обновлено</dt>
              <dd>
                <time dateTime={item.updatedAt}>{formatInvestigationTime(item.updatedAt)}</time>
              </dd>
            </div>
            <div>
              <dt>Статус</dt>
              <dd>
                {allowed && session ? (
                  <select
                    aria-label="Статус"
                    value={item.status}
                    onChange={(e) => {
                      setInvestigationStatus(id, e.target.value as InvestigationStatus, {
                        id: session.id,
                        name: session.name,
                      });
                      reload();
                    }}
                  >
                    {(Object.keys(investigationStatusLabel) as InvestigationStatus[]).map(
                      (status) => (
                        <option key={status} value={status}>
                          {investigationStatusLabel[status]}
                        </option>
                      ),
                    )}
                  </select>
                ) : (
                  investigationStatusLabel[item.status]
                )}
              </dd>
            </div>
          </dl>
          {item.description ? <p className={styles.description}>{item.description}</p> : null}
          <div className={styles.detailActions}>
            <div className={styles.detailButtons}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  });
                }}
              >
                {copied ? "Скопировано" : "Ссылка"}
              </Button>
              {allowed ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setSaveError("");
                    setDraftTitle(item.title);
                    setDraftDescription(item.description);
                    setDraftService(item.service);
                    setDraftPeriod(item.period);
                    setEditing(true);
                  }}
                >
                  Изменить
                </Button>
              ) : null}
            </div>
          </div>
        </>
      )}
      <div className={styles.objects}>
        <h3>Закреплённые объекты</h3>
        {item.pins.length === 0 ? (
          <p className={styles.detailNote}>
            Пока пусто. Ребро, трассу, нарушение или сравнение можно закрепить с их страниц.
          </p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Тип</th>
                <th>Объект</th>
                {allowed ? <th className={styles.objectAction} /> : null}
              </tr>
            </thead>
            <tbody>
              {item.pins.map((pin) => (
                <tr key={pin.id}>
                  <td>{pinKindLabel[pin.kind]}</td>
                  <td>
                    <Link href={investigationPinHref(pin)} title={pin.label}>
                      {pin.label}
                    </Link>
                  </td>
                  {allowed ? (
                    <td className={styles.objectAction}>
                      <button
                        type="button"
                        className={styles.unpin}
                        onClick={() => {
                          removeInvestigationPin(id, pin.id);
                          reload();
                        }}
                      >
                        Убрать
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
