"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "iconoir-react";
import { Button, Dialog, Field, Select, cn } from "@/components/ui";
import { ProgressBar, useToast } from "@/components/ui/feedback";
import { fmt, useI18n } from "@/i18n/client";
import { api, errorMessage } from "@/lib/api";
import type { Connection, DatastoreConfig, Migration } from "@/lib/types";
import { GameStep, canOpen, emptyGame, gameName, type GameSel } from "./GameStep";
import { Problem } from "./hud";
import { useWorkspace } from "./workspace";

// Tambah pasangan data: isi SUMBER dulu (game + nama data), lalu dialog langsung menanyakan TUJUAN-nya
// (nama data otomatis disamakan). Disimpan sebagai SATU pasangan = satu pindahan (dipakai ulang bila sudah ada),
// lalu bisa langsung dipindahkan sekali klik.

type Phase = "from" | "to" | "done";

export default function DatastoreDialog({
  projectId,
  existing,
  onClose,
  onSaved,
}: {
  projectId: string;
  existing: DatastoreConfig[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useI18n();
  const d = t.datastores;
  const w = t.flow;
  const toast = useToast();
  const router = useRouter();
  const { can } = useWorkspace();

  const [conns, setConns] = useState<Connection[] | null>(null);
  const [connId, setConnId] = useState("");
  const [phase, setPhase] = useState<Phase>("from");
  const [src, setSrc] = useState<GameSel>(emptyGame);
  const [dst, setDst] = useState<GameSel>(emptyGame);
  const [rechecking, setRechecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState<{ from: DatastoreConfig; to: DatastoreConfig; migrationId: string | null } | null>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    let alive = true;
    api<Connection[]>("/connections", { silent: true })
      .then((list) => alive && setConns(list))
      .catch((e) => alive && setError(e));
    return () => {
      alive = false;
    };
  }, []);

  const active = (conns ?? []).filter((c) => c.status === "active");
  const conn = active.find((c) => c.id === connId) ?? active[0] ?? null;

  async function recheck() {
    if (!conn) return;
    setRechecking(true);
    try {
      const fresh = await api<Connection>(`/connections/${conn.id}/test`, { method: "POST" });
      setConns((l) => l?.map((c) => (c.id === fresh.id ? fresh : c)) ?? null);
    } catch (e) {
      toast.error(errorMessage(e, t.errors));
    } finally {
      setRechecking(false);
    }
  }

  const gameOk = (g: GameSel) => !!conn && !!g.universeId && !!g.datastore && canOpen(conn, g.universeId);
  const sameStore = !!dst.universeId && src.universeId === dst.universeId && src.datastore === dst.datastore && src.scope === dst.scope;

  async function save() {
    if (!conn) return;
    setBusy(true);
    setError(null);
    try {
      // Pakai ulang data yang sudah ada di proyek (unik per key+game+nama+scope) agar tidak dobel
      const ensure = async (g: GameSel, prefix: string) => {
        const hit = existing.find((c) => c.connection.id === conn.id && c.universeId === g.universeId && c.datastoreName === g.datastore && c.scope === g.scope);
        if (hit) return hit;
        const label = `${prefix} — ${g.universeName ? `${g.universeName} · ` : ""}${g.datastore}`.slice(0, 80);
        const c = await api<DatastoreConfig>(`/projects/${projectId}/datastores`, {
          method: "POST",
          body: { label, connectionId: conn.id, universeId: g.universeId, placeId: g.placeId, datastoreName: g.datastore, scope: g.scope, datastoreType: g.type },
        });
        return { ...c, connection: { id: conn.id, name: conn.name, status: conn.status } };
      };
      const from = await ensure(src, d.srcLabel);
      const to = await ensure(dst, d.dstLabel);
      // Pasangan = pindahan: pakai ulang yang sudah ada untuk pasangan ini, jangan bikin dobel
      let migrationId: string | null = null;
      if (can("migrations.run")) {
        const prev = (await api<Migration[]>("/migrations")).find((m) => m.source.id === from.id && m.destination.id === to.id);
        migrationId =
          prev?.id ??
          (
            await api<Migration>("/migrations", {
              method: "POST",
              body: {
                name: (from.universeId === to.universeId ? `${from.datastoreName} → ${to.datastoreName}` : `${gameName(src, w.gameN)} → ${gameName(dst, w.gameN)}`).slice(0, 80),
                projectId,
                sourceConfigId: from.id,
                destinationConfigId: to.id,
                mode: "full",
                conflictStrategy: "skip_existing",
                verify: true,
              },
            })
          ).id;
      }
      onSaved();
      setSaved({ from, to, migrationId });
      setPhase("done");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  // Sekali jalan: mulai pindahan pasangan ini lalu buka halamannya untuk melihat progres
  async function moveNow(migrationId: string) {
    setMoving(true);
    setError(null);
    try {
      await api(`/migrations/${migrationId}/start`, { method: "POST", body: {} });
      router.push(`/dashboard/migrations/${migrationId}`);
    } catch (e) {
      setError(e);
      setMoving(false);
    }
  }

  const srcName = src.datastore;
  const footer =
    phase === "from" ? (
      <>
        <Button variant="ghost" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <Button variant="primary" onClick={() => setPhase("to")} disabled={!gameOk(src)} icon={<ArrowRight className="size-4" aria-hidden="true" />}>
          {d.pairNext}
        </Button>
      </>
    ) : phase === "to" ? (
      <>
        <Button variant="ghost" onClick={() => setPhase("from")}>
          {t.common.back}
        </Button>
        <Button variant="primary" onClick={save} loading={busy} disabled={!gameOk(dst) || sameStore}>
          {d.pairSave}
        </Button>
      </>
    ) : (
      <>
        <Button variant="ghost" onClick={onClose}>
          {d.pairLater}
        </Button>
        {saved?.migrationId && (
          <Button variant="primary" loading={moving} icon={<ArrowRight className="size-4" aria-hidden="true" />} onClick={() => moveNow(saved.migrationId!)}>
            {d.pairMove}
          </Button>
        )}
      </>
    );

  return (
    <Dialog open onClose={onClose} size="lg" title={d.addTitle} description={d.pairLead} footer={conns && conn ? footer : undefined}>
      {conns === null && !error ? (
        <ProgressBar label={t.common.loading} />
      ) : !conn ? (
        error ? (
          <Problem error={error} />
        ) : (
          <p className="text-body-sm text-fg-2">
            {d.noConnection}{" "}
            <Link href="/dashboard/start" className="text-link hover:underline">
              {t.connections.add}
            </Link>
          </p>
        )
      ) : (
        <div className="flex flex-col gap-6">
          {/* Rel pasangan: Sumber → Tujuan. Sumber yang sudah terisi tampil ringkas dan bisa diklik untuk diubah. */}
          <ol className="grid grid-cols-[1fr_auto_1fr] items-stretch border border-line bg-surface-2">
            <PairCell
              n="01"
              label={d.pairFrom}
              value={src.datastore && phase !== "from" ? `${gameName(src, w.gameN)} · ${src.datastore}` : null}
              state={phase === "from" ? "now" : "done"}
              onClick={phase === "to" ? () => setPhase("from") : undefined}
            />
            <li aria-hidden className="grid place-items-center border-x border-line px-2 text-fg-3">
              <ArrowRight className="size-4" />
            </li>
            <PairCell
              n="02"
              label={d.pairTo}
              value={phase === "done" && dst.datastore ? `${gameName(dst, w.gameN)} · ${dst.datastore}` : null}
              state={phase === "from" ? "next" : phase === "to" ? "now" : "done"}
            />
          </ol>

          {phase !== "done" && active.length > 1 && (
            <Field label={d.connection}>
              {(id) => (
                <Select
                  id={id}
                  value={conn.id}
                  onChange={(e) => {
                    setConnId(e.target.value);
                    setSrc(emptyGame);
                    setDst(emptyGame);
                    setPhase("from");
                  }}
                >
                  {active.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}

          {phase === "from" && (
            <section className="flex flex-col gap-4">
              <h3 className="font-display text-[22px] font-bold uppercase leading-none">{d.pairFromTitle}</h3>
              <GameStep conn={conn} value={src} onChange={setSrc} onRecheck={recheck} rechecking={rechecking} />
            </section>
          )}

          {phase === "to" && (
            <section className="flex flex-col gap-4">
              <h3 className="font-display text-[22px] font-bold uppercase leading-none">{fmt(d.pairToTitle, { name: srcName })}</h3>
              {/* Kunci beda per sumber → komponen dibuat ulang bila sumber diganti (saran nama ikut baru) */}
              <GameStep key={`${src.universeId}|${src.datastore}`} conn={conn} value={dst} onChange={setDst} suggestName={src.datastore} isNew onRecheck={recheck} rechecking={rechecking} />
              {sameStore && <Problem tone="warn" code="SAME_DATASTORE" />}
              {error != null && <Problem error={error} />}
            </section>
          )}

          {phase === "done" && error != null && <Problem error={error} />}
          {phase === "done" && saved && (
            <div className="flex items-start gap-3 border border-moss bg-fern px-4 py-4">
              <Check className="mt-0.5 size-5 shrink-0 text-signal" aria-hidden="true" />
              <p className="flex flex-col gap-1">
                <span className="text-body-sm font-semibold text-fg">{d.pairSaved}</span>
                <span className="text-body-sm text-fg-2">{fmt(d.pairSavedBody, { from: saved.from.datastoreName, to: saved.to.datastoreName })}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

function PairCell({ n, label, value, state, onClick }: { n: string; label: string; value: string | null; state: "done" | "now" | "next"; onClick?: () => void }) {
  const body = (
    <>
      <span
        className={cn(
          "grid size-7 shrink-0 place-items-center border font-mono text-caption tabular",
          state === "done" && "border-moss bg-fern text-signal",
          state === "now" && "border-signal bg-signal text-canvas",
          state === "next" && "border-line text-fg-3",
        )}
        aria-hidden="true"
      >
        {state === "done" ? <Check className="size-3.5" strokeWidth={2.5} /> : n}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn("hud", state === "now" && "text-signal")}>{label}</span>
        {value && <span className="truncate font-mono text-caption tracking-normal text-fg">{value}</span>}
      </span>
    </>
  );
  const cls = cn("relative flex min-h-14 min-w-0 items-center gap-3 px-3 py-2 text-left", state === "now" && "bg-forest/40");
  return (
    <li className="relative min-w-0" aria-current={state === "now" ? "step" : undefined}>
      {state === "now" && <span className="absolute inset-x-0 top-0 h-0.5 bg-signal" aria-hidden="true" />}
      {onClick ? (
        <button type="button" onClick={onClick} className={cn(cls, "w-full transition-colors hover:bg-surface-3")}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}
