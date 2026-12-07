"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { setNotificationPreference } from "@/lib/business/api";
import { NOTIFICATION_KEYS } from "@/lib/business/settingsForm";
import type { NotificationKey, SettingsOverview } from "@/lib/business/types";
import { badText, errorKey, hint } from "./ui";

const LABELS: Record<NotificationKey, [string, string]> = {
  new_bookings: ["stNotifNew", "stNotifNewHint"],
  booking_changes: ["stNotifChanges", "stNotifChangesHint"],
  account_alerts: ["stNotifAccount", "stNotifAccountHint"],
  product_updates: ["stNotifProduct", "stNotifProductHint"],
};

export default function NotificationsPanel({ businessId, values }: { businessId: string; values: SettingsOverview["notifications"] }) {
  const t = useTranslations("business");
  const [state, setState] = useState(values);
  const [pending, setPending] = useState<NotificationKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(key: NotificationKey) {
    if (pending) return;
    const next = !state[key];
    setError(null); setPending(key); setState((s) => ({ ...s, [key]: next }));
    try {
      await setNotificationPreference(businessId, key, next);
    } catch (e) {
      setState((s) => ({ ...s, [key]: !next })); // put it back: the save did not happen
      setError(t(errorKey(e)));
    } finally { setPending(null); }
  }

  return (
    <div style={{ maxWidth: 560 }}>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "0.9rem" }}>
        {NOTIFICATION_KEYS.map((key) => {
          const [title, desc] = LABELS[key];
          const on = state[key];
          return (
            <li key={key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
              <span>
                <strong id={`n-${key}`} style={{ display: "block", fontSize: "0.95rem" }}>{t(title)}</strong>
                <span style={{ fontSize: "0.82rem", color: "#666" }}>{t(desc)}</span>
              </span>
              <button type="button" role="switch" aria-checked={on} aria-labelledby={`n-${key}`} disabled={pending !== null} onClick={() => toggle(key)}
                style={{ flexShrink: 0, width: 46, height: 26, borderRadius: 99, border: 0, padding: 3, cursor: pending ? "wait" : "pointer", background: on ? "#0f766e" : "#c9d1d0", display: "flex", justifyContent: on ? "flex-end" : "flex-start" }}>
                <span style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", display: "block" }} />
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" style={{ ...badText, marginTop: 10 }}>{error}</p>}
      <p style={{ ...hint, marginTop: "1rem" }}>{t("stNotifNote")}</p>
    </div>
  );
}
