"use client";

import { useEffect, useState } from "react";
import { totp, totpSecondsLeft } from "@/lib/totp";

export function StandCode({ secret, className }: { secret: string; className?: string }) {
  const [code, setCode] = useState("······");
  const [left, setLeft] = useState(30);

  useEffect(() => {
    let alive = true;
    async function tick() {
      const next = await totp(secret);
      if (!alive) return;
      setCode(next);
      setLeft(totpSecondsLeft());
    }
    void tick();
    const id = window.setInterval(() => void tick(), 1000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [secret]);

  return (
    <p className={className}>
      Код стенда <b>{code}</b>
      <span> · {left} с</span>
    </p>
  );
}
