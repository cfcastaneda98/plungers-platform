import test from "node:test";
import assert from "node:assert/strict";
import { sniffImageType, checkImageFile, buildImagePath, objectPathFromUrl, problemKey, MAX_IMAGE_BYTES } from "../src/lib/business/imageUpload.ts";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const JPG = [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];
const file = (bytes, size = bytes.length) => ({ size, slice: (a, b) => ({ arrayBuffer: async () => new Uint8Array(bytes.slice(a, b)).buffer }) });
const B = "11111111-2222-3333-4444-555555555555", U = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

test("real type comes from the bytes", () => {
  assert.equal(sniffImageType(new Uint8Array(PNG)), "png");
  assert.equal(sniffImageType(new Uint8Array(JPG)), "jpg");
  assert.equal(sniffImageType(new Uint8Array(WEBP)), "webp");
  assert.equal(sniffImageType(new TextEncoder().encode("<svg xmlns=...")), null);
  assert.equal(sniffImageType(new TextEncoder().encode("GIF89a......")), null);
  assert.equal(sniffImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])), null); // RIFF/WAVE
  assert.equal(sniffImageType(new Uint8Array([])), null);
});
test("file checks: size, empty, type", async () => {
  assert.deepEqual(await checkImageFile(file(PNG)), { ok: true, ext: "png", contentType: "image/png" });
  assert.deepEqual(await checkImageFile(file(JPG)), { ok: true, ext: "jpg", contentType: "image/jpeg" });
  assert.deepEqual(await checkImageFile(file(WEBP)), { ok: true, ext: "webp", contentType: "image/webp" });
  assert.deepEqual(await checkImageFile(file([], 0)), { ok: false, problem: "empty" });
  assert.deepEqual(await checkImageFile(file(PNG, MAX_IMAGE_BYTES + 1)), { ok: false, problem: "size" });
  assert.equal((await checkImageFile(file(PNG, MAX_IMAGE_BYTES))).ok, true);
  assert.deepEqual(await checkImageFile(file([0x3c, 0x73, 0x76, 0x67, 0x3e])), { ok: false, problem: "type" });
  assert.deepEqual(await checkImageFile(null), { ok: false, problem: "empty" });
});
test("storage name is generated, never from the file", () => {
  assert.equal(buildImagePath(B, "logo", "png", U), `${B}/logo/${U}.png`);
  assert.equal(buildImagePath(B, "experience", "webp", U), `${B}/experience/${U}.webp`);
});
test("old image cleanup only touches our own files for this business", () => {
  const base = "https://abcdefghijklmnop.supabase.co/storage/v1/object/public/business-media/";
  assert.equal(objectPathFromUrl(`${base}${B}/logo/${U}.png`, B), `${B}/logo/${U}.png`);
  assert.equal(objectPathFromUrl(`${base}22222222-2222-3333-4444-555555555555/logo/${U}.png`, B), null);
  assert.equal(objectPathFromUrl(`${base}${B}/logo/${U}.png/../x`, B), null);
  assert.equal(objectPathFromUrl(`https://evil.example/storage/v1/object/public/business-media/${B}/logo/${U}.png`, B), null);
  assert.equal(objectPathFromUrl(null, B), null);
  assert.equal(objectPathFromUrl("https://example.com/x.png", B), null);
});
test("problem keys", () => { assert.equal(problemKey("size"), "imgErrSize"); assert.equal(problemKey("type"), "imgErrType"); assert.equal(problemKey("empty"), "imgErrEmpty"); });
