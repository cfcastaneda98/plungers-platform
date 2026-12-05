"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Loader2, Star, CheckCircle2, Circle } from "lucide-react";
import { getBusinessOverview } from "@/lib/business/api";
import type { OverviewData } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

const card = { background: "#fff", border: "1px solid #e6e2d8", borderRadius: 14 } as const;
const STATUS_KEY: Record<string, string> = { approved: "bkStatusApproved", pending: "bkStatusPending", completed: "bkStatusCompleted", canceled: "bkStatusCanceled", declined: "bkStatusDeclined", postponed: "bkStatusPostponed" };
const STATUS_TONE: Record<string, [string, string]> = {
  approved: ["#16a34a", "#fff"], pending: ["#a39a12", "#fff"], completed: ["#1c4a8f", "#fff"],
  canceled: ["#777", "#fff"], declined: ["#b3261e", "#fff"], postponed: ["#b26a00", "#fff"],
};

export default function OverviewClient() {
  const t = useTranslations("business");
  const locale = useLocale();
  const router = useRouter();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();
  const base = `/business/${businessId}`;

  const [data, setData] = useState<OverviewData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => { setLoadFailed(false); setVersion((v) => v + 1); }, []);

  useEffect(() => {
    let active = true;
    getBusinessOverview(businessId)
      .then((d) => { if (active) setData(d); })
      .catch((error) => {
        if (!active) return;
        if ((error as { code?: string }).code === "unauthenticated") router.replace(`/auth/login?redirect=${encodeURIComponent(base)}`);
        else setLoadFailed(true);
      });
    return () => { active = false; };
  }, [businessId, base, router, version]);

  const bcp47 = locale === "es-mx" ? "es-MX" : locale;
  const money = useCallback((n: number, currency = "USD", whole = false) => {
    try { return new Intl.NumberFormat(bcp47, { style: "currency", currency, maximumFractionDigits: whole ? 0 : 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
  }, [bcp47]);
  const fmtDay = useCallback((d: string) => new Intl.DateTimeFormat(bcp47, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`)), [bcp47]);

  const chart = useMemo(() => {
    const daily = data?.revenue?.daily ?? [];
    const max = daily.reduce((m, d) => Math.max(m, d.amount), 0);
    return { daily, max };
  }, [data]);

  if (loadFailed) {
    return (
      <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
        <h1 style={{ fontSize: "1.4rem" }}>{t("errorTitle")}</h1><p style={{ color: "#555" }}>{t("errorBody")}</p>
        <button onClick={reload} style={{ padding: "0.7rem 1.4rem", borderRadius: 8, border: "none", background: "#0f4c4c", color: "#fff", cursor: "pointer" }}>{t("retry")}</button>
      </div>
    );
  }
  if (!data) return <div role="status" style={{ padding: "3rem", textAlign: "center", color: "#555" }}><Loader2 size={24} aria-hidden /> {t("loading")}</div>;

  const hour = new Date().getHours();
  const greeting = t(hour < 12 ? "ovGreetMorning" : hour < 19 ? "ovGreetAfternoon" : "ovGreetEvening", { name: data.business_name });
  const kpi = (label: string, value: React.ReactNode, note?: string) => (
    <div style={{ ...card, padding: "1.1rem 1.4rem", flex: "1 1 260px" }}>
      <div style={{ fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: "2.2rem", fontWeight: 700, lineHeight: 1.2 }}>{value}</div>
      {note && <div style={{ color: "#777", fontSize: "0.78rem", marginTop: 4 }}>{note}</div>}
    </div>
  );

  const steps = [
    { done: data.onboarding.has_description, label: t("ovStepProfile"), href: `${base}/profile`, show: can("business.profile.edit") },
    { done: data.onboarding.has_experience, label: t("ovStepExperience"), href: `${base}/experiences/new`, show: can("experience.create") },
    { done: data.onboarding.has_published, label: t("ovStepPublish"), href: `${base}/experiences`, show: can("experience.view") },
  ].filter((s) => s.show);
  const showStart = steps.some((s) => !s.done);
  const rev = data.revenue;
  const chartAria = rev ? t("ovChartAria", { total: money(rev.last30_total, rev.currency), max: money(chart.max, rev.currency) }) : "";

  return (
    <div style={{ maxWidth: 980 }}>
      <h1 style={{ fontSize: "1.7rem", margin: 0 }}>{greeting}</h1>
      <p style={{ color: "#666", margin: "0.25rem 0 1.25rem" }}>{t("ovSubtitle")}</p>

      {data.business_status === "pending" && <div role="note" style={{ ...card, padding: "1rem 1.25rem", marginBottom: "1rem", background: "#fff8e6", borderColor: "#f0d9a0" }}>{t("ovPendingBusiness")}</div>}

      {showStart && (
        <section style={{ ...card, padding: "1.25rem 1.5rem", marginBottom: "1rem", background: "#eef6f5", borderColor: "#cfe3e1" }}>
          <h2 style={{ fontSize: "1.1rem", margin: 0 }}>{t("ovStartTitle")}</h2>
          <p style={{ color: "#555", margin: "0.25rem 0 0.75rem" }}>{t("ovStartBody")}</p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: "0.5rem" }}>
            {steps.map((s) => (
              <li key={s.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {s.done ? <CheckCircle2 size={20} color="#16a34a" aria-hidden /> : <Circle size={20} color="#999" aria-hidden />}
                <span style={{ flex: 1, textDecoration: s.done ? "line-through" : undefined, color: s.done ? "#777" : "inherit" }}>{s.label}</span>
                {s.done ? <span style={{ color: "#16a34a", fontSize: "0.85rem" }}>{t("ovStepDone")}</span> : <Link href={s.href} style={{ color: "#0f4c4c", fontWeight: 600 }}>{t("ovStepGo")} →</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        {rev && kpi(t("ovRevenue"), money(rev.total, rev.currency, true), t("ovRevenueNote"))}
        {data.bookings_total !== null && kpi(t("ovBookings"), data.bookings_total)}
        {data.active_experiences !== null && kpi(t("ovActive"), data.active_experiences)}
        {kpi(t("ovRating"), data.rating.average !== null
          ? <>{data.rating.average.toFixed(1)} <Star size={26} fill="#d4a017" color="#d4a017" aria-hidden style={{ verticalAlign: "-2px" }} /></>
          : <span style={{ fontSize: "1.1rem", color: "#777", fontWeight: 500 }}>{t("ovNoRating")}</span>,
          data.rating.count > 0 ? t("ovReviewsCount", { count: data.rating.count }) : undefined)}
      </div>

      {rev && (
        <section style={{ ...card, padding: "1.25rem 1.5rem", marginBottom: "1rem" }}>
          <h2 style={{ fontSize: "1.2rem", margin: 0 }}>{t("ovChartTitle")}</h2>
          {rev.last30_total === 0 ? (
            <p style={{ color: "#666", padding: "1.5rem 0" }}>{t("ovChartEmpty")}</p>
          ) : (
            <>
              <div role="img" aria-label={chartAria} style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 120, margin: "1rem 0 0.4rem" }}>
                {chart.daily.map((d) => (
                  <div key={d.day} title={`${fmtDay(d.day)}: ${money(d.amount, rev.currency)}`}
                    style={{ flex: 1, minWidth: 3, height: d.amount > 0 ? `${Math.max(6, (d.amount / chart.max) * 100)}%` : 3, background: d.amount > 0 ? "#00706b" : "#d9e4e3", borderRadius: 4 }} />
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "#777", fontSize: "0.75rem" }}>
                <span>{fmtDay(chart.daily[0].day)}</span><span>{fmtDay(chart.daily[chart.daily.length - 1].day)}</span>
              </div>
            </>
          )}
          <p style={{ color: "#555", margin: "0.5rem 0 0" }}>{t("ovChartCaption", { total: money(rev.last30_total, rev.currency) })}</p>
          <p style={{ color: "#888", margin: "0.15rem 0 0", fontSize: "0.75rem" }}>{t("ovChartTz", { tz: data.timezone })}</p>
        </section>
      )}

      {data.recent_bookings !== null && (
        <section style={{ ...card, padding: "1.25rem 1.5rem" }}>
          <h2 style={{ fontSize: "1.2rem", margin: "0 0 0.5rem" }}>{t("ovRecent")}</h2>
          {data.recent_bookings.length === 0 ? (
            <p style={{ color: "#666" }}>{t("ovRecentEmpty")}</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {data.recent_bookings.map((b) => {
                const [bg, fg] = STATUS_TONE[b.reservation_status] ?? ["#777", "#fff"];
                return (
                  <li key={b.booking_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem", padding: "0.8rem 0", borderTop: "1px solid #eee" }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700 }}>{b.guest_name || "—"}</div>
                      <div style={{ color: "#444" }}>{b.experience_title}</div>
                    </div>
                    <span style={{ background: bg, color: fg, fontWeight: 600, fontSize: "0.85rem", padding: "0.35rem 1rem", borderRadius: 99, whiteSpace: "nowrap" }}>{t(STATUS_KEY[b.reservation_status] ?? "bkStatusPending")}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {can("booking.view") && data.recent_bookings.length > 0 && <div style={{ marginTop: "0.75rem" }}><Link href={`${base}/bookings`} style={{ color: "#0f4c4c", fontWeight: 600 }}>{t("ovViewAll")} →</Link></div>}
        </section>
      )}
    </div>
  );
}
