"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { getMyWorkspaces } from "@/lib/business/api";
import type { Workspace } from "@/lib/business/types";

export default function BusinessPickerClient() {
  const t = useTranslations("business");
  const router = useRouter();
  const [items, setItems] = useState<Workspace[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session) { router.replace("/auth/login?redirect=%2Fbusiness"); return; }
        const list = await getMyWorkspaces();
        if (!active) return;
        if (list.length === 1) { router.replace(`/business/${list[0].business_id}/profile`); return; }
        setItems(list);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => { active = false; };
  }, [router]);

  const wrap = { maxWidth: 560, margin: "4rem auto", padding: "0 1.5rem" } as const;
  if (failed) return <div style={wrap}><h1>{t("errorTitle")}</h1><p>{t("errorBody")}</p></div>;
  if (!items) return <div role="status" style={wrap}>{t("loading")}</div>;
  if (items.length === 0) return <div style={wrap}><h1>{t("pickerEmptyTitle")}</h1><p>{t("pickerEmptyBody")}</p><Link href="/dashboard">{t("goToDashboard")}</Link></div>;

  return (
    <div style={wrap}>
      <h1 style={{ fontSize: "1.6rem" }}>{t("pickerTitle")}</h1>
      <p style={{ color: "#555", marginBottom: "1.5rem" }}>{t("pickerBody")}</p>
      <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.75rem" }}>
        {items.map((w) => (
          <li key={w.business_id}>
            <Link href={`/business/${w.business_id}/profile`} style={{ display: "flex", justifyContent: "space-between", padding: "1rem 1.25rem", border: "1px solid #ddd", borderRadius: 10, textDecoration: "none", color: "inherit", background: "#fff" }}>
              <strong>{w.business_name}</strong>
              <span style={{ color: "#666" }}>{{ owner: t("roleOwner"), manager: t("roleManager"), staff: t("roleStaff") }[w.role]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
