import type { BookingAction, BookingItem } from "./types";

export type BookingTab = "all" | "upcoming" | "pending" | "completed" | "cancelled";

/** Today's date (YYYY-MM-DD) in Mountain Time, the current default for the dashboard. */
export function todayInMountainTime(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Denver", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Upcoming = confirmed or pending reservations whose date is today or later. */
export const isUpcoming = (b: BookingItem, today: string) =>
  (b.reservation_status === "approved" || b.reservation_status === "pending") && b.booking_date !== null && b.booking_date >= today;

export function matchesTab(b: BookingItem, tab: BookingTab, today: string): boolean {
  switch (tab) {
    case "all": return true;
    case "upcoming": return isUpcoming(b, today);
    case "pending": return b.reservation_status === "pending";
    case "completed": return b.reservation_status === "completed";
    case "cancelled": return b.reservation_status === "canceled" || b.reservation_status === "declined";
  }
}

export function kpis(items: BookingItem[], today: string) {
  return {
    total: items.length,
    upcoming: items.filter((b) => isUpcoming(b, today)).length,
    pending: items.filter((b) => b.reservation_status === "pending").length,
    completed: items.filter((b) => b.reservation_status === "completed").length,
  };
}

export function matchesSearch(b: BookingItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [b.guest_name ?? "", b.reference ?? "", b.experience_title].some((v) => v.toLowerCase().includes(q));
}

/** Stops spreadsheet programs from running a cell as a formula (CSV injection). */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export const CSV_HEADERS = ["Reference", "Experience", "Guest", "Guest email", "Guests", "Date", "Time", "Status", "Payment", "Total", "Currency", "Booked on"] as const;

/** Only approved, non-sensitive fields. Never ID documents, payment ids or special requests. */
export function bookingsToCsv(items: BookingItem[]): string {
  const rows = items.map((b) => [
    b.reference, b.experience_title, b.guest_name, b.guest_details_visible ? b.guest_email : "", b.guests ?? "", b.booking_date ?? "",
    (b.booking_time ?? "").slice(0, 5), b.reservation_status, b.payment_status ?? "", b.total_amount === null ? "" : b.total_amount.toFixed(2), b.currency ?? "", b.created_at ? b.created_at.slice(0, 10) : "",
  ]);
  return "﻿" + [CSV_HEADERS as readonly unknown[], ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/**
 * Which buttons to show. This only mirrors the rules enforced by the database (migration 011); the database decides.
 * `can` is the workspace permission check.
 */
export function availableActions(b: BookingItem, today: string, can: (permission: string) => boolean): BookingAction[] {
  const out: BookingAction[] = [];
  if (b.booking_date === null) return out; // older than 3 months: the host only sees name and reference
  const s = b.reservation_status;
  if (s === "pending" && b.booking_date >= today && can("booking.confirm")) out.push("confirm");
  if (s === "pending" && can("booking.confirm")) out.push("decline");
  if ((s === "pending" || s === "approved") && b.booking_date >= today && can("booking.cancel")) out.push("cancel");
  if ((s === "approved" || s === "completed") && b.booking_date <= today && can("booking.attendance")) {
    if (b.attendance_status !== "attended") out.push("attended");
    if (b.attendance_status !== "no_show") out.push("no_show");
  }
  return out;
}

/** A refund that exists in our system but has not reached Stripe yet (or needs another try). */
export const refundOpen = (b: BookingItem) =>
  b.refund_status === "awaiting_approval" || b.refund_status === "requested" || b.refund_status === "failed" || b.refund_status === "processing";

/** Only owners (booking.refund) may send it. */
export const canSendRefund = (b: BookingItem, can: (permission: string) => boolean) => refundOpen(b) && can("booking.refund");
