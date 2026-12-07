"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, ChevronDown, ChevronRight, KeyRound, Loader2, SlidersHorizontal, TriangleAlert, User, Users } from "lucide-react";
import { getSettingsOverview } from "@/lib/business/api";
import type { SettingsOverview } from "@/lib/business/types";
import { useWorkspace } from "@/components/business/WorkspaceProvider";
import AccountPanel from "./AccountPanel";
import NotificationsPanel from "./NotificationsPanel";
import SecurityPanel from "./SecurityPanel";
import TeamPanel from "./TeamPanel";
import PreferencesPanel from "./PreferencesPanel";
import ClosurePanel from "./ClosurePanel";
import { badText, ghostBtn } from "./ui";

type CardId = "account" | "notifications" | "security" | "team" | "preferences" | "closure";

export default function SettingsClient() {
  const t = useTranslations("business");
  const { businessId } = useParams<{ businessId: string }>();
  const { workspace, can } = useWorkspace();
  const [data, setData] = useState<SettingsOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<CardId | null>(null);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let active = true;
    getSettingsOverview(businessId).then((d) => { if (active) { setData(d); setFailed(false); } }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [businessId, version]);

  const isOwner = workspace.role === "owner";
  // Owners and managers see the Team card (the database only lets owners change it). Staff do not see it.
  const cards: { id: CardId; icon: ReactNode; title: string; desc: string; show: boolean }[] = [
    { id: "account", icon: <User size={20} aria-hidden />, title: t("stAccountTitle"), desc: t("stAccountDesc"), show: true },
    { id: "notifications", icon: <Bell size={20} aria-hidden />, title: t("stNotifTitle"), desc: t("stNotifDesc"), show: true },
    { id: "security", icon: <KeyRound size={20} aria-hidden />, title: t("stSecurityTitle"), desc: t("stSecurityDesc"), show: true },
    { id: "team", icon: <Users size={20} aria-hidden />, title: t("stTeamTitle"), desc: t("stTeamDesc"), show: can("team.view") },
    { id: "preferences", icon: <SlidersHorizontal size={20} aria-hidden />, title: t("stPrefTitle"), desc: t("stPrefDesc"), show: true },
    { id: "closure", icon: <TriangleAlert size={20} aria-hidden />, title: t("stCloseTitle"), desc: t("stCloseDesc"), show: isOwner },
  ];

  function body(id: CardId, d: SettingsOverview): ReactNode {
    switch (id) {
      case "account": return <AccountPanel account={d.account} onSaved={reload} />;
      case "notifications": return <NotificationsPanel businessId={businessId} values={d.notifications} />;
      case "security": return <SecurityPanel />;
      case "team": return <TeamPanel businessId={businessId} />;
      case "preferences": return <PreferencesPanel businessId={businessId} overview={d} canSetTimezone={can("settings.manage")} onChanged={reload} />;
      case "closure": return <ClosurePanel businessId={businessId} businessName={workspace.business_name} closure={d.closure} onChanged={reload} />;
    }
  }

  return (
    <div style={{ maxWidth: 820 }}>
      <h1 style={{ margin: "0 0 0.25rem", fontSize: "1.6rem" }}>{t("stTitle")}</h1>
      <p style={{ margin: "0 0 1.25rem", color: "#555" }}>{t("stSubtitle")}</p>

      {failed && (
        <div role="alert" style={{ ...badText, marginBottom: "1rem" }}>
          {t("stLoadFailed")} <button type="button" style={ghostBtn} onClick={reload}>{t("retry")}</button>
        </div>
      )}
      {!data && !failed && <p role="status"><Loader2 size={18} className="spin" aria-hidden /> {t("loading")}</p>}

      {data && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.75rem" }}>
          {cards.filter((c) => c.show).map((c) => {
            const isOpen = open === c.id;
            const danger = c.id === "closure";
            return (
              <li key={c.id} style={{ border: `1px solid ${danger ? "#e8c4c0" : "#e6e2d8"}`, borderRadius: 12, background: "#fff", marginTop: danger ? "0.75rem" : 0 }}>
                <button type="button" aria-expanded={isOpen} aria-controls={`st-panel-${c.id}`} onClick={() => setOpen(isOpen ? null : c.id)}
                  style={{ all: "unset", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: "0.9rem", padding: "1rem 1.1rem", cursor: "pointer", color: danger ? "#a3261c" : "inherit" }}>
                  {c.icon}
                  <span style={{ flex: 1 }}>
                    <strong style={{ display: "block", fontSize: "1rem" }}>{c.title}</strong>
                    <span style={{ fontSize: "0.85rem", color: "#666" }}>{c.desc}</span>
                  </span>
                  {isOpen ? <ChevronDown size={18} aria-hidden /> : <ChevronRight size={18} aria-hidden />}
                </button>
                {isOpen && <div id={`st-panel-${c.id}`} style={{ padding: "0.25rem 1.1rem 1.25rem", borderTop: "1px solid #f0ede6", paddingTop: "1rem" }}>{body(c.id, data)}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
