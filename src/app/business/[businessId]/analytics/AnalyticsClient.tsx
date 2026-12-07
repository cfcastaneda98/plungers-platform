"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, CalendarCheck, CalendarDays, CircleCheck, Loader2, Receipt, DollarSign, Info } from "lucide-react";
import { getBusinessAnalytics, getSettingsOverview } from "@/lib/business/api";
import { PRESET_DAYS, bucketSeries, changeInfo, customRangeProblem, formatMoney, rangeForDays, todayInZone, MAX_DAILY_POINTS, type RangeProblem } from "@/lib/business/analyticsForm";
import type { AnalyticsData } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";
import { BookingsChart, RevenueChart } from "./Charts";

const card = { background: "#fff", borderRadius: 14, padding: "1.1rem 1.25rem", border: "1px solid #ece8de" } as const;
const PROBLEM: Record<RangeProblem, string> = { required: "anRangeRequired", order: "anRangeOrder", future: "anRangeFuture", tooLong: "anRangeTooLong" };
const PRESET_KEY: Record<number, string> = { 7: "anLast7", 30: "anLast30", 90: "anLast90", 365: "anLast365" };

type Choice = number | "custom";

export default function AnalyticsClient() {
  const t = useTranslations("business");
  const locale = useLocale();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();

  const [zone, setZone] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice>(30);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [problem, setProblem] = useState<RangeProblem | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const allowed = can("analytics.view");

  // 1) the business time zone decides what "today" is, so the first range starts there
  useEffect(() => {
    if (!allowed) return;
    let active = true;
    getSettingsOverview(businessId)
      .then((s) => { if (active) { setZone(s.business_timezone); setRange(rangeForDays(todayInZone(s.business_timezone), 30)); } })
      .catch(() => { if (active) { setZone("America/Denver"); setRange(rangeForDays(todayInZone("America/Denver"), 30)); } });
    return () => { active = false; };
  }, [businessId, allowed]);

  // 2) load the numbers whenever the range changes; a slower, older answer never overwrites a newer one
  useEffect(() => {
    if (!range || !allowed) return;
    let active = true;
    Promise.resolve().then(() => { if (active) { setLoading(true); setFailed(false); } });
    getBusinessAnalytics(businessId, range.from, range.to)
      .then((d) => { if (active) { setData(d); setLoading(false); } })
      .catch(() => { if (active) { setFailed(true); setLoading(false); } });
    return () => { active = false; };
  }, [businessId, range, allowed, attempt]);

  const buckets = useMemo(() => (data ? bucketSeries(data.daily) : []), [data]);
  const weekly = !!data && data.daily.length > MAX_DAILY_POINTS;
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const money = (n: number) => formatMoney(n, locale, data?.currency ?? "USD");

  function pick(value: string) {
    if (value === "custom") { setChoice("custom"); return; }
    const days = Number(value); setChoice(days); setProblem(null);
    if (zone) setRange(rangeForDays(todayInZone(zone), days));
  }
  function applyCustom() {
    if (!zone) return;
    const p = customRangeProblem(customFrom, customTo, todayInZone(zone));
    setProblem(p);
    if (!p) setRange({ from: customFrom, to: customTo });
  }

  if (!allowed) return <p role="alert">{t("anNoAccess")}</p>;

  const change = (pct: number | null | undefined): ReactNode => {
    const c = changeInfo(pct);
    if (c.dir === "none") return <span style={{ color: "#6b7777" }}>{t("anNoComparison")}</span>;
    if (c.dir === "flat") return <span style={{ color: "#6b7777" }}>{t("anSame")}</span>;
    const up = c.dir === "up";
    return <span style={{ color: up ? "#0f766e" : "#a3261c", display: "inline-flex", alignItems: "center", gap: 4 }}>
      {up ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />}{c.value}% {t("anVsPrev")}</span>;
  };

  const selector = (
    <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
      <CalendarDays size={18} aria-hidden />
      <label htmlFor="an-range" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>{t("anRange")}</label>
      <select id="an-range" value={choice} onChange={(e) => pick(e.target.value)} style={{ padding: "0.55rem 0.8rem", border: "1px solid #b9c9c7", borderRadius: 10, background: "#fff", fontSize: "0.9rem" }}>
        {PRESET_DAYS.map((d) => <option key={d} value={d}>{t(PRESET_KEY[d])}</option>)}
        <option value="custom">{t("anCustom")}</option>
      </select>
    </div>
  );

  return (
    <div style={{ maxWidth: 1000 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", alignItems: "flex-start", marginBottom: "1rem" }}>
        <div>
          <h1 style={{ margin: "0 0 0.25rem", fontSize: "1.6rem" }}>{t("anTitle")}</h1>
          <p style={{ margin: 0, color: "#555" }}>{t("anSubtitle")}</p>
        </div>
        {selector}
      </div>

      {choice === "custom" && (
        <div style={{ ...card, display: "flex", gap: "0.75rem", alignItems: "flex-end", flexWrap: "wrap", marginBottom: "1rem" }}>
          <div><label htmlFor="an-from" style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>{t("anFrom")}</label>
            <input id="an-from" type="date" value={customFrom} max={zone ? todayInZone(zone) : undefined} onChange={(e) => setCustomFrom(e.target.value)} style={{ padding: "0.5rem", border: "1px solid #cfcfcf", borderRadius: 8 }} /></div>
          <div><label htmlFor="an-to" style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}>{t("anTo")}</label>
            <input id="an-to" type="date" value={customTo} max={zone ? todayInZone(zone) : undefined} onChange={(e) => setCustomTo(e.target.value)} style={{ padding: "0.5rem", border: "1px solid #cfcfcf", borderRadius: 8 }} /></div>
          <button type="button" onClick={applyCustom} style={{ background: "#0f766e", color: "#fff", border: 0, borderRadius: 99, padding: "0.6rem 1.3rem", fontWeight: 600, cursor: "pointer" }}>{t("anApply")}</button>
          {problem && <p role="alert" style={{ color: "#a3261c", fontSize: "0.85rem", margin: 0, flexBasis: "100%" }}>{t(PROBLEM[problem])}</p>}
        </div>
      )}

      {failed && <p role="alert" style={{ color: "#a3261c" }}>{t("anLoadFailed")} <button type="button" onClick={() => setAttempt((n) => n + 1)} style={{ border: "1px solid #b9c9c7", background: "#fff", borderRadius: 99, padding: "0.35rem 0.9rem", cursor: "pointer" }}>{t("retry")}</button></p>}
      {!data && loading && <p role="status"><Loader2 size={18} className="spin" aria-hidden /> {t("loading")}</p>}

      {data && !data.has_history && (
        <div style={{ ...card, textAlign: "center", padding: "2.5rem 1.5rem" }}>
          <h2 style={{ margin: "0 0 0.5rem" }}>{t("anEmptyTitle")}</h2>
          <p style={{ margin: "0 auto 1.25rem", maxWidth: 460, color: "#555" }}>{t("anEmptyBody")}</p>
          <Link href={`/business/${businessId}/experiences`} style={{ background: "#0f766e", color: "#fff", borderRadius: 99, padding: "0.65rem 1.4rem", fontWeight: 600, textDecoration: "none" }}>{t("anEmptyCta")}</Link>
        </div>
      )}

      {data && data.has_history && (
        <div style={{ opacity: loading ? 0.55 : 1, transition: "opacity .15s" }} aria-busy={loading}>
          <p style={{ margin: "0 0 0.75rem", fontSize: "0.82rem", color: "#6b7777" }}>{t("anShowing", { from: date(data.range.from), to: date(data.range.to), zone: data.timezone })}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "0.9rem" }}>
            <Kpi title={t("anGross")} icon={<DollarSign size={20} aria-hidden />} value={money(data.gross.current)}>
              <div style={{ fontSize: "0.85rem" }}>{change(data.gross.change_pct)}</div>
              <div style={{ fontSize: "0.78rem", color: "#6b7777", marginTop: 4 }}>{t("anAfterRefunds", { net: money(data.net), refunded: money(data.refunded) })}</div>
            </Kpi>
            <Kpi title={t("anBookings")} icon={<CalendarCheck size={20} aria-hidden />} value={String(data.bookings.current)}>
              <div style={{ fontSize: "0.85rem" }}>{change(data.bookings.change_pct)}</div>
              {data.bookings.cancelled > 0 && <div style={{ fontSize: "0.78rem", color: "#6b7777", marginTop: 4 }}>{t("anCancelledNote", { n: data.bookings.cancelled })}</div>}
            </Kpi>
            <Kpi title={t("anAverage")} icon={<Receipt size={20} aria-hidden />} value={data.average_value === null ? "-" : money(data.average_value)}>
              <div style={{ fontSize: "0.85rem", color: "#0f766e" }}>{data.average_value === null ? t("anAverageNone") : t("anAveragePer")}</div>
            </Kpi>
            <Kpi title={t("anCompleted")} icon={<CircleCheck size={20} aria-hidden />} value={String(data.completed)}>
              <div style={{ fontSize: "0.85rem", color: "#0f766e" }}>{t("anCompletedNote")}</div>
            </Kpi>
          </div>

          <section style={{ ...card, marginTop: "0.9rem" }} aria-labelledby="an-rev">
            <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
              <div><h2 id="an-rev" style={{ margin: 0, fontSize: "1.15rem" }}>{t("anRevenueTitle")}</h2><p style={{ margin: "0.2rem 0 0", color: "#555", fontSize: "0.9rem" }}>{t(weekly ? "anRevenueSubWeek" : "anRevenueSub")}</p></div>
              <div style={{ textAlign: "right" }}><strong style={{ color: "#0f766e", fontSize: "1.5rem" }}>{money(data.gross.current)}</strong><div style={{ fontSize: "0.85rem", color: "#555" }}>{t("anTotalPeriod")}</div></div>
            </div>
            <div style={{ marginTop: "0.75rem" }}><RevenueChart data={buckets} weekly={weekly} /></div>
          </section>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "0.9rem", marginTop: "0.9rem" }}>
            <section style={card} aria-labelledby="an-bk">
              <h2 id="an-bk" style={{ margin: 0, fontSize: "1.15rem" }}>{t("anBookingsTitle")}</h2>
              <p style={{ margin: "0.2rem 0 0.75rem", color: "#555", fontSize: "0.9rem" }}>{t("anBookingsSub")}</p>
              <BookingsChart data={buckets} weekly={weekly} />
            </section>
            <section style={card} aria-labelledby="an-top">
              <h2 id="an-top" style={{ margin: 0, fontSize: "1.15rem" }}>{t("anTopTitle")}</h2>
              <p style={{ margin: "0.2rem 0 0.75rem", color: "#555", fontSize: "0.9rem" }}>{t("anTopSub")}</p>
              {data.top_experiences.length === 0 ? <p style={{ color: "#6b7777" }}>{t("anTopEmpty")}</p> : (
                <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.8rem" }}>
                  {data.top_experiences.map((x) => {
                    const top = data.top_experiences[0].bookings;
                    return (
                      <li key={x.experience_id}>
                        <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}><span>{x.title}</span><strong>{x.bookings}</strong></div>
                        <div style={{ height: 8, background: "#e8eeee", borderRadius: 99, marginTop: 4 }} aria-hidden><div style={{ height: 8, width: `${Math.max(4, (x.bookings / top) * 100)}%`, background: "#0f766e", borderRadius: 99 }} /></div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </div>

          <details style={{ ...card, marginTop: "0.9rem" }}>
            <summary style={{ cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}><Info size={16} aria-hidden /> {t("anNotesTitle")}</summary>
            <ul style={{ margin: "0.75rem 0 0", paddingLeft: "1.1rem", fontSize: "0.88rem", color: "#444", display: "grid", gap: 6 }}>
              {["anNoteGross", "anNoteRefunds", "anNoteBookings", "anNoteAverage", "anNoteCompleted", "anNoteZone"].map((k) => <li key={k}>{t(k)}</li>)}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}

function Kpi({ title, icon, value, children }: { title: string; icon: ReactNode; value: string; children?: ReactNode }) {
  return (
    <div style={card}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#0f3d3e" }}><strong style={{ fontSize: "1rem" }}>{title}</strong>{icon}</div>
      <div style={{ fontSize: "2rem", fontWeight: 800, margin: "0.35rem 0" }}>{value}</div>
      {children}
    </div>
  );
}
