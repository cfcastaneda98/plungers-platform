import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  WorkspaceApiError,
  type AnalyticsData,
  type PayoutsData,
  type VerificationData,
  type BookingAction,
  type BookingItem,
  type BusinessProfile,
  type CreatedInvitation,
  type InvitableRole,
  type InvitationPreview,
  type NotificationKey,
  type OverviewData,
  type SettingsOverview,
  type TeamData,
  type ExperienceDetail,
  type ExperienceItem,
  type ExperiencePatch,
  type PublicationTarget,
  type RefundPreview,
  type ProfilePatch,
  type Workspace,
  type WorkspaceContext,
} from "./types";
import { checkImageFile, buildImagePath, objectPathFromUrl, MEDIA_BUCKET, type ImageKind } from "./imageUpload";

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

// ---------------------------------------------------------------- Settings, team and closure (migration 012)
// Every call below is a permission-checking database function. The screen only mirrors what the database allows.

export async function getSettingsOverview(businessId: string, client: SupabaseClient = supabase): Promise<SettingsOverview> {
  const { data, error } = await client.rpc("get_settings_overview", { p_business_id: businessId });
  if (error) throw toError(error);
  return data as SettingsOverview;
}

/** Name and phone only. E-mail changes go through Supabase Auth (see changeEmail). */
export async function updateMyAccount(patch: { full_name?: string; phone?: string | null }, client: SupabaseClient = supabase) {
  const { data, error } = await client.rpc("update_my_account", { p_patch: patch });
  if (error) throw toError(error);
  return data as SettingsOverview["account"];
}

export async function updateMyPreferences(patch: Partial<SettingsOverview["preferences"]>, client: SupabaseClient = supabase) {
  const { data, error } = await client.rpc("update_my_preferences", { p_patch: patch });
  if (error) throw toError(error);
  return data as SettingsOverview["preferences"];
}

export async function setNotificationPreference(businessId: string, key: NotificationKey, enabled: boolean, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("set_notification_preference", { p_business_id: businessId, p_event_key: key, p_enabled: enabled });
  if (error) throw toError(error);
}

export async function setBusinessTimezone(businessId: string, timezone: string, client: SupabaseClient = supabase): Promise<string> {
  const { data, error } = await client.rpc("set_business_timezone", { p_business_id: businessId, p_timezone: timezone });
  if (error) throw toError(error);
  return data as string;
}

export async function getBusinessTeam(businessId: string, client: SupabaseClient = supabase): Promise<TeamData> {
  const { data, error } = await client.rpc("get_business_team", { p_business_id: businessId });
  if (error) throw toError(error);
  return data as TeamData;
}

/** The raw token comes back exactly once. Only its hash is stored, so it cannot be shown again. */
export async function createBusinessInvitation(businessId: string, email: string, role: InvitableRole, client: SupabaseClient = supabase): Promise<CreatedInvitation> {
  const { data, error } = await client.rpc("create_business_invitation", { p_business_id: businessId, p_email: email, p_role: role });
  if (error) throw toError(error);
  return data as CreatedInvitation;
}

export async function revokeBusinessInvitation(invitationId: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("revoke_business_invitation", { p_invitation_id: invitationId });
  if (error) throw toError(error);
}

export async function setMemberRole(memberId: string, role: InvitableRole, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("set_business_member_role", { p_member_id: memberId, p_role: role });
  if (error) throw toError(error);
}

export async function removeMember(memberId: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("remove_business_member", { p_member_id: memberId });
  if (error) throw toError(error);
}

export async function previewInvitation(tokenHash: string, client: SupabaseClient = supabase): Promise<InvitationPreview> {
  const { data, error } = await client.rpc("preview_business_invitation", { p_token_hash: tokenHash });
  if (error) throw toError(error);
  return data as InvitationPreview;
}

/** Returns the id of the business the person joined. */
export async function acceptInvitation(tokenHash: string, client: SupabaseClient = supabase): Promise<string> {
  const { data, error } = await client.rpc("accept_business_invitation", { p_token_hash: tokenHash });
  if (error) throw toError(error);
  return data as string;
}

export async function requestBusinessClosure(businessId: string, reason: string | null, client: SupabaseClient = supabase) {
  const { data, error } = await client.rpc("request_business_closure", { p_business_id: businessId, p_reason: reason });
  if (error) throw toError(error);
  return data as { request_id: string; grace_ends_at: string; open_bookings: number };
}

export async function cancelBusinessClosure(businessId: string, client: SupabaseClient = supabase): Promise<void> {
  const { error } = await client.rpc("cancel_business_closure", { p_business_id: businessId });
  if (error) throw toError(error);
}

/** Analytics for a date range (YYYY-MM-DD, in the business time zone). The database refuses ranges over 366 days. */
export async function getBusinessAnalytics(businessId: string, from: string, to: string, client: SupabaseClient = supabase): Promise<AnalyticsData> {
  const { data, error } = await client.rpc("get_business_analytics", { p_business_id: businessId, p_from: from, p_to: to });
  if (error) throw toError(error);
  return data as AnalyticsData;
}

