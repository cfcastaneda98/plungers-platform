"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { LayoutDashboard, Building2, Compass, CalendarCheck, BarChart3, Wallet, ShieldCheck, Settings } from "lucide-react";
import { useWorkspace } from "./WorkspaceProvider";

// "built" pages are real links; the rest are shown as "Soon" until they are reviewed and shipped one at a time.
const NAV = [
  { slug: "", key: "navOverview", icon: LayoutDashboard, built: true, perm: null },
  { slug: "profile", key: "navProfile", icon: Building2, built: true, perm: null },
  { slug: "experiences", key: "navExperiences", icon: Compass, built: true, perm: "experience.view" },
  { slug: "bookings", key: "navBookings", icon: CalendarCheck, built: true, perm: "booking.view" },
  { slug: "analytics", key: "navAnalytics", icon: BarChart3, built: true, perm: "analytics.view" },
  { slug: "payouts", key: "navPayouts", icon: Wallet, built: true, perm: "payouts.view" },
  { slug: "verification", key: "navVerification", icon: ShieldCheck, built: true, perm: "verification.view" },
  { slug: "settings", key: "navSettings", icon: Settings, built: true, perm: null },
] as const;

export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const t = useTranslations("business");
  const pathname = usePathname();
  const { workspace, can } = useWorkspace();
  const base = `/business/${workspace.business_id}`;

  // The site header is fixed to the top, so push the workspace down by its real height.
  const [headerH, setHeaderH] = useState(128);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>("[data-site-header]");
    if (!header) return;
    const measure = () => setHeaderH(Math.max(Math.round(header.getBoundingClientRect().height), 80));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(header);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  const roleLabel = { owner: t("roleOwner"), manager: t("roleManager"), staff: t("roleStaff") }[workspace.role];

  return (
    <div className="ws" style={{ paddingTop: headerH, minHeight: "100vh", boxSizing: "border-box" }}>
      <aside className="ws-side">
        <div className="ws-brand">
          <span className="ws-eyebrow">{t("workspace")}</span>
          <strong>{workspace.business_name}</strong>
          <span className="ws-role">{roleLabel}</span>
        </div>
        <nav aria-label={t("workspace")}>
          {NAV.filter((n) => !n.perm || can(n.perm)).map((n) => {
            const Icon = n.icon;
            const href = n.slug ? `${base}/${n.slug}` : base;
            const active = n.slug ? pathname.startsWith(href) : pathname === base;
            return n.built ? (
              <Link key={n.key} href={href} aria-current={active ? "page" : undefined} className={`ws-item${active ? " on" : ""}`}>
                <Icon size={18} aria-hidden /> {t(n.key)}
              </Link>
            ) : (
              <span key={n.key} className="ws-item off" aria-disabled="true">
                <Icon size={18} aria-hidden /> {t(n.key)} <em>{t("soon")}</em>
              </span>
            );
          })}
        </nav>
        <Link href="/dashboard" className="ws-back">← {t("travelerAccount")}</Link>
        <Link href="/" className="ws-back">← {t("signOutBack")}</Link>
      </aside>
      <main className="ws-main">{children}</main>
      <style>{`
        .ws{display:flex;background:#f6f4ef}
        .ws-side{width:250px;flex-shrink:0;background:#0f3d3e;color:#e8f1f0;padding:1.5rem 1rem;display:flex;flex-direction:column;gap:1rem}
        .ws-brand{display:flex;flex-direction:column;gap:.15rem;padding:0 .5rem 1rem;border-bottom:1px solid rgba(255,255,255,.15)}
        .ws-eyebrow{font-size:.7rem;letter-spacing:.1em;text-transform:uppercase;opacity:.7}
        .ws-role{font-size:.8rem;opacity:.75}
        .ws nav{display:flex;flex-direction:column;gap:.15rem}
        .ws-item{display:flex;align-items:center;gap:.65rem;padding:.65rem .75rem;border-radius:8px;color:inherit;text-decoration:none;font-size:.95rem}
        .ws-item.on{background:rgba(255,255,255,.16);font-weight:600}
        a.ws-item:hover{background:rgba(255,255,255,.1)}
        .ws-item.off{opacity:.5;cursor:default}
        .ws-item em{margin-left:auto;font-size:.65rem;font-style:normal;border:1px solid rgba(255,255,255,.4);border-radius:99px;padding:.05rem .45rem}
        .ws-back+.ws-back{margin-top:.6rem}.ws-back{margin-top:auto;color:inherit;opacity:.8;font-size:.85rem;text-decoration:none;padding:0 .5rem}
        .ws-main{flex:1;min-width:0;padding:2rem}
        @media (max-width:820px){.ws{flex-direction:column}.ws-side{width:auto;padding:1rem}.ws nav{flex-direction:row;overflow-x:auto}.ws-item{white-space:nowrap}.ws-back{display:none}.ws-main{padding:1.25rem 1rem}}
      `}</style>
    </div>
  );
}
