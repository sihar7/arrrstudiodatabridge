"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { DataTransferBoth, Plus } from "iconoir-react";
import { MigrationStatusPill, Route } from "@/components/app/migration";
import { useApi, useWorkspace } from "@/components/app/workspace";
import { ErrorBox, Skeleton } from "@/components/ui";
import { ProgressBar } from "@/components/ui/feedback";
import { AppHeader, Empty, ctaClass } from "@/components/app/hud";
import { useF, useI18n } from "@/i18n/client";
import { errorMessage } from "@/lib/api";
import { cn } from "@/lib/cn";
import type { Migration } from "@/lib/types";

// SATU-SATUNYA daftar pindahan. Halaman lain (beranda, proyek) hanya menautkan ke sini; ?project= memfilter per proyek.

export default function MigrationsPage() {
  return (
    <Suspense>
      <Migrations />
    </Suspense>
  );
}

function Migrations() {
  const { t, locale } = useI18n();
  const params = useSearchParams();
  const project = params.get("project");
  const f = useF();
  const { can } = useWorkspace();
  const list = useApi<Migration[]>("/migrations");
  const m = f.mig;
  const projects = useMemo(() => {
    const map = new Map<string, string>();
    for (const mg of list.data ?? []) map.set(mg.projectId, mg.projectName);
    return [...map];
  }, [list.data]);
  const shown = (list.data ?? []).filter((mg) => !project || mg.projectId === project);
  const action = can("migrations.run") && (
    <Link href="/dashboard/start" className={ctaClass}>
      <Plus className="size-4" aria-hidden="true" />
      {t.overview.newMove}
    </Link>
  );

  return (
    <>
      <AppHeader title={t.app.nav.migrations} subtitle={t.flow.lead} actions={action} />
      {list.loading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : list.error ? (
        <ErrorBox message={errorMessage(list.error, t.errors)} onRetry={list.reload} retry={t.common.retry} />
      ) : !shown.length && !project ? (
        <Empty icon={<DataTransferBoth />} text={t.run.emptyBody} action={action} />
      ) : (
        <>
        {projects.length > 1 || project ? (
          <nav aria-label={t.app.nav.projects} className="flex flex-wrap gap-2">
            {[["", t.run.allProjects] as const, ...projects].map(([pid, name]) => {
              const on = (project ?? "") === pid;
              return (
                <Link
                  key={pid || "all"}
                  href={pid ? `/dashboard/migrations?project=${pid}` : "/dashboard/migrations"}
                  aria-current={on ? "page" : undefined}
                  className={cn("inline-flex h-10 items-center border px-4 text-body-sm transition-colors", on ? "border-moss bg-fern text-fg" : "border-line text-fg-2 hover:border-line-hover hover:text-fg")}
                >
                  {name}
                </Link>
              );
            })}
          </nav>
        ) : null}
        {!shown.length && <Empty icon={<DataTransferBoth />} text={t.run.emptyBody} action={can("migrations.run") && project ? <Link href={`/dashboard/start?project=${project}`} className={ctaClass}>{t.overview.newMove}</Link> : action} />}
        <ul className="flex flex-col gap-3">
          {shown.map((mg) => (
            <li key={mg.id}>
              <Link
                href={`/dashboard/migrations/${mg.id}`}
                className={cn("flex flex-col gap-4 rounded-md border border-line bg-surface p-5 shadow-inset transition-colors hover:border-line-hover hover:bg-surface-2")}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-sub font-semibold">{mg.name}</h2>
                    <span className="text-caption text-fg-3">
                      {mg.projectName} · {new Date(mg.createdAt).toLocaleDateString(locale === "id" ? "id-ID" : "en-US")}
                    </span>
                  </div>
                  <MigrationStatusPill status={mg.status} dryRun={mg.dryRun} />
                </div>
                <Route source={mg.source} destination={mg.destination} />
                {mg.status !== "draft" && (
                  <div className="flex flex-col gap-1.5">
                    <ProgressBar value={mg.progress.enumerating && mg.status === "running" ? undefined : mg.progress.percentage} size="sm" tone={mg.progress.failed ? "danger" : "signal"} label={m.progress} hideLabel />
                    <span className="font-mono text-caption tracking-normal text-fg-3 tabular">
                      {mg.progress.processed.toLocaleString()} / {mg.progress.total.toLocaleString()} · {mg.progress.failed} {m.failed.toLowerCase()}
                    </span>
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
        </>
      )}
    </>
  );
}
