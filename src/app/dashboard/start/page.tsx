"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight } from "iconoir-react";
import { GameStep, canOpen, emptyGame, gameName, type GameSel } from "@/components/app/GameStep";
import { AppHeader, Hud, Problem, Stepper, ctaClass, type StepState } from "@/components/app/hud";
import { IssueList } from "@/components/app/migration";
import { KeyBar, ready } from "@/components/app/RobloxKey";
import { MoveOptions, defaultOpts, isRisky, optsBody, optsValid, type MoveOpts } from "@/components/app/MoveOptions";
import { useApi, useWorkspace } from "@/components/app/workspace";
import { Button, Card, ErrorBox, Skeleton, cn } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";
import { useI18n } from "@/i18n/client";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { Connection, DatastoreConfig, Migration, Project, Validation } from "@/lib/types";

// Satu-satunya tempat MEMBUAT pindahan: Game lama → Game baru → Pindahkan (sekali jalan).
// Key Roblox diatur di halaman Key Roblox (di sini cukup KeyBar); pengaturan lanjutan dilipat di langkah 3.
// Proyek & data dibuat/dipakai ulang otomatis; ?project=<id> memilih proyek tujuan.

export default function StartPage() {
  return (
    <Suspense>
      <Start />
    </Suspense>
  );
}

