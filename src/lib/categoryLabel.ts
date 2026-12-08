"use client";
import { useTranslations } from "next-intl";
import { CATEGORY_SLUG_MAP } from "@/lib/constants";

/** Translated display name for a category. Stored values stay in English (filters and the database use them); only what is shown changes.
 *  Unknown or legacy values (e.g. "Food & Drink") fall back to the original text. */
export function useCategoryLabel() {
  const t = useTranslations("categories");
  return (label: string | null | undefined): string => {
    if (!label) return "";
    const slug = CATEGORY_SLUG_MAP[label];
    return slug && t.has(slug) ? t(slug) : label;
  };
}
