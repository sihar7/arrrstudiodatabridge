"use client";

import Link from "next/link";
import { ArrowRight, DataTransferBoth, Plus } from "iconoir-react";
import { AppHeader, Empty, Hud, Stepper, ctaClass, type StepState } from "@/components/app/hud";
import { ACTIVE, MigrationStatusPill } from "@/components/app/migration";
import { useApi, useWorkspace } from "@/components/app/workspace";
import { Button, Card, ErrorBox, Skeleton } from "@/components/ui";
import { ProgressBar } from "@/components/ui/feedback";
import { useI18n } from "@/i18n/client";
import { errorMessage } from "@/lib/api";
import type { Migration, Overview } from "@/lib/types";

// Beranda: satu fokus. Sebelum pindahan pertama berjalan → kartu 4 langkah + SATU tombol untuk langkah aktif.
// Sesudahnya → "Pindahan baru" + daftar pindahan terakhir.

export default function OverviewPage() {
  const { t, locale } = useI18n();
  const { workspace, can } = useWorkspace();
  const stats = useApi<Overview>("/analytics/overview");
  const migs = useApi<Migration[]>("/migrations");
  const o = t.overview;

  if (stats.error || migs.error) {
    return (
      <>
        <AppHeader kicker={workspace.name} title={o.title} />
        <ErrorBox
          message={errorMessage(stats.error ?? migs.error, t.errors)}
          onRetry={() => {
            stats.reload();
            migs.reload();
          }}
          retry={t.common.retry}
        />
      </>
    );
  }
  if (!stats.data || !migs.data) {
    return (
      <>
        <AppHeader kicker={workspace.name} title={o.title} />
        <Skeleton className="h-72" />
      </>
    );
  }

  const list = migs.data;
  const moved = list.some((m) => !m.dryRun && m.status !== "draft");
  const done = [stats.data.activeConnections > 0, list.length > 0 || stats.data.datastores >= 2, moved];
  const setup = !moved;
  const date = (d: string) => new Date(d).toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { dateStyle: "medium" });

  const newMove = can("migrations.run") && (
    <Link href="/dashboard/start" className={ctaClass}>
      <Plus className="size-4" aria-hidden="true" />
      {o.newMove}
    </Link>
  );

  return (
    <>
      <AppHeader kicker={workspace.name} title={o.title} actions={!setup && newMove} />
      {setup ? <FirstMove done={done} list={list} /> : <Recent list={list} date={date} />}
    </>
  );
}

function FirstMove({ done, list }: { done: boolean[]; list: Migration[] }) {
  const { t } = useI18n();
  const { can } = useWorkspace();
  const o = t.overview;
  const cur = Math.max(0, done.findIndex((d) => !d));
  const states: StepState[] = done.map((d, i) => (d ? "done" : i === cur ? "now" : "next"));

  // Tombol satu-satunya: tujuan bergantung langkah aktif
  const latest = list[0];
  const running = latest && ACTIVE.includes(latest.status);
  // Langkah 1 → pengaturan key (satu-satunya tempat), lalu kembali ke panduan
  let href = cur === 0 ? "/dashboard/connections?new=1&next=%2Fdashboard%2Fstart" : "/dashboard/start";
  let label = o.cta[cur]!;
  if (running) {
    href = `/dashboard/migrations/${latest.id}`;
    label = o.ctaWatch;
  } else if (cur === 2 && latest) href = `/dashboard/migrations/${latest.id}`;
  const allowed = cur === 0 ? can("connections.manage") : can("migrations.run");

  return (
    <Card highlighted className="flex flex-col">
      <div className="flex flex-col gap-2 px-5 pt-6 sm:px-7 sm:pt-7">
        <Hud>
          {t.flow.step} {cur + 1} / {done.length}
        </Hud>
        <h2 className="text-[28px] font-bold uppercase leading-none tracking-[0.02em] sm:text-[34px]">{o.firstTitle}</h2>
        <p className="text-body-sm text-fg-2">{o.firstBody}</p>
      </div>
      <div className="px-5 py-6 sm:px-7">
        <Stepper steps={o.steps} states={states} layout="grid" labels={o.state} />
      </div>
      <div className="flex flex-col gap-3 border-t border-line bg-surface-2 px-5 py-4 sm:flex-row sm:items-center sm:px-7">
        {allowed ? (
          <Link href={href} className={ctaClass}>
            {label}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <>
            <Button variant="primary" className="h-11" disabled>
              {label}
            </Button>
            <p className="text-body-sm text-fg-3">{t.app.readOnly}</p>
          </>
        )}
      </div>
    </Card>
  );
}

// Beranda hanya menampilkan yang butuh perhatian (sedang jalan, dijeda, gagal, ada masalah).
// Daftar lengkap ada di Riwayat pindahan — tidak diulang di sini.
const ATTENTION = ["queued", "running", "cancelling", "paused", "failed", "completed_with_errors"];

function Recent({ list, date }: { list: Migration[]; date: (d: string) => string }) {
  const { t } = useI18n();
  const o = t.overview;
  if (!list.length) return <Empty icon={<DataTransferBoth />} text={t.run.emptyBody} />;
  const watch = list.filter((m) => ATTENTION.includes(m.status) && !(m.dryRun && m.status === "completed_with_errors"));
  if (!watch.length) {
    return (
      <div className="flex flex-col gap-3 border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-body-sm text-fg-2">{o.allClear}</p>
        <Link href="/dashboard/migrations" className="inline-flex min-h-11 items-center gap-1 text-body-sm text-link hover:underline">
          {o.viewAll}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Hud as="h2">{o.recent}</Hud>
        <Link href="/dashboard/migrations" className="inline-flex min-h-11 items-center gap-1 text-body-sm text-link hover:underline">
          {o.viewAll}
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      <ul className="divide-y divide-line border border-line bg-surface">
        {watch.slice(0, 6).map((m) => {
          const active = ACTIVE.includes(m.status);
          return (
            <li key={m.id}>
              <Link href={`/dashboard/migrations/${m.id}`} className="flex flex-col gap-2 px-4 py-4 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-6 sm:px-5">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-body-sm font-semibold text-fg">{m.name}</span>
                  <span className="truncate font-mono text-caption tracking-normal text-fg-3">
                    {m.source.datastoreName} → {m.destination.datastoreName} · {date(m.createdAt)}
                  </span>
                </span>
                {active && (
                  <span className="w-full sm:w-40">
                    <ProgressBar value={m.progress.enumerating ? undefined : m.progress.percentage} size="sm" label={t.flow.kicker} hideLabel />
                  </span>
                )}
                <span className="shrink-0">
                  <MigrationStatusPill status={m.status} dryRun={m.dryRun} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
