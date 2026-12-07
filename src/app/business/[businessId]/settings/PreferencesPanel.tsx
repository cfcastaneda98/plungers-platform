"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { setBusinessTimezone, updateMyPreferences } from "@/lib/business/api";
import { BOOKING_TABS, timezoneOptions } from "@/lib/business/settingsForm";
import type { AppLanguage, BookingsTabPreference, SettingsOverview } from "@/lib/business/types";
import { badText, errorKey, hint, input, label, okText, subhead } from "./ui";

const TAB_KEY: Record<BookingsTabPreference, string> = { all: "bkTabAll", upcoming: "bkTabUpcoming", pending: "bkTabPending", completed: "bkTabCompleted", cancelled: "bkTabCancelled" };

// Same mechanism as the site language switcher: the language lives in a cookie the server reads.
const setLocaleCookie = (code: string) => { document.cookie = `locale=${code}; path=/; max-age=${60 * 60 * 24 * 365}`; };

export default function PreferencesPanel({ businessId, overview, canSetTimezone, onChanged }: {
  businessId: string; overview: SettingsOverview; canSetTimezone: boolean; onChanged: () => void;
}) {
  const t = useTranslations("business");
  const router = useRouter();
  const current = useLocale();
  const [language, setLanguage] = useState<AppLanguage | "">(overview.preferences.language ?? "");
  const [tab, setTab] = useState<BookingsTabPreference>(overview.preferences.bookings_default_tab);
  const [zone, setZone] = useState(overview.business_timezone);
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);

  async function run(fn: () => Promise<void>, revert: () => void) {
    setMsg(null);
    try { await fn(); setMsg({ text: t("stPrefSaved"), bad: false }); onChanged(); }
    catch (error) { revert(); setMsg({ text: t(errorKey(error)), bad: true }); }
  }

  const changeLanguage = (value: AppLanguage | "") => {
    const before = language; setLanguage(value);
    return run(async () => {
      await updateMyPreferences({ language: value === "" ? null : value });
      if (value !== "" && value !== current) { setLocaleCookie(value); router.refresh(); }
    }, () => setLanguage(before));
  };
  const changeTab = (value: BookingsTabPreference) => {
    const before = tab; setTab(value);
    return run(async () => { await updateMyPreferences({ bookings_default_tab: value }); }, () => setTab(before));
  };
  const changeZone = (value: string) => {
    const before = zone; setZone(value);
    return run(async () => { await setBusinessTimezone(businessId, value); }, () => setZone(before));
  };

  return (
    <div style={{ display: "grid", gap: "1.1rem", maxWidth: 520 }}>
      <div>
        <label htmlFor="st-lang" style={label}>{t("stLanguage")}</label>
        <select id="st-lang" style={input} value={language} onChange={(e) => changeLanguage(e.target.value as AppLanguage | "")}>
          <option value="">{t("stLanguageNone")}</option>
          <option value="en">{t("stLanguageEn")}</option>
          <option value="es-mx">{t("stLanguageEs")}</option>
        </select>
      </div>
      <div>
        <label htmlFor="st-zone" style={label}>{t("stTimezone")}</label>
        {canSetTimezone ? (
          <select id="st-zone" style={input} value={zone} onChange={(e) => changeZone(e.target.value)}>
            {timezoneOptions(overview.business_timezone).map((z) => <option key={z} value={z}>{z}</option>)}
          </select>
        ) : (
          <p style={{ margin: 0 }}><strong>{zone}</strong></p>
        )}
        <p style={hint}>{t("stTimezoneHint")}{!canSetTimezone && ` ${t("stTimezoneOwnerOnly")}`}</p>
      </div>
      <div>
        <h3 style={{ ...subhead, marginTop: 0 }}>{t("stDisplayTitle")}</h3>
        <label htmlFor="st-tab" style={label}>{t("stDefaultTab")}</label>
        <select id="st-tab" style={input} value={tab} onChange={(e) => changeTab(e.target.value as BookingsTabPreference)}>
          {BOOKING_TABS.map((b) => <option key={b} value={b}>{t(TAB_KEY[b])}</option>)}
        </select>
      </div>
      {msg && <p role="status" style={msg.bad ? badText : okText}>{msg.text}</p>}
    </div>
  );
}
