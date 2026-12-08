// Older bookings (more than 3 months after the experience date) come back from the database with only name and reference.
// The page and the CSV export must cope with the hidden (null) fields and never show or invent anything.
import test from "node:test";
import assert from "node:assert/strict";
import { bookingsToCsv, availableActions, isUpcoming, matchesSearch, kpis } from "../src/lib/business/bookings.ts";

const base = { booking_id: "b1", reference: "PL-OLD1", experience_id: "e1", experience_title: "Tamales Workshop", reservation_status: "completed",
  attendance_status: "unmarked", guest_name: "Old Guest", guest_details_visible: false, decline_reason: null, refund_status: null, refund_amount: null,
  guests: null, booking_date: null, booking_time: null, total_amount: null, currency: null, created_at: null, guest_email: null, special_requests: null, payment_status: null };
const recent = { ...base, booking_id: "b2", reference: "PL-NEW1", guest_name: "New Guest", guest_details_visible: true, guests: 2, booking_date: "2026-11-20", booking_time: "10:00:00",
  total_amount: 110, currency: "USD", created_at: "2026-11-01T10:00:00Z", guest_email: "new@g.test", payment_status: "succeeded", reservation_status: "approved" };

test("CSV export keeps only name and reference for older bookings", () => {
  const csv = bookingsToCsv([recent, base]);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 3);
  assert.ok(lines[1].includes("new@g.test") && lines[1].includes("110.00"));
  assert.ok(lines[2].includes("PL-OLD1") && lines[2].includes("Old Guest"));
  assert.ok(!/@|\d{4}-\d{2}-\d{2}|\d+\.\d{2}/.test(lines[2].replace(/"/g, "")), lines[2]);
});
test("older bookings offer no actions and are never upcoming", () => {
  assert.deepEqual(availableActions(base, "2026-12-08", () => true), []);
  assert.equal(isUpcoming({ ...base, reservation_status: "approved" }, "2026-12-08"), false);
});
test("search and counts still work with hidden fields", () => {
  assert.equal(matchesSearch(base, "old guest"), true);
  assert.equal(matchesSearch(base, "pl-old1"), true);
  const k = kpis([base, recent], "2026-11-10");
  assert.equal(k.total, 2); assert.equal(k.upcoming, 1); assert.equal(k.completed, 1);
});
