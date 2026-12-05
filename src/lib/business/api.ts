import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  WorkspaceApiError,
  type BookingItem,
  type BusinessProfile,
  type OverviewData,
  type ExperienceDetail,
  type ExperienceItem,
  type ExperiencePatch,
  type PublicationTarget,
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
