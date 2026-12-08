"use client";

import { useLocale, useTranslations } from "next-intl"
import { useCategoryLabel } from "@/lib/categoryLabel"
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  User, MapPin, Calendar, Clock,
  Star, LogOut, ChevronRight,
  Loader2, Package, Heart
} from "lucide-react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { Experience } from "@/lib/types";
import { useFavorites } from "@/lib/FavoritesContext";
import FavoriteButton from "@/components/ui/FavoriteButton";

const CATEGORY_IMAGES: { [key: string]: string } = {
  'Food & Drink': 'https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?w=600&q=80',
  'Outdoor Adventures': 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=600&q=80',
  'Arts & Crafts': 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=600&q=80',
  'Music & Shows': 'https://images.unsplash.com/photo-1545959570-a94084071b5d?w=600&q=80',
  'Water Sports': 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=600&q=80',
  'default': 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=600&q=80',
}

interface Booking {
  id: string
  status: string
  guests: number
  booking_date: string
  total_amount: number
  created_at: string
  experiences: {
    id: string
    title: string
    city: string
    country: string
    cover_image_url: string | null
    category: string
    duration_minutes: number
  } | null
}

const font = "'Montserrat', sans-serif"

const STATUS_STYLES: { [key: string]: { bg: string; color: string; label: string } } = {
  pending: { bg: "rgba(245,158,11,0.1)", color: "#d97706", label: "statusPending" },
  confirmed: { bg: "rgba(0,111,107,0.1)", color: "#006f6b", label: "statusConfirmed" },
  completed: { bg: "rgba(6,38,38,0.08)", color: "#062626", label: "statusCompleted" },
  canceled: { bg: "rgba(239,68,68,0.1)", color: "#dc2626", label: "statusCanceled" },
  refunded: { bg: "rgba(139,92,246,0.1)", color: "#7c3aed", label: "statusRefunded" },
}

function formatDuration(minutes: number, tr: (k: string, v?: Record<string, number>) => string): string {
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  if (hours === 0) return tr("durationMinutes", { minutes })
  if (remaining === 0) return tr("durationShortHours", { hours })
  return tr("durationHoursMinutes", { hours, minutes: remaining })
}

