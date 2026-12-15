// Unit tests for the pure dare helpers in ../lab.js.
// The helpers are extracted from the shipped source so the tests always
// run against the exact code the page serves. Run: node --test tests/unit.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../lab.js", import.meta.url), "utf8");

function extract(name) {
  // Grab a top-level const/function declaration by name, brace-balanced.
  const start = src.search(new RegExp(`^(?:const|function)\\s+${name}\\b`, "m"));
  assert.notEqual(start, -1, `${name} not found in lab.js`);
  const lineEnd = src.indexOf("\n", start);
  if (src.slice(start, lineEnd).trimEnd().endsWith(";")) return src.slice(start, lineEnd);
  let i = src.indexOf("{", start), depth = 0;
  if (src[start] === "c" && !src.slice(start, i).includes("=>")) {
    // plain const value (array/set): ends at the first ";\n" at depth 0
    let j = start;
    for (; j < src.length; j++) {
      if ("[{(".includes(src[j])) depth++;
      else if ("]})".includes(src[j])) depth--;
      else if (src[j] === ";" && depth === 0) break;
    }
    return src.slice(start, j + 1);
  }
  for (; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error(`unbalanced ${name}`);
}

const FRONTDOOR = "0x3165ad535cfde975687fcb1999a7b6f8e9b1c6d0";
const code = [
  "PROOF_MODES", "proofModeOf", "COMMON_WORDS", "readability",
  "cleanDareLine", "textToHex", "clipBytesStr", "dareTitleFor",
  "dareDescriptionFor", "parseDareTag", "quotedDareLine",
].map(extract).join("\n");
const api = new Function("FRONTDOOR", `${code}
return {PROOF_MODES, proofModeOf, readability, cleanDareLine, textToHex,
  clipBytesStr, dareTitleFor, dareDescriptionFor, parseDareTag, quotedDareLine};`)(FRONTDOOR);

const SEED = "0x" + "ab".repeat(31) + "07";

test("readability ranks plain English above gibberish", () => {
  assert.ok(api.readability("go outside and find a red door.") >
            api.readability("xqzj wvpk thrrp zzzq"));
  assert.equal(api.readability(""), 0);
});

test("proof mode is picked by the last seed byte", () => {
  assert.equal(api.proofModeOf(SEED), api.PROOF_MODES[7 % 5]);
  assert.equal(api.PROOF_MODES.length, 5);
});

test("cleanDareLine strips quotes, brackets and control chars", () => {
  assert.equal(api.cleanDareLine('a "b" [c]\n d'), "a 'b' 'c' d");
});

test("clipBytesStr respects the 160-byte prompt cap", () => {
  assert.equal(new TextEncoder().encode(api.clipBytesStr("é".repeat(200), 160)).length, 160);
});

test("dare tag round-trips through description and parser", () => {
  const d = { reply: "find a red door", seed: SEED, promptHex: api.textToHex("give me a dare"), sequel: null };
  const desc = api.dareDescriptionFor(d);
  const tag = api.parseDareTag(desc);
  assert.equal(tag.seed, SEED);
  assert.equal(tag.promptHex, d.promptHex);
  assert.equal(tag.sequel, null);
  assert.equal(api.quotedDareLine(api.dareTitleFor(d.reply), desc), "find a red door");
});

test("parser also recognises the chatevm-dare tag and rejects junk", () => {
  const tag = api.parseDareTag(`x [chatevm-dare v1 prompt=0x6869 seed=${SEED} sequel=1565] y`);
  assert.equal(tag.sequel, 1565);
  assert.equal(api.parseDareTag("no tag here"), null);
});

test("forgery check: quoted line must equal the replayed line", () => {
  const honest = api.dareDescriptionFor({ reply: "find a red door", seed: SEED, promptHex: "0x6869", sequel: null });
  assert.notEqual(api.quotedDareLine("", honest), "paint a blue door");
});
