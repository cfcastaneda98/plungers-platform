"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { acceptInvitation, previewInvitation } from "@/lib/business/api";
import { classifyInviteError, forgetInvite, isValidToken, recallInvite, rememberInvite, sha256Hex } from "@/lib/business/settingsForm";
import type { InvitationPreview } from "@/lib/business/types";

type View =
  | { k: "checking" } | { k: "missing" } | { k: "signedOut" }
  | { k: "ready"; preview: InvitationPreview } | { k: "accepted"; businessId: string; name: string }
  | { k: "problem"; key: "invWrongEmail" | "invConfirmEmail" | "invAlready" | "invInvalid" | "invUnknown" };

// Browsers can refuse storage (private mode, policy). A stand-in keeps the page working for this visit.
const memory = new Map<string, string>();
const store = (() => {
  try { return window.localStorage; } catch { return { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v), removeItem: (k: string) => void memory.delete(k) }; }
});
const asErr = (e: unknown) => (e && typeof e === "object" ? (e as { code?: string; message?: string }) : {});

const wrap = { maxWidth: 520, margin: "4rem auto", padding: "0 1.25rem" } as const;
const btn = { display: "inline-block", background: "#0f766e", color: "#fff", border: 0, borderRadius: 99, padding: "0.7rem 1.5rem", fontWeight: 600, cursor: "pointer", textDecoration: "none" } as const;
const ghost = { ...btn, background: "#fff", color: "#0f3d3e", border: "1px solid #b9c9c7" } as const;

export default function InviteClient() {
  const t = useTranslations("business");
  const [view, setView] = useState<View>({ k: "checking" });
  const [busy, setBusy] = useState(false);
  const [hash, setHash] = useState<string | null>(null);

  const load = useCallback(async () => {
    // 1. Take the token from the address (then remove it from the address bar) or from storage.
    const fragment = window.location.hash.replace(/^#/, "");
    if (fragment) {
      if (isValidToken(fragment)) rememberInvite(fragment, store());
      window.history.replaceState(null, "", window.location.pathname);
    }
    const token = recallInvite(store());
    if (!token || !isValidToken(token)) { setView({ k: "missing" }); return; }
    const h = await sha256Hex(token);
    setHash(h);

    // 2. Without a session we can only ask the person to sign in or register.
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setView({ k: "signedOut" }); return; }

    try {
      const preview = await previewInvitation(h);
      setView({ k: "ready", preview });
    } catch (error) {
      const kind = classifyInviteError(asErr(error));
      if (kind === "unauthenticated") setView({ k: "signedOut" });
      else setView({ k: "problem", key: kind === "wrongEmail" ? "invWrongEmail" : kind === "confirmEmail" ? "invConfirmEmail" : kind === "alreadyMember" ? "invAlready" : kind === "invalid" ? "invInvalid" : "invUnknown" });
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (active) void load(); });
    return () => { active = false; };
  }, [load]);

  async function accept() {
    if (!hash || view.k !== "ready") return;
    setBusy(true);
    try {
      const businessId = await acceptInvitation(hash);
      forgetInvite(store());
      setView({ k: "accepted", businessId, name: view.preview.business_name });
    } catch (error) {
      const kind = classifyInviteError(asErr(error));
      setView({ k: "problem", key: kind === "wrongEmail" ? "invWrongEmail" : kind === "confirmEmail" ? "invConfirmEmail" : kind === "alreadyMember" ? "invAlready" : kind === "invalid" ? "invInvalid" : "invUnknown" });
      if (kind === "alreadyMember" || kind === "invalid") forgetInvite(store());
    } finally { setBusy(false); }
  }

  const roleName = (r: string) => t(r === "manager" ? "roleManager" : "roleStaff");

  return (
    <main style={wrap}>
      <h1 style={{ fontSize: "1.6rem", marginBottom: "1rem" }}>{t("invTitle")}</h1>
      {view.k === "checking" && <p role="status"><Loader2 size={18} aria-hidden /> {t("invChecking")}</p>}
      {view.k === "missing" && <p role="alert">{t("invMissing")}</p>}
      {view.k === "signedOut" && (
        <>
          <p>{t("invNeedAccount")}</p>
          <p style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <Link href="/auth/login?redirect=/invite" style={btn}>{t("invSignIn")}</Link>
            <Link href="/auth/register" style={ghost}>{t("invRegister")}</Link>
          </p>
        </>
      )}
      {view.k === "ready" && (
        <>
          <p>{t("invPreview", { business: view.preview.business_name, role: roleName(view.preview.role) })}</p>
          <button type="button" style={{ ...btn, opacity: busy ? 0.6 : 1 }} disabled={busy} onClick={accept}>{t("invAccept")}</button>
        </>
      )}
      {view.k === "accepted" && (
        <>
          <p role="status">{t("invAccepted", { business: view.name })}</p>
          <Link href={`/business/${view.businessId}`} style={btn}>{t("invOpenDashboard")}</Link>
        </>
      )}
      {view.k === "problem" && <p role="alert">{t(view.key)}</p>}
    </main>
  );
}
