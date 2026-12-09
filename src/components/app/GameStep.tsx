"use client";

import { useEffect, useState } from "react";
import { Check, Search } from "iconoir-react";
import { Button, Field, Input, Select, Spinner, cn } from "@/components/ui";
import { fmt, useI18n } from "@/i18n/client";
import { ApiError, api, apiWithMeta } from "@/lib/api";
import type { Connection } from "@/lib/types";
import { useApi } from "./workspace";
import { Hud, Problem } from "./hud";

// Langkah "Game lama" / "Game baru" di panduan Pindahkan data: pilih game (daftar dari key, link game,
// Place ID, atau Universe ID) lalu pilih data (DataStore) dari daftar atau ketik namanya.

export type GameSel = { universeId: string; universeName: string | null; placeId: string | null; datastore: string; scope: string; type: "standard" | "ordered" };
export const emptyGame: GameSel = { universeId: "", universeName: null, placeId: null, datastore: "", scope: "global", type: "standard" };

type Universes = { universes: { id: string; name: string | null }[]; allUniverses: boolean };
type Store = { id: string };
type Stores = { key: string; items: Store[]; next: string | null; error: unknown };

/** Apakah key boleh membuka game ini (daftar universe dari introspeksi key; "semua" = milik pemilik key). */
export function canOpen(conn: Connection, universeId: string) {
  const u = conn.key?.universes;
  return !u || u.all || !u.ids.length || u.ids.includes(universeId);
}

/** Link roblox.com/games/123/... atau angka saja → Place ID. */
function parsePlace(s: string) {
  return s.match(/games\/(\d{1,20})/)?.[1] ?? s.trim().match(/^(\d{1,20})$/)?.[1] ?? null;
}

export function gameName(g: Pick<GameSel, "universeName" | "universeId">, pattern: string) {
  return g.universeName || fmt(pattern, { id: g.universeId });
}

