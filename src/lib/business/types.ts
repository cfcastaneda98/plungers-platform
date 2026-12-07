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
  guests: number;
  booking_date: string; // YYYY-MM-DD
  booking_time: string | null; // HH:MM:SS
  total_amount: number;
  currency: string;
  created_at: string;
  guest_name: string | null;
  guest_email: string | null; // hidden after the 3-month window
  special_requests: string | null; // hidden after the 3-month window
  guest_details_visible: boolean;
  payment_status: string;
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
  recent_bookings: { booking_id: string; reference: string | null; guest_name: string | null; experience_title: string; reservation_status: ReservationStatus; booking_date: string; created_at: string }[] | null;
  active_experiences: number | null;
  experiences_total: number | null;
  rating: { average: number | null; count: number };
  onboarding: { has_description: boolean; has_experience: boolean; has_published: boolean };
}
