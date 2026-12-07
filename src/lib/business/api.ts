import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  WorkspaceApiError,
  type BookingAction,
  type BookingItem,
  type BusinessProfile,
  type OverviewData,
  type ExperienceDetail,
  type ExperienceItem,
  type ExperiencePatch,
  type PublicationTarget,
  type RefundPreview,
  type ProfilePatch,
  type Workspace,
  type WorkspaceContext,
} from "./types";

// Every call goes through a permission-checking database function (migration 006).
// Nothing here reads business tables directly.

function toError(error: { code?: string; message?: string }): WorkspaceApiError {
  switch (error.code) {
    case "28000": return new WorkspaceApiError("unauthenticated", "Not signed in");
    case "42501": return new WorkspaceApiError("forbidden", "Permission denied");
    case "22023": return new WorkspaceApiError("invalid", error.message || "Invalid input");
    case "40001": return new WorkspaceApiError("changed", "Profile changed elsewhere");
    case "P0001": return new WorkspaceApiError("rule", error.message || "Not allowed in the current state");
    default: return new WorkspaceApiError("unknown", "Something went wrong");
  }
}

export async function getMyWorkspaces(client: SupabaseClient = supabase): Promise<Workspace[]> {
  const { data, error } = await client.rpc("get_my_workspaces");
  if (error) throw toError(error);
  return (data ?? []) as Workspace[];
}

/** Returns null when the user is not an active member of this business. */
export async function getWorkspaceContext(businessId: string, client: SupabaseClient = supabase): Promise<WorkspaceContext | null> {
  const { data, error } = await client.rpc("get_workspace_context", { p_business_id: businessId });
  if (error) throw toError(error);
  return (data as WorkspaceContext | null) ?? null;
}

export async function getBusinessProfile(businessId: string, client: SupabaseClient = supabase): Promise<BusinessProfile | null> {
  const { data, error } = await client.rpc("get_business_profile", { p_business_id: businessId });
  if (error) throw toError(error);
  return (data as BusinessProfile | null) ?? null;
}

export async function updateBusinessProfile(
  businessId: string,
  patch: ProfilePatch,
  expectedUpdatedAt: string,
  client: SupabaseClient = supabase,
): Promise<BusinessProfile> {
  const { data, error } = await client.rpc("update_business_profile", {
    p_business_id: businessId,
    p_patch: patch,
    p_expected_updated_at: expectedUpdatedAt,
  });
  if (error) throw toError(error);
  return data as BusinessProfile;
}

export async function getBusinessExperiences(businessId: string, client: SupabaseClient = supabase): Promise<ExperienceItem[]> {
  const { data, error } = await client.rpc("get_business_experiences", { p_business_id: businessId });
  if (error) throw toError(error);
  return ((data as { items?: ExperienceItem[] } | null)?.items ?? []).map((i) => ({ ...i, price: Number(i.price) }));
}

/** Publish / pause / unpublish / archive. The database decides whether it is allowed. */
export async function setExperiencePublication(experienceId: string, target: PublicationTarget, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("set_experience_publication", { p_experience_id: experienceId, p_target: target });
  if (error) throw toError(error);
}

export async function submitExperienceForReview(experienceId: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("submit_experience_for_review", { p_experience_id: experienceId });
  if (error) throw toError(error);
}

const toDetail = (d: ExperienceDetail): ExperienceDetail => ({ ...d, price: Number(d.price) });

/** Returns null when the experience does not exist or the user may not see it (the database answers both the same way). */
export async function getExperienceForEdit(experienceId: string, client: SupabaseClient = supabase): Promise<ExperienceDetail | null> {
  const { data, error } = await client.rpc("get_experience_for_edit", { p_experience_id: experienceId });
  if (error) {
    if (error.code === "42501") return null;
    throw toError(error);
  }
  return data ? toDetail(data as ExperienceDetail) : null;
}

export async function createExperience(businessId: string, data: ExperiencePatch, client: SupabaseClient = supabase): Promise<ExperienceDetail> {
  const { data: row, error } = await client.rpc("create_experience", { p_business_id: businessId, p_data: data });
  if (error) throw toError(error);
  return toDetail(row as ExperienceDetail);
}

export async function updateExperience(experienceId: string, patch: ExperiencePatch, expectedUpdatedAt: string, client: SupabaseClient = supabase): Promise<ExperienceDetail> {
  const { data, error } = await client.rpc("update_experience", { p_experience_id: experienceId, p_patch: patch, p_expected_updated_at: expectedUpdatedAt });
  if (error) throw toError(error);
  return toDetail(data as ExperienceDetail);
}

