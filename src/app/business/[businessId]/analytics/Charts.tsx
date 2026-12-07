"use client";

import { useLocale, useTranslations } from "next-intl";
import { axisTicks, formatAxisMoney, formatMoney, niceMax, plotPoints, type Bucket } from "@/lib/business/analyticsForm";

const TEAL = "#0f766e";
const W = 640, H = 220, PADL = 52, PADB = 28, PADT = 12, PADR = 12;

function useDateLabel() {
  const locale = useLocale();
  return (iso: string) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

/** x-axis: first, middle and last bucket only, so labels never collide. */
function xLabels(n: number): number[] { return n <= 1 ? [0] : n === 2 ? [0, 1] : [0, Math.floor((n - 1) / 2), n - 1]; }

export function RevenueChart({ data, weekly }: { data: Bucket[]; weekly: boolean }) {
  const t = useTranslations("business");
  const locale = useLocale();
  const label = useDateLabel();
  const total = data.reduce((a, d) => a + d.gross, 0);
  const empty = total === 0;
  const max = empty ? 100 : niceMax(Math.max(0, ...data.map((d) => d.gross)));
  const pw = W - PADL - PADR, ph = H - PADT - PADB;
  const pts = plotPoints(data.map((d) => d.gross), pw, ph, max).map((p) => ({ x: p.x + PADL, y: p.y + PADT }));
  const line = pts.map((p) => `${p.x},${p.y}`).join(" ");
  const area = pts.length ? `${pts[0].x},${PADT + ph} ${line} ${pts[pts.length - 1].x},${PADT + ph}` : "";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t("anRevenueTitle")}: ${formatMoney(total, locale)}`} style={{ width: "100%", height: "auto", display: "block" }}>
      {axisTicks(max).map((v) => { const y = PADT + ph - (v / max) * ph; return (
        <g key={v}><line x1={PADL} x2={W - PADR} y1={y} y2={y} stroke="#e3e8e8" /><text x={PADL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#6b7777">{formatAxisMoney(v, locale)}</text></g>
      ); })}
      {!empty && <polygon points={area} fill={TEAL} opacity="0.1" />}
      {!empty && <polyline points={line} fill="none" stroke={TEAL} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {!empty && data.length <= 45 && pts.map((p, i) => (
        <circle key={data[i].start} cx={p.x} cy={p.y} r="3.5" fill={TEAL}><title>{t(weekly ? "anPointWeek" : "anPointDay", { date: label(data[i].start), value: formatMoney(data[i].gross, locale) })}</title></circle>
      ))}
      {empty && <text x={W / 2} y={PADT + ph / 2} textAnchor="middle" fontSize="13" fill="#6b7777">{t("anChartEmpty")}</text>}
      {xLabels(data.length).map((i) => <text key={i} x={pts[i]?.x ?? 0} y={H - 8} textAnchor={i === 0 && data.length > 1 ? "start" : i === data.length - 1 && data.length > 1 ? "end" : "middle"} fontSize="11" fill="#6b7777">{data[i] ? label(data[i].start) : ""}</text>)}
    </svg>
  );
}

export function BookingsChart({ data, weekly }: { data: Bucket[]; weekly: boolean }) {
  const t = useTranslations("business");
  const label = useDateLabel();
  const max = Math.max(1, ...data.map((d) => d.bookings));
  const BH = 150, pw = W - PADL - PADR;
  const slot = pw / Math.max(1, data.length), bar = Math.max(2, slot * 0.7);
  const total = data.reduce((a, d) => a + d.bookings, 0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${BH + PADB}`} role="img" aria-label={`${t("anBookingsTitle")}: ${t("anBookingCount", { n: total })}`} style={{ width: "100%", height: "auto", display: "block" }}>
        <text x={PADL - 8} y={12} textAnchor="end" fontSize="11" fill="#6b7777">{max}</text>
        <text x={PADL - 8} y={BH + 4} textAnchor="end" fontSize="11" fill="#6b7777">0</text>
        <line x1={PADL} x2={W - PADR} y1={BH + 0.5} y2={BH + 0.5} stroke="#e3e8e8" />
        {total === 0 ? <text x={W / 2} y={BH / 2} textAnchor="middle" fontSize="13" fill="#6b7777">{t("anChartEmpty")}</text> : data.map((d, i) => {
          const h = d.bookings === 0 ? 0 : Math.max(3, (d.bookings / max) * (BH - 14));
          return <rect key={d.start} x={PADL + i * slot + (slot - bar) / 2} y={BH - h} width={bar} height={h} rx="2" fill={TEAL}><title>{`${label(d.start)}: ${t("anBookingCount", { n: d.bookings })}`}</title></rect>;
        })}
        {data[0] && <text x={PADL} y={BH + 20} textAnchor="start" fontSize="11" fill="#6b7777">{label(data[0].start)}</text>}
        {data.length > 1 && <text x={W - PADR} y={BH + 20} textAnchor="end" fontSize="11" fill="#6b7777">{label(data[data.length - 1].start)}</text>}
      </svg>
      <p style={{ margin: "0.25rem 0 0", fontSize: "0.85rem", color: "#25403f" }}>{t(weekly ? "anBookingsWeekly" : "anBookingsDaily")}</p>
    </div>
  );
}
