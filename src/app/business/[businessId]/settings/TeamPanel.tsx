"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Loader2 } from "lucide-react";
import { createBusinessInvitation, getBusinessTeam, removeMember, revokeBusinessInvitation, setMemberRole } from "@/lib/business/api";
import { INVITABLE_ROLES, inviteEmailProblem, inviteLink } from "@/lib/business/settingsForm";
import { WorkspaceApiError, type InvitableRole, type TeamData } from "@/lib/business/types";
import { badText, dangerBtn, errorKey, ghostBtn, hint, input, label, okText, primaryBtn, row, subhead } from "./ui";

const ROLE_LABEL = { owner: "roleOwner", manager: "roleManager", staff: "roleStaff" } as const;

export default function TeamPanel({ businessId }: { businessId: string }) {
  const t = useTranslations("business");
  const locale = useLocale();
  const date = (iso: string) => new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(iso));

  const [team, setTeam] = useState<TeamData | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitableRole>("manager");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [created, setCreated] = useState<{ link: string; email: string; expires: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let active = true;
    getBusinessTeam(businessId).then((d) => { if (active) { setTeam(d); setFailed(false); } }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [businessId, version]);

  function describe(error: unknown): string {
    if (error instanceof WorkspaceApiError && error.code === "rule") {
      const m = error.message.toLowerCase();
      if (m.includes("already on the team")) return t("stInviteAlready");
      if (m.includes("too many")) return t("stInviteTooMany");
    }
    return t(errorKey(error));
  }

  async function invite() {
    setMsg(null); setCreated(null); setCopied(false);
    if (inviteEmailProblem(email)) { setMsg({ text: t("stProblemBadFormat"), bad: true }); return; }
    setBusy(true);
    try {
      const r = await createBusinessInvitation(businessId, email.trim(), role);
      setCreated({ link: inviteLink(window.location.origin, r.token), email: email.trim().toLowerCase(), expires: r.expires_at });
      setEmail(""); reload();
    } catch (error) {
      setMsg({ text: describe(error), bad: true });
    } finally { setBusy(false); }
  }

  async function copy() {
    if (!created) return;
    try { await navigator.clipboard.writeText(created.link); setCopied(true); } catch { /* the link is also shown in the box to copy by hand */ }
  }

  async function act(fn: () => Promise<void>) {
    setMsg(null);
    try { await fn(); reload(); } catch (error) { setMsg({ text: describe(error), bad: true }); }
  }

  if (failed) return <p style={badText}>{t("stLoadFailed")}</p>;
  if (!team) return <p role="status" style={{ color: "#555" }}><Loader2 size={16} className="spin" aria-hidden /> {t("loading")}</p>;
  const manage = team.can_manage;

  return (
    <div style={{ maxWidth: 640 }}>
      {!manage && <p style={{ ...hint, marginTop: 0 }}>{t("stTeamViewOnly")}</p>}
      <h3 style={{ ...subhead, marginTop: 0 }}>{t("stTeamMembers")}</h3>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.6rem" }}>
        {team.members.map((m) => (
          <li key={m.member_id} style={{ border: "1px solid #e6e2d8", borderRadius: 10, padding: "0.7rem 0.9rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap", alignItems: "center" }}>
              <span>
                <strong>{m.full_name || m.email || "-"}</strong>{m.is_you && <em style={{ marginLeft: 8, fontSize: "0.75rem", color: "#0f766e", fontStyle: "normal" }}>{t("stMemberYou")}</em>}
                <span style={{ display: "block", fontSize: "0.82rem", color: "#666" }}>{m.email} · {t("stMemberSince", { date: date(m.joined_at) })}</span>
              </span>
              {manage && m.role !== "owner" ? (
                <span style={row}>
                  <select aria-label={t("stInviteRole")} value={m.role} style={{ ...input, width: "auto", padding: "0.4rem 0.6rem" }}
                    onChange={(e) => act(() => setMemberRole(m.member_id, e.target.value as InvitableRole))}>
                    {INVITABLE_ROLES.map((r) => <option key={r} value={r}>{t(ROLE_LABEL[r])}</option>)}
                  </select>
                  <button type="button" style={ghostBtn} onClick={() => setRemoving(m.member_id)}>{t("stMemberRemove")}</button>
                </span>
              ) : (
                <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>{t(ROLE_LABEL[m.role])}</span>
              )}
            </div>
            {removing === m.member_id && (
              <div role="alertdialog" aria-label={t("stMemberRemove")} style={{ marginTop: 10, background: "#fdf3f2", borderRadius: 8, padding: "0.75rem" }}>
                <p style={{ margin: "0 0 0.6rem", fontSize: "0.9rem" }}>{t("stMemberRemoveConfirm", { name: m.full_name || m.email || "" })}</p>
                <div style={row}>
                  <button type="button" style={dangerBtn} onClick={() => { setRemoving(null); act(() => removeMember(m.member_id)); }}>{t("stMemberRemoveYes")}</button>
                  <button type="button" style={ghostBtn} onClick={() => setRemoving(null)}>{t("stMemberKeep")}</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      {manage && (
        <>
          <h3 style={subhead}>{t("stTeamInvites")}</h3>
          {team.invitations.length === 0 ? <p style={{ ...hint, marginTop: 0 }}>{t("stTeamEmpty")}</p> : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.5rem" }}>
              {team.invitations.map((i) => (
                <li key={i.invitation_id} style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap", alignItems: "center", border: "1px solid #e6e2d8", borderRadius: 10, padding: "0.6rem 0.9rem" }}>
                  <span>{i.email} · <strong>{t(ROLE_LABEL[i.role])}</strong><span style={{ display: "block", fontSize: "0.8rem", color: "#666" }}>{t("stInviteExpires", { date: date(i.expires_at) })}</span></span>
                  <button type="button" style={ghostBtn} onClick={() => act(() => revokeBusinessInvitation(i.invitation_id))}>{t("stInviteRevoke")}</button>
                </li>
              ))}
            </ul>
          )}

          <h3 style={subhead}>{t("stInviteTitle")}</h3>
          <div style={{ display: "grid", gap: "0.7rem" }}>
            <div>
              <label htmlFor="st-inv-email" style={label}>{t("stInviteEmail")}</label>
              <input id="st-inv-email" type="email" style={input} value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            </div>
            <div>
              <label htmlFor="st-inv-role" style={label}>{t("stInviteRole")}</label>
              <select id="st-inv-role" style={input} value={role} onChange={(e) => setRole(e.target.value as InvitableRole)}>
                {INVITABLE_ROLES.map((r) => <option key={r} value={r}>{t(ROLE_LABEL[r])}</option>)}
              </select>
              <p style={hint}>{t(role === "manager" ? "stRoleManagerHint" : "stRoleStaffHint")}</p>
            </div>
            <div style={row}>
              <button type="button" style={{ ...primaryBtn, ...(busy ? { opacity: 0.6 } : {}) }} disabled={busy} onClick={invite}>{t("stInviteCreate")}</button>
              {msg && <p role="status" style={msg.bad ? badText : okText}>{msg.text}</p>}
            </div>
            <p style={hint}>{t("stInviteReplaces")}</p>
          </div>

          {created && (
            <div role="status" style={{ marginTop: "1rem", background: "#eef8f6", border: "1px solid #b7ded9", borderRadius: 10, padding: "0.9rem" }}>
              <strong style={{ display: "block", marginBottom: 6 }}>{t("stInviteReady")}</strong>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input readOnly aria-label={t("stInviteReady")} style={{ ...input, fontFamily: "monospace", fontSize: "0.8rem" }} value={created.link} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" style={ghostBtn} onClick={copy}>{copied ? <><Check size={14} aria-hidden /> {t("stInviteCopied")}</> : <><Copy size={14} aria-hidden /> {t("stInviteCopy")}</>}</button>
              </div>
              <p style={hint}>{t("stInviteOnce", { email: created.email, date: date(created.expires) })}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
