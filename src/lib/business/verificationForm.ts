// Pure mapping from verification data to what the Verification Center says. No React or network code.
// Identity, Plungers approval and payout eligibility are three separate things; this file never merges them.
import type { VerificationOverall, VerificationStep } from "./types";
import type { Tone } from "./payoutsForm";

export interface StepView {
  badge: string; tone: Tone; message: string;
  /** Extra values for the message (e.g. the missing profile fields, already translated by the page). */
  action: null | { kind: "settings" | "profile" | "identity"; label: string };
}

const FIELD_KEYS: Record<string, string> = { description: "vfFieldDescription", city: "vfFieldCity", country: "vfFieldCountry", primary_category: "vfFieldCategory" };
export const missingFieldKeys = (missing: string[] | undefined): string[] => (missing ?? []).map((m) => FIELD_KEYS[m]).filter(Boolean);

export function overallView(overall: VerificationOverall): { badge: string; tone: Tone; next: string } {
  switch (overall) {
    case "verified": return { badge: "vfOverallVerified", tone: "good", next: "vfNextVerified" };
    case "in_review": return { badge: "vfOverallReview", tone: "warn", next: "vfNextReview" };
    case "not_approved": return { badge: "vfOverallNotApproved", tone: "bad", next: "vfNextClosed" };
    case "suspended": return { badge: "vfOverallSuspended", tone: "bad", next: "vfNextClosed" };
    default: return { badge: "vfOverallAction", tone: "warn", next: "vfNextAction" };
  }
}

/** Wording and call to action for one checklist step. Unknown inputs fall back to the cautious "not completed" view. */
export function stepView(step: VerificationStep, canStartIdentity: boolean): StepView {
  const done = step.status === "completed";
  switch (step.key) {
    case "account_info":
      return done ? { badge: "vfCompleted", tone: "good", message: "vfAccountDone", action: null }
                  : { badge: "vfNotCompleted", tone: "warn", message: "vfAccountTodo", action: { kind: "settings", label: "vfGoSettings" } };
    case "business_profile":
      return done ? { badge: "vfCompleted", tone: "good", message: "vfProfileDone", action: null }
                  : { badge: "vfNotCompleted", tone: "warn", message: "vfProfileTodo", action: { kind: "profile", label: "vfGoProfile" } };
    case "identity": {
      if (done) return { badge: "vfCompleted", tone: "good", message: "vfIdentityDone", action: null };
      if (step.state === "processing") return { badge: "vfInProgress", tone: "warn", message: "vfIdentityProcessing", action: null };
      const start = (label: string): StepView["action"] => (canStartIdentity ? { kind: "identity", label } : null);
      if (step.state === "requires_input") {
        const message = step.error_family === "document" ? "vfIdentityDocument" : step.error_family === "selfie" ? "vfIdentitySelfie" : "vfIdentityContinue";
        return { badge: "vfNotCompleted", tone: "warn", message: canStartIdentity ? message : "vfIdentityOwnerOnly", action: start("vfTryAgain") };
      }
      if (step.state === "canceled") return { badge: "vfNotCompleted", tone: "warn", message: canStartIdentity ? "vfIdentityCanceled" : "vfIdentityOwnerOnly", action: start("vfStartAgain") };
      return { badge: "vfNotCompleted", tone: "warn", message: canStartIdentity ? "vfIdentityTodo" : "vfIdentityOwnerOnly", action: start("vfStart") };
    }
    default:
      switch (step.status) {
        case "completed": return { badge: "vfApproved", tone: "good", message: "vfPlatformApproved", action: null };
        case "in_progress": return { badge: "vfInReview", tone: "warn", message: "vfPlatformReview", action: null };
        case "rejected": return { badge: "vfNotApproved", tone: "bad", message: "vfPlatformRejected", action: null };
        case "suspended": return { badge: "vfSuspended", tone: "bad", message: "vfPlatformSuspended", action: null };
        default: return { badge: "vfNotStarted", tone: "neutral", message: "vfPlatformTodo", action: null };
      }
  }
}

export const progressPercent = (done: number, total: number) => (total > 0 ? Math.max(0, Math.min(100, Math.round((done / total) * 100))) : 0);

/** After coming back from Stripe the result may take a moment: poll a few times, then stop. */
export const POLL_MS = 4000;
export const POLL_MAX = 15;
export const shouldPoll = (identityState: string | undefined, returned: boolean, tries: number) => (identityState === "processing" || (returned && identityState !== "verified")) && tries < POLL_MAX;
