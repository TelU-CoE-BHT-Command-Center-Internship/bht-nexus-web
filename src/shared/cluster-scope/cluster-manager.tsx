"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import {
  useNexusWorkspaceProceed,
  useNexusWorkspaceUnsavedChanges,
} from "@/components/workspace/workspace-unsaved-changes";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  createDivision,
  listDivisions,
  type NexusDivision,
  updateDivision,
} from "@/lib/api-divisions";
import { listAllMembers, type MemberSummary } from "@/lib/api-members";
import styles from "@/shared/cluster-scope/cluster-manager.module.css";
import { clusterScopeText } from "@/shared/cluster-scope/cluster-scope-text";

const emptyDraft = {
  code: "",
  description: "",
  leaderMemberPublicId: "",
  name: "",
};

export function NexusClusterManager() {
  const locale = useLocale();
  const text = clusterScopeText(locale);
  const router = useRouter();
  const proceed = useNexusWorkspaceProceed();
  const [open, setOpen] = useState(false);
  const [divisions, setDivisions] = useState<NexusDivision[]>([]);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState(emptyDraft);
  const [initial, setInitial] = useState(emptyDraft);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useNexusWorkspaceUnsavedChanges({
    isDirty: open && JSON.stringify(draft) !== JSON.stringify(initial),
    title: text.perubahanKlasterBelumDisimpan,
    description: text.simpanPerubahanKlasterSebelumMeninggalkan,
    confirmLabel: pageText(locale).common.discardChanges,
  });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setLoaded(false);
    Promise.all([listDivisions(), listAllMembers()])
      .then(([rows, people]) => {
        if (cancelled) return;
        setDivisions(rows);
        setMembers(people);
        setLoaded(true);
        setError("");
      })
      .catch((reason) => {
        if (!cancelled)
          setError(
            apiErrorMessage(
              reason,
              text.daftarKlasterBelumDapatDimuat2,
              locale,
            ),
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, text, locale]);

  function select(row?: NexusDivision) {
    proceed(() => {
      const next = row
        ? {
            code: row.code ?? "",
            description: row.description ?? "",
            leaderMemberPublicId: row.leader?.publicId ?? "",
            name: row.name,
          }
        : emptyDraft;
      setEditing(row?.publicId);
      setInitial(next);
      setDraft(next);
      setError("");
    });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !loaded) return;
    if (!draft.name.trim()) {
      setError(text.namaKlasterWajibDiisi);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const body = {
        name: draft.name.trim(),
        code: draft.code.trim() || null,
        description: draft.description.trim() || null,
      };
      if (editing)
        await updateDivision(editing, {
          ...body,
          leaderMemberPublicId: draft.leaderMemberPublicId || null,
        });
      else await createDivision(body);
      setInitial(draft);
      setOpen(false);
      setNotice(
        editing
          ? text.perubahanKlasterTersimpan
          : text.klasterBerhasilDitambahkanPilihKlaster,
      );
      router.refresh();
    } catch (reason) {
      setError(
        apiErrorMessage(reason, text.klasterBelumDapatDisimpanPeriksa, locale),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.manager}>
      <NexusWorkspaceButton
        onClick={() => {
          setEditing(undefined);
          setDraft(emptyDraft);
          setInitial(emptyDraft);
          setError("");
          setOpen(true);
        }}
        type="button"
      >
        {text.kelolaKlaster}
      </NexusWorkspaceButton>
      {notice ? (
        <NexusWorkspaceNotice tone="success">{notice}</NexusWorkspaceNotice>
      ) : null}
      {open ? (
        <NexusWorkspaceDrawer
          title={text.kelolaKlaster}
          eyebrow={text.keanggotaanCoeBht}
          description={text.tambahKlasterUbahNamanyaDan}
          closeLabel={text.tutupPengaturanKlaster}
          onClose={() => {
            if (!saving) proceed(() => setOpen(false));
          }}
        >
          {loading ? <output>{text.memuatKlasterDanAnggota}</output> : null}
          <div className={styles.choices}>
            <NexusWorkspaceButton
              disabled={saving || loading}
              onClick={() => select()}
              type="button"
              tone={editing ? "secondary" : "primary"}
            >
              {text.tambahKlaster}
            </NexusWorkspaceButton>
            {divisions.map((row) => (
              <NexusWorkspaceButton
                disabled={saving || loading}
                key={row.publicId}
                onClick={() => select(row)}
                type="button"
                tone={editing === row.publicId ? "primary" : "secondary"}
              >
                {row.name}
              </NexusWorkspaceButton>
            ))}
          </div>
          <form className={styles.form} onSubmit={save} noValidate>
            <h3>{editing ? text.ubahKlaster : text.klasterBaru}</h3>
            <NexusWorkspaceFormField
              locale={locale}
              id="cluster-name"
              label={text.namaKlaster}
              name="name"
              type="text"
              required
              value={draft.name}
              disabled={saving || loading}
              onChange={(event) =>
                setDraft({ ...draft, name: event.currentTarget.value })
              }
            />
            <NexusWorkspaceFormField
              locale={locale}
              id="cluster-code"
              label={text.kodeKlaster}
              name="code"
              type="text"
              hint={text.opsionalMaksimal32Karakter}
              value={draft.code}
              disabled={saving || loading}
              onChange={(event) =>
                setDraft({ ...draft, code: event.currentTarget.value })
              }
            />
            <NexusWorkspaceFormField
              locale={locale}
              id="cluster-description"
              label={text.keterangan}
              name="description"
              type="textarea"
              value={draft.description}
              disabled={saving || loading}
              onChange={(event) =>
                setDraft({ ...draft, description: event.currentTarget.value })
              }
            />
            {editing ? (
              <NexusWorkspaceFormField
                locale={locale}
                id="cluster-leader"
                label={text.ketuaKlaster}
                name="leaderMemberPublicId"
                type="select"
                hint={text.pilihanBerisiAnggotaKlasterIni}
                options={[
                  { value: "", label: text.belumDitetapkan },
                  ...members
                    .filter((person) => person.division?.publicId === editing)
                    .map((person) => ({
                      value: person.publicId,
                      label: person.name,
                    })),
                ]}
                value={draft.leaderMemberPublicId}
                disabled={saving || loading}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    leaderMemberPublicId: event.currentTarget.value,
                  })
                }
              />
            ) : (
              <p>{text.setelahKlasterDibuatMasukkanAnggotanya}</p>
            )}
            {error ? (
              <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
            ) : null}
            <NexusWorkspaceButton
              disabled={saving || !loaded}
              tone="primary"
              type="submit"
            >
              {saving ? pageText(locale).common.saving : text.simpanKlaster}
            </NexusWorkspaceButton>
          </form>
        </NexusWorkspaceDrawer>
      ) : null}
    </div>
  );
}
