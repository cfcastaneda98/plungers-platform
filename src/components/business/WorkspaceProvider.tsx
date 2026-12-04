"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getWorkspaceContext } from "@/lib/business/api";
import type { WorkspaceContext } from "@/lib/business/types";

interface Value {
  workspace: WorkspaceContext;
  can: (permission: string) => boolean;
  reload: () => void;
}

const Ctx = createContext<Value | null>(null);

export function useWorkspace(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return v;
}

type State = { kind: "loading" } | { kind: "no-access" } | { kind: "error" } | { kind: "ready"; workspace: WorkspaceContext };

export default function WorkspaceProvider({ businessId, children }: { businessId: string; children: ReactNode }) {
  const t = useTranslations("business");
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => { setState({ kind: "loading" }); setVersion((v) => v + 1); }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        if (!data.session) {
          router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
          return;
        }
        const ctx = await getWorkspaceContext(businessId);
        if (!active) return;
        setState(ctx ? { kind: "ready", workspace: ctx } : { kind: "no-access" });
      } catch (error) {
        if (!active) return;
        if ((error as { code?: string }).code === "unauthenticated") {
          router.replace(`/auth/login?redirect=${encodeURIComponent(pathname)}`);
        } else {
          setState({ kind: "error" });
        }
      }
    })();
    return () => { active = false; };
  }, [businessId, pathname, router, version]);

  const value = useMemo<Value | null>(() => {
    if (state.kind !== "ready") return null;
    const perms = new Set(state.workspace.permissions);
    return { workspace: state.workspace, can: (p) => perms.has(p), reload };
  }, [state, reload]);

  if (state.kind === "ready" && value) return <Ctx.Provider value={value}>{children}</Ctx.Provider>;

  const box = { maxWidth: 480, margin: "6rem auto", padding: "0 1.5rem", textAlign: "center" as const };
  if (state.kind === "loading") {
    return (
      <div role="status" style={{ ...box, color: "#555" }}>
        <Loader2 size={28} className="spin" aria-hidden /> <p>{t("loading")}</p>
        <style>{`.spin{animation:wsspin 1s linear infinite}@keyframes wsspin{to{transform:rotate(360deg)}}`}</style>
      </div>
    );
  }
  const noAccess = state.kind === "no-access";
  return (
    <div style={box}>
      <h1 style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>{t(noAccess ? "noAccessTitle" : "errorTitle")}</h1>
      <p style={{ color: "#555", marginBottom: "1.5rem" }}>{t(noAccess ? "noAccessBody" : "errorBody")}</p>
      {noAccess ? (
        <Link href="/dashboard" style={{ color: "#0f4c4c", fontWeight: 600 }}>{t("goToDashboard")}</Link>
      ) : (
        <button onClick={reload} style={{ padding: "0.7rem 1.4rem", borderRadius: 8, border: "none", background: "#0f4c4c", color: "#fff", cursor: "pointer" }}>{t("retry")}</button>
      )}
    </div>
  );
}
