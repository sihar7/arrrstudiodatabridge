"use client";

import { Field, Input, Tag, Textarea, cn } from "@/components/ui";
import { useF } from "@/i18n/client";
import { Hud } from "./hud";

// Pengaturan lanjutan pindahan (dilipat di langkah terakhir "Pindahkan data").
// Satu-satunya tempat mengatur pemain mana yang disalin & aturan bentrok — tidak ada wizard terpisah.

export type Mode = "full" | "selected" | "prefix";
export type Strategy = "skip_existing" | "overwrite" | "fail_on_conflict" | "rename_key";
export type MoveOpts = { mode: Mode; keys: string; prefix: string; strategy: Strategy; pattern: string; verify: boolean };
export const defaultOpts: MoveOpts = { mode: "full", keys: "", prefix: "", strategy: "skip_existing", pattern: "v2_{key}", verify: true };

export const keyList = (o: MoveOpts) => o.keys.split(/\r?\n/).map((k) => k.trim()).filter(Boolean);
/** Strategi yang bisa mengubah data tujuan → API mewajibkan uji coba dulu. */
export const isRisky = (o: MoveOpts) => o.strategy === "overwrite" || o.strategy === "rename_key";
export const optsValid = (o: MoveOpts) =>
  (o.mode !== "selected" || keyList(o).length > 0) && (o.mode !== "prefix" || !!o.prefix.trim()) && (o.strategy !== "rename_key" || o.pattern.includes("{key}"));
/** Body API (POST/PATCH /migrations). */
export const optsBody = (o: MoveOpts) => ({
  mode: o.mode,
  selectedKeys: o.mode === "selected" ? keyList(o) : null,
  prefix: o.mode === "prefix" ? o.prefix.trim() : null,
  conflictStrategy: o.strategy,
  renamePattern: o.strategy === "rename_key" ? o.pattern : null,
  verify: o.verify,
});

export function MoveOptions({ value, onChange, paid }: { value: MoveOpts; onChange: (v: MoveOpts) => void; paid: boolean }) {
  const m = useF().mig;
  const set = (p: Partial<MoveOpts>) => onChange({ ...value, ...p });
  const paidTag = !paid ? <Tag tone="violet">{m.paidFeature}</Tag> : null;
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="pb-2">
          <Hud as="span">{m.mode}</Hud>
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {(["full", "selected", "prefix"] as const).map((k) => (
            <Choice key={k} name="mode" checked={value.mode === k} onChange={() => set({ mode: k })} label={m.modes[k]!} disabled={!paid && k !== "full"} extra={k !== "full" ? paidTag : null} />
          ))}
        </div>
      </fieldset>
      {value.mode === "selected" && (
        <Field label={m.keys} hint={`${keyList(value).length}`}>
          {(id, d) => <Textarea id={id} value={value.keys} onChange={(e) => set({ keys: e.target.value })} className="min-h-32 font-mono tracking-normal" aria-describedby={d} />}
        </Field>
      )}
      {value.mode === "prefix" && <Field label={m.prefix}>{(id) => <Input id={id} mono className="h-11" value={value.prefix} onChange={(e) => set({ prefix: e.target.value })} maxLength={50} placeholder="Player_" />}</Field>}

      <fieldset className="flex flex-col gap-2">
        <legend className="pb-2">
          <Hud as="span">{m.conflict}</Hud>
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["skip_existing", "fail_on_conflict", "rename_key", "overwrite"] as const).map((k) => (
            <Choice
              key={k}
              name="strategy"
              checked={value.strategy === k}
              onChange={() => set({ strategy: k })}
              label={m.strategies[k]!}
              disabled={!paid && k !== "skip_existing"}
              extra={k !== "skip_existing" ? paidTag : null}
              danger={k === "overwrite"}
            />
          ))}
        </div>
      </fieldset>
      {value.strategy === "rename_key" && (
        <Field label={m.renamePattern} hint={m.renameHint}>
          {(id, d) => <Input id={id} mono className="h-11" value={value.pattern} onChange={(e) => set({ pattern: e.target.value })} maxLength={50} aria-describedby={d} />}
        </Field>
      )}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body-sm">
        <input type="checkbox" checked={value.verify} onChange={(e) => set({ verify: e.target.checked })} className="size-4 accent-[var(--color-signal)]" />
        {m.verify}
      </label>
    </div>
  );
}

function Choice({ label, checked, onChange, name, disabled, extra, danger }: { label: string; checked: boolean; onChange: () => void; name: string; disabled?: boolean; extra?: React.ReactNode; danger?: boolean }) {
  return (
    <label
      className={cn(
        "flex min-h-11 items-start gap-3 border p-3 transition-colors",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        checked ? (danger ? "border-danger-edge bg-danger-bg" : "border-moss bg-fern") : "border-line bg-surface-2 hover:border-line-hover",
      )}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} disabled={disabled} />
      <span className={cn("mt-0.5 size-4 shrink-0 rounded-full border-2", checked ? (danger ? "border-danger" : "border-signal") : "border-steel")} aria-hidden="true" />
      <span className="flex flex-wrap items-center gap-2 text-body-sm font-medium">
        {label}
        {extra}
      </span>
    </label>
  );
}
