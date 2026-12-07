// Pure mapping from database states to what the Payouts page says. No React or network code.
import type { PayoutAccountState, TransferStatus } from "./types";

export const PAGE_SIZE = 25;
export type Tone = "good" | "warn" | "bad" | "neutral";

export interface AccountView { badge: string; message: string; tone: Tone }

/** One place that decides the wording for every connection state (keys live in the `business` messages). */
export function accountView(state: PayoutAccountState): AccountView {
  switch (state) {
    case "connected": return { badge: "poBadgeConnected", message: "poMsgConnected", tone: "good" };
    case "under_review": return { badge: "poBadgeReview", message: "poMsgReview", tone: "warn" };
    case "action_required": return { badge: "poBadgeAction", message: "poMsgAction", tone: "bad" };
    case "onboarding_incomplete": return { badge: "poBadgeIncomplete", message: "poMsgIncomplete", tone: "warn" };
    default: return { badge: "poBadgeNone", message: "poMsgNone", tone: "neutral" };
  }
}

export interface TransferView { badge: string; tone: Tone }
/** Platform -> host transfer states. Bank-side states (in transit / paid) belong to Stripe and are not shown. */
export function transferView(status: TransferStatus): TransferView {
  switch (status) {
    case "created": return { badge: "poTrSent", tone: "good" };
    case "reversed": return { badge: "poTrReversed", tone: "warn" };
    default: return { badge: "poTrFailed", tone: "bad" };
  }
}

export const TONES: Record<Tone, { bg: string; fg: string }> = {
  good: { bg: "#c9f5e4", fg: "#0b5d3c" }, warn: { bg: "#fdf0bf", fg: "#8a6100" }, bad: { bg: "#fbd9d5", fg: "#9c1f16" }, neutral: { bg: "#e8eeee", fg: "#3f5251" },
};

/** Net amount a transfer still counts for after a reversal; failed transfers never count. */
export function netTransfer(t: { amount: number; reversed_amount: number; status: TransferStatus }): number {
  return t.status === "failed" ? 0 : Math.max(0, Number(t.amount) - Number(t.reversed_amount));
}

/** Join pages without repeating a transfer if the same one arrives twice (e.g. after a retry). */
export function mergePages<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const seen = new Set(existing.map((x) => x.id));
  return existing.concat(incoming.filter((x) => !seen.has(x.id)));
}

/**
 * Onboarding entry point, prepared but OFF. Turning this on is a deliberate step taken only after the client approves
 * the Connect architecture (account type, charge model, fees). While false the button is disabled and no Stripe call exists.
 */
export const PAYOUT_ONBOARDING_ENABLED = false;

/** Which label the (future) Stripe-hosted onboarding/update button carries for each account state. */
export function onboardingLabel(state: PayoutAccountState): string {
  switch (state) {
    case "onboarding_incomplete": return "poOnbContinue";
    case "action_required": return "poOnbUpdate";
    case "under_review":
    case "connected": return "poOnbManage";
    default: return "poOnbSetup";
  }
}
