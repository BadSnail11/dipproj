"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./HelpTip.module.css";

export function HelpTip({ text, className = "" }: { text: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = buttonRef.current?.getBoundingClientRect();
    const tip = tipRef.current?.getBoundingClientRect();
    if (!anchor || !tip) return;
    let left = anchor.left + anchor.width / 2 - tip.width / 2;
    let top = anchor.bottom + 6;
    if (left + tip.width > window.innerWidth - 8) left = window.innerWidth - 8 - tip.width;
    if (left < 8) left = 8;
    if (top + tip.height > window.innerHeight - 8) {
      top = Math.max(8, anchor.top - 6 - tip.height);
    }
    setPos({ top, left });
  }, [open, text]);

  useEffect(() => {
    if (!open) return;
    function hide() {
      setOpen(false);
    }
    function hideOutside(event: Event) {
      const target = event.target;
      if (target instanceof Node && buttonRef.current?.contains(target)) return;
      setOpen(false);
    }
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    document.addEventListener("pointerdown", hideOutside);
    document.addEventListener("focusin", hideOutside);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      document.removeEventListener("pointerdown", hideOutside);
      document.removeEventListener("focusin", hideOutside);
    };
  }, [open]);

  return (
    <span className={`${styles.wrap} ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.mark}
        aria-label={text}
        aria-describedby={open ? tipId : undefined}
        onMouseEnter={() => {
          const anchor = buttonRef.current?.getBoundingClientRect();
          if (anchor) setPos({ top: anchor.bottom + 6, left: Math.max(8, anchor.left) });
          setOpen(true);
        }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => {
          const anchor = buttonRef.current?.getBoundingClientRect();
          if (anchor) setPos({ top: anchor.bottom + 6, left: Math.max(8, anchor.left) });
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onMouseDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <span aria-hidden>?</span>
      </button>
      {open
        ? createPortal(
            <span
              ref={tipRef}
              id={tipId}
              role="tooltip"
              className={styles.tip}
              style={{ top: pos.top, left: pos.left }}
            >
              {text}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
