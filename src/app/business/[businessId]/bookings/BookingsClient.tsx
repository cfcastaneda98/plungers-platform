"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Download, Loader2, Search, Users, ChevronDown } from "lucide-react";
import { bookingAction, getBusinessBookings, getSettingsOverview, getRefundPreview, processBookingRefund, sendQueuedNotifications } from "@/lib/business/api";
import { availableActions, bookingsToCsv, kpis, matchesSearch, matchesTab, canSendRefund, refundOpen, todayInMountainTime, type BookingTab } from "@/lib/business/bookings";
import type { BookingAction, BookingItem, RefundPreview } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

const PAGE = 50;
const card = { background: "#fff", border: "1px solid #e6e2d8", borderRadius: 14 } as const;
const TABS: { value: BookingTab; key: string }[] = [
  { value: "all", key: "bkTabAll" }, { value: "upcoming", key: "bkTabUpcoming" }, { value: "pending", key: "bkTabPending" },
  { value: "completed", key: "bkTabCompleted" }, { value: "cancelled", key: "bkTabCancelled" },
];
const STATUS_KEY: Record<string, string> = { approved: "bkStatusApproved", pending: "bkStatusPending", completed: "bkStatusCompleted", canceled: "bkStatusCanceled", declined: "bkStatusDeclined", postponed: "bkStatusPostponed" };
const STATUS_TONE: Record<string, [string, string]> = {
  approved: ["#b9f3cf", "#14633a"], pending: ["#fdf3c8", "#7a5d00"], completed: ["#e3ecfb", "#1c4a8f"],
  canceled: ["#e5e5e5", "#555"], declined: ["#fde4e1", "#a3261c"], postponed: ["#ffe9c7", "#8a5200"],
};
const TILE: Record<string, [string, string]> = { approved: ["#e1f7f5", "#0f766e"], pending: ["#fbf0b8", "#8a6d00"], completed: ["#e3ecfb", "#1c4a8f"] };
const ACT_KEY: Record<BookingAction, string> = { confirm: "bkActConfirm", decline: "bkActDecline", cancel: "bkActCancel", attended: "bkActAttended", no_show: "bkActNoShow" };
const PAY_KEY: Record<string, string> = { succeeded: "bkPayPaid", unpaid: "bkPayUnpaid", refunded: "bkPayRefunded", partially_refunded: "bkPayPartial", failed: "bkPayFailed", pending: "bkPayPending" };

