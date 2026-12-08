export type WorkspaceRole = "owner" | "manager" | "staff";

export interface Workspace {
  business_id: string;
  business_name: string;
  status: string;
  role: WorkspaceRole;
  logo_url: string | null;
}

export interface WorkspaceContext extends Workspace {
  permissions: string[];
}

export interface BusinessProfile {
  id: string;
  business_name: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  city: string | null;
  country: string | null;
  location: string | null;
  category: string | null;
  primary_category: string | null;
  secondary_categories: string[];
  logo_url: string | null;
  cover_url: string | null;
  status: string;
  updated_at: string;
}

/** Only these fields can be edited from the dashboard (the database enforces the same list). */
export type ProfilePatch = Partial<
  Pick<
    BusinessProfile,
    | "business_name" | "description" | "email" | "phone" | "website"
    | "city" | "country" | "location" | "primary_category" | "secondary_categories"
  >
>;

export type WorkspaceErrorCode = "unauthenticated" | "forbidden" | "invalid" | "changed" | "rule" | "unknown";

export class WorkspaceApiError extends Error {
  code: WorkspaceErrorCode;
  constructor(code: WorkspaceErrorCode, message: string) {
    super(message);
    this.name = "WorkspaceApiError";
    this.code = code;
  }
}

export type ReviewStatus = "draft" | "pending_review" | "approved" | "rejected";
export type PublicationStatus = "unpublished" | "published" | "paused" | "archived";
export type PublicationTarget = "published" | "paused" | "unpublished" | "archived";

export interface ExperienceItem {
  id: string;
  title: string;
  primary_category: string | null;
  secondary_categories: string[];
  cover_image_url: string | null;
  price: number;
  currency: string;
  review_status: ReviewStatus;
  publication_status: PublicationStatus;
  rejection_reason: string | null;
  suspended: boolean;
  booking_count: number;
  updated_at: string;
}

export interface ExperienceDetail {
  id: string;
  business_id: string;
  title: string;
  description: string;
  primary_category: string | null;
  secondary_categories: string[];
  location: string;
  city: string;
  country: string;
  address: string | null;
  price: number;
  currency: string;
  duration_minutes: number;
  min_guests: number;
  max_guests: number;
  languages: string[];
  includes: string[];
  excludes: string[];
  requirements: string[];
  cover_image_url: string | null;
  review_status: ReviewStatus;
  publication_status: PublicationStatus;
  rejection_reason: string | null;
  updated_at: string;
}

export type ExperiencePatch = Partial<Pick<ExperienceDetail,
  | "title" | "description" | "primary_category" | "secondary_categories" | "location" | "city" | "country" | "address"
  | "price" | "duration_minutes" | "min_guests" | "max_guests" | "languages" | "includes" | "excludes" | "requirements">>;

export type ReservationStatus = "pending" | "approved" | "declined" | "canceled" | "postponed" | "completed";

export interface BookingItem {
  booking_id: string;
  reference: string | null;
  experience_id: string;
  experience_title: string;
  reservation_status: ReservationStatus;
  attendance_status: "unmarked" | "attended" | "no_show";
  // The fields marked (3m) are null once the experience date is more than 3 months ago (host-access limit, migration 017):
  // only the guest name and booking reference remain.
  guests: number | null; // (3m)
  booking_date: string | null; // YYYY-MM-DD (3m)
  booking_time: string | null; // HH:MM:SS (3m)
  total_amount: number | null; // (3m)
  currency: string | null; // (3m)
  created_at: string | null; // (3m)
  guest_name: string | null;
  guest_email: string | null; // hidden after the 3-month window
  special_requests: string | null; // hidden after the 3-month window
  guest_details_visible: boolean;
  payment_status: string | null; // (3m)
  decline_reason: string | null;
  refund_status: RefundStatus | null;
  refund_amount: number | string | null;
}

export type RefundStatus = "awaiting_approval" | "requested" | "processing" | "succeeded" | "failed" | "not_needed";

export interface RefundPreview { percent: number; amount: number; currency: string; notifications_ready: boolean; needs_owner_approval: boolean }
export type BookingAction = "confirm" | "decline" | "cancel" | "attended" | "no_show";

