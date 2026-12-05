import type { ExperienceDetail, ExperiencePatch } from "./types";

export interface ExperienceForm {
  title: string;
  description: string;
  primary_category: string;
  secondary_categories: string[];
  price: string;
  duration_minutes: string;
  min_guests: string;
  max_guests: string;
  languages: string[];
  location: string;
  city: string;
  country: string;
  address: string;
  includes: string; // one item per line
  excludes: string;
  requirements: string;
}

export type ExperienceFormErrors = Partial<Record<keyof ExperienceForm, string>>; // values are message keys

export const LANGUAGE_OPTIONS = ["English", "Spanish", "French", "German", "Portuguese", "Italian", "Japanese", "Mandarin"] as const;

export const emptyExperienceForm = (): ExperienceForm => ({
  title: "", description: "", primary_category: "", secondary_categories: [], price: "", duration_minutes: "120",
  min_guests: "1", max_guests: "10", languages: ["English"], location: "", city: "", country: "", address: "",
  includes: "", excludes: "", requirements: "",
});

export function formFromExperience(e: ExperienceDetail): ExperienceForm {
  return {
    title: e.title, description: e.description, primary_category: e.primary_category ?? "", secondary_categories: e.secondary_categories ?? [],
    price: String(e.price), duration_minutes: String(e.duration_minutes), min_guests: String(e.min_guests), max_guests: String(e.max_guests),
    languages: e.languages ?? [], location: e.location, city: e.city, country: e.country, address: e.address ?? "",
    includes: (e.includes ?? []).join("\n"), excludes: (e.excludes ?? []).join("\n"), requirements: (e.requirements ?? []).join("\n"),
  };
}

const lines = (s: string) => {
  const out: string[] = [];
  for (const raw of s.split("\n")) { const v = raw.trim(); if (v && !out.includes(v)) out.push(v); }
  return out;
};
const int = (s: string) => (/^\d+$/.test(s.trim()) ? parseInt(s.trim(), 10) : NaN);

/** Mirrors the database rules for instant feedback. The database remains the real gatekeeper. */
export function validateExperience(f: ExperienceForm): ExperienceFormErrors {
  const e: ExperienceFormErrors = {};
  const title = f.title.trim();
  if (title.length < 3 || title.length > 120) e.title = "edErrTitle";
  const d = f.description.trim();
  if (d.length < 20 || d.length > 5000) e.description = "edErrDescription";
  if (!f.primary_category) e.primary_category = "edErrCategory";
  if (f.secondary_categories.length > 2 || (f.primary_category && f.secondary_categories.includes(f.primary_category))) e.secondary_categories = "edErrSecondary";
  const price = Number(f.price);
  if (!f.price.trim() || !Number.isFinite(price) || price <= 0 || price > 100000) e.price = "edErrPrice";
  const dur = int(f.duration_minutes);
  if (!(dur >= 15 && dur <= 1440)) e.duration_minutes = "edErrDuration";
  const min = int(f.min_guests), max = int(f.max_guests);
  if (!(min >= 1) || !(max <= 100) || !(min <= max)) { e.min_guests = "edErrGuests"; e.max_guests = "edErrGuests"; }
  if (f.languages.length < 1) e.languages = "edErrLanguages";
  if (f.location.trim().length < 2 || f.location.trim().length > 200) e.location = "edErrLocation";
  if (!f.city.trim() || f.city.trim().length > 100) e.city = "edErrCity";
  if (!f.country.trim() || f.country.trim().length > 100) e.country = "edErrCountry";
  if (f.address.trim().length > 200) e.address = "edErrAddress";
  for (const k of ["includes", "excludes", "requirements"] as const) {
    const items = lines(f[k]);
    if (items.length > 20 || items.some((i) => i.length > 200)) e[k] = "edErrList";
  }
  return e;
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

function fullPatch(f: ExperienceForm): ExperiencePatch {
  return {
    title: f.title.trim(), description: f.description.trim(), primary_category: f.primary_category, secondary_categories: f.secondary_categories,
    location: f.location.trim(), city: f.city.trim(), country: f.country.trim(), address: f.address.trim() || null,
    price: Number(f.price), duration_minutes: int(f.duration_minutes), min_guests: int(f.min_guests), max_guests: int(f.max_guests),
    languages: f.languages, includes: lines(f.includes), excludes: lines(f.excludes), requirements: lines(f.requirements),
  } as ExperiencePatch;
}

/** For creating: everything. For editing: only what changed. */
export function buildExperiencePatch(original: ExperienceForm | null, current: ExperienceForm): ExperiencePatch {
  const full = fullPatch(current);
  if (!original) return full;
  const before = fullPatch(original);
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(full) as (keyof ExperiencePatch)[]) {
    const a = full[k], b = before[k];
    const equal = Array.isArray(a) && Array.isArray(b) ? same(a as string[], b as string[]) : a === b;
    if (!equal) out[k] = a;
  }
  return out as ExperiencePatch;
}

export const isExperienceDirty = (original: ExperienceForm | null, current: ExperienceForm) =>
  Object.keys(buildExperiencePatch(original, current)).length > 0;
