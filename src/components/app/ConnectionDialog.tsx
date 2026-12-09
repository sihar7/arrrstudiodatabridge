"use client";

import { useState } from "react";
import { Button, Dialog, Field, Input } from "@/components/ui";
import { useI18n } from "@/i18n/client";
import { api, fieldErrors } from "@/lib/api";
import type { Connection } from "@/lib/types";
import { Problem } from "./hud";

// Ganti nama key Roblox. Menambah / mengganti key memakai KeyForm (RobloxKey.tsx) — satu form untuk semua.
export default function ConnectionDialog({ connection, onClose, onSaved }: { connection: Connection; onClose: () => void; onSaved: (c: Connection) => void }) {
  const { t } = useI18n();
  const c = t.connections;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(form: FormData) {
    setBusy(true);
    setError(null);
    setFields({});
    try {
      onSaved(await api<Connection>(`/connections/${connection.id}`, { method: "PATCH", body: { name: form.get("name") } }));
      onClose();
    } catch (e) {
      setError(e);
      setFields(fieldErrors(e));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={c.rename}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" type="submit" form="conn-form" loading={busy}>
            {busy ? t.common.saving : t.common.save}
          </Button>
        </>
      }
    >
      <form
        id="conn-form"
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(new FormData(e.currentTarget));
        }}
      >
        {error != null && <Problem error={error} />}
        <Field label={c.name} error={fields.name}>
          {(id, d) => (
            <Input id={id} name="name" required maxLength={80} placeholder={c.namePlaceholder} defaultValue={connection.name} autoFocus aria-describedby={d} aria-invalid={!!fields.name} />
          )}
        </Field>
      </form>
    </Dialog>
  );
}
