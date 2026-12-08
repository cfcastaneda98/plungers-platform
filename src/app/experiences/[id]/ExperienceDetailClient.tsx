"use client";

import { useLocale, useTranslations } from "next-intl"
import { useCategoryLabel } from "@/lib/categoryLabel"
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin, Clock, Users, Star,
  Check, X, Globe, Calendar, Loader2, ChevronDown,
  Package, Coffee, Camera, Car, UserCheck,
  MessageSquare, Gift, Ticket, Droplet, Shield
} from "lucide-react";
import { Experience, Business } from "@/lib/types";
import dynamic from "next/dynamic";
import MediaGallery from "@/components/ui/MediaGallery";
import ReviewsSection from "@/components/ui/ReviewsSection";
import { supabase } from "@/lib/supabase";
import WriteReview from "@/components/ui/WriteReview";
import { CATEGORY_CAROUSEL_CONFIG } from "@/components/sections/CategoryCarousel";
import { CATEGORY_SLUG_MAP } from "@/lib/constants";
import Reveal from "@/components/ui/Reveal";
import CategoryIcon from "@/components/ui/CategoryIcon";

const ExperienceMap = dynamic(
  () => import("@/components/ui/ExperienceMap"),
  { ssr: false }
)

const CATEGORY_IMAGES: { [key: string]: string } = {
  'Food & Drink': 'https://images.unsplash.com/photo-1507048331197-7d4ac70811cf?w=1200&q=80',
  'Outdoor Adventures': 'https://images.unsplash.com/photo-1551632811-561732d1e306?w=1200&q=80',
  'Arts & Crafts': 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?w=1200&q=80',
  'Music & Shows': 'https://images.unsplash.com/photo-1545959570-a94084071b5d?w=1200&q=80',
  'Water Sports': 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=1200&q=80',
  'default': 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80',
}

function formatDuration(minutes: number, tr: (k: string, v?: Record<string, number>) => string): string {
  if (minutes < 60) return tr("durationMinutes", { minutes })
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  if (remaining === 0) return tr("durationHours", { hours })
  return tr("durationHoursMinutes", { hours, minutes: remaining })
}

const TIME_SLOTS = [
  "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00",
  "16:00", "17:00", "18:00",
]

function formatTimeLabel(time: string, locale: string): string {
  const [h, m] = time.split(":").map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(locale === "es-mx" ? "es-MX" : "en-US", { hour: "numeric", minute: "2-digit" })
}

// Picks a sensible icon for a "What's included" line based on its wording,
// since these are free-text entries in the database rather than a fixed enum.
function getIncludeIcon(text: string) {
  const t = text.toLowerCase()
  if (/material|tool|equipment|gear|suppl/.test(t)) return Package
  if (/food|drink|meal|snack|refreshment|beverage|coffee|tea/.test(t)) return Coffee
  if (/photo|picture|camera/.test(t)) return Camera
  if (/transport|ride|pickup|shuttle|transfer/.test(t)) return Car
  if (/guide|host|instructor/.test(t)) return UserCheck
  if (/insight|stor(y|ies)|tale|legend|history|culture/.test(t)) return MessageSquare
  if (/gift|souvenir|keepsake|take home|piece to take/.test(t)) return Gift
  if (/ticket|entry|admission|pass/.test(t)) return Ticket
  if (/water|hydrat/.test(t)) return Droplet
  if (/safety|insurance|protect/.test(t)) return Shield
  return Check
}

// Safety net: every experience should show at least 4 "what's included" items,
// but not every record has that curated yet. Until hosts can fill this in
// through the dashboard, fall back to a generic set rather than showing an
// empty or sparse section.
// English wording is kept only to pick an icon; the visible text comes from the translations (defaultInclude1..4).
const DEFAULT_INCLUDES = [
  "Professional local guide",
  "All necessary equipment",
  "Cultural insights & stories",
  "A memorable local connection",
]

