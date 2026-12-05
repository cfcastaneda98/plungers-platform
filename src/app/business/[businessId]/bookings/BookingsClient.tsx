"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Download, Loader2, Search, Users, ChevronDown } from "lucide-react";
import { getBusinessBookings } from "@/lib/business/api";
import { bookingsToCsv, kpis, matchesSearch, matchesTab, todayInMountainTime, type BookingTab } from "@/lib/business/bookings";
import type { BookingItem } from "@/lib/business/types";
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
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState("");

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
    return tab === "upcoming" ? [...list].sort((a, b) => (a.booking_date + (a.booking_time ?? "")).localeCompare(b.booking_date + (b.booking_time ?? ""))) : list;
  }, [items, tab, query, today]);

  const bcp47 = locale === "es-mx" ? "es-MX" : locale;
  const fmtDate = (d: string) => new Intl.DateTimeFormat(bcp47, { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
  const fmtTime = (tm: string | null) => {
    if (!tm) return "";
    const [h, m] = tm.split(":").map(Number);
    return new Intl.DateTimeFormat(bcp47, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, h, m)));
  };
  const money = (b: BookingItem) => { try { return new Intl.NumberFormat(bcp47, { style: "currency", currency: b.currency || "USD" }).format(b.total_amount); } catch { return `${b.currency} ${b.total_amount.toFixed(2)}`; } };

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
  const groups: { date: string; rows: BookingItem[] }[] = [];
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
            <button key={x.value} role="tab" aria-selected={tab === x.value} onClick={() => { setTab(x.value); setShown(PAGE); }}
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
              <div key={g.date}>
                <h2 style={{ fontSize: "0.95rem", margin: "1.25rem 0 0.25rem", color: "#333", textTransform: "uppercase", letterSpacing: "0.03em" }}>{fmtDate(g.date)}</h2>
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {g.rows.map((b) => {
                    const open = openId === b.booking_id;
                    const [tbg, tfg] = TILE[b.reservation_status] ?? ["#eee", "#666"];
                    const [sbg, sfg] = STATUS_TONE[b.reservation_status] ?? ["#eee", "#555"];
                    const payKey = PAY_KEY[b.payment_status];
                    return (
                      <li key={b.booking_id} style={{ borderTop: "1px solid #eee" }}>
                        <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : b.booking_id)}
                          style={{ display: "flex", gap: "1rem", width: "100%", padding: "1rem 0", border: "none", background: "transparent", cursor: "pointer", textAlign: "left", alignItems: "center", font: "inherit", color: "inherit" }}>
                          <div style={{ width: 64, height: 64, flexShrink: 0, borderRadius: 14, background: tbg, color: tfg, display: "flex", alignItems: "center", justifyContent: "center" }}><Users size={26} aria-hidden /></div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>{b.experience_title}</div>
                            <div style={{ color: "#444", fontSize: "0.92rem" }}>{b.guest_name || "—"} | {t("bkGuests", { count: b.guests })}{b.booking_time ? ` | ${fmtTime(b.booking_time)}` : ""}</div>
                            <div style={{ color: "#666", fontSize: "0.82rem" }}>{t("bkReference")} {b.reference ?? b.booking_id.slice(0, 8).toUpperCase()}</div>
                          </div>
                          <div style={{ textAlign: "right", display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                            <span style={{ background: sbg, color: sfg, fontWeight: 600, fontSize: "0.82rem", padding: "0.25rem 0.8rem", borderRadius: 99, whiteSpace: "nowrap" }}>{t(STATUS_KEY[b.reservation_status] ?? "bkStatusPending")}</span>
                            <strong>{money(b)}</strong>
                          </div>
                          <ChevronDown size={18} aria-hidden style={{ transform: open ? "rotate(180deg)" : undefined, flexShrink: 0 }} />
                          <span className="sr-only" style={{ position: "absolute", left: -9999 }}>{open ? t("bkHideDetails") : t("bkShowDetails")}</span>
                        </button>
                        {open && (
                          <dl style={{ margin: "0 0 1rem 80px", display: "grid", gridTemplateColumns: "max-content 1fr", gap: "0.35rem 1rem", fontSize: "0.9rem" }}>
                            <dt style={{ color: "#777" }}>{t("bkPayment")}</dt><dd style={{ margin: 0 }}>{payKey ? t(payKey) : b.payment_status}</dd>
                            <dt style={{ color: "#777" }}>{t("bkAttendance")}</dt><dd style={{ margin: 0 }}>{b.attendance_status === "attended" ? t("bkAttended") : b.attendance_status === "no_show" ? t("bkNoShow") : t("bkUnmarked")}</dd>
                            <dt style={{ color: "#777" }}>{t("bkBookedOn")}</dt><dd style={{ margin: 0 }}>{fmtDate(b.created_at.slice(0, 10))}</dd>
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