export function GameStep({
  conn,
  value,
  onChange,
  suggestName,
  isNew,
  onRecheck,
  rechecking,
}: {
  conn: Connection;
  value: GameSel;
  onChange: (v: GameSel) => void;
  suggestName?: string;
  isNew?: boolean;
  onRecheck: () => void;
  rechecking: boolean;
}) {
  const { t } = useI18n();
  const w = t.flow;
  // Daftar universe dimuat ulang setelah key dicek ulang (lastTestedAt berubah)
  const unis = useApi<Universes>(`/connections/${conn.id}/universes?v=${encodeURIComponent(conn.lastTestedAt ?? "")}`);
  const [mode, setMode] = useState<"place" | "universe">("place");
  const [text, setText] = useState("");
  const [finding, setFinding] = useState(false);
  const [findErr, setFindErr] = useState<unknown>(null);

  const canList = conn.key?.capabilities.listStores !== false && value.type === "standard";
  const storeKey = value.universeId && canList ? `${conn.id}|${value.universeId}` : null;
  const [stores, setStores] = useState<Stores | null>(null);
  const [more, setMore] = useState(false);
  const current = stores && stores.key === storeKey ? stores : null;

  // Daftar data di game terpilih (halaman pertama otomatis)
  useEffect(() => {
    if (!storeKey || !canOpen(conn, value.universeId)) return;
    let alive = true;
    apiWithMeta<Store[], { nextPageToken: string | null }>(`/connections/${conn.id}/universes/${value.universeId}/datastores`)
      .then((r) => alive && setStores({ key: storeKey, items: r.data, next: r.meta.nextPageToken, error: null }))
      .catch((error) => alive && setStores({ key: storeKey, items: [], next: null, error }));
    return () => {
      alive = false;
    };
  }, [storeKey, conn, value.universeId]);

  async function loadMore() {
    if (!current?.next) return;
    setMore(true);
    try {
      const r = await apiWithMeta<Store[], { nextPageToken: string | null }>(`/connections/${conn.id}/universes/${value.universeId}/datastores?pageToken=${encodeURIComponent(current.next)}`);
      setStores({ ...current, items: [...current.items, ...r.data], next: r.meta.nextPageToken });
    } catch (error) {
      setStores({ ...current, next: null, error });
    } finally {
      setMore(false);
    }
  }

  function pick(universeId: string, universeName: string | null, placeId: string | null) {
    onChange({ ...value, universeId, universeName, placeId, datastore: isNew ? (suggestName ?? "") : "" });
  }

  async function find() {
    setFindErr(null);
    if (mode === "universe") {
      const id = text.trim().match(/^\d{1,20}$/)?.[0];
      if (!id) return setFindErr(new ApiError(400, "VALIDATION_ERROR", "invalid"));
      return pick(id, unis.data?.universes.find((u) => u.id === id)?.name ?? null, null);
    }
    const placeId = parsePlace(text);
    if (!placeId) return setFindErr(new ApiError(400, "VALIDATION_ERROR", "invalid"));
    setFinding(true);
    try {
      const r = await api<{ universeId: string }>(`/roblox/places/${placeId}/universe`);
      pick(r.universeId, unis.data?.universes.find((u) => u.id === r.universeId)?.name ?? null, placeId);
    } catch (e) {
      setFindErr(e);
    } finally {
      setFinding(false);
    }
  }

  const listed = unis.data?.universes ?? [];
  const allowed = !value.universeId || canOpen(conn, value.universeId);

  /* ── Belum memilih game ── */
  if (!value.universeId) {
    return (
      <div className="flex flex-col gap-6">
        {listed.length > 0 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="pb-2">
              <Hud as="span">{w.keyGames}</Hud>
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {listed.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => pick(u.id, u.name, null)}
                  className="flex min-h-14 items-center justify-between gap-3 border border-line bg-surface-2 px-4 py-3 text-left transition-colors hover:border-line-hover hover:bg-surface-3"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-body-sm font-medium text-fg">{gameName({ universeId: u.id, universeName: u.name }, w.gameN)}</span>
                    <span className="font-mono text-caption tracking-normal text-fg-3">{u.id}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {unis.loading && <p className="flex items-center gap-2 text-body-sm text-fg-3"><Spinner className="size-3.5" /> {t.common.loading}</p>}

        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void find();
          }}
        >
          {listed.length > 0 && <Hud>{w.otherGame}</Hud>}
          <Field label={mode === "place" ? w.gameInput : w.universeInput} hint={mode === "place" ? w.gameHint : w.universeHint}>
            {(id, d) => (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  id={id}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  inputMode={mode === "universe" ? "numeric" : "url"}
                  mono={mode === "universe"}
                  placeholder={mode === "place" ? "roblox.com/games/…" : "1234567890"}
                  className="h-11"
                  aria-describedby={d}
                  autoComplete="off"
                  spellCheck={false}
                />
                <Button type="submit" variant="secondary" className="h-11 shrink-0" loading={finding} disabled={!text.trim()} icon={<Search className="size-4" aria-hidden="true" />}>
                  {finding ? w.finding : w.find}
                </Button>
              </div>
            )}
          </Field>
          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "place" ? "universe" : "place"));
              setFindErr(null);
            }}
            className="inline-flex min-h-11 w-fit items-center text-body-sm text-link underline-offset-4 hover:underline sm:min-h-0"
          >
            {mode === "place" ? w.toUniverse : w.toPlace}
          </button>
          {findErr != null && <Problem error={findErr} />}
        </form>
      </div>
    );
  }

  /* ── Game terpilih → pilih data ── */
  const names = current?.items.map((s) => s.id) ?? [];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3 border border-moss bg-fern px-4 py-3">
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-sm font-semibold text-fg">{gameName(value, w.gameN)}</span>
          <span className="truncate font-mono text-caption tracking-normal text-fg-3">
            Universe {value.universeId}
            {value.placeId && ` · Place ${value.placeId}`}
          </span>
        </span>
        <Button variant="plain" className="h-11 shrink-0" onClick={() => onChange({ ...emptyGame })}>
          {w.change}
        </Button>
      </div>

      {!allowed ? (
        <Problem
          code="NO_UNIVERSE_ACCESS"
          action={
            <Button variant="secondary" className="h-11" loading={rechecking} onClick={onRecheck}>
              {w.recheck}
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          <Hud as="h2">{w.dataTitle}</Hud>
          {canList ? (
            !current ? (
              <p className="flex items-center gap-2 text-body-sm text-fg-3">
                <Spinner className="size-3.5" /> {w.dataSearching}
              </p>
            ) : current.error ? (
              <Problem error={current.error} />
            ) : !current.items.length ? (
              <p className="text-body-sm text-fg-3">{w.dataNone}</p>
            ) : (
              <div className="overflow-hidden border border-line" role="radiogroup" aria-label={w.dataTitle}>
                <ul className="max-h-64 divide-y divide-line overflow-y-auto">
                  {current.items.map((s) => {
                    const on = value.datastore === s.id;
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => onChange({ ...value, datastore: s.id })}
                          className={cn("flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left font-mono text-body-sm tracking-normal transition-colors", on ? "bg-fern text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg")}
                        >
                          <span className="truncate">{s.id}</span>
                          {on && <Check className="size-4 shrink-0 text-signal" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {current.next && (
                  <button type="button" onClick={loadMore} disabled={more} className="flex min-h-11 w-full items-center justify-center gap-2 border-t border-line text-body-sm text-link hover:bg-surface-2">
                    {more && <Spinner className="size-3.5" />}
                    {t.common.loadMore}
                  </button>
                )}
              </div>
            )
          ) : (
            value.type === "standard" && <p className="text-body-sm text-fg-3">{w.dataNoList}</p>
          )}

          <Field
            label={canList ? w.dataManual : w.dataTitle}
            hint={isNew && value.datastore && current && !current.error && !names.includes(value.datastore) ? w.dataNew : value.type === "ordered" ? w.boardHint : w.dataHint}
          >
            {(id, d) => <Input id={id} mono className="h-11" maxLength={50} value={value.datastore} onChange={(e) => onChange({ ...value, datastore: e.target.value.trim() })} placeholder="PlayerData" aria-describedby={d} spellCheck={false} autoComplete="off" />}
          </Field>

          <details className="group border-t border-line pt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center text-body-sm text-fg-2 hover:text-fg sm:min-h-0">
              <Hud as="span" className="group-open:text-fg">{w.advanced}</Hud>
            </summary>
            <div className="grid gap-4 pt-4 sm:grid-cols-2">
              <Field label={w.scope} hint={w.scopeHint}>
                {(id, d) => <Input id={id} mono className="h-11" maxLength={50} value={value.scope} onChange={(e) => onChange({ ...value, scope: e.target.value.trim() || "global" })} aria-describedby={d} />}
              </Field>
              <Field label={w.kind}>
                {(id) => (
                  <Select id={id} className="h-11" value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value as GameSel["type"] })}>
                    <option value="standard">{w.kindNormal}</option>
                    <option value="ordered">{w.kindBoard}</option>
                  </Select>
                )}
              </Field>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
