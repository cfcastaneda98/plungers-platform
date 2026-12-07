"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { updateMyAccount } from "@/lib/business/api";
import { inviteEmailProblem, nameProblem, phoneProblem, type FieldProblem } from "@/lib/business/settingsForm";
import type { SettingsOverview } from "@/lib/business/types";
import { badText, errorKey, ghostBtn, hint, input, label, okText, primaryBtn, row } from "./ui";

const PROBLEM_KEY: Record<FieldProblem, string> = {
  required: "stProblemRequired", tooLong: "stProblemTooLong", tooShort: "stProblemTooShort", badChars: "stProblemBadChars", badFormat: "stProblemBadFormat",
};

export default function AccountPanel({ account, onSaved }: { account: SettingsOverview["account"]; onSaved: () => void }) {
  const t = useTranslations("business");
  const [name, setName] = useState(account.full_name ?? "");
  const [phone, setPhone] = useState(account.phone ?? "");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [changing, setChanging] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailMsg, setEmailMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);

  const nameP = nameProblem(name);
  const phoneP = phoneProblem(phone);
  const dirty = name.trim() !== (account.full_name ?? "") || phone.trim() !== (account.phone ?? "");

  async function save() {
    setSubmitted(true); setMsg(null);
    if (nameP || phoneP) return;
    setBusy(true);
    try {
      await updateMyAccount({ full_name: name.trim(), phone: phone.trim() || null });
      setMsg({ text: t("stSavedOk"), bad: false });
      onSaved();
    } catch (error) {
      setMsg({ text: t(errorKey(error) === "stErrUnknown" ? "stSaveFailed" : errorKey(error)), bad: true });
    } finally { setBusy(false); }
  }

  async function changeEmail() {
    setEmailMsg(null);
    const problem = inviteEmailProblem(newEmail);
    if (problem) { setEmailMsg({ text: t(PROBLEM_KEY[problem]), bad: true }); return; }
    if (newEmail.trim().toLowerCase() === (account.email ?? "").toLowerCase()) { setEmailMsg({ text: t("stEmailFailed"), bad: true }); return; }
    setEmailBusy(true);
    // Supabase sends a confirmation message; the sign-in email changes only after it is confirmed.
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    setEmailBusy(false);
    if (error) setEmailMsg({ text: t("stEmailFailed"), bad: true });
    else { setEmailMsg({ text: t("stEmailSent"), bad: false }); setNewEmail(""); setChanging(false); }
  }

  return (
    <div style={{ display: "grid", gap: "1rem", maxWidth: 520 }}>
      <div>
        <label htmlFor="st-name" style={label}>{t("stFullName")}</label>
        <input id="st-name" style={input} value={name} maxLength={160} onChange={(e) => setName(e.target.value)} aria-invalid={submitted && !!nameP} autoComplete="name" />
        {submitted && nameP && <p style={{ ...badText, marginTop: 4 }}>{t(PROBLEM_KEY[nameP])}</p>}
      </div>
      <div>
        <label htmlFor="st-phone" style={label}>{t("stPhone")}</label>
        <input id="st-phone" style={input} value={phone} maxLength={30} inputMode="tel" onChange={(e) => setPhone(e.target.value)} aria-invalid={submitted && !!phoneP} autoComplete="tel" />
        <p style={hint}>{t("stPhoneHint")}</p>
        {submitted && phoneP && <p style={{ ...badText, marginTop: 4 }}>{t(PROBLEM_KEY[phoneP])}</p>}
      </div>
      <div style={row}>
        <button type="button" style={{ ...primaryBtn, ...(busy || !dirty ? { opacity: 0.6 } : {}) }} disabled={busy || !dirty} onClick={save}>{t("stSaveChanges")}</button>
        {msg && <p role="status" style={msg.bad ? badText : okText}>{msg.text}</p>}
      </div>

      <div style={{ borderTop: "1px solid #eee", paddingTop: "1rem" }}>
        <span style={label}>{t("stEmail")}</span>
        <p style={{ margin: "0 0 0.5rem", fontSize: "0.95rem" }}>{account.email ?? "-"}</p>
        {!changing ? (
          <button type="button" style={ghostBtn} onClick={() => { setChanging(true); setEmailMsg(null); }}>{t("stChangeEmail")}</button>
        ) : (
          <div style={{ display: "grid", gap: "0.6rem" }}>
            <div>
              <label htmlFor="st-newemail" style={label}>{t("stNewEmail")}</label>
              <input id="st-newemail" type="email" style={input} value={newEmail} maxLength={254} onChange={(e) => setNewEmail(e.target.value)} autoComplete="email" />
              <p style={hint}>{t("stEmailHelp")}</p>
            </div>
            <div style={row}>
              <button type="button" style={{ ...primaryBtn, ...(emailBusy ? { opacity: 0.6 } : {}) }} disabled={emailBusy} onClick={changeEmail}>{t("stChangeEmail")}</button>
              <button type="button" style={ghostBtn} onClick={() => { setChanging(false); setNewEmail(""); }}>{t("stMemberKeep")}</button>
            </div>
          </div>
        )}
        {emailMsg && <p role="status" style={{ ...(emailMsg.bad ? badText : okText), marginTop: 8 }}>{emailMsg.text}</p>}
      </div>
    </div>
  );
}
