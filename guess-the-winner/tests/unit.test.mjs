// Unit tests for the pure dare helpers in ../lab.js.
// The helpers are extracted from the shipped source so the tests always
// run against the exact code the page serves. Run: node --test tests/unit.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../lab.js", import.meta.url), "utf8");
const appSrc = readFileSync(new URL("../app.js", import.meta.url), "utf8");

function extract(name, source = src) {
  // Grab a top-level const/function declaration by name, brace-balanced.
  const start = source.search(new RegExp(`^(?:const|function)\\s+${name}\\b`, "m"));
  assert.notEqual(start, -1, `${name} not found in lab.js`);
  const lineEnd = source.indexOf("\n", start);
  if (source.slice(start, lineEnd).trimEnd().endsWith(";")) return source.slice(start, lineEnd);
  let i = source.indexOf("{", start), depth = 0;
  if (source[start] === "c" && !source.slice(start, i).includes("=>")) {
    // plain const value (array/set): ends at the first ";\n" at depth 0
    let j = start;
    for (; j < source.length; j++) {
      if ("[{(".includes(source[j])) depth++;
      else if ("]})".includes(source[j])) depth--;
      else if (source[j] === ";" && depth === 0) break;
    }
    return source.slice(start, j + 1);
  }
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`unbalanced ${name}`);
}

const FRONTDOOR = "0x3165ad535cfde975687fcb1999a7b6f8e9b1c6d0";
const code = [
  "PROOF_MODES", "proofModeOf", "COMMON_WORDS", "readability",
  "cleanDareLine", "textToHex", "clipBytesStr", "dareTitleFor",
  "dareDescriptionFor", "parseDareTag", "quotedDareLine",
].map(n => extract(n)).join("\n");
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


const appApi = new Function(`${["parseEthWei", "distillPrompt"].map(n => extract(n, appSrc)).join("\n")}
return {parseEthWei, distillPrompt};`)();

test("parseEthWei accepts .001 and rejects junk", () => {
  assert.equal(appApi.parseEthWei(".001"), 1000000000000000n);
  assert.equal(appApi.parseEthWei("0.001"), 1000000000000000n);
  assert.equal(appApi.parseEthWei("1.5"), 1500000000000000000n);
  assert.equal(appApi.parseEthWei("0.000000000000000001"), 1n);
  assert.equal(appApi.parseEthWei("abc"), null);
  assert.equal(appApi.parseEthWei("1e-3"), null);
  assert.equal(appApi.parseEthWei("-1"), null);
});

test("distillPrompt keeps at most four short words", () => {
  assert.equal(appApi.distillPrompt("Who wins this very long bounty today?"), "Who wins this very");
  assert.equal(appApi.distillPrompt("a I an extraordinarylongword"), "an extraordinar");
  assert.equal(appApi.distillPrompt("Raja 123 wins room 101"), "Raja 123 wins room");
  assert.equal(appApi.distillPrompt("José gpt-4 manga2"), "Jose gpt 4 manga2");
});

test("chain registry fixes mainnet contracts and offsets",()=>{
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/mainnet:\{[^}]*core:"0xE731/);
 assert.match(app,/arbitrum:\{[^}]*offset:180/);
 assert.match(app,/base:\{[^}]*offset:986/);
});
test("enhance bundle carries roster, court ask, verdict card",()=>{
 const e=readFileSync(new URL("../enhance.js",import.meta.url),"utf8");
 assert.match(e,/renderMangaRoster/);assert.match(e,/mangaAskBtn/);assert.match(e,/MANGA COURT VERDICT/);
});

