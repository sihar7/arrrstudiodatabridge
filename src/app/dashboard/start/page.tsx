"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, OpenNewWindow, Xmark } from "iconoir-react";
import { GameStep, canOpen, emptyGame, gameName, type GameSel } from "@/components/app/GameStep";
import { AppHeader, Hud, Problem, Stepper, ctaClass, type StepState } from "@/components/app/hud";
import { IssueList } from "@/components/app/migration";
import { RobloxButton } from "@/components/app/Roblox";
import { useApi, useWorkspace } from "@/components/app/workspace";
import { Button, Card, ErrorBox, Field, Input, Select, Skeleton, cn } from "@/components/ui";
import { useToast } from "@/components/ui/feedback";
import { useI18n } from "@/i18n/client";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { Connection, DatastoreConfig, Migration, Project, Validation } from "@/lib/types";

// Panduan "Pindahkan data": Hubungkan Roblox → Game lama → Game baru → Uji coba.
// Project & konfigurasi DataStore dibuat otomatis di belakang layar (endpoint yang sudah ada).

const ready = (c?: Connection | null) => !!c && c.status === "active" && !!c.key?.capabilities.read && !!c.key?.capabilities.listKeys;

export default function StartPage() {
  const { t } = useI18n();
  const w = t.flow;
  const router = useRouter();
  const toast = useToast();
  const { workspace, can, providers } = useWorkspace();
  const conns = useApi<Connection[]>("/connections");

  const [connId, setConnId] = useState("");
  const [step, setStep] = useState<number | null>(null);
  const [keyForm, setKeyForm] = useState(false);
  const [src, setSrc] = useState<GameSel>(emptyGame);
  const [dst, setDst] = useState<GameSel>(emptyGame);
  const [rechecking, setRechecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [runErr, setRunErr] = useState<unknown>(null);
  const [issues, setIssues] = useState<Validation | null>(null);
  const [draft, setDraft] = useState<{ key: string; id: string } | null>(null);
  const [now] = useState(() => Date.now());

  const list = conns.data ?? [];
  const conn = list.find((c) => c.id === connId) ?? list.find(ready) ?? list.find((c) => c.status === "active") ?? list[0] ?? null;
  // Langkah awal ditentukan sekali saat daftar key sudah termuat
  if (step === null && conns.data) setStep(ready(conn) ? 1 : 0);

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
      // 1. Proyek: pakai yang terakhir dipakai, atau buat satu (paket Free = 1 proyek)
      const projects = await api<Project[]>("/projects");
      const projectId =
        projects[0]?.id ?? (await api<Project>("/projects", { method: "POST", body: { name: w.defaultProject, description: w.defaultProjectBody } })).id;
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
      if (!id) {
        const name =
          s.universeId === d.universeId ? `${s.datastoreName} → ${d.datastoreName}` : `${gameName(s, w.gameN)} → ${gameName(d, w.gameN)}`;
        const m = await api<Migration>("/migrations", {
          method: "POST",
          body: { name: name.slice(0, 80), projectId, sourceConfigId: s.id, destinationConfigId: d.id, mode: "full", conflictStrategy: "skip_existing", verify: true },
        });
        id = m.id;
        setDraft({ key, id });
      }
      // 4. Sekali jalan: langsung pindahkan (strategi aman: yang sudah ada dilewati, tiap salinan dicek ulang)
      await api(`/migrations/${id}/start`, { method: "POST", body: {} });
      router.push(`/dashboard/migrations/${id}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "MIGRATION_INVALID" && e.details) setIssues(e.details as unknown as Validation);
      else setRunErr(e);
      setBusy(false);
    }
  }

  const states: StepState[] = [0, 1, 2, 3].map((i) => (step === null || i > step ? "next" : i < step ? "done" : "now"));
  const nextOk = [ready(conn) && !keyForm, gameOk(src), gameOk(dst) && !sameStore && !crossBlocked, false][step ?? 0];

  return (
    <>
      <AppHeader kicker={w.kicker} title={w.title} subtitle={w.lead} />
      <Stepper steps={w.steps.map((title) => ({ title }))} states={states} labels={t.overview.state} />

      {conns.loading || step === null ? (
        conns.error ? (
          <ErrorBox message={errorMessage(conns.error, t.errors)} onRetry={conns.reload} retry={t.common.retry} />
        ) : (
          <Skeleton className="h-72" />
        )
      ) : (
        <Card className="flex flex-col">
          <div className="flex flex-col gap-1.5 border-b border-line px-5 py-5 sm:px-6">
            <Hud>
              {w.step} {step + 1} / 4
            </Hud>
            <h2 className="text-[24px] font-bold uppercase leading-tight tracking-[0.02em]">{[w.connectTitle, w.oldTitle, w.newTitle, w.testTitle][step]}</h2>
            <p className="text-body-sm text-fg-2">{[w.connectBody, w.oldBody, w.newBody, w.testBody][step]}</p>
          </div>

          <div className="flex flex-col gap-6 px-5 py-6 sm:px-6">
            {step === 0 &&
              (conn && !keyForm ? (
                <KeyStatus
                  conn={conn}
                  conns={list}
                  onPick={setConnId}
                  onRecheck={recheck}
                  rechecking={rechecking}
                  onNew={can("connections.manage") ? () => setKeyForm(true) : undefined}
                />
              ) : (
                <KeyForm
                  allowed={can("connections.manage")}
                  replace={conn && !ready(conn) && conn.authType === "api_key" ? conn : undefined}
                  onUpdated={upsert}
                  first={!list.length}
                  oauthHref={providers.robloxConnect ? `/api/v1/auth/roblox/start?intent=connect&workspaceId=${workspace.id}` : null}
                  onCancel={list.length ? () => setKeyForm(false) : undefined}
                  onSaved={(c) => {
                    upsert(c);
                    setConnId(c.id);
                    setKeyForm(false);
                    if (ready(c)) {
                      toast.success(w.keyReady, c.keyHint);
                      setStep(1);
                    }
                  }}
                />
              ))}

            {step === 1 && conn && <GameStep conn={conn} value={src} onChange={setSrc} onRecheck={recheck} rechecking={rechecking} />}

            {step === 2 && conn && (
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

            {step === 3 && (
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
                <Link href="/dashboard/migrations/new" className="inline-flex min-h-11 w-fit items-center text-body-sm text-link underline-offset-4 hover:underline sm:min-h-0">
                  {w.advancedSetup}
                </Link>
              </>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-line bg-surface-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <Button variant="ghost" className="h-11" onClick={() => setStep((s) => Math.max(0, (s ?? 0) - 1))} disabled={step === 0 || busy}>
              {w.back}
            </Button>
            {step < 3 ? (
              <Button variant="primary" className="h-11" onClick={() => setStep((s) => (s ?? 0) + 1)} disabled={!nextOk}>
                {w.continue}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button variant="primary" className="h-11" onClick={run} loading={busy} disabled={!canRun}>
                {busy ? w.running : w.run}
              </Button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}

/* ── Langkah 1: key sudah ada → status & izin dalam bahasa awam ── */
function KeyStatus({
  conn,
  conns,
  onPick,
  onRecheck,
  rechecking,
  onNew,
}: {
  conn: Connection;
  conns: Connection[];
  onPick: (id: string) => void;
  onRecheck: () => void;
  rechecking: boolean;
  onNew?: () => void;
}) {
  const { t } = useI18n();
  const w = t.flow;
  const caps = conn.key?.capabilities;
  const order = ["listStores", "listKeys", "read", "create", "update"] as const;
  return (
    <div className="flex flex-col gap-5">
      {conns.length > 1 && (
        <Field label={w.pickKey}>
          {(id) => (
            <Select id={id} className="h-11" value={conn.id} onChange={(e) => onPick(e.target.value)}>
              {conns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.keyHint}) — {t.connections.status[c.status]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex min-w-0 flex-col">
          <span className="text-body-sm font-semibold text-fg">{ready(conn) ? w.keyReady : conn.name}</span>
          <span className="font-mono text-caption tracking-normal text-fg-3">
            {conn.key?.name ?? conn.name} · {conn.keyHint}
          </span>
        </span>
        <span className="flex flex-wrap gap-2">
          <Button variant="secondary" className="h-11" loading={rechecking} onClick={onRecheck}>
            {w.recheck}
          </Button>
          {onNew && (
            <Button variant="plain" className="h-11" onClick={onNew}>
              {w.switchKey}
            </Button>
          )}
        </span>
      </div>

      {conn.lastError && <Problem code={conn.lastError} />}

      {caps && (
        <div className="flex flex-col gap-2">
          <Hud>{w.canTitle}</Hud>
          <ul className="divide-y divide-line border border-line">
            {order.map((k) => (
              <li key={k} className="flex items-center gap-3 px-4 py-2.5 text-body-sm">
                {caps[k] ? <Check className="size-4 shrink-0 text-signal" aria-hidden="true" /> : <Xmark className="size-4 shrink-0 text-danger" aria-hidden="true" />}
                <span className={caps[k] ? "text-fg" : "text-fg-2"}>{w.can[k]}</span>
                <span className="sr-only">{caps[k] ? "✓" : "✗"}</span>
              </li>
            ))}
          </ul>
          <p className="text-caption text-fg-3">{w.canTech}</p>
          {(!caps.read || !caps.listKeys) && !conn.lastError && <p className="text-body-sm text-warn">{w.needRead}</p>}
          {caps.read && caps.listKeys && !caps.create && <p className="text-body-sm text-warn">{w.needWrite}</p>}
        </div>
      )}
    </div>
  );
}

/* ── Langkah 1: tempel key baru (dengan cara membuatnya) ── */
function KeyForm({
  allowed,
  replace,
  onUpdated,
  first,
  oauthHref,
  onCancel,
  onSaved,
}: {
  allowed: boolean;
  /** Key yang belum berfungsi → diganti (rotasi), bukan ditambah — hemat kuota key paket Free */
  replace?: Connection;
  onUpdated: (c: Connection) => void;
  first: boolean;
  oauthHref: string | null;
  onCancel?: () => void;
  onSaved: (c: Connection) => void;
}) {
  const { t, locale } = useI18n();
  const w = t.flow;
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);

  if (!allowed) return <p className="text-body-sm text-warn">{t.app.readOnly}</p>;

  async function submit() {
    setBusy(true);
    setErr(null);
    try {
      const date = new Date().toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { dateStyle: "medium" });
      const saved = replace
        ? await api<Connection>(`/connections/${replace.id}`, { method: "PATCH", body: { apiKey: key.trim() } })
        : await api<Connection>("/connections", { method: "POST", body: { name: `${w.keyName} ${date}`, apiKey: key.trim() } });
      if (saved.status === "invalid") {
        // Key ditolak Roblox: jangan biarkan tersimpan sebagai key baru (menghabiskan kuota paket)
        if (replace) onUpdated(saved);
        else await api(`/connections/${saved.id}`, { method: "DELETE", silent: true }).catch(() => {});
        setErr(new ApiError(400, saved.lastError ?? "KEY_REJECTED", ""));
        return;
      }
      onSaved(saved);
    } catch (e) {
      setErr(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <details open={first} className="group border border-line bg-surface-2">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-body-sm font-medium text-fg">
          {w.howTitle}
          <span className="font-mono text-fg-3 group-open:rotate-45" aria-hidden="true">
            +
          </span>
        </summary>
        <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
          <ol className="flex flex-col gap-3">
            {w.how.map((s, i) => (
              <li key={i} className="flex gap-3 text-body-sm text-fg-2">
                <span className="font-mono text-caption text-signal tabular">{String(i + 1).padStart(2, "0")}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <a href="https://create.roblox.com/dashboard/credentials" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-body-sm text-link underline-offset-4 hover:underline">
              {w.openRoblox}
              <OpenNewWindow className="size-3.5" aria-hidden="true" />
            </a>
            <Link href="/docs/api-key" target="_blank" className="inline-flex min-h-11 items-center text-body-sm text-link underline-offset-4 hover:underline">
              {w.guide}
            </Link>
          </div>
        </div>
      </details>

      <Field label={w.keyLabel} hint={t.connections.apiKeyHint}>
        {(id, d) => (
          <Input
            id={id}
            type="password"
            mono
            className="h-11"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={w.keyPlaceholder}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={d}
            autoFocus
          />
        )}
      </Field>
      {err != null && <Problem error={err} />}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="secondary" className="h-11" loading={busy} disabled={key.trim().length < 20}>
          {busy ? w.checking : w.check}
        </Button>
        {onCancel && (
          <Button type="button" variant="plain" className="h-11" onClick={onCancel}>
            {t.common.cancel}
          </Button>
        )}
        {oauthHref && <RobloxButton href={oauthHref} label={w.oauth} className="h-11" />}
      </div>
    </form>
  );
}
