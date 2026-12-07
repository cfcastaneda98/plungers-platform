"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, Check, ClipboardCheck, IdCard, Info, Loader2, Lock, ShieldCheck, UserRound, Building2 } from "lucide-react";
import { getVerificationStatus, startIdentityVerification } from "@/lib/business/api";
import { POLL_MAX, POLL_MS, missingFieldKeys, overallView, progressPercent, shouldPoll, stepView } from "@/lib/business/verificationForm";
import { TONES } from "@/lib/business/payoutsForm";
import { isStripeIdentityUrl } from "@/lib/identity/identityFlow";
import { WorkspaceApiError, type VerificationData, type VerificationStepKey } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";

const card = { background: "#fff", borderRadius: 14, padding: "1.25rem 1.4rem", border: "1px solid #ece8de" } as const;
const TITLE: Record<VerificationStepKey, string> = { account_info: "vfStepAccount", business_profile: "vfStepProfile", identity: "vfStepIdentity", platform_review: "vfStepPlatform" };

function Badge({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return <span style={{ background: TONES[tone].bg, color: TONES[tone].fg, borderRadius: 99, padding: "0.25rem 0.9rem", fontSize: "0.82rem", fontWeight: 700, whiteSpace: "nowrap" }}>{children}</span>;
}

export default function VerificationClient() {
  const t = useTranslations("business");
  const { businessId } = useParams<{ businessId: string }>();
  const { can } = useWorkspace();
  const allowed = can("verification.view");

  const [data, setData] = useState<VerificationData | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [returned, setReturned] = useState(false);
  const tries = useRef(0);

  // Coming back from Stripe adds ?identity=return. Read it once, then tidy the address bar.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("identity") === "return") {
      window.history.replaceState(null, "", window.location.pathname);
      Promise.resolve().then(() => setReturned(true));
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    getVerificationStatus(businessId).then((d) => { if (active) { setData(d); setFailed(false); } }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [businessId, allowed, version]);

  // The result can take a moment to arrive: refresh a few times, then stop (the button below refreshes by hand).
  const identityState = data?.steps.find((s) => s.key === "identity")?.state;
  useEffect(() => {
    if (!data || !shouldPoll(identityState, returned, tries.current)) return;
    const id = window.setTimeout(() => { tries.current += 1; setVersion((v) => v + 1); }, POLL_MS);
    return () => window.clearTimeout(id);
  }, [data, identityState, returned, version]);

  const refresh = useCallback(() => { tries.current = 0; setVersion((v) => v + 1); }, []);

  async function start() {
    setStarting(true); setStartError(null);
    try {
      const url = await startIdentityVerification(businessId);
      if (!isStripeIdentityUrl(url)) throw new WorkspaceApiError("unknown", "bad url");
      window.location.assign(url);
    } catch (error) {
      const e = error as WorkspaceApiError;
      setStartError(e.code === "forbidden" ? t("vfStartForbidden") : e.code === "rule" && e.message ? e.message : t("vfStartFailed"));
      setStarting(false);
    }
  }

  if (!allowed) return <p role="alert">{t("vfNoAccess")}</p>;
  const ov = data ? overallView(data.overall) : null;
  const ICON: Record<VerificationStepKey, React.ReactNode> = {
    account_info: <UserRound size={26} aria-hidden />, business_profile: <Building2 size={26} aria-hidden />, identity: <IdCard size={26} aria-hidden />, platform_review: <ClipboardCheck size={26} aria-hidden />,
  };

  return (
    <div style={{ maxWidth: 900 }}>
      <h1 style={{ margin: "0 0 0.25rem", fontSize: "1.6rem" }}>{t("vfTitle")}</h1>
      <p style={{ margin: "0 0 1rem", color: "#555" }}>{t("vfSubtitle")}</p>

      {failed && <p role="alert" style={{ color: "#a3261c" }}>{t("vfLoadFailed")} <button type="button" onClick={refresh} style={{ border: "1px solid #b9c9c7", background: "#fff", borderRadius: 99, padding: "0.35rem 0.9rem", cursor: "pointer" }}>{t("retry")}</button></p>}
      {!data && !failed && <p role="status"><Loader2 size={18} className="spin" aria-hidden /> {t("loading")}</p>}

      {data && ov && (
        <div style={{ display: "grid", gap: "0.9rem" }}>
          {returned && data.overall !== "verified" && identityState !== "verified" && <div role="status" style={{ background: "#e6f4f2", border: "1px solid #b7ded9", borderRadius: 12, padding: "0.75rem 1rem" }}>{t("vfReturned")}</div>}

          <section style={card} aria-labelledby="vf-host">
            <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ width: 56, height: 56, borderRadius: "50%", background: TONES[ov.tone].bg, color: TONES[ov.tone].fg, display: "grid", placeItems: "center", flexShrink: 0 }}><ShieldCheck size={26} aria-hidden /></span>
              <div style={{ flex: 1, minWidth: 220 }}>
                <h2 id="vf-host" style={{ margin: 0, fontSize: "1.35rem" }}>{t("vfHostTitle")}</h2>
                <p style={{ margin: "0.2rem 0 0.5rem", color: "#444" }}>{t("vfHostSub")}</p>
                <Badge tone={ov.tone}>{t(ov.badge)}</Badge>
              </div>
            </div>
            <div style={{ marginTop: "1rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span>{t("vfProgress")}</span><span>{t("vfSteps", { done: data.steps_done, total: data.steps_total })}</span></div>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={data.steps_total} aria-valuenow={data.steps_done} aria-label={t("vfProgress")} style={{ height: 10, background: "#e8eeee", borderRadius: 99, marginTop: 8 }}>
                <div style={{ height: 10, width: `${progressPercent(data.steps_done, data.steps_total)}%`, background: "#0f766e", borderRadius: 99, transition: "width .3s" }} />
              </div>
            </div>
          </section>

          <section style={card} aria-labelledby="vf-list">
            <h2 id="vf-list" style={{ margin: "0 0 0.5rem", fontSize: "1.3rem" }}>{t("vfChecklist")}</h2>
            <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {data.steps.map((step, i) => {
                const v = stepView(step, data.can_start_identity);
                const fields = missingFieldKeys(step.missing).map((k) => t(k)).join(", ");
                const done = step.status === "completed";
                return (
                  <li key={step.key} style={{ display: "flex", gap: "1rem", alignItems: "center", padding: "1.1rem 0", borderTop: i ? "1px solid #f0ede6" : "none" }}>
                    <span style={{ width: 56, height: 56, borderRadius: "50%", background: step.key === "platform_review" && v.tone === "neutral" ? "#e3e6e6" : TONES[v.tone].bg, color: TONES[v.tone].fg, display: "grid", placeItems: "center", flexShrink: 0 }}>
                      {done ? <Check size={28} aria-hidden /> : ICON[step.key]}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <strong style={{ display: "block", fontSize: "1.1rem" }}>{t(TITLE[step.key])}</strong>
                      <span style={{ display: "block", color: "#444", margin: "0.15rem 0 0.4rem" }}>{t(v.message, { fields })}</span>
                      <Badge tone={v.tone}>{t(v.badge)}</Badge>
                    </span>
                    {v.action && (v.action.kind === "identity" ? (
                      <button type="button" disabled={starting} onClick={start} style={{ background: "#0f766e", color: "#fff", border: 0, borderRadius: 10, padding: "0.65rem 1.4rem", fontWeight: 700, cursor: "pointer", opacity: starting ? 0.6 : 1 }}>
                        {starting ? t("vfStarting") : t(v.action.label)}
                      </button>
                    ) : (
                      <Link href={`/business/${businessId}/${v.action.kind === "settings" ? "settings" : "profile"}`} style={{ border: "1px solid #b9c9c7", color: "#0f3d3e", borderRadius: 10, padding: "0.6rem 1.1rem", fontWeight: 600, textDecoration: "none" }}>{t(v.action.label)}</Link>
                    ))}
                  </li>
                );
              })}
            </ol>
            {startError && <p role="alert" style={{ color: "#a3261c", margin: "0.5rem 0 0" }}>{startError}</p>}
            <p style={{ margin: "0.75rem 0 0" }}><button type="button" onClick={refresh} style={{ border: 0, background: "none", color: "#0f766e", fontWeight: 600, cursor: "pointer", padding: 0 }}>{t("vfRefresh")}</button></p>
          </section>

          <section style={card} aria-labelledby="vf-priv">
            <h2 id="vf-priv" style={{ margin: "0 0 0.4rem", fontSize: "1.2rem", display: "flex", alignItems: "center", gap: 8 }}><Lock size={20} aria-hidden /> {t("vfPrivacyTitle")}</h2>
            <p style={{ margin: "0 0 0.75rem", color: "#444" }}>{t("vfPrivacyBody")}</p>
            <Link href="/privacy" style={{ color: "#0f766e", fontWeight: 700, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 8 }}>{t("vfPrivacyLink")} <ArrowRight size={18} aria-hidden /></Link>
          </section>

          <section style={{ ...card, background: "#e3f6f4", border: "1px solid #c5e8e4" }} aria-labelledby="vf-next">
            <h2 id="vf-next" style={{ margin: "0 0 0.4rem", fontSize: "1.2rem", display: "flex", alignItems: "center", gap: 8 }}><Info size={20} aria-hidden /> {t("vfNextTitle")}</h2>
            <p style={{ margin: 0, color: "#244" }}>{t(ov.next)}</p>
            <p style={{ margin: "0.75rem 0 0", color: "#355", fontSize: "0.9rem" }}>
              {t("vfPayoutNote")}{can("payouts.view") && <> <Link href={`/business/${businessId}/payouts`} style={{ color: "#0f766e", fontWeight: 600 }}>{t("vfPayoutLink")}</Link></>}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
