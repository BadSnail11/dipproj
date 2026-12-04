"use client";

import { useEffect, useState } from "react";
import { getTrace } from "@/lib/api/client";
import type { Trace } from "@/lib/types";
import { AddToInvestigation } from "../investigations/AddToInvestigation";
import { Button } from "../ui/Button";
import { TraceView } from "./TraceView";
import styles from "./TracePage.module.css";

export function TraceTimeline({ traceId }: { traceId: string }) {
  const [trace, setTrace] = useState<Trace | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setTrace(getTrace(traceId));
  }, [traceId]);

  if (trace === undefined) {
    return <div className={styles.page}>Загрузка…</div>;
  }

  if (!trace) {
    return (
      <div className={styles.page}>
        <h1 style={{ margin: "0.75rem" }}>Трасса не найдена</h1>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <TraceView
        trace={trace}
        extra={
          <>
            <AddToInvestigation
              kind="trace"
              refId={trace.id}
              label={`Трасса ${trace.id}`}
              service={trace.spans.find((span) => span.error)?.service ?? trace.rootService}
            />
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                void navigator.clipboard?.writeText(window.location.href).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                });
              }}
            >
              {copied ? "Ссылка скопирована" : "Ссылка"}
            </Button>
          </>
        }
      />
    </div>
  );
}
