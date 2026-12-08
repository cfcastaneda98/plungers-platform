"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { Menu, X, User, LogOut, Heart, Briefcase } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { getMyWorkspaces } from "@/lib/business/api";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { useTranslations, useLocale } from "next-intl";

export default function Navbar() {
  const [pageScrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [buttonHovered, setButtonHovered] = useState(false);
  // True only when the signed-in person is an active member (owner / manager / staff) of at least one business.
  // Stored as the user id the answer belongs to, so a different / signed-out user never inherits it.
  const [businessFor, setBusinessFor] = useState<string | null>(null);
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();

  // Inside the business workspace there is no dark hero behind the header, so it
  // always uses the solid white style (the same look the other pages get after scrolling).
  const scrolled = pageScrolled || pathname.startsWith("/business");

  // On the homepage the hero shows its own large centered logo, so the white
  // navbar logo is hidden while at the top of the page. As soon as the page is
  // scrolled (or the mobile menu opens) the normal dark logo fades back in.
  const hideLogo = pathname === "/" && !scrolled && !menuOpen;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null)
      }
    )
    return () => subscription.unsubscribe()
  }, [])

  // Show the "Business Dashboard" link only to people who actually belong to a business.
  // This is a convenience only: the workspace itself re-checks membership on the server.
  const userId = user?.id ?? null;
  const hasBusiness = userId !== null && businessFor === userId;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    getMyWorkspaces()
      .then((list) => { if (active) setBusinessFor(list.length > 0 ? userId : null); })
      .catch(() => { if (active) setBusinessFor(null); });
    return () => { active = false; };
  }, [userId]);

  async function handleSignOut() {
    await supabase.auth.signOut()
    setUser(null)
    setBusinessFor(null)
  }

  return (
    <header
      data-site-header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? "bg-white shadow-sm" : menuOpen ? "bg-white shadow-sm lg:bg-transparent lg:shadow-none" : "bg-transparent"
      }`}
    >
      <div className="max-w-[1400px] mx-auto px-6 sm:px-10 lg:px-12 xl:px-16">
        <div className="flex items-center justify-between py-5">

          {/* Logo — left aligned, larger */}
          <Link
            href="/"
            className={`flex items-center shrink-0 ${hideLogo ? "pointer-events-none" : ""}`}
            aria-hidden={hideLogo}
            tabIndex={hideLogo ? -1 : 0}
          >
            <img
              src={scrolled || menuOpen
                ? "/images/plungers-logo-dark.svg"
                : "/images/plungers-logo.svg"
              }
              alt="Plungers"
              className={`h-32 w-auto transition-all duration-300 ${hideLogo ? "opacity-0" : "opacity-100"}`}
            />
          </Link>

          {/* Right side — nav links + actions */}
          <div className="hidden lg:flex items-center gap-8">

            {/* Nav Links */}
            <nav className="flex items-center gap-8">
              {[
                { label: t("experiences"), href: "/experiences" },
                { label: t("howItWorks"), href: "/#how-it-works" },
                { label: t("becomeHost"), href: "/apply" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium tracking-wide transition-colors duration-300 hover:opacity-70 ${
                    scrolled ? "text-[#062626]" : "text-white"
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Language Switcher */}
            <LanguageSwitcher scrolled={scrolled} currentLocale={locale} />

            {/* Divider */}
            <div className={`w-px h-5 ${scrolled ? "bg-[#062626]/20" : "bg-white/30"}`} />
            {/* Auth Actions */}
                  {user ? (
                    <div className="flex items-center gap-6">
                      <Link
                        href="/dashboard?tab=saved"
                        className={`flex items-center gap-2 text-sm font-medium transition-colors duration-300 hover:opacity-70 ${
                          scrolled ? "text-[#062626]" : "text-white"
                        }`}
                      >
                        <Heart size={15} />
                        {t("saved")}
                      </Link>
                      {hasBusiness && (
                        <Link
                          href="/business"
                          className={`flex items-center gap-2 text-sm font-semibold transition-colors duration-300 hover:opacity-70 ${
                            scrolled ? "text-[#006f6b]" : "text-white"
                          }`}
                        >
                          <Briefcase size={15} />
                          {t("businessDashboard")}
                        </Link>
                      )}
                      <Link
                        href="/dashboard"
                        className={`flex items-center gap-2 text-sm font-medium transition-colors duration-300 hover:opacity-70 ${
                          scrolled ? "text-[#062626]" : "text-white"
                        }`}
                      >
                        <User size={15} />
                        {t("myAccount")}
                      </Link>
                      <button
                        onClick={handleSignOut}
                        className={`flex items-center gap-2 text-sm font-medium transition-colors duration-300 hover:opacity-70 ${
                          scrolled ? "text-[#062626]" : "text-white"
                        }`}
                      >
                        <LogOut size={15} />
                        {t("signOut")}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-6">
                      <Link
                        href="/auth/login"
                        onMouseEnter={() => setButtonHovered(true)}
                        onMouseLeave={() => setButtonHovered(false)}
                        style={{
                          paddingLeft: "2.25rem",
                          paddingRight: "2.25rem",
                          paddingTop: "0.875rem",
                          paddingBottom: "0.875rem",
                          borderRadius: "9999px",
                          fontSize: "0.875rem",
                          fontWeight: "600",
                          transition: "all 0.2s",
                          backgroundColor: scrolled
                            ? buttonHovered ? "#00534d" : "#006f6b"
                            : buttonHovered ? "rgba(6, 38, 38, 0.9)" : "rgba(6, 38, 38, 0.7)",
                          color: "white",
                          backdropFilter: "blur(4px)",
                          border: scrolled ? "none" : "1px solid rgba(255,255,255,0.1)",
                          whiteSpace: "nowrap" as const,
                        }}
                      >
                        {t("signIn")}
                      </Link>
                    </div>
                  )}
                </div>

                {/* Mobile Button */}
                <button
                  className="lg:hidden p-2 mr-1"
                  onClick={() => setMenuOpen(!menuOpen)}
                >
                  {menuOpen ? (
                    <X size={22} className={scrolled || menuOpen ? "text-[#062626]" : "text-white"} />
                  ) : (
                    <Menu size={22} className={scrolled ? "text-[#062626]" : "text-white"} />
                  )}
                </button>
              </div>

              {/* Mobile Menu */}
      {menuOpen && (
        <div className="lg:hidden bg-white flex flex-col" style={{ borderTop: "1px solid #f0f0f0" }}>
          {[
            { label: t("experiences"), href: "/experiences" },
            { label: t("howItWorks"), href: "/#how-it-works" },
            { label: t("becomeHost"), href: "/apply" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              style={{
                display: "block",
                padding: "1.1rem 1.5rem",
                color: "#062626",
                fontWeight: 500,
                fontSize: "1rem",
                borderBottom: "1px solid #f0f0f0",
                textDecoration: "none",
                fontFamily: "'Montserrat', sans-serif",
                backgroundColor: "white",
              }}
            >
              {link.label}
            </Link>
          ))}

          {/* Language Switcher */}
          <LanguageSwitcher variant="mobile" currentLocale={locale} />

          {/* Divider */}
          <div style={{ height: "8px", backgroundColor: "#f8f8f8", borderBottom: "1px solid #f0f0f0" }} />

          {user ? (
            <>
              <Link
                href="/dashboard?tab=saved"
                onClick={() => setMenuOpen(false)}
                style={{
                  display: "block",
                  padding: "1.1rem 1.5rem",
                  color: "#062626",
                  fontWeight: 500,
                  fontSize: "1rem",
                  borderBottom: "1px solid #f0f0f0",
                  textDecoration: "none",
                  fontFamily: "'Montserrat', sans-serif",
                }}
              >
                {t("saved")}
              </Link>
              {hasBusiness && (
                <Link
                  href="/business"
                  onClick={() => setMenuOpen(false)}
                  style={{
                    display: "block",
                    padding: "1.1rem 1.5rem",
                    color: "#006f6b",
                    fontWeight: 700,
                    fontSize: "1rem",
                    borderBottom: "1px solid #f0f0f0",
                    textDecoration: "none",
                    fontFamily: "'Montserrat', sans-serif",
                  }}
                >
                  {t("businessDashboard")}
                </Link>
              )}
              <Link
                href="/dashboard"
                onClick={() => setMenuOpen(false)}
                style={{
                  display: "block",
                  padding: "1.1rem 1.5rem",
                  color: "#062626",
                  fontWeight: 500,
                  fontSize: "1rem",
                  borderBottom: "1px solid #f0f0f0",
                  textDecoration: "none",
                  fontFamily: "'Montserrat', sans-serif",
                }}
              >
                {t("myAccount")}
              </Link>
              <button
                onClick={handleSignOut}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  padding: "1.1rem 1.5rem",
                  color: "#062626",
                  fontWeight: 500,
                  fontSize: "1rem",
                  borderBottom: "1px solid #f0f0f0",
                  backgroundColor: "white",
                  border: "none",
                  fontFamily: "'Montserrat', sans-serif",
                  cursor: "pointer",
                } as React.CSSProperties}
              >
                {t("signOut")}
              </button>
            </>
          ) : (
            <div style={{ padding: "1rem 1.5rem" }}>
              <Link
                href="/auth/login"
                onClick={() => setMenuOpen(false)}
                style={{
                  display: "block",
                  textAlign: "center",
                  backgroundColor: "#006f6b",
                  color: "white",
                  fontWeight: 700,
                  fontSize: "0.95rem",
                  padding: "1rem",
                  borderRadius: "9999px",
                  textDecoration: "none",
                  fontFamily: "'Montserrat', sans-serif",
                }}
              >
                {t("signIn")}
              </Link>
            </div>
          )}
          </div>
      )}
      </div>
    </header>
  );
}