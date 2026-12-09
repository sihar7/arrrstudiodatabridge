import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, Database, Lock, ShieldCheck, Timer } from "iconoir-react";
import { Tag } from "@/components/ui";
import { Reveal } from "@/components/ui/feedback";
import type { Dict } from "@/i18n/dict";
import { cn } from "@/lib/cn";

// Section marketing yang dipakai ulang di landing & halaman /features, /how-it-works, /pricing.

// Tombol "Grid": mono kapital, sudut tegas. Primer = lime toksik (satu per layar), ghost = hairline.
const btn = "inline-flex h-10 items-center whitespace-nowrap justify-center gap-2 px-5 font-mono text-[12px] font-medium uppercase tracking-[0.12em] transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px";
export const btnPrimary = `${btn} border border-signal bg-signal text-canvas hover:bg-signal-hi`;
export const btnGhost = `${btn} border border-line-hover text-fg hover:border-signal hover:text-signal`;
export const btnUtility = "inline-flex h-9 items-center border border-line bg-surface-2 px-4 font-mono text-[12px] uppercase tracking-[0.1em] text-fg hover:border-line-hover";

type L = Dict["landing"];

// Visual sinematik untuk tiga fitur inti pertama (migrasi, lintas-game → explorer, verifikasi).
const featureArt: (string | undefined)[] = ["/grid/feat-migrate.webp", undefined, undefined, "/grid/feat-verify.webp", undefined, "/grid/feat-explorer.webp"];

export function Section({ id, label, title, note, more, children, first }: { id?: string; label?: string; title?: string; note?: string; more?: { href: string; label: string }; children: ReactNode; first?: boolean }) {
  return (
    <section id={id} className={cn("scroll-mt-16", !first && "border-t border-line")}>
      <div className="mx-auto flex max-w-[1320px] flex-col gap-10 px-5 py-16 sm:px-8 sm:py-24">
        {(title || note) && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex max-w-3xl flex-col gap-3">
            {label && <span className="hud text-signal">{label}</span>}
            {title && <h2 className="font-display text-[38px] font-black uppercase leading-[0.95] sm:text-[52px]">{title}</h2>}
            {note && <p className="max-w-2xl text-body-sm text-fg-2">{note}</p>}
          </div>
          {more && (
            <Link href={more.href} className="hud flex h-11 shrink-0 items-center gap-2 border border-line px-4 text-fg transition-colors hover:border-signal hover:text-signal">
              {more.label}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          )}
        </div>
        )}
        {children}
      </div>
    </section>
  );
}

/** Kepala halaman marketing (h1, rata kiri seperti hero). */
export function PageIntro({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <section className="mx-auto max-w-[1320px] px-5 pb-6 pt-16 sm:px-8 sm:pt-20">
      <div className="flex max-w-4xl flex-col gap-5">
        <p className="hud flex items-center gap-2 text-signal">
          <span aria-hidden>▶</span> ARRR DataBridge
        </p>
        <h1 className="text-grunge font-display text-[52px] font-black uppercase leading-[0.9] sm:text-[84px]">{title}</h1>
        <p className="text-sub text-fg-2">{subtitle}</p>
        {children}
      </div>
    </section>
  );
}

