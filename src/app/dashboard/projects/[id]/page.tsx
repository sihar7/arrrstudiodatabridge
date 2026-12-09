"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Database, EditPencil, NavArrowLeft, Plus, Trash } from "iconoir-react";
import { useApi, useWorkspace } from "@/components/app/workspace";
import { Button, Card, ErrorBox, PanelHeader, Skeleton } from "@/components/ui";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { AppHeader, Empty, Hud } from "@/components/app/hud";
import { MigrationStatusPill } from "@/components/app/migration";
import { fmt as fill, useI18n } from "@/i18n/client";
import { api, errorMessage } from "@/lib/api";
import type { DatastoreConfig, Migration, Project, Side } from "@/lib/types";

const DatastoreDialog = dynamic(() => import("@/components/app/DatastoreDialog"), { ssr: false });
const ProjectDialog = dynamic(() => import("@/components/app/ProjectDialog"), { ssr: false });

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const { can } = useWorkspace();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const project = useApi<Project>(`/projects/${id}`);
  const configs = useApi<DatastoreConfig[]>(`/projects/${id}/datastores`);
  const migs = useApi<Migration[]>("/migrations");
  const reloadAll = () => {
    configs.reload();
    migs.reload();
  };
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const p = t.projects;
  const d = t.datastores;
  const manageProject = can("projects.manage");
  const manageDs = can("datastores.manage");

  // Pasangan = pindahan proyek ini, dikelompokkan per (sumber, tujuan); yang terbaru mewakili pasangan
  const { pairs, orphans } = useMemo(() => {
    const map = new Map<string, { key: string; latest: Migration; runs: number }>();
    for (const m of migs.data ?? []) {
      if (m.projectId !== id) continue;
      const key = `${m.source.id}|${m.destination.id}`;
      const cur = map.get(key);
      if (!cur) map.set(key, { key, latest: m, runs: 1 });
      else {
        cur.runs++;
        if (new Date(m.createdAt) > new Date(cur.latest.createdAt)) cur.latest = m;
      }
    }
    const used = new Set<string>();
    for (const m of migs.data ?? []) if (m.projectId === id) used.add(m.source.id).add(m.destination.id);
    const list = [...map.values()].sort((a, b) => +new Date(b.latest.createdAt) - +new Date(a.latest.createdAt));
    return { pairs: list, orphans: (configs.data ?? []).filter((c) => !used.has(c.id)) };
  }, [migs.data, configs.data, id]);

  async function deleteProject() {
    if (!project.data) return;
    const name = project.data.name;
    const ok = await confirm({
      title: p.deleteTitle,
      text: p.deleteBody,
      tone: "danger",
      confirmText: t.common.delete,
      typeToConfirm: name,
      preConfirm: async () => {
        try {
          await api(`/projects/${id}`, { method: "DELETE" });
        } catch (e) {
          throw new Error(errorMessage(e, t.errors));
        }
      },
    });
    if (ok) {
      toast.success(t.common.delete, name);
      router.push("/dashboard/projects");
    }
  }

  async function removeConfig(c: DatastoreConfig) {
    const ok = await confirm({
      title: d.deleteTitle,
      text: (
        <>
          {d.deleteBody}
          <code className="mt-2 block font-mono text-caption text-fg">
            {c.universeId} › {c.datastoreName} › {c.scope}
          </code>
        </>
      ),
      tone: "danger",
      confirmText: t.common.delete,
      preConfirm: async () => {
        try {
          await api(`/projects/${id}/datastores/${c.id}`, { method: "DELETE" });
        } catch (e) {
          throw new Error(errorMessage(e, t.errors));
        }
      },
    });
    if (ok) configs.setData((list) => list?.filter((x) => x.id !== c.id) ?? null);
  }

  if (project.error) {
    return (
      <>
        <BackLink label={p.title} />
        <ErrorBox message={errorMessage(project.error, t.errors)} onRetry={project.reload} retry={t.common.retry} />
      </>
    );
  }

  const addBtn = manageDs && (
    <Button variant="primary" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setAdding(true)}>
      {d.add}
    </Button>
  );

  return (
    <>
      <BackLink label={p.title} />
      {project.data ? (
        <AppHeader
          title={project.data.name}
          subtitle={project.data.description ?? undefined}
          actions={
            manageProject && (
              <>
                <Button variant="ghost" icon={<EditPencil className="size-4" aria-hidden="true" />} onClick={() => setEditing(true)}>
                  {t.common.edit}
                </Button>
                <Button variant="plain" className="hover:text-danger" icon={<Trash className="size-4" aria-hidden="true" />} onClick={deleteProject}>
                  {t.common.delete}
                </Button>
              </>
            )
          }
        />
      ) : (
        <Skeleton className="h-20" />
      )}

      <Card>
        <PanelHeader right={pairs.length ? addBtn && <span className="hidden sm:block">{addBtn}</span> : null}>{d.title}</PanelHeader>
        {configs.loading || migs.loading ? (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        ) : configs.error || migs.error ? (
          <div className="p-4">
            <ErrorBox message={errorMessage(configs.error ?? migs.error, t.errors)} onRetry={reloadAll} retry={t.common.retry} />
          </div>
        ) : !pairs.length ? (
          <div className="p-4">
            <Empty icon={<Database />} text={d.emptyBody} action={addBtn} />
          </div>
        ) : (
          <>
            {/* Satu pasangan = satu baris: Sumber → Tujuan, status pindahan terakhir, satu tombol */}
            <ul className="divide-y divide-line">
              {pairs.map((pr) => (
                <li key={pr.key} className="grid gap-3 px-4 py-4 md:grid-cols-[1fr_auto_1fr_auto] md:items-center md:gap-5">
                  <PairSide hud={d.pairFrom} side={pr.latest.source} gameN={t.flow.gameN} />
                  <ArrowRight className="size-4 rotate-90 text-signal md:rotate-0" aria-hidden="true" />
                  <PairSide hud={d.pairTo} side={pr.latest.destination} gameN={t.flow.gameN} />
                  <span className="flex items-center gap-3 md:justify-end">
                    <span className="flex flex-col items-start gap-1 md:items-end">
                      <MigrationStatusPill status={pr.latest.status} dryRun={pr.latest.dryRun} />
                      {pr.runs > 1 && <span className="text-caption text-fg-3">{fill(d.pairCount, { n: pr.runs })}</span>}
                    </span>
                    <Link href={`/dashboard/migrations/${pr.latest.id}`} className="inline-flex h-11 items-center border border-line-hover px-4 font-mono text-[12px] uppercase tracking-[0.1em] text-fg transition-colors hover:border-signal hover:text-signal md:h-10">
                      {d.openPair}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
            {manageDs && (
              <div className="border-t border-line p-4 sm:hidden">
                <Button variant="primary" className="w-full" icon={<Plus className="size-4" aria-hidden="true" />} onClick={() => setAdding(true)}>
                  {d.add}
                </Button>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Data yang tidak dipakai pasangan mana pun (sisa versi lama / pasangan yang dihapus) */}
      {orphans.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Hud as="h2">{d.orphanTitle}</Hud>
            <p className="text-body-sm text-fg-3">{d.orphanBody}</p>
          </div>
          <ul className="divide-y divide-line border border-line bg-surface">
            {orphans.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-body-sm text-fg">{c.universeName ?? fill(t.flow.gameN, { id: c.universeId })}</span>
                  <span className="truncate font-mono text-caption tracking-normal text-fg-3">
                    <span className="text-lilac">{c.datastoreName}</span> › {c.scope}
                  </span>
                </span>
                {manageDs && (
                  <button
                    onClick={() => removeConfig(c)}
                    aria-label={`${t.common.delete} ${c.datastoreName}`}
                    className="grid size-11 shrink-0 place-items-center text-fg-3 hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash className="size-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {adding && <DatastoreDialog projectId={id} existing={configs.data ?? []} onClose={() => setAdding(false)} onSaved={reloadAll} />}
      {editing && project.data && <ProjectDialog project={project.data} onClose={() => setEditing(false)} onSaved={(np) => project.setData(() => np)} />}
    </>
  );
}

function BackLink({ label }: { label: string }) {
  return (
    <Link href="/dashboard/projects" className="-mb-4 flex w-fit items-center gap-1 text-body-sm text-fg-2 hover:text-fg">
      <NavArrowLeft className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

function PairSide({ hud, side, gameN }: { hud: string; side: Side; gameN: string }) {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <Hud as="span">{hud}</Hud>
      <span className="truncate text-body-sm font-medium text-fg">{side.universeName ?? fill(gameN, { id: side.universeId })}</span>
      <span className="truncate font-mono text-caption tracking-normal text-fg-3">
        <span className="text-lilac">{side.datastoreName}</span> › {side.scope}
      </span>
    </span>
  );
}
