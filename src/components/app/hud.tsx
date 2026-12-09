"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Check, WarningTriangle } from "iconoir-react";
import { cn } from "@/lib/cn";
import { useF, useI18n } from "@/i18n/client";
import { ApiError, errorMessage } from "@/lib/api";

// Komponen dashboard bergaya "Grid" HUD: judul halaman, label HUD, empty state, stepper, kotak masalah.

/** Label HUD kecil: "// TEKS" mono kapital. */
export function Hud({ children, className, as: Tag = "p" }: { children: ReactNode; className?: string; as?: "p" | "span" | "h2" }) {
  return <Tag className={cn("hud", className)}>{"// "}{children}</Tag>;
}

/** Judul halaman dashboard: kicker HUD + judul display kapital + satu kalimat penjelasan. */
export function AppHeader({ title, subtitle, kicker, actions }: { title: string; subtitle?: ReactNode; kicker?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex max-w-2xl flex-col gap-2">
        {kicker && <Hud>{kicker}</Hud>}
        <h1 className="text-[32px] font-bold uppercase leading-none tracking-[0.02em] sm:text-[40px]">{title}</h1>
        {subtitle && <p className="text-body-sm text-fg-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** Empty state: ikon + satu kalimat + satu tombol. */
export function Empty({ icon, text, action }: { icon: ReactNode; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 border border-dashed border-line px-6 py-14 text-center">
      <span className="grid size-11 place-items-center border border-line bg-surface-2 text-fg-2 [&_svg]:size-5" aria-hidden="true">
        {icon}
      </span>
      <p className="max-w-sm text-body-sm text-fg-2">{text}</p>
      {action}
    </div>
  );
}

/** Kelas tombol CTA utama untuk <Link>/<a> (sama dengan Button primary, tinggi 44px). */
export const ctaClass =
  "inline-flex h-11 select-none items-center justify-center gap-2 whitespace-nowrap rounded-md border border-signal-edge bg-signal px-5 text-body-sm font-semibold tracking-[0.025em] text-canvas shadow-inset transition-[background-color,transform] duration-150 hover:bg-signal-hi active:scale-[0.98]";

export type StepState = "done" | "now" | "next";

/** Stepper bernomor. `layout="row"` = ringkas (wizard), `"grid"` = dengan deskripsi (beranda). */
export function Stepper({ steps, states, layout = "row", labels }: { steps: { title: string; body?: string }[]; states: StepState[]; layout?: "row" | "grid"; labels: Record<StepState, string> }) {
  return (
    <ol className={cn("grid gap-px overflow-hidden border border-line bg-line", layout === "grid" ? (steps.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4") : steps.length === 3 ? "grid-cols-3" : "grid-cols-4")}>
      {steps.map((s, i) => {
        const st = states[i] ?? "next";
        return (
          <li
            key={s.title}
            aria-current={st === "now" ? "step" : undefined}
            className={cn("relative flex gap-3 bg-surface", layout === "grid" ? "p-4" : "flex-col p-3 sm:flex-row sm:items-center", st === "now" && "bg-forest/40")}
          >
            {st === "now" && <span className="absolute inset-x-0 top-0 h-0.5 bg-signal" aria-hidden="true" />}
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center border font-mono text-caption tabular",
                st === "done" && "border-moss bg-fern text-signal",
                st === "now" && "border-signal bg-signal text-canvas",
                st === "next" && "border-line text-fg-3",
              )}
              aria-hidden="true"
            >
              {st === "done" ? <Check className="size-3.5" strokeWidth={2.5} /> : String(i + 1).padStart(2, "0")}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className={cn("text-body-sm font-medium", st === "next" ? "text-fg-2" : "text-fg", layout === "row" && st !== "now" && "max-sm:sr-only")}>{s.title}</span>
              <span className="sr-only">({labels[st]})</span>
              {layout === "grid" && s.body && <span className="text-caption text-fg-3">{s.body}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Kode masalah dari galat API (null bila tidak ada panduan perbaikan). */
export function problemCode(e: unknown, fix: Record<string, unknown>): string | null {
  return e instanceof ApiError && fix[e.code] ? e.code : null;
}

const DOCS: Record<string, string> = {
  KEY_NO_READ: "/docs/permissions",
  KEY_REJECTED: "/docs/api-key",
  KEY_EXPIRED: "/docs/api-key",
  ROBLOX_PERMISSION: "/docs/permissions",
  NO_UNIVERSE_ACCESS: "/docs/permissions",
  MISSING_READ: "/docs/permissions",
  MISSING_LIST: "/docs/permissions",
  MISSING_CREATE: "/docs/permissions",
  MISSING_UPDATE: "/docs/permissions",
  ROBLOX_NOT_FOUND: "/docs/universe-vs-place",
};

/** Kotak masalah: apa yang salah + cara memperbaiki + link panduan + aksi opsional. */
export function Problem({ code, error, detail, action, tone = "danger" }: { code?: string | null; error?: unknown; detail?: string; action?: ReactNode; tone?: "danger" | "warn" }) {
  const { t } = useI18n();
  const f = useF();
  const c = code ?? (error ? problemCode(error, t.fix) : null);
  const known = c ? t.fix[c] : undefined;
  const msg = known?.msg ?? (c ? (t.errors[c] ?? f.mig.issues[c] ?? c) : errorMessage(error, t.errors));
  const docs = c ? DOCS[c] : undefined;
  return (
    <div role="alert" className={cn("flex flex-col gap-2 border px-4 py-3", tone === "danger" ? "border-danger-edge bg-danger-bg" : "border-warn-edge bg-warn-bg/50")}>
      <p className={cn("flex items-start gap-2 text-body-sm font-medium", tone === "danger" ? "text-danger" : "text-warn")}>
        <WarningTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          {msg}
          {detail && <span className="ml-1 font-normal opacity-80">({detail})</span>}
        </span>
      </p>
      {known?.fix && <p className="pl-6 text-body-sm text-fg">{known.fix}</p>}
      {(docs || action) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-6">
          {action}
          {docs && (
            <Link href={docs} target="_blank" className="inline-flex min-h-11 items-center text-body-sm text-link underline-offset-4 hover:underline sm:min-h-0">
              {t.flow.guide}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