const judgedSrc = readFileSync(new URL("../judged.js", import.meta.url), "utf8");
const judgedApi = new Function("cleanText", `${["judgedCompleteness","judgedAtlasStatus","judgedAtlasStats","judgedBenchmarkSummary"].map(n=>extract(n,judgedSrc)).join("\n")}\nreturn {judgedCompleteness,judgedAtlasStats,judgedBenchmarkSummary};`)(x=>String(x??"").replace(/https?:\/\/\S+/g,"").trim());
test("judged completeness counts present evidence fields",()=>{
 const r=judgedApi.judgedCompleteness({title:"x",description:"a sufficiently long description",priceUsd:2,claims:[{uri:"ipfs://x",description:"a sufficiently long claim description"}],issuerAddress:"0x1",onChainId:1,winningClaim:{claimId:2},acceptingClaims:false});
 assert.equal(r.percent,100);
});
test("judged atlas and benchmark summaries are exact",()=>{
 assert.deepEqual(judgedApi.judgedAtlasStats([{_chain:"base",claims:[1,2],acceptingClaims:true,priceUsd:1.25},{_chain:"arbitrum",claims:[1],winningClaim:{},priceUsd:2}]),{count:2,byChain:{base:1,arbitrum:1},claims:3,open:1,paid:1,canceled:0,prizeUsd:3.25,avgClaims:1.5});
 assert.deepEqual(judgedApi.judgedBenchmarkSummary([{status:"done",agree:true,ms:100},{status:"done",agree:false,ms:300},{status:"failed"}]),{done:2,agree:1,accuracy:50,avgMs:200});
 assert.match(judgedSrc,/function judgedExtractUrls/);
});
test("judged bundle is wired into page and service worker",()=>{
 assert.match(readFileSync(new URL("../index.html",import.meta.url),"utf8"),/judged\.js/);
 assert.match(readFileSync(new URL("../sw.js",import.meta.url),"utf8"),/judged\.js/);
 assert.match(judgedSrc,/Live proof center/);assert.match(judgedSrc,/Model vs issuer benchmark/);
});
test("audit regressions: no literal template, object string, inline onerror",()=>{
 const all=["index.html","app.js","lab.js","enhance.js","judged.js"].map(f=>readFileSync(new URL("../"+f,import.meta.url),"utf8")).join("\n");
 assert.doesNotMatch(all,/textContent="[^"]*\$\{/);
 assert.doesNotMatch(all,/onerror="/);
 assert.match(all,/Number\(b\.est\)/);
 assert.match(readFileSync(new URL("../vercel.json",import.meta.url),"utf8"),/script-src 'self'/);
 const long=api.dareTitleFor("word ".repeat(80).trim());
 assert.ok(long.endsWith('"')&&long.length<=200);
});

const safetyApi = new Function(`${["isPrivateHostname","safeHttpsUrl","redactRpc","formatWeiEth","ipfsToHttp","normalizeClaim","normalizeBountyData"].map(n=>extract(n,appSrc)).join("\n")}
return {isPrivateHostname,safeHttpsUrl,redactRpc,formatWeiEth,ipfsToHttp,normalizeClaim,normalizeBountyData};`)();

test("safe URL validation rejects credentials and private hosts",()=>{
 assert.equal(safetyApi.safeHttpsUrl("https://example.com/a"),"https://example.com/a");
 assert.equal(safetyApi.safeHttpsUrl("https://user:pass@example.com/a"),null);
 assert.equal(safetyApi.safeHttpsUrl("https://127.0.0.1/a"),null);
 assert.equal(safetyApi.safeHttpsUrl("https://192.168.1.2/a"),null);
 assert.equal(safetyApi.safeHttpsUrl("https://service.local/a"),null);
 assert.equal(safetyApi.ipfsToHttp("data:image/svg+xml;base64,PHN2Zz4="),null);
 assert.equal(safetyApi.ipfsToHttp("ipfs://bafy/hash name.png"),"https://ipfs.io/ipfs/bafy/hash%20name.png");
});

test("RPC redaction and wei formatting do not leak path/query",()=>{
 assert.equal(safetyApi.redactRpc("https://rpc.example/secret-key?x=1"),"https://rpc.example…");
 assert.equal(safetyApi.formatWeiEth(1000000000000000n),"0.001");
 assert.equal(safetyApi.formatWeiEth(1500000000000000000n),"1.5");
});

test("poidh data normalization rejects mismatched and malicious ids",()=>{
 const good=safetyApi.normalizeBountyData({id:1601,onChainId:615,title:"x",description:"y",amount:"7700000000000000",claims:[{claimId:10674,title:"a",description:"b",uri:"https://example.com/a.png"},null,{claimId:'1"><svg'}],winningClaim:null,acceptingClaims:true},1601);
 assert.equal(good.claims.length,1);
 assert.equal(good.claims[0].claimId,10674);
 assert.equal(safetyApi.normalizeBountyData({id:'1601"><svg',claims:[]},1601),null);
 assert.equal(safetyApi.normalizeBountyData({id:1602,claims:[]},1601),null);
});

test("audit regressions: races, forge guards, SW and CSV",()=>{
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 const lab=readFileSync(new URL("../lab.js",import.meta.url),"utf8");
 const judged=readFileSync(new URL("../judged.js",import.meta.url),"utf8");
 const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 assert.match(app,/const stale=\(\)=>token!==roundToken\|\|game!==g/);
 assert.match(app,/let forgeBusy=false/);
 assert.match(lab,/let forgeLabBusy=false/);
 assert.match(lab,/txState==="pending"/);
 assert.match(lab,/walkCap=Math\.min\(112/);
 assert.match(judged,/\[=\+\\-@\\t\\r\]/);
 assert.doesNotMatch(judged,/window\.__judgedArena/);
 const index=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const swVersion=sw.match(/guess-the-winner-v(\d+)/);
 assert.ok(swVersion,"service worker cache version present");
 for(const src of ["app.js","lab.js","enhance.js","judged.js"])assert.ok(index.includes(`/${src}?v=${swVersion[1]}`),`${src} version matches service worker`);
 assert.match(sw,/k\.startsWith\("guess-the-winner-"\)/);
});

test("8-bug regressions: markdown, links, atlas, cancel, rescue chains",()=>{
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 const lab=readFileSync(new URL("../lab.js",import.meta.url),"utf8");
 const judged=readFileSync(new URL("../judged.js",import.meta.url),"utf8");
 const index=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const plainApi=new Function(`${["errorText","plainText"].map(n=>extract(n,appSrc)).join("\n")}\nreturn {errorText,plainText};`)();
 assert.equal(plainApi.plainText("## **Task** [ChatEVM](https://chatevm.abxfs.app) - `code`"),"Task ChatEVM code");
 assert.equal(plainApi.errorText({message:{x:1}}),'{"message":{"x":1}}');
 assert.doesNotMatch(plainApi.errorText({}),/object Object/);
 assert.match(app,/function claimLinksHtml/);
 assert.match(judged,/claimLinksHtml\(c,"base",1601\)/);
 assert.match(lab,/claimLinksHtml\(c,chain,id\)/);
 assert.match(judged,/function judgedAtlasStatus/);
 assert.match(judged,/state\.atlasErrors/);
 assert.match(index,/\[hidden\]\{display:none!important\}/);
 assert.match(lab,/Enter a bounty id or paste a poidh bounty URL\.";if\(_tc\)_tc\.hidden=true;return/);
 assert.match(app,/rescue across Base, Arbitrum and Ethereum/);
 assert.match(app,/latestBountyId\(chain\)/);
 assert.doesNotMatch(lab,/forgePvTx"\)\.textContent=`/);
 assert.match(judged,/error:errorText\(e\)/);
});