export default function DashboardClient() {
  const t = useTranslations("dashboard")
  const th = useTranslations("home")
  const locale = useLocale()
  const dateLocale = locale === "es-mx" ? "es-MX" : "en-US"
  const catLabel = useCategoryLabel()
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isFavorited } = useFavorites()
  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [savedExperiences, setSavedExperiences] = useState<Experience[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<"bookings" | "saved" | "profile">(
    searchParams.get("tab") === "saved" ? "saved" : "bookings"
  )

  useEffect(() => {
    async function loadData() {
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.user) {
        window.location.href = '/auth/login'
        return
      }

      setUser(session.user)

      // Fetch bookings
      try {
        const { data, error } = await supabase
          .from('bookings')
          .select(`
            id, status, guests, booking_date,
            total_amount, created_at,
            experiences (
              id, title, city, country,
              cover_image_url, category, duration_minutes
            )
          `)
          .eq('traveler_id', session.user.id)
          .order('created_at', { ascending: false })

        if (!error && data) {
          setBookings(data as unknown as Booking[])
        }
      } catch (err) {
        console.error('Failed to load bookings:', err)
      }

      // Fetch saved (hearted) experiences
      try {
        const { data, error } = await supabase
          .from('favorites')
          .select('experience_id, created_at, experiences(*)')
          .eq('user_id', session.user.id)
          .order('created_at', { ascending: false })

        if (!error && data) {
          const exps = (data as unknown as { experiences: Experience | null }[])
            .map((row) => row.experiences)
            .filter((exp): exp is Experience => exp !== null)
          setSavedExperiences(exps)
        }
      } catch (err) {
        console.error('Failed to load saved experiences:', err)
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [])

  async function handleSignOut() {
    await supabase.auth.signOut()
    window.location.href = '/'
  }

  if (loading) {
    return (
      <main style={{
        minHeight: "100vh", backgroundColor: "#f4f7f7",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: font,
      }}>
        <div style={{ textAlign: "center" }}>
          <Loader2 size={32} color="#006f6b" style={{ animation: "spin 1s linear infinite", margin: "0 auto 1rem" }} />
          <p style={{ color: "rgba(6,38,38,0.5)", fontWeight: 500, fontSize: "0.9rem" }}>
            {t("loading")}
          </p>
        </div>
      </main>
    )
  }

  return (
    <main style={{
      minHeight: "100vh", backgroundColor: "#f4f7f7", fontFamily: font,
    }}>

      {/* Header */}
      <div style={{ backgroundColor: "#062626", paddingTop: "12rem", paddingBottom: "0rem" }}>
        <div className="section-pad" style={{ maxWidth: "1280px", margin: "0 auto", paddingLeft: "80px", paddingRight: "80px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              {/* Avatar */}
              <div style={{
                width: "56px", height: "56px", borderRadius: "50%",
                backgroundColor: "#006f6b",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}>
                <span style={{ color: "white", fontWeight: 900, fontSize: "1.4rem", fontFamily: font }}>
                  {user?.user_metadata?.full_name?.charAt(0) || user?.email?.charAt(0) || "?"}
                </span>
              </div>
              <div>
                <p style={{ color: "#89e3d5", fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.2em", marginBottom: "4px" }}>
                  {t("myAccount")}
                </p>
                <h1 style={{ color: "white", fontWeight: 900, fontSize: "clamp(1.2rem, 3vw, 1.6rem)", fontFamily: font, lineHeight: 1.2 }}>
                  {user?.user_metadata?.full_name || t("welcomeBack")}
                </h1>
              </div>
            </div>

            {/* Sign Out */}
            <button
              onClick={handleSignOut}
              style={{
                display: "flex", alignItems: "center", gap: "0.5rem",
                backgroundColor: "rgba(255,255,255,0.1)",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: "9999px", padding: "0.625rem 1.25rem",
                color: "white", fontWeight: 600, fontSize: "0.8rem",
                cursor: "pointer", fontFamily: font, transition: "all 0.2s",
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.2)"}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.1)"}
            >
              <LogOut size={14} />
              {t("signOut")}
            </button>
          </div>

          {/* Tabs */}
          <div style={{ display: "flex", gap: "0.25rem", marginTop: "2rem" }}>
            {[
              { key: "bookings", label: "tabBookings" },
              { key: "saved", label: "tabSaved" },
              { key: "profile", label: "tabProfile" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as "bookings" | "saved" | "profile")}
                style={{
                  padding: "0.625rem 1.5rem",
                  borderRadius: "9999px 9999px 0 0",
                  border: "none",
                  backgroundColor: activeTab === tab.key ? "#f4f7f7" : "transparent",
                  color: activeTab === tab.key ? "#062626" : "rgba(255,255,255,0.6)",
                  fontWeight: 700, fontSize: "0.85rem",
                  cursor: "pointer", fontFamily: font, transition: "all 0.2s",
                }}
              >
                {t(tab.label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="section-pad" style={{ maxWidth: "1280px", margin: "0 auto", padding: "2.5rem 80px 4rem" }}>

        {/* Bookings Tab */}
        {activeTab === "bookings" && (
          <div>
            {bookings.length === 0 ? (
              /* Empty State */
              <div style={{ textAlign: "center", padding: "5rem 0" }}>
                <div style={{
                  width: "80px", height: "80px", borderRadius: "50%",
                  backgroundColor: "rgba(0,111,107,0.08)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 1.5rem",
                }}>
                  <Package size={36} color="#006f6b" />
                </div>
                <h3 style={{ fontSize: "1.3rem", fontWeight: 900, color: "#062626", marginBottom: "0.75rem", fontFamily: font }}>
                  {t("noBookings")}
                </h3>
                <p style={{ color: "rgba(6,38,38,0.5)", fontWeight: 500, marginBottom: "2rem", fontSize: "0.9rem" }}>
                  {t("noBookingsHint")}
                </p>
                <Link
                  href="/experiences"
                  style={{
                    display: "inline-flex", alignItems: "center", gap: "0.5rem",
                    backgroundColor: "#006f6b", color: "white",
                    fontWeight: 700, fontSize: "0.9rem",
                    padding: "1rem 2.5rem", borderRadius: "9999px",
                    textDecoration: "none", fontFamily: font,
                  }}
                >
                  {t("exploreExperiences")}
                </Link>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                <p style={{ color: "rgba(6,38,38,0.5)", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                  {bookings.length} booking{bookings.length !== 1 ? 's' : ''}
                </p>
                {bookings.map((booking) => (
                  <div
                    key={booking.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => router.push(booking.experiences ? `/experiences/${booking.experiences.id}` : '#')}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        router.push(booking.experiences ? `/experiences/${booking.experiences.id}` : '#')
                      }
                    }}
                    style={{ display: "block" }}
                  >
                    <div
                      style={{
                        backgroundColor: "white", borderRadius: "16px",
                        border: "1.5px solid #e0eeee", overflow: "hidden",
                        transition: "all 0.2s", cursor: "pointer",
                        display: "flex", alignItems: "stretch",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.08)";
                        e.currentTarget.style.borderColor = "#006f6b";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.boxShadow = "none";
                        e.currentTarget.style.borderColor = "#e0eeee";
                      }}
                    >
                      {/* Image */}
                      {booking.experiences?.cover_image_url && (
                        <div style={{ width: "140px", flexShrink: 0, overflow: "hidden" }}>
                          <img
                            src={booking.experiences.cover_image_url}
                            alt={booking.experiences.title}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        </div>
                      )}

                      {/* Content */}
                      <div style={{ flex: 1, padding: "1.25rem 1.5rem", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                        <div>
                          {/* Category + Status */}
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                            <span style={{
                              fontSize: "0.68rem", fontWeight: 700,
                              color: "#89e3d5", backgroundColor: "#062626",
                              padding: "3px 10px", borderRadius: "9999px",
                            }}>
                              {booking.experiences?.category || "Experience"}
                            </span>
                            <span style={{
                              fontSize: "0.72rem", fontWeight: 700,
                              backgroundColor: STATUS_STYLES[booking.status]?.bg || "#f4f7f7",
                              color: STATUS_STYLES[booking.status]?.color || "#062626",
                              padding: "4px 12px", borderRadius: "9999px",
                            }}>
                              {STATUS_STYLES[booking.status] ? t(STATUS_STYLES[booking.status].label) : booking.status}
                            </span>
                          </div>

                          {/* Title */}
                          <h3 style={{
                            fontSize: "1rem", fontWeight: 800, color: "#062626",
                            marginBottom: "0.5rem", fontFamily: font, lineHeight: 1.3,
                          }}>
                            {booking.experiences?.title || t("experience")}
                          </h3>

                          {/* Meta */}
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
                            {booking.experiences?.city && (
                              <span style={{ display: "flex", alignItems: "center", gap: "4px", color: "#006f6b", fontSize: "0.75rem", fontWeight: 600 }}>
                                <MapPin size={11} />
                                {booking.experiences.city}, {booking.experiences.country}
                              </span>
                            )}
                            <span style={{ display: "flex", alignItems: "center", gap: "4px", color: "rgba(6,38,38,0.5)", fontSize: "0.75rem", fontWeight: 500 }}>
                              <Calendar size={11} />
                              {new Date(booking.booking_date).toLocaleDateString(dateLocale, { month: 'short', day: 'numeric', year: 'numeric' })}
                            </span>
                            <span style={{ display: "flex", alignItems: "center", gap: "4px", color: "rgba(6,38,38,0.5)", fontSize: "0.75rem", fontWeight: 500 }}>
                              <User size={11} />
                              {t("guestCount", { count: booking.guests })}
                            </span>
                            {booking.experiences?.duration_minutes && (
                              <span style={{ display: "flex", alignItems: "center", gap: "4px", color: "rgba(6,38,38,0.5)", fontSize: "0.75rem", fontWeight: 500 }}>
                                <Clock size={11} />
                                {formatDuration(booking.experiences.duration_minutes, t)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Footer */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "1rem", paddingTop: "0.875rem", borderTop: "1px solid #e0eeee" }}>
                          <span style={{ fontSize: "1.1rem", fontWeight: 900, color: "#062626", fontFamily: font }}>
                            ${booking.total_amount.toFixed(2)}
                          </span>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                            {booking.status === 'completed' && (
                              <Link
                                href={`/experiences/${booking.experiences?.id}#reviews`}
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  display: "flex", alignItems: "center", gap: "4px",
                                  color: "#9d691d", fontSize: "0.78rem", fontWeight: 700,
                                  textDecoration: "none", fontFamily: font,
                                }}
                              >
                                <Star size={13} fill="#9d691d" color="#9d691d" />
                                {t("writeReview")}
                              </Link>
                            )}
                            <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#006f6b", fontSize: "0.8rem", fontWeight: 700 }}>
                              View Details <ChevronRight size={14} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Saved Tab */}
        {activeTab === "saved" && (
          <div>
            {(() => {
              const visibleSaved = savedExperiences.filter((exp) => isFavorited(exp.id))
              if (visibleSaved.length === 0) {
                return (
                  <div style={{
                    backgroundColor: "white", borderRadius: "16px", border: "1.5px solid #e0eeee",
                    padding: "4rem 2rem", textAlign: "center",
                  }}>
                    <Heart size={32} color="#c9d6d6" style={{ margin: "0 auto 1rem" }} />
                    <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "0.5rem", fontFamily: font }}>
                      {t("noSaved")}
                    </h2>
                    <p style={{ color: "rgba(6,38,38,0.5)", fontSize: "0.9rem", marginBottom: "1.75rem" }}>
                      {t("noSavedHint")}
                    </p>
                    <Link
                      href="/experiences"
                      style={{
                        display: "inline-flex", alignItems: "center", gap: "0.5rem",
                        backgroundColor: "#006f6b", color: "white", fontWeight: 700,
                        fontSize: "0.875rem", padding: "0.875rem 2rem", borderRadius: "9999px",
                        fontFamily: font, textDecoration: "none",
                      }}
                    >
                      {t("browse")}
                    </Link>
                  </div>
                )
              }
              return (
                <>
                  <p style={{ color: "rgba(6,38,38,0.5)", fontSize: "0.85rem", fontWeight: 600, marginBottom: "1.25rem" }}>
                    {visibleSaved.length} saved experience{visibleSaved.length !== 1 ? 's' : ''}
                  </p>
                  <div className="experiences-grid" style={{ gap: "1.25rem" }}>
                    {visibleSaved.map((exp) => (
                      <div
                        key={exp.id}
                        role="link"
                        tabIndex={0}
                        onClick={() => router.push(`/experiences/${exp.id}`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            router.push(`/experiences/${exp.id}`)
                          }
                        }}
                        style={{
                          backgroundColor: "white", borderRadius: "16px", overflow: "hidden",
                          border: "1.5px solid #e8eeee", transition: "all 0.25s ease",
                          cursor: "pointer",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.boxShadow = "0 12px 40px rgba(0,0,0,0.1)";
                          e.currentTarget.style.transform = "translateY(-3px)";
                          e.currentTarget.style.borderColor = "#006f6b";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.boxShadow = "none";
                          e.currentTarget.style.transform = "translateY(0)";
                          e.currentTarget.style.borderColor = "#e8eeee";
                        }}
                      >
                        <div style={{ position: "relative", height: "180px", overflow: "hidden" }}>
                          <img
                            src={exp.cover_image_url || CATEGORY_IMAGES[exp.category] || CATEGORY_IMAGES['default']}
                            alt={exp.title}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                          <div style={{ position: "absolute", top: "10px", left: "10px" }}>
                            <div style={{ backgroundColor: "rgba(6,38,38,0.85)", backdropFilter: "blur(4px)", color: "#89e3d5", fontSize: "0.68rem", fontWeight: 700, padding: "4px 10px", borderRadius: "9999px", fontFamily: font, display: "inline-block" }}>
                              {catLabel(exp.primary_category || exp.category)}
                            </div>
                          </div>
                          <div style={{ position: "absolute", top: "10px", right: "10px" }}>
                            <FavoriteButton experienceId={exp.id} />
                          </div>
                        </div>

                        <div style={{ padding: "1rem 1rem 0.875rem" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "0.6rem" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: "3px", color: "#006f6b", fontSize: "0.7rem", fontWeight: 600 }}>
                              <MapPin size={10} />
                              {exp.city}, {exp.country}
                            </span>
                            <span style={{ display: "flex", alignItems: "center", gap: "3px", color: "#8a9e9e", fontSize: "0.7rem", fontWeight: 500 }}>
                              <Clock size={10} />
                              {formatDuration(exp.duration_minutes, t)}
                            </span>
                          </div>

                          <h3 style={{
                            fontSize: "0.9rem", fontWeight: 800, color: "#062626",
                            lineHeight: 1.35, marginBottom: "0.875rem", fontFamily: font,
                            display: "-webkit-box", WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical" as const, overflow: "hidden",
                          }}>
                            {exp.title}
                          </h3>

                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "0.75rem", borderTop: "1px solid #e8eeee" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                              <span style={{ fontSize: "1.2rem", fontWeight: 900, color: "#062626", fontFamily: font, lineHeight: 1 }}>
                                {exp.average_rating.toFixed(1)}
                              </span>
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="#9d691d">
                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                              </svg>
                              <span style={{ fontSize: "0.7rem", color: "#8a9e9e", fontWeight: 500 }}>
                                ({exp.total_reviews})
                              </span>
                            </div>
                            <div style={{ display: "flex", alignItems: "baseline", gap: "3px" }}>
                              <span style={{ fontSize: "0.72rem", color: "#8a9e9e", fontWeight: 500 }}>{th("from")}</span>
                              <span style={{ fontSize: "1.25rem", fontWeight: 900, color: "#062626", fontFamily: font, lineHeight: 1 }}>
                                ${exp.price}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )
            })()}
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === "profile" && (
          <div style={{ maxWidth: "560px" }}>
            <div style={{ backgroundColor: "white", borderRadius: "20px", border: "1.5px solid #e0eeee", overflow: "hidden", boxShadow: "0 4px 24px rgba(6,38,38,0.06)" }}>

              {/* Profile Header */}
              <div style={{ backgroundColor: "#062626", padding: "2rem", textAlign: "center" }}>
                <div style={{
                  width: "72px", height: "72px", borderRadius: "50%",
                  backgroundColor: "#006f6b",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  margin: "0 auto 1rem",
                }}>
                  <span style={{ color: "white", fontWeight: 900, fontSize: "1.8rem", fontFamily: font }}>
                    {user?.user_metadata?.full_name?.charAt(0) || user?.email?.charAt(0) || "?"}
                  </span>
                </div>
                <h2 style={{ color: "white", fontWeight: 900, fontSize: "1.2rem", fontFamily: font, marginBottom: "4px" }}>
                  {user?.user_metadata?.full_name || t("plungersUser")}
                </h2>
                <p style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.85rem", fontWeight: 500 }}>
                  {user?.email}
                </p>
              </div>

              {/* Profile Details */}
              <div style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>
                {[
                  { label: t("fullName"), value: user?.user_metadata?.full_name || t("notSet"), Icon: User },
                  { label: t("email"), value: user?.email || t("notSet"), Icon: Star },
                  { label: t("accountType"), value: user?.user_metadata?.role === 'business' ? t("typeHost") : t("typeTraveler"), Icon: Package },
                  { label: t("memberSince"), value: user?.created_at ? new Date(user.created_at).toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' }) : "—", Icon: Calendar },
                ].map((item) => (
                  <div key={item.label} style={{
                    display: "flex", alignItems: "center", gap: "1rem",
                    padding: "0.875rem 1rem", backgroundColor: "#f4f7f7",
                    borderRadius: "12px",
                  }}>
                    <div style={{ width: "36px", height: "36px", borderRadius: "10px", backgroundColor: "white", border: "1.5px solid #e0eeee", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <item.Icon size={16} color="#006f6b" />
                    </div>
                    <div>
                      <p style={{ fontSize: "0.65rem", fontWeight: 700, color: "rgba(6,38,38,0.4)", textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: "2px" }}>
                        {item.label}
                      </p>
                      <p style={{ fontSize: "0.9rem", fontWeight: 700, color: "#062626", fontFamily: font }}>
                        {item.value}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}