export function FeatureGrid({ l, soon }: { l: L; soon: string }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {l.features.map((f, i) => (
        <li key={f.title}>
          <Reveal delay={i * 40} className="h-full">
            <article className={cn("group relative flex h-full flex-col gap-3 overflow-hidden border bg-surface p-6 transition-colors hover:border-signal-edge", i === 0 ? "border-signal-edge" : "border-line")}>
              {featureArt[i] ? (
                <div className="relative -mx-6 -mt-6 mb-3 aspect-[16/8] overflow-hidden border-b border-line">
                  <Image src={featureArt[i]} alt="" fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
              ) : (
                // Kartu tanpa gambar: nomor kontur besar mengisi ruang, teks turun ke dasar kartu (sejajar dengan kartu bergambar).
                <span aria-hidden className="num-outline pointer-events-none mb-auto select-none font-display text-[clamp(5rem,9vw,8.5rem)] font-black leading-[0.8] transition-colors group-hover:[-webkit-text-stroke-color:var(--color-signal)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className={cn("hud", i === 0 && "text-signal")}>{`// ${String(i + 1).padStart(2, "0")} · ${f.label}`}</span>
                {f.soon && <Tag tone="violet">{soon}</Tag>}
              </div>
              <h3 className="font-display text-[26px] font-bold uppercase leading-none">{f.title}</h3>
              <p className="text-body-sm text-fg-2">{f.body}</p>
            </article>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

export function HowSteps({ l }: { l: L }) {
  return (
    <ol className="grid overflow-hidden border border-line bg-surface md:grid-cols-4">
      {l.how.map((s, i) => (
        <li key={s.title} className="relative flex flex-col gap-3 border-line p-6 max-md:border-b max-md:last:border-b-0 md:border-r md:last:border-r-0">
          <span className="font-display text-[56px] font-black leading-none text-signal/90 glow">{String(i + 1).padStart(2, "0")}</span>
          <h3 className="font-mono text-[14px] uppercase tracking-[0.1em] text-fg">{s.title}</h3>
          <p className="text-body-sm text-fg-2">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function SafetyBlock({ l }: { l: L }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <ul className="grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-2">
        {l.safety.map((s, i) => {
          const Icon = [Database, ShieldCheck, Lock, Check][i] ?? Check;
          return (
            <li key={s.title} className="flex gap-4 bg-surface p-6">
              <Icon className="mt-0.5 size-5 shrink-0 text-signal" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <h3 className="font-mono text-[14px] uppercase tracking-[0.08em] text-fg">{s.title}</h3>
                <p className="text-body-sm text-fg-2">{s.body}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <Reveal>
        <aside className="chamfer flex h-full flex-col gap-3 border border-warn-edge bg-warn-bg/40 p-6">
          <h3 className="flex items-center gap-2 text-body font-semibold text-warn">
            <Timer className="size-5 shrink-0" aria-hidden="true" />
            {l.cutoverTitle}
          </h3>
          <p className="text-body-sm text-fg-2">{l.cutoverBody}</p>
        </aside>
      </Reveal>
    </div>
  );
}

export function PricingGrid({ l, ctaHref }: { l: L; ctaHref: string }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {l.plans.map((p, i) => (
        <li key={p.name}>
          <Reveal delay={i * 40} className="h-full">
            <article className={cn("flex h-full flex-col gap-5 border p-6", p.featured ? "chamfer border-signal-edge bg-forest/50" : "border-line bg-surface")}>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-mono text-[15px] uppercase tracking-[0.12em] text-fg">{p.name}</h3>
                  {p.featured && <Tag tone="green">Popular</Tag>}
                </div>
                <p className="text-caption text-fg-3">{p.target}</p>
              </div>
              <p className="flex items-baseline gap-1">
                <span className="font-display text-[44px] font-black leading-none text-fg-heading">{p.price}</span>
                <span className="text-body-sm text-fg-3">{p.period}</span>
              </p>
              <ul className="flex flex-1 flex-col gap-2">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-body-sm text-fg-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-signal" aria-hidden="true" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link href={ctaHref} className={p.featured ? btnPrimary : btnGhost}>
                {p.cta}
              </Link>
            </article>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

/** Panel job migrasi (bukti visual utama): header mono, dua kolom sumber/tujuan dipisah hairline Iron. */
export function MigrationPreview({ l, className }: { l: L; className?: string }) {
  const rows: { key: string; state: "done" | "skip" | "write" | "pending" }[] = [
    { key: "Player_10482231", state: "done" },
    { key: "Player_10482237", state: "done" },
    { key: "Player_10482290", state: "skip" },
    { key: "Player_10482301", state: "write" },
    { key: "Player_10482318", state: "pending" },
  ];
  const label = { done: l.panelDone, skip: l.panelSkipped, write: l.panelWriting, pending: l.panelPending };
  const dot = { done: "bg-signal", skip: "bg-fg-3", write: "bg-signal-hi animate-blink", pending: "bg-steel" };
  return (
    <figure className={cn("overflow-hidden border border-line bg-surface", className)} aria-label="Example migration job">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-2 px-4 py-3 font-mono text-body-sm tracking-normal">
        <span className="text-fg-2">
          {l.panelTitle} <span className="text-fg-3">·</span> <span className="text-fg">job_7f3a</span>
        </span>
        <span className="flex items-center gap-2 text-fg-2">
          <span className="size-2 animate-pulse rounded-full bg-signal" aria-hidden="true" />
          4,512 / 10,000
        </span>
      </div>
      <div className="grid md:grid-cols-2">
        {[
          { head: l.panelSource, uni: "111111", ds: "PlayerData_V1" },
          { head: l.panelDest, uni: "222222", ds: "PlayerData_V2" },
        ].map((side, i) => (
          <div key={side.head} className={cn("flex flex-col", i === 0 && "border-line-2 max-md:border-b md:border-r")}>
            <div className="flex h-9 items-end justify-between gap-3 px-4 font-mono text-caption tracking-normal">
              <span className="shrink-0 text-fg-3">{side.head}</span>
              <span className="truncate text-fg-2">
                universe/{side.uni} <span className="text-fg-3">›</span> <span className="text-lilac">{side.ds}</span> <span className="text-fg-3">› global</span>
              </span>
            </div>
            <ul className="flex flex-col py-2">
              {rows.map((r) => (
                <li key={r.key} className="flex h-8 items-center justify-between gap-4 px-4 font-mono text-body-sm tracking-normal">
                  <span className="truncate text-fg">{r.key}</span>
                  {i === 0 ? (
                    <span className="text-fg-3">read</span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-2 text-fg-2">
                      <span className={cn("size-1.5 rounded-full", dot[r.state])} aria-hidden="true" />
                      {label[r.state]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line px-4 py-3">
        <div className="h-1 overflow-hidden bg-surface-3">
          <div className="h-full w-[45%] bg-signal shadow-[0_0_10px_var(--color-signal)]" />
        </div>
      </div>
    </figure>
  );
}
