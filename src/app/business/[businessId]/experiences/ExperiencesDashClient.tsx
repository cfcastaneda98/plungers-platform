"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, MoreHorizontal, Search, SlidersHorizontal, ImageIcon } from "lucide-react";
import { getBusinessExperiences, setExperiencePublication, submitExperienceForReview } from "@/lib/business/api";
import type { ExperienceItem, PublicationTarget } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

type Filter = "all" | "published" | "draft" | "pending" | "rejected" | "approved_not_live" | "paused" | "archived";
const FILTERS: { value: Filter; key: string }[] = [
  { value: "all", key: "filterAll" }, { value: "published", key: "filterPublished" }, { value: "draft", key: "filterDraft" },
  { value: "pending", key: "filterInReview" }, { value: "rejected", key: "filterRejected" }, { value: "approved_not_live", key: "filterApprovedNotLive" },
  { value: "paused", key: "filterPaused" }, { value: "archived", key: "filterArchived" },
];

const card = { background: "#fff", border: "1px solid #e6e2d8", borderRadius: 14 } as const;
const safeUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

function matches(e: ExperienceItem, f: Filter): boolean {
  const archived = e.publication_status === "archived";
  switch (f) {
    case "all": return !archived;
    case "archived": return archived;
    case "published": return !archived && e.publication_status === "published";
    case "paused": return !archived && e.publication_status === "paused";
    case "draft": return !archived && e.review_status === "draft";
    case "pending": return !archived && e.review_status === "pending_review";
    case "rejected": return !archived && e.review_status === "rejected";
    case "approved_not_live": return !archived && e.review_status === "approved" && e.publication_status === "unpublished";
  }
}