export async function getBusinessBookings(businessId: string, client: SupabaseClient = supabase): Promise<BookingItem[]> {
  const { data, error } = await client.rpc("get_business_bookings", { p_business_id: businessId });
  if (error) throw toError(error);
  return ((data as { items?: BookingItem[] } | null)?.items ?? []).map((b) => ({ ...b, total_amount: Number(b.total_amount) }));
}

export async function getBusinessOverview(businessId: string, client: SupabaseClient = supabase): Promise<OverviewData> {
  const { data, error } = await client.rpc("get_business_overview", { p_business_id: businessId });
  if (error) throw toError(error);
  const d = data as OverviewData;
  return {
    ...d,
    revenue: d.revenue ? { ...d.revenue, total: Number(d.revenue.total), last30_total: Number(d.revenue.last30_total), daily: d.revenue.daily.map((x) => ({ day: x.day, amount: Number(x.amount) })) } : null,
    rating: { average: d.rating.average === null ? null : Number(d.rating.average), count: d.rating.count },
  };
}

/** Confirm / decline / cancel / attendance. The database checks permission, state, date and policy; nothing here is trusted. */
export async function bookingAction(bookingId: string, action: BookingAction, reason?: string, client: SupabaseClient = supabase): Promise<{ refund_status: string | null; refund_amount: number | null }> {
  const { data, error } = await client.rpc("host_booking_action", { p_booking_id: bookingId, p_action: action, p_reason: reason ?? null });
  if (error) throw toError(error);
  const d = data as { refund_status?: string | null; refund_amount?: number | string | null } | null;
  return { refund_status: d?.refund_status ?? null, refund_amount: d?.refund_amount == null ? null : Number(d.refund_amount) };
}

/** What a decline / cancel would refund under the current policy (shown before the host confirms). */
export async function getRefundPreview(bookingId: string, action: "decline" | "cancel", client: SupabaseClient = supabase): Promise<RefundPreview> {
  const { data, error } = await client.rpc("get_refund_preview", { p_booking_id: bookingId, p_action: action });
  if (error) throw toError(error);
  const d = data as RefundPreview;
  return { ...d, amount: Number(d.amount) };
}

/**
 * Asks our server to send a queued refund to Stripe. `expectedAmount` is exactly what the person confirmed on screen;
 * if the real amount differs the server refuses (code "changed").
 */
export async function processBookingRefund(bookingId: string, expectedAmount: number, client: SupabaseClient = supabase): Promise<"refunded" | "pending" | "not_needed"> {
  const { data: sess } = await client.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new WorkspaceApiError("unauthenticated", "Not signed in");
  let res: Response;
  try {
    res = await fetch("/api/business/refund", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ bookingId, expectedAmount }) });
  } catch {
    throw new WorkspaceApiError("unknown", "Network error");
  }
  const body = (await res.json().catch(() => ({}))) as { state?: string; code?: string };
  if (res.ok) return body.state === "refunded" || body.state === "not_needed" ? body.state : "pending";
  if (res.status === 401) throw new WorkspaceApiError("unauthenticated", "Not signed in");
  if (res.status === 403) throw new WorkspaceApiError("forbidden", "Permission denied");
  if (res.status === 409 && body.code === "amount_changed") throw new WorkspaceApiError("changed", "Amount changed");
  if (res.status === 409) throw new WorkspaceApiError("rule", body.code ?? "Nothing to refund");
  throw new WorkspaceApiError("unknown", "Refund failed");
}

/**
 * Tells the server to send any queued guest e-mails now. Best effort: a retry job also sends them.
 * Returns how e-mail is configured: "test" (copies go to a test address, guests are NOT e-mailed), "production",
 * or null (not configured: messages stay queued).
 */
export async function sendQueuedNotifications(client: SupabaseClient = supabase): Promise<"test" | "production" | null> {
  try {
    const { data: sess } = await client.auth.getSession();
    const token = sess.session?.access_token;
    if (!token) return null;
    const res = await fetch("/api/business/notify", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    const body = (await res.json()) as { configured?: boolean; mode?: string | null };
    return body.configured && (body.mode === "test" || body.mode === "production") ? body.mode : null;
  } catch {
    return null; // the retry job will send them
  }
}
