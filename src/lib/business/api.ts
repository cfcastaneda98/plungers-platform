import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  WorkspaceApiError,
  type BusinessProfile,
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