interface BusinessData {
  business_name: string
  city: string | null
  country: string | null
  description: string | null
  instagram_url?: string | null
  facebook_url?: string | null
  tiktok_url?: string | null
  twitter_url?: string | null
  youtube_url?: string | null
}

interface Props {
  experience: Experience & { businesses?: BusinessData | BusinessData[] | null }
  similarExperiences: Experience[]
}

export default function ExperienceDetailClient({
  experience,
  similarExperiences,
}: Props) {
  const t = useTranslations("experienceDetail")
  const th = useTranslations("home")
  const locale = useLocale()
  const catLabel = useCategoryLabel()
  const [guests, setGuests] = useState(1)
  const [selectedDate, setSelectedDate] = useState("")
  const [selectedTime, setSelectedTime] = useState("")
  const [descExpanded, setDescExpanded] = useState(false)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingError, setBookingError] = useState("")
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null)
  const [guestEmail, setGuestEmail] = useState("")
  const totalPrice = experience.price * guests

  // Signed-in visitors book with their account; everyone else only needs an email for the receipt.
  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (active) setSignedInEmail(data.session?.user?.email ?? null)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedInEmail(session?.user?.email ?? null)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const heroImage =
    experience.cover_image_url ||
    CATEGORY_IMAGES[experience.category] ||
    CATEGORY_IMAGES['default']

  const business: BusinessData | null = experience.businesses
    ? Array.isArray(experience.businesses)
      ? experience.businesses[0] ?? null
      : experience.businesses
    : null

  // "Ways to connect locally" badges — primary category first, then up to
  // two secondary ones, deduped, mapped to the shared icon/color config so
  // they match the carousel styling used on the homepage and search page.
  const categoryLabels = [
    experience.primary_category,
    ...(experience.secondary_categories || []),
  ].filter((label, i, arr): label is string => !!label && arr.indexOf(label) === i).slice(0, 3)

  const categoryBadges = categoryLabels.map((label) => {
    const slug = CATEGORY_SLUG_MAP[label]
    const config = CATEGORY_CAROUSEL_CONFIG.find((c) => c.slug === slug)
    return { label, slug: config?.slug, bg: config?.bg || "#f4f7f7", color: config?.color || "#062626" }
  })

  const displayIncludes: { text: string; iconSource: string }[] = ((experience.includes && experience.includes.length >= 4)
    ? experience.includes.map((text) => ({ text, iconSource: text }))
    : DEFAULT_INCLUDES.map((en, i) => ({ text: t(`defaultInclude${i + 1}`), iconSource: en }))
  ).slice(0, 10)

  async function handleBooking() {
    if (!selectedDate) {
      setBookingError(t("errDate"))
      return
    }
    if (!selectedTime) {
      setBookingError(t("errTime"))
      return
    }
    setBookingLoading(true)
    setBookingError("")
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const email = guestEmail.trim()
      if (!session && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setBookingError(t("errEmail"))
        return
      }
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          experienceId: experience.id,
          guests,
          bookingDate: selectedDate,
          bookingTime: selectedTime,
          ...(session ? {} : { guestEmail: email }),
        }),
      })
      const data = await response.json()
      if (data.url) {
        window.location.href = data.url
      } else {
        setBookingError(typeof data.error === "string" && data.error ? data.error : t("errCreate"))
      }
    } catch {
      setBookingError(t("errGeneric"))
    } finally {
      setBookingLoading(false)
    }
  }

  const font = "'Montserrat', sans-serif"

  return (
    <main style={{ minHeight: "100vh", backgroundColor: "#f4f7f7", fontFamily: font }}>

      {/* Media Gallery — full width */}
      <MediaGallery
        coverImage={heroImage}
        images={experience.image_urls || []}
        videos={experience.video_urls || []}
        title={experience.title}
        experienceId={experience.id}
      />

      {/* Main Content */}
      <div className="section-pad" style={{ maxWidth: "1280px", margin: "0 auto", padding: "2.5rem 80px 4rem" }}>
        <div className="detail-grid" style={{ gap: "3rem", alignItems: "start" }}>

          {/* Left Column */}
          <div style={{ minWidth: 0 }}>

            {/* Title & Meta */}
            <div style={{ marginBottom: "1.75rem" }}>
              <h1 style={{
                fontSize: "clamp(1.6rem, 3vw, 2.2rem)",
                fontWeight: 900,
                color: "#062626",
                lineHeight: 1.2,
                marginBottom: "1rem",
                fontFamily: font,
              }}>
                {experience.title}
              </h1>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem" }}>
                {[
                  { icon: <Star size={13} fill="#9d691d" color="#9d691d" />, text: `${experience.average_rating.toFixed(1)} (${t("reviewsCount", { count: experience.total_reviews })})`, color: "#062626" },
                  { icon: <MapPin size={13} />, text: `${experience.city}, ${experience.country}`, color: "#006f6b" },
                  { icon: <Clock size={13} />, text: formatDuration(experience.duration_minutes, th), color: "#8a9e9e" },
                  { icon: <Users size={13} />, text: t("upToGuests", { count: experience.max_guests }), color: "#8a9e9e" },
                  ...(experience.languages ? [{ icon: <Globe size={13} />, text: experience.languages.join(', '), color: "#8a9e9e" }] : []),
                ].map((item, i) => (
                  <span key={i} style={{ display: "flex", alignItems: "center", gap: "5px", color: item.color, fontSize: "0.8rem", fontWeight: 600 }}>
                    {item.icon}
                    {item.text}
                  </span>
                ))}
              </div>
            </div>

            {/* Description */}
            <Reveal distance={12}>
            <div style={{ marginBottom: "1.75rem" }}>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "0.875rem", fontFamily: font }}>
                {t("about")}
              </h2>
              <p style={{
                color: "rgba(6,38,38,0.65)", lineHeight: 1.75, fontWeight: 500, fontSize: "0.9rem",
                display: descExpanded ? "block" : "-webkit-box",
                WebkitLineClamp: descExpanded ? "unset" : 4,
                WebkitBoxOrient: "vertical" as const,
                overflow: descExpanded ? "visible" : "hidden",
              }}>
                {experience.description}
              </p>
              {experience.description && experience.description.length > 260 && (
                <button
                  onClick={() => setDescExpanded(!descExpanded)}
                  style={{
                    display: "flex", alignItems: "center", gap: "4px",
                    background: "none", border: "none", cursor: "pointer",
                    color: "#006f6b", fontWeight: 700, fontSize: "0.85rem",
                    fontFamily: font, padding: 0, marginTop: "0.5rem",
                  }}
                >
                  {descExpanded ? t("showLess") : t("showMore")}
                  <ChevronDown size={14} style={{ transform: descExpanded ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
                </button>
              )}

              {/* Ways to connect locally */}
              {categoryBadges.length > 0 && (
                <div style={{ marginTop: "1.25rem" }}>
                  <p style={{ fontSize: "0.65rem", fontWeight: 700, color: "rgba(6,38,38,0.4)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "0.625rem" }}>
                    {t("categoriesLabel")}
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                    {categoryBadges.map((badge) => {
                      return (
                        <span
                          key={badge.label}
                          style={{
                            display: "flex", alignItems: "center", gap: "8px",
                            backgroundColor: badge.bg, color: badge.color,
                            fontSize: "0.78rem", fontWeight: 700,
                            padding: "0.4rem 0.95rem 0.4rem 0.7rem", borderRadius: "9999px",
                            fontFamily: font,
                          }}
                        >
                          {badge.slug && <CategoryIcon slug={badge.slug} size={22} color={badge.color} />}
                          {catLabel(badge.label)}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
            </Reveal>

            {/* Included */}
            <Reveal distance={12} delay={50}>
            <div style={{ marginBottom: "1.75rem" }}>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "1rem", fontFamily: font }}>
                {t("included")}
              </h2>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem 2rem" }}>
                {displayIncludes.map((item, i) => {
                  const Icon = getIncludeIcon(item.iconSource)
                  return (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: "160px" }}>
                      <div style={{ width: "36px", height: "36px", borderRadius: "10px", backgroundColor: "rgba(0,111,107,0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Icon size={16} color="#006f6b" />
                      </div>
                      <span style={{ fontSize: "0.825rem", color: "rgba(6,38,38,0.7)", fontWeight: 600, lineHeight: 1.3 }}>{item.text}</span>
                    </div>
                  )
                })}
              </div>
            </div>
            </Reveal>
            {/* Not Included */}
            <Reveal distance={12} delay={50}>
            {experience.excludes && experience.excludes.length > 0 && (
              <div style={{ marginBottom: "1.75rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "0.875rem", fontFamily: font }}>
                  {t("notIncluded")}
                </h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.625rem" }}>
                  {experience.excludes.map((item, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                      <div style={{ width: "20px", height: "20px", borderRadius: "50%", backgroundColor: "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <X size={11} color="#ef4444" />
                      </div>
                      <span style={{ fontSize: "0.825rem", color: "rgba(6,38,38,0.65)", fontWeight: 500 }}>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            </Reveal>
            {/* Requirements */}
            <Reveal distance={12} delay={50}>
            {experience.requirements && experience.requirements.length > 0 && (
              <div style={{ marginBottom: "1.75rem" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "0.875rem", fontFamily: font }}>
                  {t("requirements")}
                </h2>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  {experience.requirements.map((req, i) => (
                    <li key={i} style={{ display: "flex", alignItems: "flex-start", gap: "0.625rem", fontSize: "0.825rem", color: "rgba(6,38,38,0.65)", fontWeight: 500 }}>
                      <span style={{ color: "#006f6b", fontWeight: 900, marginTop: "1px" }}>·</span>
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            </Reveal>
            {/* Host Info & Social */}
            <Reveal distance={12}>
            {business && (
              <div style={{ marginBottom: "1.75rem", padding: "1.5rem", backgroundColor: "white", borderRadius: "16px", border: "1.5px solid #e0eeee" }}>
                <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "1.25rem", fontFamily: font }}>
                  {t("aboutHost")}
                </h2>
                <div style={{ display: "flex", alignItems: "flex-start", gap: "1rem", marginBottom: "1.25rem" }}>
                  <div style={{ width: "56px", height: "56px", borderRadius: "14px", backgroundColor: "#062626", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ color: "white", fontWeight: 900, fontSize: "1.25rem", fontFamily: font }}>
                      {business.business_name.charAt(0)}
                    </span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontWeight: 800, color: "#062626", fontSize: "0.95rem", marginBottom: "4px", fontFamily: font }}>
                      {business.business_name}
                    </h3>
                    {business.city && (
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#006f6b", fontSize: "0.75rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                        <MapPin size={11} />
                        {business.city}{business.country ? `, ${business.country}` : ""}
                      </div>
                    )}
                    {business.description && (
                      <p style={{ color: "rgba(6,38,38,0.55)", fontSize: "0.825rem", fontWeight: 500, lineHeight: 1.6 }}>
                        {business.description}
                      </p>
                    )}
                  </div>
                </div>

                {(business.instagram_url || business.facebook_url || business.tiktok_url || business.twitter_url || business.youtube_url) && (
                  <div>
                    <p style={{ fontSize: "0.65rem", fontWeight: 700, color: "rgba(6,38,38,0.35)", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "0.75rem" }}>
                      {t("followSocial")}
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                      {business.instagram_url && (
                        <a href={business.instagram_url} target="_blank" rel="noopener noreferrer"
                          style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "white", border: "1.5px solid #e0eeee", borderRadius: "9999px", padding: "6px 14px", fontSize: "0.75rem", fontWeight: 700, color: "#062626", textDecoration: "none", transition: "all 0.2s", fontFamily: font }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#E1306C"; e.currentTarget.style.color = "#E1306C"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e0eeee"; e.currentTarget.style.color = "#062626"; }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                          Instagram
                        </a>
                      )}
                      {business.facebook_url && (
                        <a href={business.facebook_url} target="_blank" rel="noopener noreferrer"
                          style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "white", border: "1.5px solid #e0eeee", borderRadius: "9999px", padding: "6px 14px", fontSize: "0.75rem", fontWeight: 700, color: "#062626", textDecoration: "none", transition: "all 0.2s", fontFamily: font }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#1877F2"; e.currentTarget.style.color = "#1877F2"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e0eeee"; e.currentTarget.style.color = "#062626"; }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                          Facebook
                        </a>
                      )}
                      {business.tiktok_url && (
                        <a href={business.tiktok_url} target="_blank" rel="noopener noreferrer"
                          style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "white", border: "1.5px solid #e0eeee", borderRadius: "9999px", padding: "6px 14px", fontSize: "0.75rem", fontWeight: 700, color: "#062626", textDecoration: "none", transition: "all 0.2s", fontFamily: font }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#000"; e.currentTarget.style.color = "#000"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e0eeee"; e.currentTarget.style.color = "#062626"; }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>
                          TikTok
                        </a>
                      )}
                      {business.twitter_url && (
                        <a href={business.twitter_url} target="_blank" rel="noopener noreferrer"
                          style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "white", border: "1.5px solid #e0eeee", borderRadius: "9999px", padding: "6px 14px", fontSize: "0.75rem", fontWeight: 700, color: "#062626", textDecoration: "none", transition: "all 0.2s", fontFamily: font }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#000"; e.currentTarget.style.color = "#000"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e0eeee"; e.currentTarget.style.color = "#062626"; }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.735-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                          X (Twitter)
                        </a>
                      )}
                      {business.youtube_url && (
                        <a href={business.youtube_url} target="_blank" rel="noopener noreferrer"
                          style={{ display: "flex", alignItems: "center", gap: "6px", backgroundColor: "white", border: "1.5px solid #e0eeee", borderRadius: "9999px", padding: "6px 14px", fontSize: "0.75rem", fontWeight: 700, color: "#062626", textDecoration: "none", transition: "all 0.2s", fontFamily: font }}
                          onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#FF0000"; e.currentTarget.style.color = "#FF0000"; }}
                          onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e0eeee"; e.currentTarget.style.color = "#062626"; }}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M23.495 6.205a3.007 3.007 0 0 0-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 0 0 .527 6.205a31.247 31.247 0 0 0-.522 5.805 31.247 31.247 0 0 0 .522 5.783 3.007 3.007 0 0 0 2.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 0 0 2.088-2.088 31.247 31.247 0 0 0 .5-5.783 31.247 31.247 0 0 0-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>
                          YouTube
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            </Reveal>
            {/* Location */}
            <Reveal distance={12}>
            <div style={{ marginBottom: "1.75rem" }}>
              <h2 style={{ fontSize: "1.1rem", fontWeight: 800, color: "#062626", marginBottom: "0.875rem", fontFamily: font }}>
                {t("location")}
              </h2>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "rgba(6,38,38,0.55)", fontSize: "0.85rem", fontWeight: 500, marginBottom: "1rem" }}>
                <MapPin size={14} color="#006f6b" />
                {experience.location}
              </div>
              {experience.latitude && experience.longitude ? (
                <ExperienceMap
                  experiences={[experience]}
                  height="280px"
                  zoom={13}
                  center={{ lat: experience.latitude, lng: experience.longitude }}
                />
              ) : (
                <div style={{ width: "100%", height: "200px", backgroundColor: "white", borderRadius: "14px", border: "1.5px solid #e0eeee", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <div style={{ textAlign: "center" }}>
                    <MapPin size={28} color="#006f6b" style={{ margin: "0 auto 8px" }} />
                    <p style={{ color: "rgba(6,38,38,0.35)", fontSize: "0.8rem", fontWeight: 500 }}>{t("locationUnavailable")}</p>
                  </div>
                </div>
              )}
            </div>
            </Reveal>
            {/* Reviews */}
            <Reveal distance={12}>
            <div id="reviews">
              <WriteReview
                experienceId={experience.id}
                experienceTitle={experience.title}
              />
              <ReviewsSection
                experienceId={experience.id}
                averageRating={experience.average_rating}
                totalReviews={experience.total_reviews}
              />
            </div>
            </Reveal>
          </div>

          {/* Right Column — Booking Widget */}
          <div style={{ position: "sticky", top: "100px" }}>
            <div style={{ backgroundColor: "white", borderRadius: "20px", border: "1.5px solid #e0eeee", overflow: "hidden", boxShadow: "0 8px 32px rgba(6,38,38,0.1)" }}>

              {/* Price Header */}
              <div style={{ backgroundColor: "#062626", padding: "1.5rem" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginBottom: "0.5rem" }}>
                  <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.8rem", fontWeight: 500 }}>{th("from")}</span>
                  <span style={{ fontSize: "2.5rem", fontWeight: 900, color: "white", fontFamily: font, lineHeight: 1 }}>
                    ${experience.price}
                  </span>
                  <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.8rem", fontWeight: 500 }}>{t("perPerson")}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "1rem", fontWeight: 900, color: "white", fontFamily: font }}>
                    {experience.average_rating.toFixed(1)}
                  </span>
                  <Star size={13} fill="#9d691d" color="#9d691d" />
                  <span style={{ color: "rgba(255,255,255,0.5)", fontSize: "0.75rem", fontWeight: 500 }}>
                    ({t("reviewsCount", { count: experience.total_reviews })})
                  </span>
                </div>
              </div>

              {/* Form */}
              <div style={{ padding: "1.5rem", display: "flex", flexDirection: "column", gap: "1rem" }}>

                {/* Date */}
                <div>
                  <label style={{ display: "block", fontSize: "0.65rem", fontWeight: 700, color: "#062626", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "0.5rem" }}>
                    {t("selectDate")}
                  </label>
                  <div style={{ position: "relative" }}>
                    <Calendar size={14} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#006f6b" }} />
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      style={{ width: "100%", paddingLeft: "2.25rem", paddingRight: "0.875rem", paddingTop: "0.75rem", paddingBottom: "0.75rem", backgroundColor: "#f4f7f7", border: "1.5px solid #e0eeee", borderRadius: "10px", fontSize: "0.85rem", color: "#062626", outline: "none", fontFamily: font, boxSizing: "border-box" as const }}
                    />
                  </div>
                </div>

                {/* Time */}
                <div>
                  <label style={{ display: "block", fontSize: "0.65rem", fontWeight: 700, color: "#062626", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "0.5rem" }}>
                    {t("selectTime")}
                  </label>
                  <div style={{ position: "relative" }}>
                    <Clock size={14} style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", color: "#006f6b", pointerEvents: "none" }} />
                    <select
                      value={selectedTime}
                      onChange={(e) => setSelectedTime(e.target.value)}
                      style={{ width: "100%", appearance: "none", paddingLeft: "2.25rem", paddingRight: "2rem", paddingTop: "0.75rem", paddingBottom: "0.75rem", backgroundColor: "#f4f7f7", border: "1.5px solid #e0eeee", borderRadius: "10px", fontSize: "0.85rem", fontWeight: 500, color: "#062626", outline: "none", cursor: "pointer", fontFamily: font, boxSizing: "border-box" as const }}
                    >
                      <option value="">{t("chooseTime")}</option>
                      {TIME_SLOTS.map((time) => (
                        <option key={time} value={time}>{formatTimeLabel(time, locale)}</option>
                      ))}
                    </select>
                    <ChevronDown size={14} style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", color: "#9ca3af", pointerEvents: "none" }} />
                  </div>
                </div>

                {/* Guests */}
                <div>
                  <label style={{ display: "block", fontSize: "0.65rem", fontWeight: 700, color: "#062626", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "0.5rem" }}>
                    {t("guests")}
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", backgroundColor: "#f4f7f7", border: "1.5px solid #e0eeee", borderRadius: "10px", padding: "0.625rem 0.875rem" }}>
                    <button
                      onClick={() => setGuests(Math.max(experience.min_guests, guests - 1))}
                      style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "white", border: "1.5px solid #e0eeee", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "1rem", color: "#062626", cursor: "pointer", flexShrink: 0 }}
                    >
                      -
                    </button>
                    <span style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: "0.9rem", color: "#062626", fontFamily: font }}>
                      {t("guestCount", { count: guests })}
                    </span>
                    <button
                      onClick={() => setGuests(Math.min(experience.max_guests, guests + 1))}
                      style={{ width: "32px", height: "32px", borderRadius: "50%", backgroundColor: "white", border: "1.5px solid #e0eeee", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: "1rem", color: "#062626", cursor: "pointer", flexShrink: 0 }}
                    >
                      +
                    </button>
                  </div>
                  <p style={{ fontSize: "0.7rem", color: "rgba(6,38,38,0.35)", fontWeight: 500, marginTop: "4px" }}>
                    {t("minMax", { min: experience.min_guests, max: experience.max_guests })}
                  </p>
                </div>

                {/* Price Breakdown */}
                <div style={{ backgroundColor: "#f4f7f7", borderRadius: "10px", padding: "1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", fontWeight: 500, color: "rgba(6,38,38,0.55)" }}>
                    <span>${experience.price} × {t("guestCount", { count: guests })}</span>
                    <span>${totalPrice.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", fontWeight: 500, color: "rgba(6,38,38,0.55)" }}>
                    <span>{t("platformFee")}</span>
                    <span>${(totalPrice * 0.1).toFixed(2)}</span>
                  </div>
                  <div style={{ borderTop: "1px solid #e0eeee", paddingTop: "0.5rem", display: "flex", justifyContent: "space-between", fontSize: "0.95rem", fontWeight: 900, color: "#062626", fontFamily: font }}>
                    <span>{t("total")}</span>
                    <span>${(totalPrice * 1.1).toFixed(2)}</span>
                  </div>
                </div>

                {/* Email for the receipt (guests only) */}
                {!signedInEmail && (
                  <div>
                    <label style={{ display: "block", fontSize: "0.65rem", fontWeight: 700, color: "#062626", textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: "0.5rem" }}>
                      {t("receiptEmail")}
                    </label>
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      maxLength={254}
                      style={{ width: "100%", padding: "0.75rem 0.875rem", backgroundColor: "#f4f7f7", border: "1.5px solid #e0eeee", borderRadius: "10px", fontSize: "0.85rem", color: "#062626", outline: "none", fontFamily: font, boxSizing: "border-box" as const }}
                    />
                    <p style={{ marginTop: "0.4rem", fontSize: "0.7rem", color: "#5a7272", fontFamily: font }}>
                      {t("receiptNote")}
                    </p>
                  </div>
                )}

                {/* Error */}
                {bookingError && (
                  <div style={{ padding: "0.75rem", backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: "10px" }}>
                    <p style={{ color: "#dc2626", fontSize: "0.8rem", fontWeight: 500 }}>{bookingError}</p>
                  </div>
                )}

                {/* Book Button */}
                <button
                  onClick={handleBooking}
                  disabled={bookingLoading || !selectedDate || !selectedTime}
                  style={{
                    width: "100%",
                    backgroundColor: (!selectedDate || !selectedTime) ? "#e0eeee" : "#006f6b",
                    color: (!selectedDate || !selectedTime) ? "rgba(6,38,38,0.4)" : "white",
                    fontWeight: 700,
                    fontSize: "0.95rem",
                    padding: "1rem",
                    borderRadius: "12px",
                    border: "none",
                    cursor: (!selectedDate || !selectedTime || bookingLoading) ? "not-allowed" : "pointer",
                    fontFamily: font,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                    transition: "background-color 0.2s",
                  }}
                  onMouseEnter={(e) => { if (selectedDate && selectedTime && !bookingLoading) e.currentTarget.style.backgroundColor = "#00534d" }}
                  onMouseLeave={(e) => { if (selectedDate && selectedTime && !bookingLoading) e.currentTarget.style.backgroundColor = "#006f6b" }}
                >
                  {bookingLoading ? (
                    <><Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> {t("processing")}</>
                  ) : !selectedDate ? (
                    t("dateFirst")
                  ) : !selectedTime ? (
                    t("timeFirst")
                  ) : (
                    t("bookNow")
                  )}
                </button>

                <p style={{ textAlign: "center", fontSize: "0.72rem", color: "rgba(6,38,38,0.35)", fontWeight: 500 }}>
                  {t("notChargedYet")}
                </p>
              </div>
            </div>

            {/* Need Help */}
            <div style={{ marginTop: "1rem", padding: "1.25rem", backgroundColor: "white", borderRadius: "14px", border: "1.5px solid #e0eeee", textAlign: "center" }}>
              <p style={{ fontSize: "0.85rem", fontWeight: 700, color: "#062626", marginBottom: "4px", fontFamily: font }}>
                {t("needHelp")}
              </p>
              <p style={{ fontSize: "0.75rem", color: "rgba(6,38,38,0.45)", fontWeight: 500 }}>
                {t("helpBody")}
              </p>
            </div>
          </div>
        </div>

        {/* Similar Experiences */}
        <Reveal distance={12}>
        {similarExperiences.length > 0 && (
          <div style={{ marginTop: "4rem", paddingTop: "2.5rem", borderTop: "1px solid #e0eeee" }}>
            <h2 style={{ fontSize: "1.4rem", fontWeight: 900, color: "#062626", marginBottom: "2rem", fontFamily: font }}>
              {t("similar")}
            </h2>
            <div className="similar-grid" style={{ gap: "1.25rem" }}>
              {similarExperiences.map((exp) => (
                <Link
                  key={exp.id}
                  href={`/experiences/${exp.id}`}
                  style={{ textDecoration: "none", display: "block" }}
                >
                  <div
                    style={{ backgroundColor: "white", borderRadius: "14px", overflow: "hidden", border: "1.5px solid #e0eeee", transition: "all 0.25s ease", cursor: "pointer" }}
                    onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.08)"; e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.borderColor = "#006f6b"; }}
                    onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "#e0eeee"; }}
                  >
                    <div style={{ height: "160px", overflow: "hidden" }}>
                      <img
                        src={exp.cover_image_url || CATEGORY_IMAGES[exp.category] || CATEGORY_IMAGES['default']}
                        alt={exp.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover", transition: "transform 0.4s ease" }}
                        onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.05)"}
                        onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                      />
                    </div>
                    <div style={{ padding: "0.875rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#006f6b", fontSize: "0.7rem", fontWeight: 600, marginBottom: "0.4rem" }}>
                        <MapPin size={10} />
                        {exp.city}, {exp.country}
                      </div>
                      <h3 style={{ fontSize: "0.85rem", fontWeight: 700, color: "#062626", lineHeight: 1.3, marginBottom: "0.625rem", fontFamily: font, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }}>
                        {exp.title}
                      </h3>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span style={{ fontSize: "0.9rem", fontWeight: 900, color: "#062626", fontFamily: font }}>{exp.average_rating.toFixed(1)}</span>
                          <Star size={11} fill="#9d691d" color="#9d691d" />
                        </div>
                        <span style={{ fontSize: "0.9rem", fontWeight: 900, color: "#062626", fontFamily: font }}>from ${exp.price}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
        </Reveal>
      </div>
    </main>
  )
}