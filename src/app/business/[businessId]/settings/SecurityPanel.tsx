"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { PASSWORD_RULES, passwordFailures } from "@/lib/business/settingsForm";
import { badText, ghostBtn, input, label, okText, primaryBtn, row, subhead } from "./ui";

export default function SecurityPanel() {
  const t = useTranslations("business");
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [others, setOthers] = useState<string | null>(null);

  const failures = passwordFailures(pw);
  const mismatch = pw2.length > 0 && pw !== pw2;
  const canSubmit = pw.length > 0 && failures.length === 0 && pw === pw2 && !busy;

  async function updatePassword() {
    setMsg(null);
    if (!canSubmit) return;
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setMsg({ text: t("stPasswordFailed"), bad: true });
    else { setMsg({ text: t("stPasswordUpdated"), bad: false }); setPw(""); setPw2(""); }
  }

  async function signOutOthers() {
    setOthers(null);
    const { error } = await supabase.auth.signOut({ scope: "others" });
    setOthers(error ? t("stErrUnknown") : t("stSignedOutOthers"));
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/");
  }

  return (
    <div style={{ display: "grid", gap: "1.1rem", maxWidth: 520 }}>
      <div>
        <h3 style={{ ...subhead, marginTop: 0 }}>{t("stChangePassword")}</h3>
        <div style={{ display: "grid", gap: "0.7rem" }}>
          <div>
            <label htmlFor="st-pw" style={label}>{t("stNewPassword")}</label>
            <input id="st-pw" type="password" style={input} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
          </div>
          {pw.length > 0 && (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 2, fontSize: "0.8rem" }}>
              {PASSWORD_RULES.map((r) => (
                <li key={r.key} style={{ color: r.test(pw) ? "#14633a" : "#777" }}>{r.test(pw) ? "✓" : "○"} {t(r.key)}</li>
              ))}
            </ul>
          )}
          <div>
            <label htmlFor="st-pw2" style={label}>{t("stConfirmPassword")}</label>
            <input id="st-pw2" type="password" style={input} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" aria-invalid={mismatch} />
            {mismatch && <p style={{ ...badText, marginTop: 4 }}>{t("stPasswordMismatch")}</p>}
          </div>
          <div style={row}>
            <button type="button" style={{ ...primaryBtn, ...(canSubmit ? {} : { opacity: 0.6 }) }} disabled={!canSubmit} onClick={updatePassword}>{t("stUpdatePassword")}</button>
            {msg && <p role="status" style={msg.bad ? badText : okText}>{msg.text}</p>}
          </div>
        </div>
      </div>

      <div style={{ borderTop: "1px solid #eee", paddingTop: "1rem", display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "center" }}>
        <span>
          <strong style={{ display: "block", fontSize: "0.95rem" }}>{t("stTwoFactor")}</strong>
          <span style={{ fontSize: "0.82rem", color: "#666" }}>{t("stTwoFactorHint")}</span>
        </span>
        <span aria-disabled="true" style={{ border: "1px solid #b9c9c7", borderRadius: 99, padding: "0.2rem 0.75rem", fontSize: "0.75rem", color: "#555", whiteSpace: "nowrap" }}>{t("stComingSoon")}</span>
      </div>

      <div style={{ borderTop: "1px solid #eee", paddingTop: "1rem", ...row }}>
        <button type="button" style={ghostBtn} onClick={signOutOthers}>{t("stSignOutOthers")}</button>
        <button type="button" style={ghostBtn} onClick={signOut}>{t("stSignOut")}</button>
        {others && <p role="status" style={okText}>{others}</p>}
      </div>
    </div>
  );
}
