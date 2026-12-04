"use client";

import { useState, type ReactNode } from "react";
import { HelpTip } from "../ui/HelpTip";
import styles from "./ChartFrame.module.css";

export type ChartTipData = {
  x: number;
  y: number;
  below: boolean;
  title: string;
  detail: string;
  action?: string;
};

type TipContent = Pick<ChartTipData, "title" | "detail" | "action">;

type TipEvent = {
  currentTarget: EventTarget | null;
  clientX?: number;
  clientY?: number;
};

export function tipHandlers(
  showTip: (event: TipEvent, tip: TipContent) => void,
  hideTip: () => void,
  content: TipContent,
) {
  return {
    onMouseEnter: (event: TipEvent) => showTip(event, content),
    onMouseMove: (event: TipEvent) => showTip(event, content),
    onMouseLeave: () => hideTip(),
    onFocus: (event: TipEvent) => showTip({ currentTarget: event.currentTarget }, content),
  };
}

export function ChartFrame({
  label,
  caption,
  children,
}: {
  label: string;
  caption: string;
  children: (api: {
    showTip: (event: TipEvent, tip: TipContent) => void;
    hideTip: () => void;
  }) => ReactNode;
}) {
  const [tip, setTip] = useState<ChartTipData | null>(null);

  function showTip(event: TipEvent, content: TipContent) {
    const current = event.currentTarget;
    if (!(current instanceof Element)) return;
    const plot = plotOf(current);
    if (!plot) return;
    setTip({ ...content, ...placeTip(plot, current, event) });
  }

  return (
    <figure
      className={styles.frame}
      onMouseLeave={() => setTip(null)}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Node && event.currentTarget.contains(next)) return;
        setTip(null);
      }}
    >
      <div className={styles.plot}>
        {children({ showTip, hideTip: () => setTip(null) })}
        {tip ? (
          <div
            className={tip.below ? styles.tipBelow : styles.tip}
            style={{ left: tip.x, top: tip.y }}
          >
            <strong>{tip.title}</strong>
            <span>{tip.detail}</span>
            {tip.action ? <em>{tip.action}</em> : null}
          </div>
        ) : null}
      </div>
      {caption ? (
        <div className={styles.captionRow}>
          <HelpTip text={caption} />
        </div>
      ) : null}
    </figure>
  );
}

function plotOf(target: Element) {
  const svg = target instanceof SVGElement ? target.ownerSVGElement : target.closest("svg");
  const parent = svg?.parentElement;
  return parent instanceof HTMLElement ? parent : null;
}

function placeTip(plot: HTMLElement, target: Element, event: TipEvent) {
  const plotBox = plot.getBoundingClientRect();
  const box = target.getBoundingClientRect();
  const pointerX = event.clientX;
  const pointerY = event.clientY;
  const clientX = typeof pointerX === "number" ? pointerX : box.left + box.width / 2;
  const clientY = typeof pointerY === "number" ? pointerY : box.top + Math.min(28, box.height / 2);
  const width = 240;
  const x = Math.min(
    Math.max(clientX - plotBox.left, width / 2 + 8),
    Math.max(width / 2 + 8, plotBox.width - width / 2 - 8),
  );
  const y = clientY - plotBox.top;
  return { x, y, below: y < 64 };
}