export interface OverviewData {
  business_name: string;
  business_status: string;
  timezone: string;
  today: string;
  /** null when the role may not see money (no analytics permission) */
  revenue: { total: number; last30_total: number; currency: string; daily: { day: string; amount: number }[] } | null;
  bookings_total: number | null;
  recent_bookings: { booking_id: string; reference: string | null; guest_name: string | null; experience_title: string; reservation_status: ReservationStatus; booking_date: string | null; created_at: string | null }[] | null;
  active_experiences: number | null;
  experiences_total: number | null;
  rating: { average: number | null; count: number };
  onboarding: { has_description: boolean; has_experience: boolean; has_published: boolean };
}

// ---------------------------------------------------------------- Settings (migration 012)
export type BookingsTabPreference = "all" | "upcoming" | "pending" | "completed" | "cancelled";
export type NotificationKey = "new_bookings" | "booking_changes" | "account_alerts" | "product_updates";
export type AppLanguage = "en" | "es-mx";

export interface SettingsOverview {
  account: { full_name: string | null; email: string | null; phone: string | null };
  preferences: { language: AppLanguage | null; bookings_default_tab: BookingsTabPreference };
  business_timezone: string;
  notifications: Record<NotificationKey, boolean>;
  /** Only present for the owner (account.close). */
  closure: { id: string; status: string; requested_at: string; grace_ends_at: string } | null;
}

export type InvitableRole = "manager" | "staff";

export interface TeamMember { member_id: string; full_name: string | null; email: string | null; role: WorkspaceRole; joined_at: string; is_you: boolean }
export interface TeamInvitation { invitation_id: string; email: string; role: InvitableRole; created_at: string; expires_at: string }
export interface TeamData { can_manage: boolean; members: TeamMember[]; invitations: TeamInvitation[] }
export interface CreatedInvitation { invitation_id: string; token: string; expires_at: string; role: InvitableRole }
export interface InvitationPreview { business_name: string; role: InvitableRole }

// ---- Analytics (migration 013) ----
export interface AnalyticsDay { day: string; gross: number; bookings: number }
export interface AnalyticsData {
  timezone: string; today: string; currency: string;
  range: { from: string; to: string; days: number };
  previous: { from: string; to: string };
  gross: { current: number; previous: number; change_pct: number | null };
  refunded: number; net: number;
  bookings: { current: number; previous: number; cancelled: number; change_pct: number | null };
  average_value: number | null; paid_bookings: number; completed: number;
  daily: AnalyticsDay[];
  top_experiences: { experience_id: string; title: string; bookings: number }[];
  has_history: boolean;
}

// ---- Payouts (migration 014) ----
export type PayoutAccountState = "not_connected" | "onboarding_incomplete" | "action_required" | "under_review" | "connected";
export type TransferStatus = "created" | "reversed" | "failed";
export interface PayoutTransfer { id: string; created_at: string; amount: number; reversed_amount: number; currency: string; status: TransferStatus; booking_reference: string | null }
export interface PayoutsData {
  state: PayoutAccountState;
  account: { details_submitted: boolean; charges_enabled: boolean; payouts_enabled: boolean; requirements_due_count: number; disabled_reason: string | null; last_synced_at: string | null } | null;
  paid_out: number; currency: string;
  balance_available: boolean;
  transfers: PayoutTransfer[]; transfer_count: number; counted_transfers: number;
}

// ---- Verification Center (migration 015) ----
export type VerificationOverall = "action_required" | "in_review" | "verified" | "not_approved" | "suspended";
export type VerificationStepKey = "account_info" | "business_profile" | "identity" | "platform_review";
export type VerificationStepStatus = "completed" | "action" | "in_progress" | "not_started" | "rejected" | "suspended";
export interface VerificationStep {
  key: VerificationStepKey; status: VerificationStepStatus;
  missing?: string[];                                              // business_profile: which fields are empty
  state?: "not_started" | "requires_input" | "processing" | "verified" | "canceled"; // identity
  error_family?: "document" | "selfie" | "other" | null;           // identity
}
export interface VerificationData {
  overall: VerificationOverall; steps_done: number; steps_total: number;
  steps: VerificationStep[]; can_start_identity: boolean; payout_ready: boolean;
}
