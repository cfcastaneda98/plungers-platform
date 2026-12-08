// Guards the Spanish Terms/Privacy against drifting from the English pages: same section ids, same placeholders, same list sizes.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
for (const [en, es] of [["src/app/terms/page.tsx", "src/app/terms/TermsEs.tsx"], ["src/app/privacy/page.tsx", "src/app/privacy/PrivacyEs.tsx"]]) {
  const e = readFileSync(en, "utf8"), s = readFileSync(es, "utf8");
  const ids = (x) => [...x.matchAll(/<H2 id="([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids(s), ids(e), `${es}: section ids differ`);
  const count = (x, re) => (x.match(re) || []).length;
  assert.equal(count(s, /<P>/g), count(e, /<P>/g), `${es}: paragraph count`);
  assert.equal(count(s, /<UL>/g), count(e, /<UL>/g), `${es}: list count`);
  const ph = (x) => [...x.matchAll(/\{([A-Z_]{5,})\}/g)].map((m) => m[1]).filter((n) => n !== "SECTIONS").sort();
  assert.deepEqual(ph(s), ph(e), `${es}: placeholders differ`);
  assert.match(s, /prevalece la versión en inglés/, `${es}: missing English-prevails notice`);
}
console.log("legal parity: ok");