/** Payout account state, total paid out and transfer history (read only; owners only). */
export async function getBusinessPayouts(businessId: string, limit = 25, offset = 0, client: SupabaseClient = supabase): Promise<PayoutsData> {
  const { data, error } = await client.rpc("get_business_payouts", { p_business_id: businessId, p_limit: limit, p_offset: offset });
  if (error) throw toError(error);
  return data as PayoutsData;
}

/** Verification progress for the Verification Center (identity, platform approval and payout readiness stay separate). */
export async function getVerificationStatus(businessId: string, client: SupabaseClient = supabase): Promise<VerificationData> {
  const { data, error } = await client.rpc("get_verification_status", { p_business_id: businessId });
  if (error) throw toError(error);
  return data as VerificationData;
}

/** Asks the server for the signed-in owner's Stripe Identity page. Returns Stripe's URL (never stored); the caller redirects to it. */
export async function startIdentityVerification(businessId: string, client: SupabaseClient = supabase): Promise<string> {
  const { data: sess } = await client.auth.getSession();
  const token = sess.session?.access_token;
  if (!token) throw new WorkspaceApiError("unauthenticated", "Please sign in again.");
  const res = await fetch("/api/business/verification/identity", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ businessId }),
  });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
  if (!res.ok || !body.url) {
    const code = body.code === "forbidden" ? "forbidden" : body.code === "rule" ? "rule" : res.status === 401 ? "unauthenticated" : "unknown";
    throw new WorkspaceApiError(code as "forbidden" | "rule" | "unauthenticated" | "unknown", body.error || "Something went wrong.");
  }
  return body.url;
}

// ---- Image uploads (migration 016) ----
type StorageErr = { message?: string; statusCode?: string | number; status?: number } | null;
function storageError(error: StorageErr): WorkspaceApiError {
  const code = Number(error?.statusCode ?? error?.status ?? 0);
  const msg = (error?.message ?? "").toLowerCase();
  if (code === 401 || msg.includes("jwt")) return new WorkspaceApiError("unauthenticated", "Please sign in again.");
  if (code === 403 || msg.includes("row-level security") || msg.includes("not allowed") || msg.includes("unauthorized")) return new WorkspaceApiError("forbidden", "You don't have permission to change images.");
  if (code === 413 || msg.includes("too large") || msg.includes("exceeded")) return new WorkspaceApiError("invalid", "The image is too large.");
  return new WorkspaceApiError("unknown", "The upload failed.");
}

/** Checks the file, uploads it to the business's own folder and returns its public address and storage name. */
async function uploadImage(businessId: string, kind: ImageKind, file: File, client: SupabaseClient): Promise<{ url: string; path: string }> {
  const check = await checkImageFile(file);
  if (!check.ok) throw new WorkspaceApiError("invalid", check.problem);
  const path = buildImagePath(businessId, kind, check.ext, crypto.randomUUID());
  const { error } = await client.storage.from(MEDIA_BUCKET).upload(path, file, { contentType: check.contentType, upsert: false, cacheControl: "31536000" });
  if (error) throw storageError(error as StorageErr);
  return { url: client.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl, path };
}

/** Best effort: removing a file that is no longer used must never fail the visible action. */
async function discardImage(path: string | null, client: SupabaseClient) {
  if (!path) return;
  try { await client.storage.from(MEDIA_BUCKET).remove([path]); } catch { /* leftover file is harmless */ }
}

/** Upload a logo/cover (file) or remove it (file = null). Returns the refreshed profile. */
export async function changeBusinessImage(businessId: string, kind: "logo" | "cover", file: File | null, previousUrl: string | null, client: SupabaseClient = supabase): Promise<BusinessProfile> {
  const up = file ? await uploadImage(businessId, kind, file, client) : null;
  const { data, error } = await client.rpc("set_business_image", { p_business_id: businessId, p_kind: kind, p_url: up?.url ?? null });
  if (error) { await discardImage(up?.path ?? null, client); throw toError(error); }
  await discardImage(objectPathFromUrl(previousUrl, businessId), client);
  return data as BusinessProfile;
}

/** Upload an experience cover photo (file) or remove it (file = null). Returns the refreshed experience. */
export async function changeExperienceCover(exp: { id: string; business_id: string; updated_at: string; cover_image_url: string | null }, file: File | null, client: SupabaseClient = supabase): Promise<ExperienceDetail> {
  const up = file ? await uploadImage(exp.business_id, "experience", file, client) : null;
  const { data, error } = await client.rpc("set_experience_cover", { p_experience_id: exp.id, p_url: up?.url ?? null, p_expected_updated_at: exp.updated_at });
  if (error) { await discardImage(up?.path ?? null, client); throw toError(error); }
  await discardImage(objectPathFromUrl(exp.cover_image_url, exp.business_id), client);
  return data as ExperienceDetail;
}
