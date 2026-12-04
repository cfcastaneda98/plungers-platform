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

export type WorkspaceErrorCode = "unauthenticated" | "forbidden" | "invalid" | "changed" | "unknown";

export class WorkspaceApiError extends Error {
  code: WorkspaceErrorCode;
  constructor(code: WorkspaceErrorCode, message: string) {
    super(message);
    this.name = "WorkspaceApiError";
    this.code = code;
  }
}
