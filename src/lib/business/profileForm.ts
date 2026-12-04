import type { BusinessProfile, ProfilePatch } from "./types";

export interface ProfileForm {
  business_name: string;
  description: string;
  email: string;
  phone: string;
  website: string;
  city: string;
  country: string;
  location: string;
  primary_category: string;
  secondary_categories: string[];
}

export type FormErrors = Partial<Record<keyof ProfileForm, string>>; // values are message keys

export const LIMITS = { name: 120, description: 2000, email: 254, phone: 30, website: 300, city: 100, country: 100, location: 200 } as const;

export function formFromProfile(p: BusinessProfile): ProfileForm {
  return {
    business_name: p.business_name ?? "",
    description: p.description ?? "",
    email: p.email ?? "",
    phone: p.phone ?? "",
    website: p.website ?? "",
    city: p.city ?? "",
    country: p.country ?? "",
    location: p.location ?? "",
    primary_category: p.primary_category ?? p.category ?? "",
    secondary_categories: p.secondary_categories ?? [],
  };
}

/** Mirrors the database rules so people get instant feedback. The database remains the real gatekeeper. */
export function validateForm(f: ProfileForm): FormErrors {
  const e: FormErrors = {};
  const name = f.business_name.trim();
  if (name.length < 2 || name.length > LIMITS.name) e.business_name = "errName";
  if (f.description.trim().length > LIMITS.description) e.description = "errDescription";
  const email = f.email.trim();
  if (email && (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) e.email = "errEmail";
  const phone = f.phone.trim();
  if (phone && !/^[0-9+()\-. ]{5,30}$/.test(phone)) e.phone = "errPhone";
  const web = f.website.trim();
  if (web && (web.length > LIMITS.website || !/^https?:\/\/\S+$/i.test(web))) e.website = "errWebsite";
  if (f.city.trim().length > LIMITS.city) e.city = "errTooLong";
  if (f.country.trim().length > LIMITS.country) e.country = "errTooLong";
  if (f.location.trim().length > LIMITS.location) e.location = "errTooLong";
  if (f.secondary_categories.length > 2) e.secondary_categories = "errSecondary";
  if (f.primary_category && f.secondary_categories.includes(f.primary_category)) e.secondary_categories = "errSecondaryRepeat";
  return e;
}

function same(a: string[], b: string[]) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export function isDirty(a: ProfileForm, b: ProfileForm): boolean {
  return Object.keys(buildPatch(a, b)).length > 0;
}

/** Sends only what changed. Empty optional text becomes null (cleared). */
export function buildPatch(original: ProfileForm, current: ProfileForm): ProfilePatch {
  const patch: Record<string, unknown> = {};
  const text = ["business_name", "description", "email", "phone", "website", "city", "country", "location", "primary_category"] as const;
  for (const k of text) {
    const next = current[k].trim();
    if (next !== original[k].trim()) {
      patch[k] = k === "business_name" ? next : next === "" ? null : next;
    }
  }
  if (!same(original.secondary_categories, current.secondary_categories)) patch.secondary_categories = current.secondary_categories;
  return patch as ProfilePatch;
}
