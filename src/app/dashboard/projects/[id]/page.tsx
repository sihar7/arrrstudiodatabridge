"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Archive, DataTransferBoth, Database, EditPencil, NavArrowLeft, Trash } from "iconoir-react";
import { useApi, useWorkspace } from "@/components/app/workspace";
import { Button, Card, ErrorBox, PanelHeader, Skeleton } from "@/components/ui";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { AppHeader, Empty, ctaClass } from "@/components/app/hud";
import { fmt as fill, useI18n } from "@/i18n/client";
import { api, errorMessage } from "@/lib/api";
import type { DatastoreConfig, Migration, Project } from "@/lib/types";

// Proyek = wadah. Halaman ini hanya mengurus hal milik proyek: nama, hapus, dan data yang tersimpan.
// Membuat pindahan → /dashboard/start?project=, daftar pindahan → /dashboard/migrations?project= (tidak diulang di sini).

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
  const [editing, setEditing] = useState(false);
  const p = t.projects;
  const d = t.datastores;
  const manageProject = can("projects.manage");
  const manageDs = can("datastores.manage");

  // Berapa pindahan memakai tiap data (data yang dipakai tidak bisa dihapus — dijaga juga oleh API)
  const { usage, runs } = useMemo(() => {
    const u = new Map<string, number>();
    let n = 0;
    for (const m of migs.data ?? []) {
      if (m.projectId !== id) continue;
      n++;
      u.set(m.source.id, (u.get(m.source.id) ?? 0) + 1);
      u.set(m.destination.id, (u.get(m.destination.id) ?? 0) + 1);
    }
    return { usage: u, runs: n };
  }, [migs.data, id]);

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
            {c.universeName ?? c.universeId} › {c.datastoreName} › {c.scope}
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

      {/* Dua jalan keluar yang jelas: buat pindahan di proyek ini, atau lihat riwayatnya */}
      <div className="flex flex-col gap-2 sm:flex-row">
        {can("migrations.run") && (
          <Link href={`/dashboard/start?project=${id}`} className={ctaClass}>
            <DataTransferBoth className="size-4" aria-hidden="true" />
            {d.newMove}
          </Link>
        )}
        <Link href={`/dashboard/migrations?project=${id}`} className="inline-flex h-11 items-center justify-center gap-2 border border-line-hover px-5 text-body-sm text-fg transition-colors hover:border-signal hover:text-signal">
          <Archive className="size-4" aria-hidden="true" />
          {fill(d.history, { n: migs.data ? runs : "…" })}
        </Link>
      </div>

      <Card>
        <PanelHeader>{d.title}</PanelHeader>
        {configs.loading || migs.loading ? (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        ) : configs.error || migs.error ? (
          <div className="p-4">
            <ErrorBox
              message={errorMessage(configs.error ?? migs.error, t.errors)}
              onRetry={() => {
                configs.reload();
                migs.reload();
              }}
              retry={t.common.retry}
            />
          </div>
        ) : !configs.data?.length ? (
          <div className="p-4">
            <Empty icon={<Database />} text={d.emptyBody} />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {configs.data.map((c) => {
              const used = usage.get(c.id) ?? 0;
              return (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-sm text-fg">{c.universeName ?? fill(t.flow.gameN, { id: c.universeId })}</span>
                    <span className="truncate font-mono text-caption tracking-normal text-fg-3">
                      <span className="text-lilac">{c.datastoreName}</span> › {c.scope}
                    </span>
                  </span>
                  {used ? (
                    <span className="shrink-0 text-caption text-fg-3">{fill(d.inUse, { n: used })}</span>
                  ) : (
                    manageDs && (
                      <button
                        onClick={() => removeConfig(c)}
                        aria-label={`${t.common.delete} ${c.datastoreName}`}
                        className="grid size-11 shrink-0 place-items-center text-fg-3 hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash className="size-4" aria-hidden="true" />
                      </button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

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
