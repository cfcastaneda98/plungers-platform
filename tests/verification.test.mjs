import test from "node:test";
import assert from "node:assert/strict";
import { stepView, overallView, progressPercent, shouldPoll, missingFieldKeys, POLL_MAX } from "../src/lib/business/verificationForm.ts";
import { startIdentity, syncIdentitySession, isStripeIdentityUrl, isIdentityStatus, IDENTITY_EVENTS } from "../src/lib/identity/identityFlow.ts";

const id = (o = {}) => ({ key: "identity", status: "action", state: "not_started", ...o });

test("identity step: start, continue, retry, owner-only", () => {
  assert.equal(stepView(id(), true).action.label, "vfStart");
  assert.equal(stepView(id(), false).action, null);
  assert.equal(stepView(id(), false).message, "vfIdentityOwnerOnly");
  assert.equal(stepView(id({ state: "requires_input", error_family: "document" }), true).message, "vfIdentityDocument");
  assert.equal(stepView(id({ state: "requires_input", error_family: "selfie" }), true).message, "vfIdentitySelfie");
  assert.equal(stepView(id({ state: "requires_input", error_family: null }), true).message, "vfIdentityContinue");
  assert.equal(stepView(id({ state: "canceled" }), true).action.label, "vfStartAgain");
  const p = stepView(id({ state: "processing", status: "in_progress" }), true);
  assert.equal(p.action, null); assert.equal(p.badge, "vfInProgress");
  const d = stepView(id({ state: "verified", status: "completed" }), true);
  assert.equal(d.badge, "vfCompleted"); assert.equal(d.action, null);
});
test("platform review states never offer an action", () => {
  for (const [s, b] of [["completed", "vfApproved"], ["in_progress", "vfInReview"], ["rejected", "vfNotApproved"], ["suspended", "vfSuspended"], ["not_started", "vfNotStarted"]]) {
    const v = stepView({ key: "platform_review", status: s }, true);
    assert.equal(v.badge, b); assert.equal(v.action, null);
  }
});
test("account and profile steps link to the right place", () => {
  assert.equal(stepView({ key: "account_info", status: "action" }, true).action.kind, "settings");
  assert.equal(stepView({ key: "business_profile", status: "action" }, true).action.kind, "profile");
  assert.equal(stepView({ key: "business_profile", status: "completed" }, true).action, null);
});
test("overall badges", () => {
  assert.equal(overallView("action_required").badge, "vfOverallAction");
  assert.equal(overallView("verified").tone, "good");
  assert.equal(overallView("suspended").tone, "bad");
  assert.equal(overallView("bogus").badge, "vfOverallAction");
});
test("progress and fields", () => {
  assert.equal(progressPercent(2, 4), 50); assert.equal(progressPercent(0, 0), 0); assert.equal(progressPercent(9, 4), 100);
  assert.deepEqual(missingFieldKeys(["city", "zzz", "primary_category"]), ["vfFieldCity", "vfFieldCategory"]);
});
test("polling stops", () => {
  assert.equal(shouldPoll("processing", false, 0), true);
  assert.equal(shouldPoll("verified", true, 0), false);
  assert.equal(shouldPoll("not_started", true, 0), true);
  assert.equal(shouldPoll("not_started", false, 0), false);
  assert.equal(shouldPoll("processing", false, POLL_MAX), false);
});
test("only Stripe URLs are accepted", () => {
  assert.equal(isStripeIdentityUrl("https://verify.stripe.com/start/test_abc"), true);
  for (const u of ["http://verify.stripe.com/x", "https://evil.com/verify.stripe.com", "https://stripe.com.evil.com/x", "javascript:alert(1)", null, 5, "https://x.com"]) assert.equal(isStripeIdentityUrl(u), false);
});
test("events and statuses", () => {
  assert.equal(IDENTITY_EVENTS.size, 4); assert.equal(IDENTITY_EVENTS.has("identity.verification_session.redacted"), false);
  assert.equal(isIdentityStatus("verified"), true); assert.equal(isIdentityStatus("hacked"), false);
});

function deps(over = {}) {
  const calls = [];
  const d = {
    calls,
    begin: async () => (calls.push("begin"), { reuseSessionId: null }),
    retrieve: async (sid) => (calls.push("retrieve:" + sid), { id: sid, status: "requires_input", url: "https://verify.stripe.com/start/x", errorCode: null }),
    create: async () => (calls.push("create"), { id: "vs_new12345", status: "requires_input", url: "https://verify.stripe.com/start/n", errorCode: null }),
    register: async (sid) => calls.push("register:" + sid),
    record: async (sid, st, code) => calls.push(`record:${sid}:${st}:${code}`),
    ...over,
  };
  return d;
}
test("start: new session is created then registered", async () => {
  const d = deps(); const r = await startIdentity(d, "u", "b");
  assert.deepEqual(r, { kind: "redirect", url: "https://verify.stripe.com/start/n" });
  assert.deepEqual(d.calls, ["begin", "create", "register:vs_new12345"]);
});
test("start: refusal from database creates nothing", async () => {
  for (const e of ["forbidden", "rule"]) {
    const d = deps({ begin: async () => ({ error: e, message: "m" }) });
    const r = await startIdentity(d, "u", "b");
    assert.equal(r.kind, "refused"); assert.equal(r.error, e); assert.ok(!d.calls.includes("create"));
  }
});
test("start: open session is reused with a fresh URL", async () => {
  const d = deps({ begin: async () => ({ reuseSessionId: "vs_old12345" }) });
  const r = await startIdentity(d, "u", "b");
  assert.equal(r.kind, "redirect"); assert.ok(!d.calls.includes("create"));
});
test("start: stale reused session is synced, then a new one is made", async () => {
  let n = 0;
  const d = deps({
    begin: async () => (n++ === 0 ? { reuseSessionId: "vs_old12345" } : { reuseSessionId: null }),
    retrieve: async (sid) => ({ id: sid, status: "canceled", url: null, errorCode: null }),
  });
  const r = await startIdentity(d, "u", "b");
  assert.equal(r.kind, "redirect"); assert.ok(d.calls.includes("record:vs_old12345:canceled:null")); assert.ok(d.calls.includes("create"));
});
test("start: a non-Stripe URL is never returned", async () => {
  const d = deps({ create: async () => ({ id: "vs_x12345678", status: "requires_input", url: "https://evil.example/x", errorCode: null }) });
  const r = await startIdentity(d, "u", "b");
  assert.equal(r.kind, "refused"); assert.ok(!d.calls.some((c) => c.startsWith("register")));
});
test("webhook sync trusts Stripe's current status, error code only for requires_input", async () => {
  const rec = [];
  const mk = (status, errorCode) => ({ retrieve: async (id) => ({ id, status, url: null, errorCode }), record: async (...a) => rec.push(a) });
  assert.equal(await syncIdentitySession(mk("verified", "document_expired"), "vs_1"), "verified");
  assert.equal(await syncIdentitySession(mk("requires_input", "document_expired"), "vs_2"), "requires_input");
  assert.equal(await syncIdentitySession(mk("weird", null), "vs_3"), null);
  assert.deepEqual(rec, [["vs_1", "verified", null], ["vs_2", "requires_input", "document_expired"]]);
});
