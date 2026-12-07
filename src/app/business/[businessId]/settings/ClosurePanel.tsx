"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cancelBusinessClosure, requestBusinessClosure } from "@/lib/business/api";
import { closureReasonProblem } from "@/lib/business/settingsForm";
import type { SettingsOverview } from "@/lib/business/types";
import { badText, dangerBtn, errorKey, ghostBtn, hint, input, label, okText, row } from "./ui";

export default function ClosurePanel({ businessId, businessName, closure, onChanged }: {
  businessId: string; businessName: string; closure: SettingsOverview["closure"]; onChanged: () => void;
}) {
  const t = useTranslations("business");
  const locale = useLocale();
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(iso));
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const reasonProblem = closureReasonProblem(reason);
  const problemKey = { required: "stProblemRequired", tooLong: "stProblemTooLong", tooShort: "stProblemTooShort", badChars: "stProblemBadChars", badFormat: "stProblemBadFormat" } as const;

  async function request() {
    setBusy(true); setMsg(null);
    try {
      const r = await requestBusinessClosure(businessId, reason.trim() || null);
      const parts = [t("stCloseRequested", { date: date(r.grace_ends_at) })];
      if (r.open_bookings > 0) parts.push(t("stCloseUpcoming", { n: r.open_bookings }));
      setMsg({ text: parts.join(" "), bad: false }); setConfirming(false); setReason(""); onChanged();
    } catch (error) {
      setMsg({ text: t(errorKey(error)), bad: true }); setConfirming(false);
    } finally { setBusy(false); }
  }

  async function cancel() {
    setBusy(true); setMsg(null);
    try { await cancelBusinessClosure(businessId); setMsg({ text: t("stCloseCancelled"), bad: false }); onChanged(); }
    catch (error) { setMsg({ text: t(errorKey(error)), bad: true }); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ maxWidth: 560, display: "grid", gap: "0.9rem" }}>
      <p style={{ margin: 0, fontSize: "0.92rem" }}>{t("stCloseIntro")}</p>
      {closure ? (
        <div style={{ background: "#fdf3f2", borderRadius: 10, padding: "0.9rem" }}>
          <p style={{ margin: "0 0 0.7rem", fontSize: "0.9rem" }}>{t("stCloseOpen", { date: date(closure.grace_ends_at) })}</p>
          <button type="button" style={{ ...ghostBtn, ...(busy ? { opacity: 0.6 } : {}) }} disabled={busy} onClick={cancel}>{t("stCloseCancel")}</button>
        </div>
      ) : !confirming ? (
        <>
          <div>
            <label htmlFor="st-reason" style={label}>{t("stCloseReason")}</label>
            <textarea id="st-reason" rows={3} maxLength={600} style={{ ...input, resize: "vertical" }} value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={!!reasonProblem} />
            {reasonProblem && <p style={{ ...badText, marginTop: 4 }}>{t(problemKey[reasonProblem])}</p>}
          </div>
          <div>
            <button type="button" style={{ ...dangerBtn, ...(reasonProblem ? { opacity: 0.6 } : {}) }} disabled={!!reasonProblem} onClick={() => setConfirming(true)}>{t("stCloseRequest")}</button>
          </div>
        </>
      ) : (
        <div role="alertdialog" aria-label={t("stCloseRequest")} style={{ background: "#fdf3f2", borderRadius: 10, padding: "1rem" }}>
          <strong style={{ display: "block", marginBottom: 6 }}>{t("stCloseConfirmTitle", { business: businessName })}</strong>
          <p style={{ ...hint, marginTop: 0, marginBottom: "0.8rem" }}>{t("stCloseIntro")}</p>
          <div style={row}>
            <button type="button" style={{ ...dangerBtn, ...(busy ? { opacity: 0.6 } : {}) }} disabled={busy} onClick={request}>{t("stCloseConfirmYes")}</button>
            <button type="button" style={ghostBtn} onClick={() => setConfirming(false)}>{t("stCloseKeep")}</button>
          </div>
        </div>
      )}
      {msg && <p role="status" style={msg.bad ? badText : okText}>{msg.text}</p>}
    </div>
  );
}
