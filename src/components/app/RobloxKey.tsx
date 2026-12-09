"use client";

import Link from "next/link";
import { useState } from "react";
import { NavArrowRight, OpenNewWindow } from "iconoir-react";
import { RobloxButton } from "@/components/app/Roblox";
import { Button, Field, Input, Select, cn } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { ApiError, api } from "@/lib/api";
import type { Connection } from "@/lib/types";
import { Problem, ctaClass } from "./hud";

// Key Roblox diatur di SATU tempat (halaman Key Roblox, seperti Pengaturan di ARRR Studio Converter).
// Fitur lain hanya menampilkan KeyBar: key yang dipakai + ganti key + tautan "Kelola".

/** Key siap dipakai: aktif dan boleh membaca daftar & isi data. */
export const ready = (c?: Connection | null) => !!c && c.status === "active" && !!c.key?.capabilities.read && !!c.key?.capabilities.listKeys;

/** Path internal yang aman untuk ?next= (cegah open redirect). */
export function safeNext(v: string | null) {
  return v && /^\/dashboard(\/[\w\-/]*)?(\?[\w=&\-]*)?$/.test(v) ? v : null;
}

/** Baris ringkas di atas fitur: key yang dipakai, pilih key lain, tautan ke pengaturan key. */
export function KeyBar({ conns, conn, onPick, next }: { conns: Connection[]; conn: Connection | null; onPick: (id: string) => void; next: string }) {
  const { t } = useI18n();
  const w = t.flow;
  const manageHref = `/dashboard/connections?next=${encodeURIComponent(next)}`;
  if (!conn) {
    return (
      <div className="flex flex-col gap-3 border border-signal-edge bg-forest/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex flex-col gap-0.5">
          <span className="text-body-sm font-semibold text-fg">{w.needKeyTitle}</span>
          <span className="text-body-sm text-fg-2">{w.needKeyBody}</span>
        </p>
        <Link href={`/dashboard/connections?new=1&next=${encodeURIComponent(next)}`} className={cn(ctaClass, "shrink-0")}>
          {w.connectTitle}
          <NavArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }
  const usable = conns.filter((c) => c.status === "active");
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-surface-2 px-4 py-2.5">
        <span className="hud shrink-0">{w.usingKey}</span>
        {usable.length > 1 ? (
          <Select aria-label={w.pickKey} className="h-10 min-w-0 flex-1 sm:max-w-xs" value={conn.id} onChange={(e) => onPick(e.target.value)}>
            {usable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.keyHint})
              </option>
            ))}
          </Select>
        ) : (
          <span className="min-w-0 flex-1 truncate text-body-sm text-fg">
            {conn.name} <span className="font-mono text-caption tracking-normal text-fg-3">{conn.keyHint}</span>
          </span>
        )}
        <Link href={manageHref} className="ml-auto inline-flex min-h-10 items-center gap-1 text-body-sm text-link underline-offset-4 hover:underline">
          {w.manageKeys}
          <NavArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
      {!ready(conn) && <Problem code={conn.lastError ?? "MISSING_READ"} action={<Link href={manageHref} className={cn(ctaClass, "h-11")}>{w.manageKeys}</Link>} />}
    </div>
  );
}

/** Tempel key baru (dengan cara membuatnya). Satu-satunya form key — dipakai halaman Key Roblox. */
export function KeyForm({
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
