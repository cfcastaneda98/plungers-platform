"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Building2, CalendarDays, CircleAlert, CircleCheck, Clock, Landmark, Layers, Loader2, SlidersHorizontal, Undo2 } from "lucide-react";
import { getBusinessPayouts } from "@/lib/business/api";
import { formatMoney } from "@/lib/business/analyticsForm";
import { PAGE_SIZE, PAYOUT_ONBOARDING_ENABLED, TONES, accountView, onboardingLabel, mergePages, transferView, type Tone } from "@/lib/business/payoutsForm";
import type { PayoutsData, PayoutTransfer } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

const card = { background: "#fff", borderRadius: 14, padding: "1.1rem 1.25rem", border: "1px solid #ece8de" } as const;

function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span style={{ background: TONES[tone].bg, color: TONES[tone].fg, borderRadius: 99, padding: "0.25rem 0.85rem", fontSize: "0.8rem", fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>;
}

export default function PayoutsClient() {
  const t = useTranslations("business");
  const locale = useLocale();
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();
  const allowed = can("payouts.view");

  const [data, setData] = useState<PayoutsData | null>(null);
  const [rows, setRows] = useState<PayoutTransfer[]>([]);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    getBusinessPayouts(businessId, PAGE_SIZE, 0)
      .then((d) => { if (active) { setData(d); setRows(d.transfers); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [businessId, allowed, version]);

  const loadMore = useCallback(async () => {
    setMore(true);
    try {
      const next = await getBusinessPayouts(businessId, PAGE_SIZE, rows.length);
      setRows((cur) => mergePages(cur, next.transfers));
    } catch { setFailed(true); } finally { setMore(false); }
  }, [businessId, rows.length]);

  if (!allowed) return <p role="alert">{t("poNoAccess")}</p>;

  const money = (n: number) => formatMoney(n, locale, data?.currency ?? "USD");
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso));
  const view = data ? accountView(data.state) : null;

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap", alignItems: "flex-start", marginBottom: "1rem" }}>
        <div>
          <h1 style={{ margin: "0 0 0.25rem", fontSize: "1.6rem" }}>{t("poTitle")}</h1>
          <p style={{ margin: 0, color: "#555" }}>{t("poSubtitle")}</p>
        </div>
        <button type="button" disabled={!PAYOUT_ONBOARDING_ENABLED} aria-label={PAYOUT_ONBOARDING_ENABLED ? undefined : t("poSettingsSoon")} title={PAYOUT_ONBOARDING_ENABLED ? undefined : t("poSettingsSoon")}
          style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#0f766e", color: "#fff", border: 0, borderRadius: 10, padding: "0.65rem 1.1rem", fontWeight: 600, opacity: PAYOUT_ONBOARDING_ENABLED ? 1 : 0.5, cursor: PAYOUT_ONBOARDING_ENABLED ? "pointer" : "not-allowed" }}>
          <SlidersHorizontal size={16} aria-hidden /> {data && PAYOUT_ONBOARDING_ENABLED ? t(onboardingLabel(data.state)) : t("poSettings")}
        </button>
      </div>

      {failed && <p role="alert" style={{ color: "#a3261c" }}>{t("poLoadFailed")} <button type="button" onClick={() => setVersion((v) => v + 1)} style={{ border: "1px solid #b9c9c7", background: "#fff", borderRadius: 99, padding: "0.35rem 0.9rem", cursor: "pointer" }}>{t("retry")}</button></p>}
      {!data && !failed && <p role="status"><Loader2 size={18} className="spin" aria-hidden /> {t("loading")}</p>}

      {data && view && (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          <div role="note" style={{ background: "#fff8e1", border: "1px solid #f1dc9b", borderRadius: 12, padding: "0.8rem 1rem", color: "#6b4f00", fontSize: "0.9rem" }}>
            <strong style={{ display: "block" }}>{t("poPendingTitle")}</strong>{t("poPendingBody")}
          </div>
          <section style={{ ...card, display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }} aria-labelledby="po-acc">
            <span style={{ width: 56, height: 56, borderRadius: "50%", background: TONES[view.tone].bg, color: TONES[view.tone].fg, display: "grid", placeItems: "center", flexShrink: 0 }}>
              {data.state === "connected" ? <CircleCheck size={26} aria-hidden /> : data.state === "action_required" ? <CircleAlert size={26} aria-hidden /> : <Clock size={26} aria-hidden />}
            </span>
            <div style={{ flex: 1, minWidth: 220 }}>
              <h2 id="po-acc" style={{ margin: 0, fontSize: "1.25rem" }}>{t("poAccountTitle")}</h2>
              <p style={{ margin: "0.25rem 0 0", color: "#444" }}>{t(view.message)}</p>
              {data.state === "action_required" && data.account && data.account.requirements_due_count > 0 && <p style={{ margin: "0.25rem 0 0", color: "#9c1f16", fontSize: "0.9rem" }}>{t("poActionCount", { n: data.account.requirements_due_count })}</p>}
            </div>
            <Badge tone={view.tone}>{t(view.badge)}</Badge>
          </section>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "0.9rem" }}>
            <div style={card}>
              <strong>{t("poAvailable")}</strong>
              <div style={{ fontSize: data.balance_available ? "2rem" : "1.4rem", fontWeight: 800, margin: "0.55rem 0", color: data.balance_available ? "inherit" : "#6b7777" }}>{t("poAvailableNone")}</div>
              <div style={{ fontSize: "0.82rem", color: "#0f766e" }}>{t("poAvailableNote")}</div>
            </div>
            <div style={card}>
              <strong>{t("poPaidOut")}</strong>
              <div style={{ fontSize: "2rem", fontWeight: 800, margin: "0.35rem 0" }}>{money(data.paid_out)}</div>
              <div style={{ fontSize: "0.82rem", color: "#0f766e" }}>{t("poPaidOutNote")}</div>
            </div>
          </div>

          <section style={card} aria-labelledby="po-hist">
            <h2 id="po-hist" style={{ margin: "0 0 0.75rem", fontSize: "1.15rem" }}>{t("poHistoryTitle")}</h2>
            {rows.length === 0 ? <p style={{ color: "#6b7777", margin: 0 }}>{t("poHistoryEmpty")}</p> : (
              <>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {rows.map((r) => {
                    const v = transferView(r.status);
                    return (
                      <li key={r.id} style={{ display: "flex", gap: "0.9rem", alignItems: "center", padding: "0.85rem 0", borderTop: "1px solid #f0ede6" }}>
                        <span style={{ width: 48, height: 48, borderRadius: 12, background: TONES[v.tone].bg, color: TONES[v.tone].fg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                          {r.status === "reversed" ? <Undo2 size={22} aria-hidden /> : r.status === "failed" ? <CircleAlert size={22} aria-hidden /> : <Landmark size={22} aria-hidden />}
                        </span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <strong style={{ display: "block" }}>{t("poTransfer")}</strong>
                          <span style={{ fontSize: "0.85rem", color: "#555" }}>{date(r.created_at)}{r.booking_reference ? ` | ${t("poTransferRef", { ref: r.booking_reference })}` : ""}</span>
                        </span>
                        <span style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                          <strong style={{ display: "block", fontSize: "1.1rem", textDecoration: r.status === "failed" ? "line-through" : "none" }}>{money(r.amount)}</strong>
                          {r.status === "reversed" && <span style={{ display: "block", fontSize: "0.78rem", color: "#8a6100" }}>{t("poReversedNote", { amount: money(r.reversed_amount) })}</span>}
                          <Badge tone={v.tone}>{t(v.badge)}</Badge>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                {data.transfer_count > rows.length && (
                  <div style={{ textAlign: "center", marginTop: "0.75rem" }}>
                    <p style={{ fontSize: "0.82rem", color: "#6b7777", margin: "0 0 0.5rem" }}>{t("poShowing", { n: rows.length, total: data.transfer_count })}</p>
                    <button type="button" disabled={more} onClick={loadMore} style={{ border: "1px solid #b9c9c7", background: "#fff", borderRadius: 99, padding: "0.5rem 1.2rem", fontWeight: 600, cursor: "pointer", opacity: more ? 0.6 : 1 }}>{t("poLoadMore")}</button>
                  </div>
                )}
              </>
            )}
          </section>

          <section style={card} aria-labelledby="po-det">
            <h2 id="po-det" style={{ margin: "0 0 0.5rem", fontSize: "1.15rem" }}>{t("poDetailsTitle")}</h2>
            {[{ icon: <Layers size={22} aria-hidden />, title: t("poDestination"), text: t("poDestinationValue") }, { icon: <CalendarDays size={22} aria-hidden />, title: t("poSchedule"), text: t("poScheduleValue") }].map((x, i) => (
              <div key={i} style={{ display: "flex", gap: "0.9rem", alignItems: "center", padding: "0.85rem 0", borderTop: i ? "1px solid #f0ede6" : "none" }}>
                <span style={{ width: 48, height: 48, borderRadius: 12, background: "#e3f6f4", color: "#0f766e", display: "grid", placeItems: "center", flexShrink: 0 }}>{x.icon}</span>
                <span><strong style={{ display: "block" }}>{x.title}</strong><span style={{ fontSize: "0.88rem", color: "#555" }}>{x.text}</span></span>
              </div>
            ))}
          </section>

          <details style={card}>
            <summary style={{ cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: 8 }}><Building2 size={16} aria-hidden /> {t("poNotesTitle")}</summary>
            <ul style={{ margin: "0.75rem 0 0", paddingLeft: "1.1rem", fontSize: "0.88rem", color: "#444", display: "grid", gap: 6 }}>
              {["poNoteTransfers", "poNoteSent", "poNoteGross", "poNoteSensitive"].map((k) => <li key={k}>{t(k)}</li>)}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