export default function ExperiencesDashClient() {
  const t = useTranslations("business");
  const router = useRouter();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();

  const [items, setItems] = useState<ExperienceItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmArchiveFor, setConfirmArchiveFor] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const reload = useCallback(() => { setLoadFailed(false); setVersion((v) => v + 1); }, []);

  useEffect(() => {
    let active = true;
    getBusinessExperiences(businessId)
      .then((list) => { if (active) setItems(list); })
      .catch((error) => {
        if (!active) return;
        if ((error as { code?: string }).code === "unauthenticated") {
          router.replace(`/auth/login?redirect=${encodeURIComponent(`/business/${businessId}/experiences`)}`);
        } else setLoadFailed(true);
      });
    return () => { active = false; };
  }, [businessId, router, version]);

  const counts = useMemo(() => {
    const live = (items ?? []).filter((e) => e.publication_status !== "archived");
    return {
      all: live.length,
      published: live.filter((e) => e.publication_status === "published").length,
      review: live.filter((e) => e.review_status === "pending_review").length,
      drafts: live.filter((e) => e.review_status === "draft").length,
    };
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((e) => matches(e, filter) && (!q ||
      e.title.toLowerCase().includes(q) ||
      [e.primary_category ?? "", ...e.secondary_categories].some((c) => c.toLowerCase().includes(q))));
  }, [items, query, filter]);

  async function run(id: string, action: () => Promise<void>) {
    setBusyId(id); setNotice(null); setMenuFor(null); setConfirmArchiveFor(null);
    try {
      await action();
      setNotice({ kind: "ok", text: t("expActionDone") });
      setVersion((v) => v + 1);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "unauthenticated") { router.replace(`/auth/login?redirect=${encodeURIComponent(`/business/${businessId}/experiences`)}`); return; }
      setNotice({ kind: "error", text: t(code === "forbidden" ? "expActionForbidden" : code === "rule" ? "expActionNotApproved" : "expActionFailed") });
    } finally { setBusyId(null); }
  }
  const publication = (id: string, target: PublicationTarget) => run(id, () => setExperiencePublication(id, target));

  const money = (e: ExperienceItem) => {
    try { return new Intl.NumberFormat(undefined, { style: "currency", currency: e.currency || "USD", maximumFractionDigits: 0 }).format(e.price); }
    catch { return `${e.currency} ${e.price}`; }
  };

  if (loadFailed) {
    return (
      <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
        <h1 style={{ fontSize: "1.4rem" }}>{t("errorTitle")}</h1>
        <p style={{ color: "#555" }}>{t("errorBody")}</p>
        <button onClick={reload} style={{ padding: "0.7rem 1.4rem", borderRadius: 8, border: "none", background: "#0f4c4c", color: "#fff", cursor: "pointer" }}>{t("retry")}</button>
      </div>
    );
  }
  if (!items) return <div role="status" style={{ padding: "3rem", textAlign: "center", color: "#555" }}><Loader2 size={24} aria-hidden /> {t("loading")}</div>;

  const reviewLabel: Record<string, string> = { draft: t("reviewDraft"), pending_review: t("reviewPending"), approved: t("reviewApproved"), rejected: t("reviewRejected") };
  const reviewTone: Record<string, [string, string]> = { draft: ["#fdf3c8", "#7a5d00"], pending_review: ["#e3ecfb", "#1c4a8f"], approved: ["#d9f5e4", "#1b6b43"], rejected: ["#fde4e1", "#a3261c"] };
  const pubLabel: Record<string, string> = { unpublished: t("pubUnpublished"), published: t("pubPublished"), paused: t("pubPaused"), archived: t("pubArchived") };
  const pubTone: Record<string, [string, string]> = { unpublished: ["#eee", "#555"], published: ["#b9f3cf", "#14633a"], paused: ["#ffe9c7", "#8a5200"], archived: ["#e5e5e5", "#555"] };
  const badge = (text: string, [bg, fg]: [string, string]) => (
    <span style={{ background: bg, color: fg, fontWeight: 600, fontSize: "0.8rem", padding: "0.25rem 0.7rem", borderRadius: 99, whiteSpace: "nowrap" }}>{text}</span>
  );

  const kpi = (label: string, value: number, color: string) => (
    <div style={{ ...card, padding: "1rem 1.25rem", flex: "1 1 150px" }}>
      <div style={{ fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: "2rem", fontWeight: 700, color }}>{value}</div>
    </div>
  );

  return (
    <div style={{ maxWidth: 980 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.7rem", margin: 0 }}>{t("expTitle")}</h1>
          <p style={{ color: "#666", margin: "0.25rem 0 0" }}>{t("expSubtitle")}</p>
        </div>
        {can("experience.create") && (
          <Link href={`/business/${businessId}/experiences/new`} style={{ padding: "0.7rem 1.2rem", borderRadius: 10, background: "#0f4c4c", color: "#fff", fontWeight: 600, textDecoration: "none" }}>
            {t("addExperience")}
          </Link>
        )}
      </header>

      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        {kpi(t("kpiAll"), counts.all, "#111")}
        {kpi(t("kpiPublished"), counts.published, "#006f6b")}
        {kpi(t("kpiInReview"), counts.review, "#1c4a8f")}
        {kpi(t("kpiDrafts"), counts.drafts, "#a38a00")}
      </div>

      {notice && (
        <div role={notice.kind === "error" ? "alert" : "status"} style={{ ...card, padding: "0.9rem 1.1rem", marginBottom: "1rem", background: notice.kind === "error" ? "#fdecea" : "#e8f5ee", borderColor: notice.kind === "error" ? "#f3b7b2" : "#b6dcc5" }}>
          {notice.text}
        </div>
      )}

      <section style={{ ...card, padding: "1.25rem" }}>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", position: "relative" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={18} aria-hidden style={{ position: "absolute", left: 12, top: 12, color: "#777" }} />
            <input type="search" aria-label={t("searchPlaceholder")} placeholder={t("searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)}
              style={{ width: "100%", padding: "0.65rem 0.8rem 0.65rem 2.4rem", border: "1px solid #cfcfcf", borderRadius: 10, fontSize: "0.95rem", boxSizing: "border-box" }} />
          </div>
          <button type="button" onClick={() => setFilterOpen((o) => !o)} aria-expanded={filterOpen} style={{ display: "flex", alignItems: "center", gap: 6, padding: "0.65rem 1rem", border: "1px solid #cfcfcf", borderRadius: 10, background: "#fff", cursor: "pointer" }}>
            <SlidersHorizontal size={16} aria-hidden /> {t("filter")}
          </button>
          {filterOpen && (
            <div role="listbox" aria-label={t("filter")} style={{ position: "absolute", right: 0, top: "110%", zIndex: 5, ...card, padding: "0.4rem", minWidth: 230, boxShadow: "0 8px 24px rgba(0,0,0,.12)" }}>
              {FILTERS.map((f) => (
                <button key={f.value} role="option" aria-selected={filter === f.value} onClick={() => { setFilter(f.value); setFilterOpen(false); }}
                  style={{ display: "block", width: "100%", textAlign: "left", padding: "0.55rem 0.75rem", border: "none", background: filter === f.value ? "#e8f1f0" : "transparent", borderRadius: 8, cursor: "pointer", fontWeight: filter === f.value ? 600 : 400 }}>
                  {t(f.key)}
                </button>
              ))}
            </div>
          )}
        </div>

        {items.length === 0 ? (
          <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "#555" }}>
            <h2 style={{ fontSize: "1.2rem", color: "#111" }}>{t("expEmptyTitle")}</h2><p>{t("expEmptyBody")}</p>
          </div>
        ) : visible.length === 0 ? (
          <p style={{ textAlign: "center", color: "#555", padding: "2rem 0" }}>{t("expNoMatches")}</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: "1rem 0 0" }}>
            {visible.map((e) => {
              const img = safeUrl(e.cover_image_url);
              const cats = [e.primary_category, ...e.secondary_categories].filter(Boolean).join(" | ") || t("noCategory");
              const archived = e.publication_status === "archived";
              const canEdit = can("experience.edit");
              const canPublish = canEdit && !archived && !e.suspended && e.review_status === "approved";
              const open = menuFor === e.id;
              const item = (label: string, onClick: () => void, danger = false) => (
                <button key={label} role="menuitem" onClick={onClick} style={{ display: "block", width: "100%", textAlign: "left", padding: "0.55rem 0.8rem", border: "none", background: "transparent", cursor: "pointer", color: danger ? "#a3261c" : "inherit", borderRadius: 8 }}>{label}</button>
              );
              return (
                <li key={e.id} style={{ display: "flex", gap: "1rem", padding: "1rem 0", borderTop: "1px solid #eee", opacity: busyId === e.id ? 0.55 : 1 }}>
                  <div style={{ width: 120, height: 96, flexShrink: 0, borderRadius: 12, overflow: "hidden", background: "#efece4", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img ? <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <ImageIcon size={26} color="#999" aria-hidden />}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h2 style={{ fontSize: "1.1rem", margin: 0 }}>{e.title}</h2>
                    <div style={{ color: "#555", fontSize: "0.85rem", margin: "0.15rem 0 0.5rem" }}>{cats}</div>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                      {badge(reviewLabel[e.review_status] ?? e.review_status, reviewTone[e.review_status] ?? ["#eee", "#555"])}
                      {badge(pubLabel[e.publication_status] ?? e.publication_status, pubTone[e.publication_status] ?? ["#eee", "#555"])}
                      {e.suspended && badge(t("suspended"), ["#fde4e1", "#a3261c"])}
                      <span style={{ marginLeft: 4 }}>{money(e)} {t("perPerson")}</span>
                    </div>
                    <div style={{ marginTop: "0.4rem", fontSize: "0.9rem" }}>{t("bookingsCount", { count: e.booking_count })}</div>
                    {e.review_status === "rejected" && e.rejection_reason && (
                      <div style={{ marginTop: "0.4rem", fontSize: "0.85rem", color: "#a3261c" }}>{t("rejectionReason")}: {e.rejection_reason}</div>
                    )}
                  </div>
                  <div style={{ position: "relative" }}>
                    <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={t("menuLabel", { title: e.title })} disabled={busyId === e.id}
                      onClick={() => { setConfirmArchiveFor(null); setMenuFor(open ? null : e.id); }}
                      style={{ border: "none", background: "transparent", cursor: "pointer", padding: 6, borderRadius: 8 }}>
                      <MoreHorizontal size={20} aria-hidden />
                    </button>
                    {open && (
                      <>
                        <div onClick={() => setMenuFor(null)} style={{ position: "fixed", inset: 0, zIndex: 4 }} />
                        <div role="menu" style={{ position: "absolute", right: 0, top: "100%", zIndex: 5, ...card, padding: "0.3rem", minWidth: 210, boxShadow: "0 8px 24px rgba(0,0,0,.12)" }}>
                          {e.publication_status === "published" && !archived && (
                            <Link role="menuitem" href={`/experiences/${e.id}`} style={{ display: "block", padding: "0.55rem 0.8rem", color: "inherit", textDecoration: "none" }}>{t("actionView")}</Link>
                          )}
                          {!archived && <Link role="menuitem" href={`/business/${businessId}/experiences/${e.id}`} style={{ display: "block", padding: "0.55rem 0.8rem", color: "inherit", textDecoration: "none" }}>{t(canEdit ? "expActionEdit" : "expActionViewDetails")}</Link>}
                          {can("experience.submit") && !archived && (e.review_status === "draft" || e.review_status === "rejected") &&
                            item(t("actionSubmit"), () => run(e.id, () => submitExperienceForReview(e.id)))}
                          {canPublish && e.publication_status !== "published" && item(t("actionPublish"), () => publication(e.id, "published"))}
                          {canEdit && e.publication_status === "published" && item(t("actionPause"), () => publication(e.id, "paused"))}
                          {canEdit && e.publication_status === "published" && item(t("actionUnpublish"), () => publication(e.id, "unpublished"))}
                          {canEdit && archived && item(t("actionRestore"), () => publication(e.id, "unpublished"))}
                          {can("experience.archive") && !archived && (
                            confirmArchiveFor === e.id ? (
                              <div style={{ padding: "0.5rem 0.8rem", fontSize: "0.85rem" }}>
                                <p style={{ margin: "0 0 0.5rem" }}>{t("confirmArchive")}</p>
                                <button onClick={() => publication(e.id, "archived")} style={{ marginRight: 6, padding: "0.35rem 0.8rem", borderRadius: 8, border: "none", background: "#a3261c", color: "#fff", cursor: "pointer" }}>{t("confirmYes")}</button>
                                <button onClick={() => setConfirmArchiveFor(null)} style={{ padding: "0.35rem 0.8rem", borderRadius: 8, border: "1px solid #ccc", background: "#fff", cursor: "pointer" }}>{t("confirmNo")}</button>
                              </div>
                            ) : item(t("actionArchive"), () => setConfirmArchiveFor(e.id), true)
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
