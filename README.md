# Plungers Platform

Plungers is a cultural experience marketplace that connects travelers with local hosts and the people, traditions, and stories that make each place unique. Travelers discover and book curated "Ways to Connect Locally," while verified local businesses list and manage their experiences.

Live site: [travelplungers.com](https://travelplungers.com)

---

## Project Status

Plungers is built in seven phases. The schedule is flexible and moves with client feedback and approvals, so no dates are fixed.

| Phase | Focus | Status |
| --- | --- | --- |
| 1 | Planning & Architecture | ✅ Complete |
| 2 | Website MVP | ✅ Complete |
| 3 | Business Dashboard | ✅ Complete (first draft; some items await client decisions, see below) |
| 4 | User Dashboard | ⏭ Next |
| 5 | Admin Portal (optional) | 🔜 Planned |
| 6 | Mobile App | 🔜 Planned |
| 7 | Deployment & QA | 🔜 Planned |

### Phase 1: Planning & Architecture

Sitemap and user flow, database schema, tech setup (Supabase, hosting), and design mockups.

### Phase 2: Website MVP

- **Discovery:** homepage with search, a category carousel, and featured experiences; an Experiences page with search, category, city, date/time, price, and sort filters, plus a map view
- **Experience pages:** photo/video gallery, "What's included", host details, location map, reviews, and ranked category badges
- **Accounts:** email and social sign-in (Google, Facebook, Microsoft) with traveler and business account types
- **Bookings & payments:** Stripe Checkout with a webhook that confirms bookings; traveler dashboard with bookings, saved experiences, and profile
- **Favorites & reviews:** save experiences and leave reviews
- **Become a Host:** a three-step business application at `/apply`. Businesses choose **one to three categories in priority order** (primary plus up to two secondary), matching how experiences are categorized
- **Localization:** English and Spanish (Mexico)
- **Legal pages:** Privacy Policy and Terms of Service
- **Brand polish:** centered hero with the Plungers logo, shared photo header banners on inner pages, and a custom SVG icon set for all 13 categories

### Phase 3: Business Dashboard

A workspace at `/business` for owners, managers, and staff. Each role sees only what its permissions allow.

- **Overview, Profile, and Experiences:** business details, logo and cover photo; create, edit, submit for review, publish, and unpublish experiences, each with a cover photo
- **Bookings:** view bookings and confirm, decline, or cancel, with a refund preview before anything is refunded
- **Analytics:** performance over a chosen date range
- **Payouts:** view-only for now (see open items)
- **Verification Center:** host identity verification with Stripe Identity, updated automatically by webhook
- **Settings:** account and notification preferences, time zone, team invitations and roles, and business closure requests
- **Image uploads:** secure uploads for logos, covers, and experience photos
- **Full Spanish support:** the public site, Terms, and Privacy Policy are translated (the Spanish legal text is a courtesy version; the English version prevails)
- **Quick access:** signed-in business members see a "Business Dashboard" link in the site header

#### Open items before launch

These need client decisions or confirmation and do not block the next phase:

- Payout setup (Stripe Connect), fees, and payout schedule. Real transfers stay off until approved
- Refund and cancellation policy (provisional and configurable)
- Legal details and counsel review of the Terms and Privacy Policy (placeholders remain)
- Email sending domain and support contact verification. Email stays in test mode until then
- Language of emails and receipts, host-written content, and Spanish search-engine URLs
- Complete social sign-in provider setup (Google, Facebook, Microsoft)
- Re-enable "Volunteering & Impact" when the client is ready (see [Temporarily disabled categories](#temporarily-disabled-categories))

### What's next

- **Phase 4: User Dashboard.** Booking history, saved itineraries, and notifications & payments for travelers
- **Phase 5: Admin Portal (optional).** Approve or reject business applications, manage user accounts, and platform analytics overview
- **Phase 6: Mobile App.** A React Native app for iOS and Android that shares the same database and API, with push notifications and GPS integration
- **Phase 7: Deployment & QA.** Hosting setup (Vercel and Supabase), testing and optimization, and documentation handoff

---

## Tech Stack

**Frontend**
- Next.js (App Router) and React
- TypeScript
- Tailwind CSS (with inline styles for most component styling)
- Lucide icons
- next-intl for localization (cookie-based locale, no URL prefix; English and Spanish-MX)
- Google Maps via `@vis.gl/react-google-maps`

**Backend & Services**
- Next.js API routes (checkout, Stripe webhook, business actions, scheduled notification retries)
- Auth: Supabase Auth (email and OAuth), with account roles stored in user metadata
- Database & storage: Supabase (PostgreSQL with Row Level Security; a public bucket for business photos)
- Payments: Stripe (Checkout and webhooks); Stripe Identity for host verification
- Email: Resend for booking notifications (test mode until the sending domain is verified)

**Infrastructure**
- Hosting: Vercel
- Version control: GitHub
- CI/CD: Vercel + GitHub integration

---

## User Roles

- **Traveler:** browses, saves, books, and reviews experiences
- **Business:** applies to host, then works in the business dashboard as an **owner**, **manager**, or **staff** member. Owners and managers edit the profile and experiences; staff have a narrower view
- **Admin:** platform oversight and moderation (Phase 5)

---

## Getting Started

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

### Environment variables

Create a `.env.local` file (never commit it) with:

| Variable | Used for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public client |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only admin client (API routes) |
| `STRIPE_SECRET_KEY` | Stripe server-side calls |
| `STRIPE_WEBHOOK_SECRET` | Verifying Stripe webhooks |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Maps |
| `NEXT_PUBLIC_APP_URL` | Absolute URLs for redirects |
| `RESEND_API_KEY` | Server-only email sending |
| `NOTIFY_MODE` | `test` (default) sends only to your own address; `production` needs the domain verified |
| `NOTIFY_TEST_RECIPIENT` | The address that receives email while in test mode |
| `NOTIFY_PRODUCTION_CONFIRMED` | Set to `yes` only after the sending domain is verified |
| `CRON_SECRET` | Protects the scheduled notification endpoint |

> This project uses a recent major version of Next.js. Check `node_modules/next/dist/docs/` for the current conventions before changing routing or config.

---

## Categories

The 13 experience categories live in `src/lib/constants.ts` (`EXPERIENCE_CATEGORIES` and `CATEGORY_SLUGS`). Each has a matching icon at `public/icons/<slug>.svg`.

- **Ranked categories:** experiences and business applications store a primary category plus up to two secondary categories (three maximum).
- **Custom icons:** icons are single-color SVGs tinted in code with the category color (see `src/components/ui/CategoryIcon.tsx` and `CategoryCarousel.tsx`).

### Temporarily disabled categories

To hide a category from the carousels and the business signup picker without deleting anything, add its slug to `DISABLED_CATEGORY_SLUGS` in `src/lib/constants.ts`. Existing experiences keep their category and badge, and nothing changes in Supabase. Remove the slug to re-enable it.

Currently disabled: `volunteering-impact`.

---

## Environment Strategy

- **Development:** local development
- **Staging:** pre-production testing
- **Production:** live environment

Sensitive credentials are never committed to the repository.

---

## Repository Structure (High-Level)

```
src/
  app/            Routes: home, experiences, experiences/[id], apply, auth, dashboard,
                  saved, booking/success, privacy, terms, business/[businessId]
                  (overview, profile, experiences, bookings, analytics, payouts,
                  verification, settings), invite, and API routes
  components/
    layout/       Navbar, Hero, Footer, shared page header banner
    business/     Business dashboard shell and shared pieces
    sections/     Homepage sections, category carousel
    ui/           Reusable pieces (gallery, reviews, favorites, maps, icons)
  lib/            Supabase clients, shared constants, types, business dashboard
                  logic, identity, notifications, shared legal-page details
  i18n/           next-intl setup
  messages/       Translations (en, es-mx)
  docs/           Architecture, roadmap, and decision notes (in progress)
public/
  images/         Site imagery and logo
  icons/          Category SVG icons
```