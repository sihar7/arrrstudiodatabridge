"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

// Grafik & instrumen HUD kecil (SVG murni, tajam di semua resolusi).

/** Bulatkan koordinat: Math.sin/cos server (Node) ≠ browser di digit terakhir → mismatch hidrasi. */
const q = (n: number) => Math.round(n * 100) / 100;

/** Garis data bergerigi (deterministik dari seed) + isi gradien. */
export function Spark({ seed = 3, className }: { seed?: number; className?: string }) {
  const pts: string[] = [];
  let v = 0.5;
  for (let i = 0; i <= 40; i++) {
    const r = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    v = Math.min(0.92, Math.max(0.12, v + (r - Math.floor(r) - 0.5) * 0.32 + (i > 20 ? 0.012 : 0)));
    pts.push(`${q((i / 40) * 200)},${q((1 - v) * 60)}`);
  }
  const line = `M${pts.join(" L")}`;
  return (
    <svg viewBox="0 0 200 60" preserveAspectRatio="none" className={cn("h-14 w-full", className)} aria-hidden="true">
      <defs>
        <linearGradient id={`sf${seed}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-signal)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--color-signal)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[15, 30, 45].map((y) => (
        <line key={y} x1="0" x2="200" y1={y} y2={y} stroke="var(--color-line)" strokeWidth="0.5" />
      ))}
      <path d={`${line} L200,60 L0,60 Z`} fill={`url(#sf${seed})`} />
      <path d={line} fill="none" stroke="var(--color-signal)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Bola jaring (globe wireframe) berputar pelan — status verifikasi. */
export function Globe({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={cn("size-28", className)} fill="none" stroke="var(--color-signal)" strokeWidth="0.7" aria-hidden="true">
      <circle cx="60" cy="60" r="50" strokeOpacity="0.8" />
      {[-30, -15, 0, 15, 30].map((d) => (
        <ellipse key={d} cx="60" cy={60 + d} rx={q(Math.sqrt(2500 - d * d * 1.6))} ry={6 - Math.abs(d) / 8} strokeOpacity="0.45" />
      ))}
      <g className="origin-center animate-[spin_24s_linear_infinite]" style={{ transformBox: "fill-box" }}>
        {[10, 22, 36, 50].map((rx) => (
          <ellipse key={rx} cx="60" cy="60" rx={rx} ry="50" strokeOpacity="0.4" />
        ))}
      </g>
      {[
        [38, 40],
        [72, 34],
        [84, 62],
        [52, 78],
        [30, 64],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.8" fill="var(--color-signal)" stroke="none" />
      ))}
      <path d="M38 40 L72 34 L84 62 L52 78 L30 64 Z" strokeOpacity="0.7" />
    </svg>
  );
}

/** Jam digital + analog (WIB). Render pertama kosong agar markup server = klien (tanpa mismatch hidrasi). */
export function GridClock({ zone }: { zone: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  const parts = now
    ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
        .format(now)
        .split(":")
        .map(Number)
    : [0, 0, 0];
  const [h, m, s] = parts;
  const hand = (deg: number, len: number) => {
    const r = ((deg - 90) * Math.PI) / 180;
    return { x2: q(30 + Math.cos(r) * len), y2: q(30 + Math.sin(r) * len) };
  };
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-[26px] leading-none text-fg tabular" suppressHydrationWarning>
          {now ? parts.map((n) => String(n).padStart(2, "0")).join(":") : "--:--:--"}
        </span>
        <span className="hud">{zone}</span>
      </div>
      <svg viewBox="0 0 60 60" className="size-14 shrink-0" aria-hidden="true">
        <circle cx="30" cy="30" r="27" fill="none" stroke="var(--color-line-hover)" />
        {Array.from({ length: 12 }, (_, i) => {
          const r = (i * 30 * Math.PI) / 180;
          return <line key={i} x1={q(30 + Math.cos(r) * 23)} y1={q(30 + Math.sin(r) * 23)} x2={q(30 + Math.cos(r) * 26)} y2={q(30 + Math.sin(r) * 26)} stroke="var(--color-fg-3)" strokeWidth="1" />;
        })}
        {now && (
          <>
            <line x1="30" y1="30" {...hand((h % 12) * 30 + m / 2, 13)} stroke="var(--color-fg)" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="30" y1="30" {...hand(m * 6, 19)} stroke="var(--color-fg)" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="30" y1="30" {...hand(s * 6, 21)} stroke="var(--color-signal)" strokeWidth="0.8" />
          </>
        )}
        <circle cx="30" cy="30" r="1.6" fill="var(--color-signal)" />
      </svg>
    </div>
  );
}
