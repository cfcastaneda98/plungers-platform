"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, ImagePlus } from "lucide-react";
import { ACTIVE_EXPERIENCE_CATEGORIES } from "@/lib/constants";
import { getBusinessProfile, updateBusinessProfile } from "@/lib/business/api";
import { buildPatch, formFromProfile, isDirty, LIMITS, validateForm, type ProfileForm } from "@/lib/business/profileForm";
import type { BusinessProfile } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

type SaveError = "forbidden" | "invalid" | "session" | "unknown" | "changed" | null;

const input = { width: "100%", padding: "0.65rem 0.8rem", border: "1px solid #cfcfcf", borderRadius: 8, fontSize: "0.95rem", background: "#fff", boxSizing: "border-box" } as const;
const card = { background: "#fff", border: "1px solid #e6e2d8", borderRadius: 14, padding: "1.5rem", marginBottom: "1.25rem" } as const;
const safeUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export default function BusinessProfileClient() {
  const t = useTranslations("business");
  const router = useRouter();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();
  const canEdit = can("business.profile.edit");

  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [original, setOriginal] = useState<ProfileForm | null>(null);
  const [form, setForm] = useState<ProfileForm | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveError>(null);
  const [saveMessage, setSaveMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => {
    setLoadFailed(false); setSaveError(null); setSaveMessage(""); setVersion((v) => v + 1);
  }, []);

  // State is only set after data arrives (never synchronously inside the effect).
  useEffect(() => {
    let active = true;
    getBusinessProfile(businessId)
      .then((p) => {
        if (!active) return;
        if (!p) { setLoadFailed(true); return; }
        const f = formFromProfile(p);
        setProfile(p); setOriginal(f); setForm(f); setSubmitted(false);
      })
      .catch((error) => {
        if (!active) return;
        if ((error as { code?: string }).code === "unauthenticated") {
          router.replace(`/auth/login?redirect=${encodeURIComponent(`/business/${businessId}/profile`)}`);
        } else setLoadFailed(true);
      });
    return () => { active = false; };
  }, [businessId, router, version]);

  const errors = useMemo(() => (form ? validateForm(form) : {}), [form]);
  const dirty = !!form && !!original && isDirty(original, form);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (loadFailed) {
    return (
      <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
        <h1 style={{ fontSize: "1.4rem" }}>{t("errorTitle")}</h1>
        <p style={{ color: "#555" }}>{t("errorBody")}</p>
        <button onClick={reload} style={{ padding: "0.7rem 1.4rem", borderRadius: 8, border: "none", background: "#0f4c4c", color: "#fff", cursor: "pointer" }}>{t("retry")}</button>
      </div>
    );
  }
  if (!profile || !form || !original) {
    return <div role="status" style={{ padding: "3rem", textAlign: "center", color: "#555" }}><Loader2 size={24} aria-hidden /> {t("loading")}</div>;
  }

  const set = <K extends keyof ProfileForm>(k: K, v: ProfileForm[K]) => { setSaveMessage(""); setForm({ ...form, [k]: v }); };
  const err = (k: keyof ProfileForm) => (submitted && errors[k] ? t(errors[k] as string) : null);

  const setSecondary = (index: number, value: string) => {
    const next = [...form.secondary_categories];
    if (value) next[index] = value; else next.splice(index, 1);
    set("secondary_categories", next.filter(Boolean));
  };

  async function onSave() {
    if (!form || !original || !profile) return;
    setSubmitted(true); setSaveMessage("");
    if (Object.keys(errors).length > 0) { setSaveError("invalid"); return; }
    const patch = buildPatch(original, form);
    if (Object.keys(patch).length === 0) return;
    setSaving(true); setSaveError(null);
    try {
      const updated = await updateBusinessProfile(businessId, patch, profile.updated_at);
      const f = formFromProfile(updated);
      setProfile(updated); setOriginal(f); setForm(f); setSubmitted(false); setSaveMessage(t("saved"));
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "unauthenticated") setSaveError("session");
      else if (code === "forbidden") setSaveError("forbidden");
      else if (code === "invalid") setSaveError("invalid");
      else if (code === "changed") setSaveError("changed");
      else setSaveError("unknown");
    } finally { setSaving(false); }
  }

  const statusLabel = ({ pending: t("statusPending"), approved: t("statusApproved"), rejected: t("statusRejected"), suspended: t("statusSuspended") } as Record<string, string>)[profile.status] ?? profile.status;
  const statusColor = profile.status === "approved" ? "#1b7a4b" : profile.status === "pending" ? "#a36a00" : "#b3261e";
  const updatedLabel = new Date(profile.updated_at).toLocaleString();
  const logo = safeUrl(profile.logo_url);
  const cover = safeUrl(profile.cover_url);
  const secondary = [form.secondary_categories[0] ?? "", form.secondary_categories[1] ?? ""];

  const field = (k: keyof ProfileForm, label: string, opts: { type?: string; max: number; multiline?: boolean }) => {
    const e = err(k);
    const id = `f-${k}`;
    const value = form[k] as string;
    return (
      <div style={{ marginBottom: "1rem" }}>
        <label htmlFor={id} style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>{label}</label>
        {opts.multiline ? (
          <textarea id={id} rows={5} value={value} disabled={!canEdit} onChange={(ev) => set(k, ev.target.value as never)} aria-invalid={!!e} style={{ ...input, resize: "vertical" }} />
        ) : (
          <input id={id} type={opts.type ?? "text"} value={value} disabled={!canEdit} onChange={(ev) => set(k, ev.target.value as never)} aria-invalid={!!e} style={input} />
        )}
        {opts.multiline && <div style={{ fontSize: "0.8rem", color: "#777", textAlign: "right" }}>{opts.max - value.length} {t("charsLeft")}</div>}
        {e && <div role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: 4 }}>{e}</div>}
      </div>
    );
  };

  return (
    <div style={{ maxWidth: 820 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.7rem", margin: 0 }}>{t("profileTitle")}</h1>
          <p style={{ color: "#666", margin: "0.25rem 0 0" }}>{t("profileSubtitle")}</p>
          <p style={{ color: "#888", fontSize: "0.82rem", margin: "0.25rem 0 0" }}>{t("lastUpdated")}: {updatedLabel}</p>
        </div>
        <span style={{ border: `1px solid ${statusColor}`, color: statusColor, borderRadius: 99, padding: "0.25rem 0.8rem", fontSize: "0.85rem", fontWeight: 600 }}>{statusLabel}</span>
      </header>

      {!canEdit && <div role="note" style={{ ...card, background: "#fff8e6", borderColor: "#f0d9a0" }}>{t("viewOnly")}</div>}

      <section style={card} aria-label={t("brandAssets")}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("brandAssets")}</h2>
        <p style={{ color: "#777", fontSize: "0.9rem" }}>{t("brandAssetsHint")}</p>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          {[{ url: logo, label: t("uploadLogo"), size: 88 }, { url: cover, label: t("uploadCover"), size: 0 }].map((a) => (
            <div key={a.label} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ width: a.size || 220, height: a.size || 88, borderRadius: 10, background: "#efece4", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {a.url ? <img src={a.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <ImagePlus size={24} color="#999" aria-hidden />}
              </div>
              <button type="button" disabled style={{ padding: "0.5rem 0.9rem", borderRadius: 8, border: "1px solid #ccc", background: "#f3f3f3", color: "#888" }}>{a.label}</button>
            </div>
          ))}
        </div>
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("publicInfo")}</h2>
        <p style={{ color: "#777", fontSize: "0.9rem" }}>{t("publicInfoHint")}</p>
        {field("business_name", t("fieldName"), { max: LIMITS.name })}
        {field("description", t("fieldDescription"), { max: LIMITS.description, multiline: true })}

        <div style={{ marginBottom: "1rem" }}>
          <label htmlFor="f-primary" style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>{t("fieldPrimary")}</label>
          <select id="f-primary" value={form.primary_category} disabled={!canEdit} onChange={(e) => set("primary_category", e.target.value)} style={input}>
            <option value="">{t("selectCategory")}</option>
            {/* keep an existing legacy value visible even if that category is now hidden */}
            {form.primary_category && !(ACTIVE_EXPERIENCE_CATEGORIES as readonly string[]).includes(form.primary_category) && <option value={form.primary_category}>{form.primary_category}</option>}
            {ACTIVE_EXPERIENCE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div style={{ marginBottom: "1rem" }}>
          <span style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>{t("fieldSecondary")}</span>
          <div style={{ display: "grid", gap: "0.6rem", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
            {[0, 1].map((i) => (
              <select key={i} aria-label={`${t("fieldSecondary")} ${i + 1}`} value={secondary[i]} disabled={!canEdit || (i === 1 && !secondary[0])} onChange={(e) => setSecondary(i, e.target.value)} style={input}>
                <option value="">{t("noneOption")}</option>
                {ACTIVE_EXPERIENCE_CATEGORIES.filter((c) => c !== form.primary_category && c !== secondary[1 - i]).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            ))}
          </div>
          {err("secondary_categories") && <div role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: 4 }}>{err("secondary_categories")}</div>}
        </div>
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("contactLocation")}</h2>
        {field("email", t("fieldEmail"), { type: "email", max: LIMITS.email })}
        {field("phone", t("fieldPhone"), { type: "tel", max: LIMITS.phone })}
        {field("website", t("fieldWebsite"), { type: "url", max: LIMITS.website })}
        <div style={{ display: "grid", gap: "0 1rem", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          {field("city", t("fieldCity"), { max: LIMITS.city })}
          {field("country", t("fieldCountry"), { max: LIMITS.country })}
        </div>
        {field("location", t("fieldLocation"), { max: LIMITS.location })}
      </section>

      {saveError && (
        <div role="alert" style={{ ...card, background: "#fdecea", borderColor: "#f3b7b2" }}>
          {saveError === "changed" ? (
            <>
              <strong>{t("conflictTitle")}</strong> {t("conflictBody")}{" "}
              <button onClick={reload} style={{ marginLeft: "0.75rem", padding: "0.4rem 0.9rem", borderRadius: 8, border: "1px solid #b3261e", background: "#fff", cursor: "pointer" }}>{t("reloadLatest")}</button>
            </>
          ) : (
            t(({ forbidden: "errForbidden", invalid: "errInvalid", session: "errSession", unknown: "errUnknown" } as const)[saveError])
          )}
        </div>
      )}
      {saveMessage && <div role="status" style={{ ...card, background: "#e8f5ee", borderColor: "#b6dcc5" }}>{saveMessage}</div>}

      {canEdit && (
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={onSave} disabled={!dirty || saving} style={{ padding: "0.75rem 1.6rem", borderRadius: 10, border: "none", background: !dirty || saving ? "#9bb5b4" : "#0f4c4c", color: "#fff", fontWeight: 600, cursor: !dirty || saving ? "default" : "pointer" }}>
            {saving ? t("saving") : t("save")}
          </button>
          <button onClick={() => { setForm(original); setSubmitted(false); setSaveError(null); }} disabled={!dirty || saving} style={{ padding: "0.75rem 1.2rem", borderRadius: 10, border: "1px solid #ccc", background: "#fff", cursor: !dirty || saving ? "default" : "pointer" }}>{t("cancel")}</button>
          {dirty && <span style={{ color: "#a36a00", fontSize: "0.9rem" }}>{t("unsaved")}</span>}
        </div>
      )}
    </div>
  );
}
