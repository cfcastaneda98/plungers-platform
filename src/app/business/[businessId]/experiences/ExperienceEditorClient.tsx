"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { ACTIVE_EXPERIENCE_CATEGORIES } from "@/lib/constants";
import ImageUploader from "@/components/business/ImageUploader";
import { changeExperienceCover, createExperience, getExperienceForEdit, submitExperienceForReview, updateExperience } from "@/lib/business/api";
import {
  buildExperiencePatch, emptyExperienceForm, formFromExperience, isExperienceDirty, LANGUAGE_OPTIONS, validateExperience, type ExperienceForm,
} from "@/lib/business/experienceForm";
import type { ExperienceDetail } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

type Problem = { kind: "invalid" | "rule" | "forbidden" | "changed" | "unknown"; detail?: string } | null;

const input = { width: "100%", padding: "0.65rem 0.8rem", border: "1px solid #cfcfcf", borderRadius: 8, fontSize: "0.95rem", background: "#fff", boxSizing: "border-box" } as const;
const card = { background: "#fff", border: "1px solid #e6e2d8", borderRadius: 14, padding: "1.5rem", marginBottom: "1.25rem" } as const;
const safeUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

export default function ExperienceEditorClient({ experienceId }: { experienceId?: string }) {
  const t = useTranslations("business");
  const router = useRouter();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();
  const isNew = !experienceId;
  const base = `/business/${businessId}/experiences`;

  const [exp, setExp] = useState<ExperienceDetail | null>(null);
  const [original, setOriginal] = useState<ExperienceForm | null>(null);
  const [form, setForm] = useState<ExperienceForm>(emptyExperienceForm);
  const [ready, setReady] = useState(isNew);
  const [notFound, setNotFound] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [message, setMessage] = useState("");

  const reload = useCallback(() => { setLoadFailed(false); setProblem(null); setMessage(""); setVersion((v) => v + 1); }, []);

  useEffect(() => {
    if (!experienceId) return;
    let active = true;
    getExperienceForEdit(experienceId)
      .then((d) => {
        if (!active) return;
        if (!d || d.business_id !== businessId) { setNotFound(true); return; }
        const f = formFromExperience(d);
        setExp(d); setOriginal(f); setForm(f); setSubmitted(false); setReady(true);
      })
      .catch((error) => {
        if (!active) return;
        if ((error as { code?: string }).code === "unauthenticated") router.replace(`/auth/login?redirect=${encodeURIComponent(`${base}/${experienceId}`)}`);
        else setLoadFailed(true);
      });
    return () => { active = false; };
  }, [experienceId, businessId, base, router, version]);

  const errors = useMemo(() => validateExperience(form), [form]);
  const dirty = isNew ? true : isExperienceDirty(original, form);

  useEffect(() => {
    if (isNew || !dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, isNew]);

  const back = <Link href={base} style={{ color: "#0f4c4c", textDecoration: "none", fontWeight: 600 }}>{t("edBack")}</Link>;

  if (notFound) return <div style={{ padding: "3rem 1rem", textAlign: "center" }}><h1 style={{ fontSize: "1.4rem" }}>{t("edNotFoundTitle")}</h1><p style={{ color: "#555" }}>{t("edNotFoundBody")}</p>{back}</div>;
  if (loadFailed) return <div style={{ padding: "3rem 1rem", textAlign: "center" }}><h1 style={{ fontSize: "1.4rem" }}>{t("errorTitle")}</h1><p style={{ color: "#555" }}>{t("errorBody")}</p><button onClick={reload} style={{ padding: "0.7rem 1.4rem", borderRadius: 8, border: "none", background: "#0f4c4c", color: "#fff", cursor: "pointer" }}>{t("retry")}</button></div>;
  if (!ready) return <div role="status" style={{ padding: "3rem", textAlign: "center", color: "#555" }}><Loader2 size={24} aria-hidden /> {t("loading")}</div>;

  if (isNew && !can("experience.create")) {
    return <div style={{ padding: "3rem 1rem", textAlign: "center" }}><h1 style={{ fontSize: "1.4rem" }}>{t("edNotFoundTitle")}</h1><p style={{ color: "#555" }}>{t("expActionForbidden")}</p>{back}</div>;
  }

  const review = exp?.review_status;
  const archived = exp?.publication_status === "archived";
  const locked = !isNew && (review === "pending_review" || archived);
  const canEditRole = isNew ? can("experience.create") : can("experience.edit");
  const readOnly = !canEditRole || locked;

  const set = <K extends keyof ExperienceForm>(k: K, v: ExperienceForm[K]) => { setMessage(""); setForm({ ...form, [k]: v }); };
  const err = (k: keyof ExperienceForm) => (submitted && errors[k] ? t(errors[k] as string) : null);

  function showProblem(error: unknown) {
    const e = error as { code?: string; message?: string };
    if (e.code === "unauthenticated") { router.replace(`/auth/login?redirect=${encodeURIComponent(isNew ? `${base}/new` : `${base}/${experienceId}`)}`); return; }
    setProblem({ kind: (["forbidden", "invalid", "rule", "changed"].includes(e.code ?? "") ? e.code : "unknown") as NonNullable<Problem>["kind"], detail: e.message });
  }

  async function onSave() {
    setSubmitted(true); setMessage("");
    if (Object.keys(errors).length > 0) { setProblem({ kind: "invalid" }); return; }
    setSaving(true); setProblem(null);
    try {
      if (isNew) {
        const created = await createExperience(businessId, buildExperiencePatch(null, form));
        router.replace(`${base}/${created.id}`);
        return;
      }
      if (!exp || !original) return;
      const patch = buildExperiencePatch(original, form);
      if (Object.keys(patch).length === 0) return;
      const updated = await updateExperience(exp.id, patch, exp.updated_at);
      const f = formFromExperience(updated);
      setExp(updated); setOriginal(f); setForm(f); setSubmitted(false); setMessage(t("edSaved"));
    } catch (error) { showProblem(error); } finally { setSaving(false); }
  }

  async function onSubmitForReview() {
    if (!exp) return;
    setSaving(true); setProblem(null); setMessage("");
    try {
      await submitExperienceForReview(exp.id);
      setMessage(t("edSubmitted")); setVersion((v) => v + 1);
    } catch (error) { showProblem(error); } finally { setSaving(false); }
  }

  const field = (k: keyof ExperienceForm, label: string, opts: { type?: string; multiline?: boolean; rows?: number; placeholder?: string } = {}) => {
    const e = err(k); const id = `x-${k}`; const value = form[k] as string;
    return (
      <div style={{ marginBottom: "1rem" }}>
        <label htmlFor={id} style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>{label}</label>
        {opts.multiline
          ? <textarea id={id} rows={opts.rows ?? 5} value={value} disabled={readOnly} placeholder={opts.placeholder} onChange={(ev) => set(k, ev.target.value as never)} aria-invalid={!!e} style={{ ...input, resize: "vertical" }} />
          : <input id={id} type={opts.type ?? "text"} inputMode={opts.type === "number" ? "decimal" : undefined} value={value} disabled={readOnly} onChange={(ev) => set(k, ev.target.value as never)} aria-invalid={!!e} style={input} />}
        {e && <div role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: 4 }}>{e}</div>}
      </div>
    );
  };

  const reviewLabel: Record<string, string> = { draft: t("reviewDraft"), pending_review: t("reviewPending"), approved: t("reviewApproved"), rejected: t("reviewRejected") };
  const pubLabel: Record<string, string> = { unpublished: t("pubUnpublished"), published: t("pubPublished"), paused: t("pubPaused"), archived: t("pubArchived") };
  const chip = (text: string) => <span style={{ border: "1px solid #c9c4b5", borderRadius: 99, padding: "0.2rem 0.7rem", fontSize: "0.82rem", fontWeight: 600 }}>{text}</span>;
  const banner = (text: string, tone: "info" | "warn") => (
    <div role="note" style={{ ...card, padding: "1rem 1.25rem", background: tone === "warn" ? "#fff8e6" : "#eef4f4", borderColor: tone === "warn" ? "#f0d9a0" : "#cfdfdf" }}>{text}</div>
  );
  const cover = safeUrl(exp?.cover_image_url ?? null);
  const secondary = [form.secondary_categories[0] ?? "", form.secondary_categories[1] ?? ""];
  const setSecondary = (i: number, v: string) => {
    const next = [...form.secondary_categories]; if (v) next[i] = v; else next.splice(i, 1); set("secondary_categories", next.filter(Boolean));
  };
  const problemText = problem && ({
    invalid: problem.detail ? `${t("edServerInvalid")}: ${problem.detail}` : t("errInvalid"),
    rule: problem.detail || t("edServerRule"), forbidden: t("expActionForbidden"), changed: t("edConflict"), unknown: t("errUnknown"),
  } as const)[problem.kind];

  return (
    <div style={{ maxWidth: 860 }}>
      <div style={{ marginBottom: "0.75rem" }}>{back}</div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.7rem", margin: 0 }}>{isNew ? t("edNewTitle") : t("edEditTitle")}</h1>
          <p style={{ color: "#666", margin: "0.25rem 0 0" }}>{isNew ? t("edNewSubtitle") : t("edEditSubtitle")}</p>
        </div>
        {!isNew && exp && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{chip(reviewLabel[exp.review_status] ?? exp.review_status)}{chip(pubLabel[exp.publication_status] ?? exp.publication_status)}</div>}
      </header>

      {!isNew && !canEditRole && banner(t("edBannerStaff"), "info")}
      {!isNew && review === "pending_review" && banner(t("edBannerReview"), "info")}
      {!isNew && archived && banner(t("edBannerArchived"), "info")}
      {!isNew && review === "approved" && !archived && canEditRole && banner(t("edBannerApproved"), "warn")}
      {!isNew && review === "rejected" && banner(`${t("edBannerRejected")}${exp?.rejection_reason ? ` ${t("rejectionReason")}: ${exp.rejection_reason}` : ""}`, "warn")}

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("edSecBasics")}</h2>
        {field("title", t("edTitle"))}
        {field("description", t("edDescription"), { multiline: true, rows: 6 })}
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("edSecCategories")}</h2>
        <div style={{ marginBottom: "1rem" }}>
          <label htmlFor="x-primary" style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>{t("edPrimary")}</label>
          <select id="x-primary" value={form.primary_category} disabled={readOnly} onChange={(e) => set("primary_category", e.target.value)} style={input} aria-invalid={!!err("primary_category")}>
            <option value="">{t("selectCategory")}</option>
            {form.primary_category && !(ACTIVE_EXPERIENCE_CATEGORIES as readonly string[]).includes(form.primary_category) && <option value={form.primary_category}>{form.primary_category}</option>}
            {ACTIVE_EXPERIENCE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {err("primary_category") && <div role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: 4 }}>{err("primary_category")}</div>}
        </div>
        <span style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>{t("edSecondary")}</span>
        <div style={{ display: "grid", gap: "0.6rem", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          {[0, 1].map((i) => (
            <select key={i} aria-label={`${t("edSecondary")} ${i + 1}`} value={secondary[i]} disabled={readOnly || (i === 1 && !secondary[0])} onChange={(e) => setSecondary(i, e.target.value)} style={input}>
              <option value="">{t("noneOption")}</option>
              {ACTIVE_EXPERIENCE_CATEGORIES.filter((c) => c !== form.primary_category && c !== secondary[1 - i]).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          ))}
        </div>
        {err("secondary_categories") && <div role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: 4 }}>{err("secondary_categories")}</div>}
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("edSecDetails")}</h2>
        <div style={{ display: "grid", gap: "0 1rem", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))" }}>
          {field("price", t("edPrice"), { type: "number" })}
          {field("duration_minutes", t("edDuration"), { type: "number" })}
          {field("min_guests", t("edMinGuests"), { type: "number" })}
          {field("max_guests", t("edMaxGuests"), { type: "number" })}
        </div>
        <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
          <legend style={{ fontWeight: 600, marginBottom: 6 }}>{t("edLanguages")}</legend>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 1.25rem" }}>
            {Array.from(new Set([...LANGUAGE_OPTIONS, ...form.languages])).map((l) => (
              <label key={l} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <input type="checkbox" disabled={readOnly} checked={form.languages.includes(l)}
                  onChange={(e) => set("languages", e.target.checked ? [...form.languages, l] : form.languages.filter((x) => x !== l))} /> {l}
              </label>
            ))}
          </div>
          {err("languages") && <div role="alert" style={{ color: "#b3261e", fontSize: "0.85rem", marginTop: 4 }}>{err("languages")}</div>}
        </fieldset>
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("edSecLocation")}</h2>
        {field("location", t("edLocation"))}
        <div style={{ display: "grid", gap: "0 1rem", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          {field("city", t("edCity"))}
          {field("country", t("edCountry"))}
        </div>
        {field("address", t("edAddress"))}
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("edSecIncludes")}</h2>
        {field("includes", t("edIncludes"), { multiline: true, rows: 4 })}
        {field("excludes", t("edExcludes"), { multiline: true, rows: 3 })}
        {field("requirements", t("edRequirements"), { multiline: true, rows: 3 })}
      </section>

      <section style={card}>
        <h2 style={{ fontSize: "1.1rem", marginTop: 0 }}>{t("edSecPhotos")}</h2>
        <p style={{ color: "#777", fontSize: "0.9rem" }}>{t("edPhotosHint")}</p>
        {isNew || !exp ? <p style={{ color: "#555" }}>{t("imgSaveFirst")}</p> : (
          <ImageUploader url={cover} alt={t("imgExperienceAlt")} width={220} height={110} canEdit={!readOnly} uploadLabel={t("expPhotoUpload")} replaceLabel={t("expPhotoReplace")}
            note={locked ? t("imgLocked") : review === "approved" ? t("imgApprovedWarn") : undefined}
            onChange={async (file) => { setExp(await changeExperienceCover(exp, file)); }} />
        )}
      </section>

      {problemText && (
        <div role="alert" style={{ ...card, background: "#fdecea", borderColor: "#f3b7b2" }}>
          {problemText}
          {problem?.kind === "changed" && <button onClick={reload} style={{ marginLeft: "0.75rem", padding: "0.4rem 0.9rem", borderRadius: 8, border: "1px solid #b3261e", background: "#fff", cursor: "pointer" }}>{t("edReload")}</button>}
        </div>
      )}
      {message && <div role="status" style={{ ...card, background: "#e8f5ee", borderColor: "#b6dcc5" }}>{message}</div>}

      {!readOnly && (
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
          <button onClick={onSave} disabled={saving || (!isNew && !dirty)} style={{ padding: "0.75rem 1.6rem", borderRadius: 10, border: "none", background: saving || (!isNew && !dirty) ? "#9bb5b4" : "#0f4c4c", color: "#fff", fontWeight: 600, cursor: saving || (!isNew && !dirty) ? "default" : "pointer" }}>
            {saving ? (isNew ? t("edCreating") : t("saving")) : isNew ? t("edCreate") : t("edSaveChanges")}
          </button>
          {!isNew && can("experience.submit") && (review === "draft" || review === "rejected") && (
            <button onClick={onSubmitForReview} disabled={saving || dirty} title={dirty ? t("edSaveFirst") : undefined} style={{ padding: "0.75rem 1.4rem", borderRadius: 10, border: "1px solid #0f4c4c", background: "#fff", color: "#0f4c4c", fontWeight: 600, cursor: saving || dirty ? "default" : "pointer", opacity: dirty ? 0.5 : 1 }}>
              {saving ? t("edSubmitting") : t("edSubmitReview")}
            </button>
          )}
          {!isNew && dirty && <span style={{ color: "#a36a00", fontSize: "0.9rem" }}>{t("edUnsaved")}</span>}
        </div>
      )}
    </div>
  );
}