export default function BookingsClient() {
  const t = useTranslations("business");
  const locale = useLocale();
  const router = useRouter();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();

  const [items, setItems] = useState<BookingItem[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<BookingTab>("all");
  const tabTouched = useRef(false);
  const [query, setQuery] = useState("");

  // Start on the tab saved in Settings. A failure or a click on a tab first leaves "all" in place.
  useEffect(() => {
    let active = true;
    getSettingsOverview(businessId).then((d) => { if (active && !tabTouched.current) setTab(d.preferences.bookings_default_tab); }).catch(() => {});
    return () => { active = false; };
  }, [businessId]);
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState("");
  const [asking, setAsking] = useState<{ id: string; action: "decline" | "cancel" } | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<RefundPreview | null>(null);
  const [confirmingRefund, setConfirmingRefund] = useState<string | null>(null);
  const [actNote, setActNote] = useState<{ id: string; text: string; bad: boolean } | null>(null);

  const reload = useCallback(() => { setLoadFailed(false); setVersion((v) => v + 1); }, []);

  useEffect(() => {
    let active = true;
    getBusinessBookings(businessId)
      .then((list) => { if (active) setItems(list); })
      .catch((error) => {
        if (!active) return;
        if ((error as { code?: string }).code === "unauthenticated") router.replace(`/auth/login?redirect=${encodeURIComponent(`/business/${businessId}/bookings`)}`);
        else setLoadFailed(true);
      });
    return () => { active = false; };
  }, [businessId, router, version]);

  const today = useMemo(() => todayInMountainTime(), []);
  const counts = useMemo(() => kpis(items ?? [], today), [items, today]);
  const visible = useMemo(() => {
    const list = (items ?? []).filter((b) => matchesTab(b, tab, today) && matchesSearch(b, query));
    // upcoming reads best soonest-first; everything else newest-first (as the database returns it)
    return tab === "upcoming" ? [...list].sort((a, b) => ((a.booking_date ?? "") + (a.booking_time ?? "")).localeCompare((b.booking_date ?? "") + (b.booking_time ?? ""))) : list;
  }, [items, tab, query, today]);

  const bcp47 = locale === "es-mx" ? "es-MX" : locale;
  const fmtDate = (d: string) => new Intl.DateTimeFormat(bcp47, { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const fmtTime = (tm: string | null) => {
    if (!tm) return "";
    const [h, m] = tm.split(":").map(Number);
    return new Intl.DateTimeFormat(bcp47, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
  };
  const money = (b: BookingItem) => { if (b.total_amount === null) return ""; try { return new Intl.NumberFormat(bcp47, { style: "currency", currency: b.currency || "USD" }).format(b.total_amount); } catch { return `${b.currency} ${b.total_amount.toFixed(2)}`; } };

  const errKey = (code?: string) =>
    code === "forbidden" ? "bkActErrForbidden" : code === "rule" ? "bkActErrRule" : code === "invalid" ? "bkActErrInvalid" : code === "changed" ? "bkActErrChanged" : "bkActErrUnknown";

  async function openReasonForm(b: BookingItem, action: "decline" | "cancel") {
    setAsking({ id: b.booking_id, action }); setReason(""); setActNote(null); setPreview(null); setConfirmingRefund(null);
    try { setPreview(await getRefundPreview(b.booking_id, action)); } catch { setActNote({ id: b.booking_id, text: t("bkActErrUnknown"), bad: true }); setAsking(null); }
  }

  async function run(b: BookingItem, action: BookingAction, why?: string) {
    if (busy) return;
    setBusy(true); setActNote(null);
    try {
      const res = await bookingAction(b.booking_id, action, why);
      const refundLine = res.refund_status ? ` ${t(can("booking.refund") ? "bkActDoneRefundOwner" : "bkActDoneRefundManager")}` : "";
      setAsking(null); setReason(""); setPreview(null);
      setActNote({ id: b.booking_id, text: `${t("bkActDone")}${refundLine}`, bad: false });
      reload();
      if (action === "decline" || action === "cancel") {
        const mode = await sendQueuedNotifications();
        setActNote({ id: b.booking_id, text: `${t("bkActDone")} ${t(mode === "production" ? "bkActGuestEmailed" : mode === "test" ? "bkNotifyTest" : "bkNotifyQueued")}${refundLine}`, bad: mode !== "production" });
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "unauthenticated") { router.replace(`/auth/login?redirect=${encodeURIComponent(`/business/${businessId}/bookings`)}`); return; }
      setActNote({ id: b.booking_id, text: t(errKey(code)), bad: true });
      if (code === "rule") reload();
    } finally { setBusy(false); }
  }

  async function sendRefund(b: BookingItem) {
    if (busy) return;
    const amount = Number(b.refund_amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setBusy(true); setActNote(null);
    try {
      const state = await processBookingRefund(b.booking_id, amount);
      setConfirmingRefund(null);
      setActNote({ id: b.booking_id, text: t(state === "refunded" ? "bkRefundSentDone" : state === "not_needed" ? "bkRefundNotNeeded" : "bkRefundSentPending"), bad: false });
      reload();
      const mode = await sendQueuedNotifications();
      if (mode !== "production") setActNote({ id: b.booking_id, text: `${t(state === "refunded" ? "bkRefundSentDone" : "bkRefundSentPending")} ${t(mode === "test" ? "bkNotifyTest" : "bkNotifyQueued")}`, bad: true });
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "unauthenticated") { router.replace(`/auth/login?redirect=${encodeURIComponent(`/business/${businessId}/bookings`)}`); return; }
      setActNote({ id: b.booking_id, text: t(errKey(code)), bad: true });
      setConfirmingRefund(null); reload();
    } finally { setBusy(false); }
  }

  function onExport() {
    setExportNote("");
    if (visible.length === 0) { setExportNote(t("bkExportEmpty")); return; }
    const blob = new Blob([bookingsToCsv(visible)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `bookings-${todayInMountainTime()}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportNote(t("bkExportHint"));
  }

  if (loadFailed) {
    return (
      <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
        <h1 style={{ fontSize: "1.4rem" }}>{t("errorTitle")}</h1><p style={{ color: "#555" }}>{t("errorBody")}</p>
        <button onClick={reload} style={{ padding: "0.7rem 1.4rem", borderRadius: 8, border: "none", background: "#0f4c4c", color: "#fff", cursor: "pointer" }}>{t("retry")}</button>
      </div>
    );
  }
  if (!items) return <div role="status" style={{ padding: "3rem", textAlign: "center", color: "#555" }}><Loader2 size={24} aria-hidden /> {t("loading")}</div>;

  const kpi = (label: string, value: number, color: string) => (
    <div style={{ ...card, padding: "1rem 1.25rem", flex: "1 1 150px" }}>
      <div style={{ fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: "2rem", fontWeight: 700, color }}>{value}</div>
    </div>
  );
  const shownRows = visible.slice(0, shown);
  const groups: { date: string | null; rows: BookingItem[] }[] = [];
  for (const b of shownRows) {
    const last = groups[groups.length - 1];
    if (last && last.date === b.booking_date) last.rows.push(b); else groups.push({ date: b.booking_date, rows: [b] });
  }

  return (
    <div style={{ maxWidth: 980 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        <div>
          <h1 style={{ fontSize: "1.7rem", margin: 0 }}>{t("bkTitle")}</h1>
          <p style={{ color: "#666", margin: "0.25rem 0 0" }}>{t("bkSubtitle")}</p>
        </div>
        {can("booking.export") && (
          <button type="button" onClick={onExport} style={{ display: "flex", alignItems: "center", gap: 8, padding: "0.65rem 1.2rem", borderRadius: 10, border: "1px solid #333", background: "#fff", cursor: "pointer", fontWeight: 600 }}>
            <Download size={16} aria-hidden /> {t("bkExport")}
          </button>
        )}
      </header>
      {exportNote && <p role="status" style={{ color: "#555", fontSize: "0.85rem", marginTop: -8 }}>{exportNote}</p>}

      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
        {kpi(t("bkKpiTotal"), counts.total, "#111")}
        {kpi(t("bkKpiUpcoming"), counts.upcoming, "#006f6b")}
        {kpi(t("bkKpiPending"), counts.pending, "#a38a00")}
        {kpi(t("bkKpiCompleted"), counts.completed, "#111")}
      </div>

      <section style={{ ...card, padding: "1.25rem" }}>
        <div style={{ position: "relative" }}>
          <Search size={18} aria-hidden style={{ position: "absolute", left: 12, top: 12, color: "#777" }} />
          <input type="search" aria-label={t("bkSearch")} placeholder={t("bkSearch")} value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }}
            style={{ width: "100%", padding: "0.65rem 0.8rem 0.65rem 2.4rem", border: "1px solid #cfcfcf", borderRadius: 10, fontSize: "0.95rem", boxSizing: "border-box" }} />
        </div>
        <div role="tablist" style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", margin: "0.9rem 0 0.5rem" }}>
          {TABS.map((x) => (
            <button key={x.value} role="tab" aria-selected={tab === x.value} onClick={() => { tabTouched.current = true; setTab(x.value); setShown(PAGE); }}
              style={{ padding: "0.45rem 1.1rem", borderRadius: 99, border: "none", cursor: "pointer", fontWeight: 600, background: tab === x.value ? "#0f4c4c" : "#ece9e1", color: tab === x.value ? "#fff" : "#333" }}>
              {t(x.key)}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "#555" }}><h2 style={{ fontSize: "1.2rem", color: "#111" }}>{t("bkEmptyTitle")}</h2><p>{t("bkEmptyBody")}</p></div>
        ) : visible.length === 0 ? (
          <p style={{ textAlign: "center", color: "#555", padding: "2rem 0" }}>{t("bkNoMatches")}</p>
        ) : (
          <div>
            {groups.map((g) => (
              <div key={g.date ?? "older"}>
                <h2 style={{ fontSize: "0.95rem", margin: "1.25rem 0 0.25rem", color: "#333", textTransform: "uppercase", letterSpacing: "0.03em" }}>{g.date === null ? t("bkOlderGroup") : fmtDate(g.date)}</h2>
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {g.rows.map((b) => {
                    const open = openId === b.booking_id;
                    const [tbg, tfg] = TILE[b.reservation_status] ?? ["#eee", "#666"];
                    const [sbg, sfg] = STATUS_TONE[b.reservation_status] ?? ["#eee", "#555"];
                    const payKey = b.payment_status ? PAY_KEY[b.payment_status] : undefined;
                    return (
                      <li key={b.booking_id} style={{ borderTop: "1px solid #eee" }}>
                        <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : b.booking_id)}
                          style={{ display: "flex", gap: "1rem", width: "100%", padding: "1rem 0", border: "none", background: "transparent", cursor: "pointer", textAlign: "left", alignItems: "center", font: "inherit", color: "inherit" }}>
                          <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: 14, background: tbg, color: tfg, display: "flex", alignItems: "center", justifyContent: "center" }}><Users size={26} aria-hidden /></div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>{b.experience_title}</div>
                            <div style={{ color: "#444", fontSize: "0.92rem" }}>{b.guest_name || "—"}{b.guests !== null ? ` | ${t("bkGuests", { count: b.guests })}` : ""}{b.booking_time ? ` | ${fmtTime(b.booking_time)}` : ""}</div>
                            <div style={{ color: "#666", fontSize: "0.82rem" }}>{t("bkReference")} {b.reference ?? b.booking_id.slice(0, 8).toUpperCase()}</div>
                          </div>
                          <div style={{ textAlign: "right", display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                            <span style={{ background: sbg, color: sfg, fontWeight: 600, fontSize: "0.82rem", padding: "0.25rem 0.8rem", borderRadius: 99, whiteSpace: "nowrap" }}>{t(STATUS_KEY[b.reservation_status] ?? "bkStatusPending")}</span>
                            {b.total_amount !== null && <strong>{money(b)}</strong>}
                          </div>
                          <ChevronDown size={18} aria-hidden style={{ transform: open ? "rotate(180deg)" : undefined, flexShrink: 0 }} />
                          <span className="sr-only" style={{ position: "absolute", left: -9999 }}>{open ? t("bkHideDetails") : t("bkShowDetails")}</span>
                        </button>
                        {open && (
                          <dl style={{ margin: "0 0 1rem 80px", display: "grid", gridTemplateColumns: "max-content 1fr", gap: "0.35rem 1rem", fontSize: "0.9rem" }}>
                            {b.payment_status !== null && (<><dt style={{ color: "#777" }}>{t("bkPayment")}</dt><dd style={{ margin: 0 }}>{payKey ? t(payKey) : b.payment_status}</dd></>)}
                            <dt style={{ color: "#777" }}>{t("bkAttendance")}</dt><dd style={{ margin: 0 }}>{b.attendance_status === "attended" ? t("bkAttended") : b.attendance_status === "no_show" ? t("bkNoShow") : t("bkUnmarked")}</dd>
                            {b.created_at !== null && (<><dt style={{ color: "#777" }}>{t("bkBookedOn")}</dt><dd style={{ margin: 0 }}>{fmtDate(b.created_at.slice(0, 10))}</dd></>)}
                            {b.guest_details_visible ? (
                              <>
                                <dt style={{ color: "#777" }}>{t("bkGuestEmail")}</dt><dd style={{ margin: 0, wordBreak: "break-all" }}>{b.guest_email || "—"}</dd>
                                <dt style={{ color: "#777" }}>{t("bkSpecialRequests")}</dt><dd style={{ margin: 0, whiteSpace: "pre-wrap" }}>{b.special_requests || t("bkNone")}</dd>
                              </>
                            ) : (
                              <><dt style={{ color: "#777" }} /><dd style={{ margin: 0, color: "#777" }}>{t("bkDetailsHidden")}</dd></>
                            )}
                          </dl>
                        )}
                        {open && (() => {
                          const acts = availableActions(b, today, can);
                          const ownerCanSend = canSendRefund(b, can);
                          const refundAmount = Number(b.refund_amount);
                          const refundMoney = Number.isFinite(refundAmount) && refundAmount > 0 ? new Intl.NumberFormat(bcp47, { style: "currency", currency: b.currency || "USD" }).format(refundAmount) : "";
                          const btn = (danger: boolean) => ({ padding: "0.5rem 1.1rem", borderRadius: 10, border: `1px solid ${danger ? "#a3261c" : "#0f4c4c"}`, background: "#fff", color: danger ? "#a3261c" : "#0f4c4c", fontWeight: 600, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 }) as const;
                          const refundStateKey = b.refund_status === "succeeded" ? "bkRefundDone" : b.refund_status === "failed" ? "bkRefundFailed" : b.refund_status === "awaiting_approval" ? "bkRefundAwaiting" : b.refund_status === "processing" ? "bkRefundProcessing" : b.refund_status === "not_needed" ? "bkRefundNotNeeded" : "bkRefundWaiting";
                          const noteBox = actNote && actNote.id === b.booking_id ? actNote : null;
                          return (
                            <div style={{ margin: "0 0 1rem 80px" }}>
                              {(b.reservation_status === "declined" || b.reservation_status === "canceled") && b.decline_reason && (
                                <p style={{ margin: "0 0 0.6rem", fontSize: "0.9rem", color: "#555" }}><strong>{t("bkReason")}:</strong> {b.decline_reason}</p>
                              )}
                              {b.refund_status && (
                                <p style={{ margin: "0 0 0.6rem", fontSize: "0.9rem", color: b.refund_status === "failed" ? "#a3261c" : "#555" }}>
                                  <strong>{t("bkRefund")}:</strong> {refundMoney ? `${refundMoney} — ` : ""}{t(refundStateKey)}
                                </p>
                              )}
                              {(acts.length > 0 || ownerCanSend) && !asking && confirmingRefund !== b.booking_id && (
                                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                                  {acts.map((a) => (
                                    <button key={a} type="button" disabled={busy} style={btn(a === "decline" || a === "cancel" || a === "no_show")}
                                      onClick={() => { if (a === "decline" || a === "cancel") void openReasonForm(b, a); else void run(b, a); }}>
                                      {t(ACT_KEY[a])}
                                    </button>
                                  ))}
                                  {ownerCanSend && refundMoney && <button type="button" disabled={busy} style={btn(false)} onClick={() => { setConfirmingRefund(b.booking_id); setActNote(null); }}>{t("bkReviewRefund")}</button>}
                                </div>
                              )}
                              {confirmingRefund === b.booking_id && (
                                <div role="group" aria-label={t("bkReviewRefund")} style={{ border: "1px solid #a3261c", borderRadius: 12, padding: "1rem", maxWidth: 460, background: "#fffaf9" }}>
                                  <p style={{ margin: "0 0 0.6rem", fontWeight: 700 }}>{t("bkRefundConfirmTitle")}</p>
                                  <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "max-content 1fr", gap: "0.3rem 1rem", fontSize: "0.92rem" }}>
                                    <dt style={{ color: "#777" }}>{t("bkReference")}</dt><dd style={{ margin: 0 }}>{b.reference ?? b.booking_id.slice(0, 8).toUpperCase()}</dd>
                                    <dt style={{ color: "#777" }}>{t("bkExperience")}</dt><dd style={{ margin: 0 }}>{b.experience_title}</dd>
                                    <dt style={{ color: "#777" }}>{t("bkGuest")}</dt><dd style={{ margin: 0 }}>{b.guest_name || "—"}</dd>
                                    <dt style={{ color: "#777" }}>{t("bkPaid")}</dt><dd style={{ margin: 0 }}>{money(b)}</dd>
                                    <dt style={{ color: "#777" }}>{t("bkRefundAmount")}</dt><dd style={{ margin: 0, fontWeight: 700, color: "#a3261c" }}>{refundMoney}</dd>
                                  </dl>
                                  <p style={{ margin: "0.7rem 0", fontSize: "0.85rem", color: "#666" }}>{t("bkRefundIrreversible")}</p>
                                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                                    <button type="button" disabled={busy} onClick={() => void sendRefund(b)} style={{ ...btn(true), background: "#a3261c", color: "#fff" }}>{busy ? t("saving") : t("bkRefundSend", { amount: refundMoney })}</button>
                                    <button type="button" disabled={busy} style={btn(false)} onClick={() => setConfirmingRefund(null)}>{t("bkActBack")}</button>
                                  </div>
                                </div>
                              )}
                              {!ownerCanSend && refundOpen(b) && !asking && <p style={{ margin: "0.4rem 0 0", fontSize: "0.85rem", color: "#666" }}>{t("bkRefundOwnerOnly")}</p>}
                              {asking && asking.id === b.booking_id && (
                                <form onSubmit={(e) => { e.preventDefault(); void run(b, asking.action, reason); }} style={{ display: "grid", gap: "0.5rem", maxWidth: 460 }}>
                                  <label htmlFor={`why-${b.booking_id}`} style={{ fontWeight: 600 }}>{t("bkReasonLabel")}</label>
                                  <textarea id={`why-${b.booking_id}`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3} required
                                    style={{ padding: "0.6rem", border: "1px solid #cfcfcf", borderRadius: 8, font: "inherit" }} />
                                  <p style={{ margin: 0, fontSize: "0.8rem", color: "#777" }}>{t("bkReasonRules")}</p>
                                  {!preview ? <p role="status" style={{ margin: 0, fontSize: "0.85rem", color: "#666" }}>{t("loading")}</p> : (
                                    <>
                                      <p style={{ margin: 0, fontSize: "0.9rem", color: "#333" }}>
                                        {preview.amount > 0
                                          ? t("bkRefundPreview", { amount: new Intl.NumberFormat(bcp47, { style: "currency", currency: preview.currency }).format(preview.amount), percent: preview.percent })
                                          : b.payment_status === "succeeded" || b.payment_status === "partially_refunded" ? t("bkRefundPolicyNone") : t("bkNoRefundNotice")}
                                      </p>
                                      {preview.amount > 0 && <p style={{ margin: 0, fontSize: "0.85rem", color: "#666" }}>{t(preview.needs_owner_approval ? "bkRefundNeedsOwner" : "bkRefundYouReview")}</p>}
                                      <p style={{ margin: 0, fontSize: "0.85rem", color: "#666" }}>{t("bkGuestWillBeEmailed")}</p>
                                      {!preview.notifications_ready && <p role="alert" style={{ margin: 0, fontSize: "0.85rem", color: "#a3261c" }}>{t("bkNotificationsOff")}</p>}
                                    </>
                                  )}
                                  <div style={{ display: "flex", gap: "0.5rem" }}>
                                    <button type="submit" disabled={busy || !preview || !preview.notifications_ready || reason.trim().length < 3} style={{ ...btn(true), background: "#a3261c", color: "#fff", opacity: busy || !preview || !preview.notifications_ready || reason.trim().length < 3 ? 0.6 : 1 }}>{busy ? t("saving") : t(asking.action === "decline" ? "bkActDeclineConfirm" : "bkActCancelConfirm")}</button>
                                    <button type="button" disabled={busy} style={btn(false)} onClick={() => { setAsking(null); setReason(""); setPreview(null); }}>{t("bkActBack")}</button>
                                  </div>
                                </form>
                              )}
                              {noteBox && <p role="status" style={{ margin: "0.6rem 0 0", fontSize: "0.9rem", color: noteBox.bad ? "#a3261c" : "#14633a" }}>{noteBox.text}</p>}
                            </div>
                          );
                        })()}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {shown < visible.length && (
              <div style={{ textAlign: "center", marginTop: "1rem" }}>
                <button onClick={() => setShown((n) => n + PAGE)} style={{ padding: "0.6rem 1.4rem", borderRadius: 10, border: "1px solid #ccc", background: "#fff", cursor: "pointer" }}>{t("bkShowMore")}</button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