function Start() {
  const { t } = useI18n();
  const params = useSearchParams();
  const w = t.flow;
  const router = useRouter();
  const toast = useToast();
  const { workspace, can } = useWorkspace();
  const conns = useApi<Connection[]>("/connections");

  const [connId, setConnId] = useState("");
  const [step, setStep] = useState(0);
  const [src, setSrc] = useState<GameSel>(emptyGame);
  const [dst, setDst] = useState<GameSel>(emptyGame);
  const [rechecking, setRechecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [runErr, setRunErr] = useState<unknown>(null);
  const [issues, setIssues] = useState<Validation | null>(null);
  const [draft, setDraft] = useState<{ key: string; id: string } | null>(null);
  const [opts, setOpts] = useState<MoveOpts>(defaultOpts);
  const [now] = useState(() => Date.now());

  const list = conns.data ?? [];
  const active = list.filter((c) => c.status === "active");
  const conn = active.find((c) => c.id === connId) ?? active.find(ready) ?? active[0] ?? null;

  const paid = workspace.plan !== "free" && (!workspace.planExpiresAt || new Date(workspace.planExpiresAt).getTime() > now);
  const canRun = can("migrations.run") && can("datastores.manage");
  const upsert = (c: Connection) => conns.setData((d) => (d?.some((x) => x.id === c.id) ? d.map((x) => (x.id === c.id ? c : x)) : [c, ...(d ?? [])]));

  async function recheck() {
    if (!conn) return;
    setRechecking(true);
    try {
      upsert(await api<Connection>(`/connections/${conn.id}/test`, { method: "POST" }));
    } catch (e) {
      toast.error(errorMessage(e, t.errors));
    } finally {
      setRechecking(false);
    }
  }

  const sameStore = !!src.universeId && src.universeId === dst.universeId && src.datastore === dst.datastore && src.scope === dst.scope;
  const crossBlocked = !!dst.universeId && src.universeId !== dst.universeId && !paid;
  const gameOk = (g: GameSel) => !!conn && !!g.universeId && !!g.datastore && canOpen(conn, g.universeId);

  async function run() {
    if (!conn) return;
    setBusy(true);
    setRunErr(null);
    setIssues(null);
    try {
      // 1. Proyek: dari ?project= (bila milik workspace ini), yang terakhir dipakai, atau buat satu (paket Free = 1 proyek)
      const projects = await api<Project[]>("/projects");
      const projectId =
        projects.find((p) => p.id === params.get("project"))?.id ??
        projects[0]?.id ??
        (await api<Project>("/projects", { method: "POST", body: { name: w.defaultProject, description: w.defaultProjectBody } })).id;
      // 2. Konfigurasi data kedua game: pakai ulang bila sudah ada (unik per proyek+key+game+nama+scope)
      const existing = await api<DatastoreConfig[]>(`/projects/${projectId}/datastores`);
      const ensure = async (g: GameSel) =>
        existing.find((c) => c.connection.id === conn.id && c.universeId === g.universeId && c.datastoreName === g.datastore && c.scope === g.scope) ??
        (await api<DatastoreConfig>(`/projects/${projectId}/datastores`, {
          method: "POST",
          body: {
            label: `${gameName(g, w.gameN)} · ${g.datastore}`.slice(0, 80),
            connectionId: conn.id,
            universeId: g.universeId,
            placeId: g.placeId,
            datastoreName: g.datastore,
            scope: g.scope,
            datastoreType: g.type,
          },
        }));
      const s = await ensure(src);
      const d = await ensure(dst);
      // 3. Satu pasangan = satu pindahan: pakai ulang pindahan pasangan ini yang belum pernah benar-benar jalan
      //    (draf / hasil uji coba / gagal sebelum mulai) supaya riwayat & proyek tidak dobel.
      const key = `${s.id}|${d.id}`;
      let id = draft?.key === key ? draft.id : null;
      if (!id) {
        const prev = (await api<Migration[]>("/migrations")).find(
          (m) => m.source.id === s.id && m.destination.id === d.id && (m.status === "draft" || m.dryRun) && !["queued", "running", "cancelling"].includes(m.status),
        );
        if (prev) {
          id = prev.id;
          setDraft({ key, id });
        }
      }
      // Pengaturan lanjutan ikut disimpan ke pindahan yang dipakai ulang
      if (id) await api(`/migrations/${id}`, { method: "PATCH", body: optsBody(opts) });
      if (!id) {
        const name =
          s.universeId === d.universeId ? `${s.datastoreName} → ${d.datastoreName}` : `${gameName(s, w.gameN)} → ${gameName(d, w.gameN)}`;
        const m = await api<Migration>("/migrations", {
          method: "POST",
          body: { name: name.slice(0, 80), projectId, sourceConfigId: s.id, destinationConfigId: d.id, ...optsBody(opts) },
        });
        id = m.id;
        setDraft({ key, id });
      }
      // 4. Sekali jalan untuk strategi aman (yang sudah ada dilewati, tiap salinan dicek ulang).
      //    Strategi yang bisa mengubah data tujuan → uji coba dulu (aturan API), lalu Mulai di halaman detail.
      await api(`/migrations/${id}/${isRisky(opts) ? "dry-run" : "start"}`, { method: "POST", body: {} });
      router.push(`/dashboard/migrations/${id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "MIGRATION_INVALID" && e.details) setIssues(e.details as unknown as Validation);
      else setRunErr(e);
      setBusy(false);
    }
  }

  const states: StepState[] = [0, 1, 2].map((i) => (i > step ? "next" : i < step ? "done" : "now"));
  const nextOk = [gameOk(src), gameOk(dst) && !sameStore && !crossBlocked, false][step];

  return (
    <>
      <AppHeader kicker={w.kicker} title={w.title} subtitle={w.lead} />
      <Stepper steps={w.steps.map((title) => ({ title }))} states={states} labels={t.overview.state} />

      {conns.loading ? (
        conns.error ? (
          <ErrorBox message={errorMessage(conns.error, t.errors)} onRetry={conns.reload} retry={t.common.retry} />
        ) : (
          <Skeleton className="h-72" />
        )
      ) : (
        <KeyBar
          conns={list}
          conn={conn}
          onPick={(id) => {
            setConnId(id);
            setSrc(emptyGame);
            setDst(emptyGame);
            setStep(0);
          }}
          next="/dashboard/start"
        />
      )}

      {conn && ready(conn) && (
        <Card className="flex flex-col">
          <div className="flex flex-col gap-1.5 border-b border-line px-5 py-5 sm:px-6">
            <Hud>
              {w.step} {step + 1} / 3
            </Hud>
            <h2 className="text-[24px] font-bold uppercase leading-tight tracking-[0.02em]">{[w.oldTitle, w.newTitle, w.testTitle][step]}</h2>
            <p className="text-body-sm text-fg-2">{[w.oldBody, w.newBody, w.testBody][step]}</p>
          </div>

          <div className="flex flex-col gap-6 px-5 py-6 sm:px-6">
            {step === 0 && <GameStep conn={conn} value={src} onChange={setSrc} onRecheck={recheck} rechecking={rechecking} />}

            {step === 1 && (
              <>
                <GameStep conn={conn} value={dst} onChange={setDst} suggestName={src.datastore} isNew onRecheck={recheck} rechecking={rechecking} />
                {sameStore && <Problem code="SAME_DATASTORE" />}
                {crossBlocked && (
                  <Problem
                    code="PLAN_FEATURE"
                    tone="warn"
                    action={
                      <Link href="/dashboard/billing" className={cn(ctaClass, "h-11")}>
                        {w.upgrade}
                      </Link>
                    }
                  />
                )}
                {!sameStore && dst.universeId && dst.universeId === src.universeId && <p className="text-body-sm text-fg-3">{w.sameGameNote}</p>}
              </>
            )}

            {step === 2 && (
              <>
                <dl className="grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-[1fr_auto_1fr]">
                  {[
                    [w.from, src],
                    null,
                    [w.to, dst],
                  ].map((row, i) =>
                    row ? (
                      <div key={i} className="flex flex-col gap-1 bg-surface p-4">
                        <dt>
                          <Hud as="span">{row[0] as string}</Hud>
                        </dt>
                        <dd className="flex flex-col">
                          <span className="text-body font-semibold text-fg">{gameName(row[1] as GameSel, w.gameN)}</span>
                          <span className="font-mono text-caption tracking-normal text-fg-3">
                            <span className="text-lilac">{(row[1] as GameSel).datastore}</span> › {(row[1] as GameSel).scope}
                          </span>
                        </dd>
                      </div>
                    ) : (
                      <div key={i} className="grid place-items-center bg-surface p-2" aria-hidden="true">
                        <ArrowRight className="size-5 rotate-90 text-signal sm:rotate-0" />
                      </div>
                    ),
                  )}
                </dl>
                <p className="text-body-sm text-fg-2">{w.rule}</p>
                {issues && <IssueList v={issues} />}
                {runErr != null && <Problem error={runErr} />}
                {!canRun && <p className="text-body-sm text-warn">{t.app.readOnly}</p>}
                <details className="group border-t border-line pt-3">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center text-body-sm text-link underline-offset-4 hover:underline">{w.advancedSetup}</summary>
                  <div className="pt-4">
                    <MoveOptions value={opts} onChange={setOpts} paid={paid} />
                  </div>
                </details>
                {isRisky(opts) && <p className="text-body-sm text-warn">{t.run.draftRisky}</p>}
              </>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line bg-surface-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <Button variant="ghost" className="h-11" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0 || busy}>
              {w.back}
            </Button>
            {step < 2 ? (
              <Button variant="primary" className="h-11" onClick={() => setStep((s) => s + 1)} disabled={!nextOk}>
                {w.continue}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="primary" className="h-11" onClick={run} loading={busy} disabled={!canRun || !optsValid(opts)}>
                {busy ? w.running : isRisky(opts) ? t.run.runTest : w.run}
              </Button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
