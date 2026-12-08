// Translation safety net: every key used in code exists in BOTH languages, both files have identical keys,
// {placeholders} match between languages, and every message is valid ICU.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { IntlMessageFormat } from "intl-messageformat";

const en = JSON.parse(readFileSync("src/messages/en.json", "utf8"));
const es = JSON.parse(readFileSync("src/messages/es-mx.json", "utf8"));
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
const E = new Map(flat(en)), S = new Map(flat(es));

test("both languages have exactly the same keys", () => {
  assert.deepEqual([...E.keys()].filter((k) => !S.has(k)), [], "missing in es-mx");
  assert.deepEqual([...S.keys()].filter((k) => !E.has(k)), [], "missing in en");
});
test("placeholders match and every message is valid ICU", () => {
  const vars = (s) => [...new Set([...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))].sort().join(",");
  for (const [k, v] of E) {
    assert.equal(typeof S.get(k), "string", k);
    assert.equal(vars(v), vars(S.get(k)), `placeholders differ in ${k}`);
    for (const [loc, msg] of [["en", v], ["es-MX", S.get(k)]]) assert.doesNotThrow(() => new IntlMessageFormat(msg, loc), `${loc} ${k}`);
    assert.ok(S.get(k).trim().length > 0, `empty es ${k}`);
  }
});

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : []; });
test("every literal t(\"key\") in the code exists in both languages", () => {
  const missing = [];
  for (const file of walk("src")) {
    const src = readFileSync(file, "utf8");
    const bind = new Map();
    for (const m of src.matchAll(/const\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*["'](\w+)["']\s*\)/g)) bind.set(m[1], m[2]);
    for (const [name, ns] of bind) {
      for (const m of src.matchAll(new RegExp(`(?<![\\w.])${name}\\(\\s*["']([\\w.-]+)["']`, "g"))) {
        const key = `${ns}.${m[1]}`;
        if (!E.has(key) || !S.has(key)) missing.push(`${file}: ${key}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});
test("keys chosen from lists in code exist too", () => {
  const checks = [
    ["src/components/layout/Footer.tsx", /key: "([\w-]+)"(, category: true)?/g, (m) => (m[2] ? `categories.${m[1]}` : `footer.${m[1]}`)],
    ["src/components/layout/Footer.tsx", /heading: "(\w+)"/g, (m) => `footer.${m[1]}`],
    ["src/components/layout/Hero.tsx", /label: "(badge\w+)"/g, (m) => `home.${m[1]}`],
    ["src/components/sections/HowItWorks.tsx", /(?:title|description): "(step\w+)"/g, (m) => `home.${m[1]}`],
  ];
  const missing = [];
  for (const [file, re, key] of checks) {
    const found = [...readFileSync(file, "utf8").matchAll(re)];
    assert.ok(found.length > 0, `no keys found in ${file}`);
    for (const m of found) if (!E.has(key(m)) || !S.has(key(m))) missing.push(key(m));
  }
  assert.deepEqual(missing, []);
});
test("every category has a translated name", () => {
  const slugs = [...readFileSync("src/lib/constants.ts", "utf8").matchAll(/^\s+"([a-z-]+)": "/gm)].map((m) => m[1]);
  assert.equal(slugs.length, 13);
  for (const s of slugs) { assert.ok(E.has(`categories.${s}`) && S.has(`categories.${s}`), s); assert.notEqual(E.get(`categories.${s}`), S.get(`categories.${s}`)); }
});
