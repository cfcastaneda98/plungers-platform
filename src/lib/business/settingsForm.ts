// Pure helpers for the Settings page and the invitation page. They mirror the database rules (migration 012) so people get
// instant feedback; the database remains the real gatekeeper. No React or network code here, so it is easy to test.

import type { BookingsTabPreference, InvitableRole, NotificationKey } from "./types";

export type FieldProblem = "required" | "tooLong" | "badChars" | "badFormat" | "tooShort";

const hasBadChars = (v: string) => /[<>]/.test(v) || /[\u0000-\u001f\u007f]/.test(v);

/** Account holder name: 1 to 120 characters, no < > or control characters. */
export function nameProblem(value: string): FieldProblem | null {
  const v = value.trim();
  if (!v) return "required";
  if (v.length > 120) return "tooLong";
  if (hasBadChars(v)) return "badChars";
  return null;
}

/** Phone is optional. When present: 7 to 20 characters of digits, spaces and + ( ) - . */
export function phoneProblem(value: string): FieldProblem | null {
  const v = value.trim();
  if (!v) return null;
  return /^[0-9+()\-. ]{7,20}$/.test(v) ? null : "badFormat";
}

/** Invitation e-mail: same shape the database accepts. */
export function inviteEmailProblem(value: string): FieldProblem | null {
  const v = value.trim().toLowerCase();
  if (!v) return "required";
  if (v.length > 254) return "tooLong";
  return /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(v) ? null : "badFormat";
}

/** Closure reason is optional. When present: 3 to 500 characters, no < > or control characters. */
export function closureReasonProblem(value: string): FieldProblem | null {
  const v = value.trim();
  if (!v) return null;
  if (v.length < 3) return "tooShort";
  if (v.length > 500) return "tooLong";
  if (hasBadChars(v)) return "badChars";
  return null;
}

/** Same password rules as sign-up: at least 8 characters, one uppercase letter, one number. */
export const PASSWORD_RULES: { key: "pwLen" | "pwUpper" | "pwNumber"; test: (p: string) => boolean }[] = [
  { key: "pwLen", test: (p) => p.length >= 8 },
  { key: "pwUpper", test: (p) => /[A-Z]/.test(p) },
  { key: "pwNumber", test: (p) => /[0-9]/.test(p) },
];
export const passwordFailures = (p: string) => PASSWORD_RULES.filter((r) => !r.test(p)).map((r) => r.key);

export const NOTIFICATION_KEYS: NotificationKey[] = ["new_bookings", "booking_changes", "account_alerts", "product_updates"];
export const BOOKING_TABS: BookingsTabPreference[] = ["all", "upcoming", "pending", "completed", "cancelled"];
export const INVITABLE_ROLES: InvitableRole[] = ["manager", "staff"];

/** Time zones offered in the picker (all exist in the database's list). A zone already saved but not listed is added by the page. */
export const TIMEZONES = [
  "America/Denver", "America/Ciudad_Juarez", "America/Chicago", "America/New_York", "America/Los_Angeles", "America/Phoenix",
  "America/Mexico_City", "America/Monterrey", "America/Chihuahua", "America/Hermosillo", "America/Tijuana", "UTC",
];
export const timezoneOptions = (current: string): string[] => (TIMEZONES.includes(current) ? TIMEZONES : [current, ...TIMEZONES]);

/**
 * The link the owner copies. The token sits after "#", which browsers never send to any server, so it stays out of
 * server logs and analytics. The invitation page moves it into storage and removes it from the address bar.
 */
export const inviteLink = (origin: string, token: string) => `${origin.replace(/\/+$/, "")}/invite#${token}`;

/** Accept only the shape the database generates: 64 lower-case hex characters. */
export const isValidToken = (token: string | null | undefined): token is string => !!token && /^[0-9a-f]{64}$/.test(token);

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- remembering an invitation while the person signs in or confirms their e-mail (possibly in another tab) ----
const KEY = "plungers_pending_invite";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // same as the invitation's lifetime
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function rememberInvite(token: string, store: Store, now = Date.now()): void {
  try { store.setItem(KEY, JSON.stringify({ token, at: now })); } catch { /* storage unavailable: the link can be opened again */ }
}
export function recallInvite(store: Store, now = Date.now()): string | null {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { token?: unknown; at?: unknown };
    if (typeof v.token === "string" && typeof v.at === "number" && isValidToken(v.token) && now - v.at <= MAX_AGE_MS && now >= v.at) return v.token;
    store.removeItem(KEY);
    return null;
  } catch { return null; }
}
export function forgetInvite(store: Store): void {
  try { store.removeItem(KEY); } catch { /* nothing to do */ }
}

/** Which message the invitation page shows for a failed accept/preview. Based on the stable database messages. */
export type InviteFailure = "unauthenticated" | "wrongEmail" | "confirmEmail" | "alreadyMember" | "invalid" | "unknown";
export function classifyInviteError(error: { code?: string; message?: string }): InviteFailure {
  if (error.code === "unauthenticated") return "unauthenticated";
  if (error.code === "forbidden") return "wrongEmail";
  if (error.code === "rule") {
    const m = (error.message ?? "").toLowerCase();
    if (m.includes("confirm your e-mail")) return "confirmEmail";
    if (m.includes("already a member")) return "alreadyMember";
    return "invalid";
  }
  return "unknown";
}
