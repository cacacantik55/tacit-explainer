// Judged-criteria expansion: creativity, execution, UX, ChatEVM+poidh
// combination, and the fully-onchain / permissionless / maintenance-free bonus.
// Original code. Every live claim below is fetched or called at click time.
function judgedCompleteness(d){
 const claims=Array.isArray(d?.claims)?d.claims:[];
 const rows=[
  ["Title",!!cleanText(d?.title||"")],
  ["Description",cleanText(d?.description||"").length>=20],
  ["Prize data",Number(d?.priceUsd||d?.amountUsd||0)>0||!!d?.amount],
  ["Claim list",claims.length>0],
  ["Claim proof media",claims.some(c=>c&&(c.uri||c.image||c.imageUrl||c.animationUrl))],
  ["Claim descriptions",claims.some(c=>cleanText(c?.description||"").length>=20)],
  ["Issuer identity",!!(d?.issuerAddress||d?.issuer?.address||d?.creatorAddress)],
  ["On-chain id",d?.onChainId!=null],
  ["Winner recorded",!!d?.winningClaim],
  ["Accepting state known",typeof d?.acceptingClaims==="boolean"]
 ];
 const ok=rows.filter(r=>r[1]).length;
 return{rows,ok,total:rows.length,percent:Math.round(ok/rows.length*100)};
}
function judgedAtlasStatus(d){return d?.winningClaim?"paid":d?.isCanceled?"canceled":d?.acceptingClaims?"open":"closed"}
function judgedAtlasStats(rows){
 const byChain={};let claims=0,open=0,paid=0,canceled=0,prize=0;
 for(const d of rows||[]){const c=d._chain||"unknown";byChain[c]=(byChain[c]||0)+1;claims+=Array.isArray(d.claims)?d.claims.length:0;const st=judgedAtlasStatus(d);if(st==="open")open++;else if(st==="paid")paid++;else if(st==="canceled")canceled++;prize+=Number(d.priceUsd)||0}
 return{count:(rows||[]).length,byChain,claims,open,paid,canceled,prizeUsd:Math.round(prize*100)/100,avgClaims:rows?.length?Math.round(claims/rows.length*10)/10:0};
}
function judgedBenchmarkSummary(rows){
 const done=(rows||[]).filter(r=>r&&r.status==="done");
 const agree=done.filter(r=>r.agree).length;
 const ms=done.map(r=>Number(r.ms)||0).filter(Boolean);
 return{done:done.length,agree,accuracy:done.length?Math.round(agree/done.length*100):0,avgMs:ms.length?Math.round(ms.reduce((a,b)=>a+b,0)/ms.length):0};
}
function judgedExtractUrls(text){
 return[...new Set(String(text||"").match(/https?:\/\/[^\s)\]}>"']+/g)||[])]
  .map(u=>safeHttpsUrl(u.replace(/[.,;:]$/,""))).filter(Boolean).slice(0,12);
}
(function(){
const esc=s=>escapeHtml(String(s??""));
const el=id=>document.getElementById(id);
const state={checks:[],benchmark:[],atlas:[],arena:null,inspector:null,promptRuns:[]};
const store={
 get(k,f){try{const v=JSON.parse(localStorage.getItem(k)||"null");return v??f}catch(e){return f}},
 set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
};
function award(key,label){
 const raw=store.get("gtw-judged-awards",{});
 const a=(raw&&typeof raw==="object"&&!Array.isArray(raw))?Object.fromEntries(Object.entries(raw).filter(([k,v])=>/^[a-z-]{1,40}$/.test(k)&&v&&typeof v.label==="string").slice(0,50)):{};
 if(!a[key]){a[key]={label,at:new Date().toISOString()};store.set("gtw-judged-awards",a);renderAwards()}
}
function download(name,text,type="application/json"){
 const blob=new Blob([text],{type});const a=document.createElement("a");
 a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function copyText(text,msgEl){
 try{await navigator.clipboard.writeText(text);if(msgEl)msgEl.textContent="✅ copied"}
 catch(e){prompt("Copy this:",text)}
}
async function bracket(chain,bountyId,claims,onStep){
 let alive=[...claims];const duels=[];let round=0;
 if(!alive.length)return{champion:null,duels};
 while(alive.length>1){
  const pairs=[];
  if(alive.length%2===1&&alive.length>1){
   const byeIndex=(round*2+1)%alive.length;
   const bye=alive[byeIndex],rest=alive.filter((_,i)=>i!==byeIndex);
   for(let i=0;i<rest.length;i+=2)pairs.push([rest[i],rest[i+1]||null]);
   pairs.push([bye,null]);
  }else for(let i=0;i<alive.length;i+=2)pairs.push([alive[i],alive[i+1]||null]);
  round++;
  const pinned=await fetchBlockInfo().catch(()=>null);
  const winners=await Promise.all(pairs.map(async([a,b])=>{
   if(!b)return a;
   const d=await duel(chain,bountyId,a,b,pinned);duels.push(d);if(onStep)onStep(d);return d.winner;
  }));
  alive=winners;
 }
 return{champion:alive[0],duels};
}
const style=document.createElement("style");
style.textContent=`
.judged{margin:22px 0}.judged-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:12px}.judged-grid>*{min-width:0}.judged-card{overflow:hidden;overflow-wrap:anywhere}
.judged-card{border:1px solid rgba(233,196,106,.35);background:rgba(255,248,231,.055);border-radius:20px;padding:16px}
.judged-card h3{margin:0 0 8px}.judged-card p{color:var(--muted,#c3d4bf);line-height:1.45}
.judged-table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}.judged-table th,.judged-table td{border-bottom:1px solid rgba(255,255,255,.12);padding:9px;text-align:left;vertical-align:top}
.judged-scroll{overflow:auto}.judged-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:10px;margin:12px 0}.judged-kpis>*{min-width:0;overflow-wrap:anywhere}
.judged-kpi{background:rgba(0,0,0,.22);border-radius:16px;padding:12px}.judged-kpi b{display:block;font-size:24px;color:var(--acc)}
.judged details{margin-top:12px}.judged summary{cursor:pointer;font-weight:800}
body.judged-large{font-size:19px}body.judged-large button,body.judged-large input,body.judged-large select{font-size:18px}
body.judged-contrast{--muted:#ffffff;--line:rgba(255,255,255,.55)}body.judged-contrast .meta{color:#fff}
body.judged-focus .support{display:none}body.judged-calm #snow{display:none}
.arena-card[data-picked="true"]{outline:3px solid var(--acc)}
@media(max-width:640px){.judged-table{font-size:12px}.judged-card{padding:13px}}
`;
document.head.appendChild(style);
const section=document.createElement("section");
section.className="panel judged";section.id="judgedArena";
section.innerHTML=`
<h2 style="margin-top:0">🏅 Judged-criteria arena</h2>
<p class="meta">Built directly for the official judging: <b>creativity · execution · user experience · how interestingly ChatEVM and poidh combine</b>, plus the bonus for permissionless operation (static page, public RPCs; still depends on hosting and RPC availability). Nothing here is a mock score: buttons fetch poidh data or call Ethereum/Base/Arbitrum live.</p>
<div class="judged-kpis">
 <div class="judged-kpi"><span class="meta">Deadline</span><b id="judgedCountdown">—</b><span class="meta">21 Dec 2026, 14:59 WIB</span></div>
 <div class="judged-kpi"><span class="meta">Live #1601 field</span><b id="judgedField">—</b><span class="meta" id="judgedPrize">refreshing…</span></div>
 <div class="judged-kpi"><span class="meta">Your local awards</span><b id="judgedAwardCount">0</b><span class="meta" id="judgedAwards">play, prove, benchmark</span></div>
 <div class="judged-kpi"><span class="meta">Backend / keys</span><b>0 / 0</b><span class="meta">static page, public RPCs</span></div>
</div>
<div class="judged-grid">
 <article class="judged-card"><h3>🎨 Creativity</h3><p>One participatory game, a model-written dare, manga court, tribunal, sequels and a rival arena — not another dashboard.</p><div class="row"><button type="button" class="ghost" data-jump="tour">Play tour</button><button type="button" class="ghost" data-jump="heroDare">Draw dare</button></div></article>
 <article class="judged-card"><h3>🛠️ Execution</h3><p>Live proof checks, deterministic replay, contract reads, completeness gates and exportable evidence bundles.</p><div class="row"><button type="button" class="ghost" id="judgedProofJump">Run proof center</button></div></article>
 <article class="judged-card"><h3>🧭 User experience</h3><p>Judge tour, back home everywhere, resume, native share, large text, contrast, calm mode and focus mode.</p><div class="row"><button type="button" class="ghost" id="judgedUxJump">Open UX controls</button></div></article>
 <article class="judged-card"><h3>⛓️ Combination</h3><p>ChatEVM duels real poidh claims; poidh history writes sequels; model dares become real bounties with replay authorship.</p><div class="row"><button type="button" class="ghost" id="judgedBenchJump">Benchmark model</button></div></article>
 <article class="judged-card"><h3>♾️ Bonus: permissionless</h3><p>No account, backend or API key to play. Public data, public RPC fallbacks, static hosting and open source.</p><div class="row"><a class="ghost" href="https://github.com/cacacantik55/tacit-explainer/tree/main/guess-the-winner" target="_blank" rel="noopener noreferrer">Open source ↗</a></div></article>
</div>

<details open id="judgedProofBox"><summary>✅ Live proof center — execution + bonus evidence</summary>
<p class="meta">Checks the actual model, front-door, minter, PoidhV3 contracts, #1601 data, OG, manifest and service worker. A failed check is shown as failed, never hidden.</p>
<div class="row"><button type="button" id="judgedProofBtn">Run all live checks</button><button type="button" class="ghost" id="judgedProofCopy">Copy proof bundle</button><button type="button" class="ghost" id="judgedProofDownload">Download JSON</button><span class="meta" id="judgedProofMeta" role="status" aria-live="polite"></span></div>
<div class="judged-scroll" tabindex="0" role="region" aria-label="Proof results" id="judgedProofOut"></div></details>

<details id="judgedBenchBox"><summary>🤖 Model vs issuer benchmark — combination, measured</summary>
<p class="meta">Runs a 4-claim ChatEVM knockout (paid winner + 3 sampled challengers) on finished poidh bounties and compares its champion with the issuer-paid winner. Small samples are labelled small; every duel remains deterministic and replayable through the game proof drawers.</p>
<div class="row"><label class="meta">Bounties <select id="judgedBenchN"><option>3</option><option selected>6</option><option>10</option><option>14</option></select></label><button type="button" id="judgedBenchBtn">Run benchmark</button><button type="button" class="ghost" id="judgedBenchCsv">Download CSV</button><button type="button" class="ghost" id="judgedBenchShare">Share result</button><span class="meta" id="judgedBenchMeta" role="status" aria-live="polite"></span></div>
<div id="judgedBenchOut"></div></details>

<details id="judgedAtlasBox"><summary>🗺️ Cross-chain poidh atlas — discovery + UX</summary>
<p class="meta">Scans recent Base, Arbitrum and Ethereum bounties live, then filters, sorts and sends any finished bounty straight into the game, tribunal or manga court.</p>
<div class="row"><label class="meta">Depth per chain <select id="judgedAtlasDepth"><option>8</option><option selected>14</option><option>24</option></select></label><button type="button" id="judgedAtlasBtn">Scan atlas</button><input id="judgedAtlasSearch" placeholder="filter title…" aria-label="Filter atlas by title" style="flex:1;min-width:150px"><select id="judgedAtlasFilter" aria-label="Atlas status filter"><option value="all">all</option><option value="open">open</option><option value="paid">paid</option><option value="zero">zero claims</option></select><select id="judgedAtlasSort" aria-label="Atlas sort"><option value="prize">prize</option><option value="claims">claims</option><option value="newest">newest</option><option value="quiet">quietest</option></select></div>
<p class="meta" id="judgedAtlasMeta" role="status" aria-live="polite"></p><div id="judgedAtlasOut"></div></details>

<details id="judgedArenaBox"><summary>🏟️ #1601 rival arena — predict, then let ChatEVM duel the field</summary>
<p class="meta">Loads the live rival claims, lets you save a prediction on this device, then runs a ChatEVM knockout bracket across the whole field. This is entertainment and evidence, not a claim about the issuer's final choice.</p>
<div class="row"><button type="button" id="judgedArenaLoad">Load live field</button><button type="button" class="ghost" id="judgedArenaRun">ChatEVM duel the field</button><button type="button" class="ghost" id="judgedArenaShare">Share prediction</button><span class="meta" id="judgedArenaMeta" role="status" aria-live="polite"></span></div>
<div id="judgedArenaOut"></div></details>

<details id="judgedInspectorBox"><summary>🔎 Any-bounty inspector — completeness, winner and model verdict</summary>
<p class="meta">Inspect any poidh bounty: data completeness, claim evidence links, on-chain winner match when paid, and a ChatEVM duel between the winner and a challenger.</p>
<div class="row"><select id="judgedInspChain" aria-label="Inspector chain"><option>base</option><option>arbitrum</option><option>mainnet</option></select><input id="judgedInspId" type="number" value="1601" aria-label="Inspector bounty id" style="width:130px"><button type="button" id="judgedInspBtn">Inspect live</button><button type="button" class="ghost" id="judgedInspExport">Export report</button><span class="meta" id="judgedInspMeta" role="status" aria-live="polite"></span></div>
<div id="judgedInspOut"></div></details>

<details id="judgedPromptBox"><summary>🧪 Prompt studio — creativity inside a 12-token brain</summary>
<p class="meta">Templates for judge, dare, critic, sequel and oracle prompts. Shows bytes plus the honest BPE estimate, then asks the model once or with three seeds so variance is visible.</p>
<div class="row"><select id="judgedPromptTemplate" aria-label="Prompt template"><option value="who wins this bounty">Judge</option><option value="give me a dare">Dare</option><option value="look new fun">Art critic</option><option value="what happens next">Sequel</option><option value="dragon or princess">Duel</option><option value="pics or it didnt happen">Proof</option></select><input id="judgedPromptInput" value="who wins this bounty" maxlength="160" aria-label="Prompt studio input" style="flex:1;min-width:190px"><button type="button" id="judgedPromptBtn">Ask once</button><button type="button" class="ghost" id="judgedPrompt3">Ask 3 seeds</button></div>
<p class="meta" id="judgedPromptMeta"></p><div id="judgedPromptOut"></div></details>

<details id="judgedUxBox"><summary>♿ UX controls — readable, calm, focused</summary>
<div class="row">
<button type="button" class="ghost" data-ux="judged-large">Large text</button>
<button type="button" class="ghost" data-ux="judged-contrast">High contrast</button>
<button type="button" class="ghost" data-ux="judged-calm">Calm / no snow</button>
<button type="button" class="ghost" data-ux="judged-focus">Focus: hide Lab</button>
<button type="button" class="ghost" id="judgedSound">Sound cues: off</button>
<button type="button" class="ghost" id="judgedKeys">Keyboard help</button>
</div><p class="meta" id="judgedUxMeta">Preferences stay on this device. Press Alt+? outside a text field for shortcuts.</p></details>
<div class="row" style="margin-top:14px"><button class="ghost" type="button" data-home>⌂ Back home</button></div>`;
const support=document.querySelector(".support");
if(support)support.parentNode.insertBefore(section,support);else document.querySelector("main")?.appendChild(section);
if(typeof bindHomeButtons==="function")bindHomeButtons(section);

function renderAwards(){
 const a=store.get("gtw-judged-awards",{});const vals=(a&&typeof a==="object"&&!Array.isArray(a))?Object.values(a).filter(x=>x&&typeof x.label==="string"):[];
 if(el("judgedAwardCount"))el("judgedAwardCount").textContent=vals.length;
 if(el("judgedAwards"))el("judgedAwards").textContent=vals.length?vals.map(x=>x.label).join(" · "):"play, prove, benchmark";
}
function tickCountdown(){
 const end=new Date("2026-12-21T14:59:00+07:00").getTime();let s=Math.max(0,Math.floor((end-Date.now())/1000));
 const d=Math.floor(s/86400);s%=86400;const h=Math.floor(s/3600),m=Math.floor(s%3600/60);
 if(el("judgedCountdown"))el("judgedCountdown").textContent=d+"d "+h+"h "+m+"m";
}
tickCountdown();setInterval(tickCountdown,60000);renderAwards();
async function refreshField(){
 try{const d=await fetchBountyData("base",1601,{retries:2,timeout:10000});
  if(d){el("judgedField").textContent=(d.claims?.length||0)+" claims";el("judgedPrize").textContent="$"+(Number(d.priceUsd)||0).toFixed(2)+" · "+(d.acceptingClaims?"accepting":"closed")}
 }catch(e){el("judgedPrize").textContent="live refresh failed; retry in proof center"}
}
refreshField();

section.querySelectorAll("[data-jump]").forEach(b=>b.onclick=()=>{window.scrollTo({top:0,behavior:"smooth"});setTimeout(()=>el(b.dataset.jump)?.click(),350)});
el("judgedProofJump").onclick=()=>{el("judgedProofBox").open=true;el("judgedProofBtn").click()};
el("judgedBenchJump").onclick=()=>{el("judgedBenchBox").open=true;el("judgedBenchBox").scrollIntoView({behavior:"smooth"})};
el("judgedUxJump").onclick=()=>{el("judgedUxBox").open=true;el("judgedUxBox").scrollIntoView({behavior:"smooth"})};

async function timed(name,fn){
 const t0=performance.now();
 try{const detail=await fn();return{name,ok:true,ms:Math.round(performance.now()-t0),detail:String(detail||"ok")}}
 catch(e){return{name,ok:false,ms:Math.round(performance.now()-t0),detail:e.message||String(e)}}
}
async function codeExists(chain,address){
 const {result,rpc}=await chainRpc(chain,"eth_getCode",[address,"latest"]);
 if(!result||result==="0x")throw new Error("no contract code");
 return Math.round((result.length-2)/2)+" bytes via "+redactRpc(rpc);
}
el("judgedProofBtn").onclick=async()=>{
 const btn=el("judgedProofBtn");btn.disabled=true;el("judgedProofMeta").textContent="running live checks…";
 const seed=await sha256hex("judged-proof:"+new Date().toISOString().slice(0,13));
 const checks=[
  ["poidh #1601 data",async()=>{const d=await fetchBountyData("base",1601,{retries:2});if(!d)throw new Error("not found");return d.claims.length+" claims · accepting="+d.acceptingClaims}],
  ["ChatEVM oracle reply",async()=>{const v=await chatCall(seed,"who wins");return "“"+v.reply+"” · L1 block "+v.block}],
  ["ChatEVM front-door card()",async()=>{const v=await rpcCall(FRONTDOOR,"0x9ec8f8aa");if(!v.result||v.result==="0x")throw new Error("empty card");return "live at L1 block "+v.block}],
  ["ChatEVM minter code",()=>codeExists("mainnet",MINTER)],
  ["PoidhV3 Base code",()=>codeExists("base",chainInfo("base").core)],
  ["PoidhV3 Arbitrum code",()=>codeExists("arbitrum",chainInfo("arbitrum").core)],
  ["Poidh Ethereum code",()=>codeExists("mainnet",chainInfo("mainnet").core)],
  ["Base block",async()=>{const v=await chainRpc("base","eth_blockNumber",[]);return parseInt(v.result,16).toLocaleString()}],
  ["Arbitrum block",async()=>{const v=await chainRpc("arbitrum","eth_blockNumber",[]);return parseInt(v.result,16).toLocaleString()}],
  ["Ethereum block",async()=>{const v=await fetchBlockInfo();return v.block.toLocaleString()}],
  ["OG image",async()=>{const r=await fetchTimeout("/og.png?v=1601-audit",{method:"HEAD"},8000);if(!r.ok)throw new Error("HTTP "+r.status);return "HTTP "+r.status+" · "+(r.headers.get("content-type")||"image")}],
  ["PWA manifest + worker",async()=>{const[a,b]=await Promise.all([fetchTimeout("/manifest.webmanifest",{},8000),fetchTimeout("/sw.js",{},8000)]);if(!a.ok||!b.ok)throw new Error("manifest/worker HTTP "+a.status+"/"+b.status);return "manifest HTTP "+a.status+" · worker HTTP "+b.status}],
  ["Open-source repo link",async()=>{const r=await fetchTimeout("https://api.github.com/repos/cacacantik55/tacit-explainer/contents/guess-the-winner",{headers:{accept:"application/vnd.github+json"}},10000);if(!r.ok)throw new Error("GitHub HTTP "+r.status);const j=await readJsonCapped(r,1048576);return Array.isArray(j)?j.length+" public files":"public"}]
 ];
 state.checks=await Promise.all(checks.map(([n,f])=>timed(n,f)));
 const ok=state.checks.filter(x=>x.ok).length;
 el("judgedProofOut").innerHTML=`<table class="judged-table"><thead><tr><th>Check</th><th>Status</th><th>Latency</th><th>Evidence</th></tr></thead><tbody>${state.checks.map(x=>`<tr><td>${esc(x.name)}</td><td>${x.ok?"✅ verified":"❌ failed"}</td><td>${x.ms}ms</td><td>${esc(x.detail)}</td></tr>`).join("")}</tbody></table>`;
 el("judgedProofMeta").textContent=ok+"/"+state.checks.length+" checks verified just now";
 if(ok>=10)award("proof","Proof runner");
 btn.disabled=false;
};
function proofBundle(){return{generatedAt:new Date().toISOString(),app:location.origin+location.pathname,bounty:"https://poidh.xyz/base/bounty/1601",repo:"https://github.com/cacacantik55/tacit-explainer/tree/main/guess-the-winner",contracts:{chatEvmOracle:ORACLE,chatEvmFrontDoor:FRONTDOOR,chatEvmMinter:MINTER,poidhBase:chainInfo("base").core,poidhArbitrum:chainInfo("arbitrum").core,poidhEthereum:chainInfo("mainnet").core},checks:state.checks,benchmark:state.benchmark,note:"No submit or transaction was made by this proof bundle."}}
el("judgedProofCopy").onclick=()=>copyText(JSON.stringify(proofBundle(),null,2),el("judgedProofMeta"));
el("judgedProofDownload").onclick=()=>download("guess-the-winner-proof.json",JSON.stringify(proofBundle(),null,2));

el("judgedBenchBtn").onclick=async()=>{
 const btn=el("judgedBenchBtn");btn.disabled=true;state.benchmark=[];
 const n=Number(el("judgedBenchN").value);const list=POOL.slice(0,n);
 el("judgedBenchMeta").textContent="loading finished bounties…";
 for(let i=0;i<list.length;i++){
  const[chain,id]=list[i];const t0=performance.now();
  try{
   const d=await loadBounty(chain,id);
   const winner=d.claims.find(c=>c.claimId===d.winningClaim.claimId)||d.winningClaim;
   const rng=seededRand("benchmark:"+chain+":"+id);
   const cards=shuffle([winner,...shuffle(d.claims.filter(c=>c.claimId!==winner.claimId),rng).slice(0,3)],rng);
   el("judgedBenchMeta").textContent=`benchmark ${i+1}/${list.length}: ${chain} #${id} bracket…`;
   const{champion,duels}=await bracket(chain,id,cards);
   state.benchmark.push({chain,id,title:cleanText(d.title),status:"done",issuerWinner:displayTitle(winner),modelChampion:displayTitle(champion),agree:champion.claimId===winner.claimId,duels:duels.length,ms:Math.round(performance.now()-t0)});
  }catch(e){state.benchmark.push({chain,id,status:"failed",error:e.message,ms:Math.round(performance.now()-t0)})}
  renderBenchmark();
 }
 const s=judgedBenchmarkSummary(state.benchmark);
 el("judgedBenchMeta").textContent=`done: model agreed ${s.agree}/${s.done} (${s.accuracy}%, small sample) · avg ${s.avgMs}ms`;
 if(s.done)award("benchmark","Benchmarker");btn.disabled=false;
};
function renderBenchmark(){
 const s=judgedBenchmarkSummary(state.benchmark);
 el("judgedBenchOut").innerHTML=`<div class="judged-kpis"><div class="judged-kpi"><span class="meta">Completed</span><b>${s.done}</b></div><div class="judged-kpi"><span class="meta">Model = issuer</span><b>${s.agree}</b></div><div class="judged-kpi"><span class="meta">Agreement</span><b>${s.accuracy}%</b><span class="meta">small sample</span></div><div class="judged-kpi"><span class="meta">Avg bracket</span><b>${s.avgMs}ms</b></div></div><div class="judged-scroll" tabindex="0" role="region" aria-label="Scrollable results table"><table class="judged-table"><thead><tr><th>Bounty</th><th>Issuer paid</th><th>ChatEVM champion</th><th>Result</th></tr></thead><tbody>${state.benchmark.map(r=>r.status==="done"?`<tr><td><a href="https://poidh.xyz/${esc(r.chain)}/bounty/${esc(r.id)}" target="_blank" rel="noopener noreferrer">${esc(r.chain)} #${esc(r.id)}</a><br>${esc(r.title.slice(0,70))}</td><td>${esc(r.issuerWinner)}</td><td>${esc(r.modelChampion)}</td><td>${r.agree?"✅ agree":"🤖 disagrees"}<br><span class="meta">${r.duels} duels · ${r.ms}ms</span></td></tr>`:`<tr><td>${esc(r.chain)} #${esc(r.id)}</td><td colspan="3">⚠️ ${esc(r.error)}</td></tr>`).join("")}</tbody></table></div>`;
}
el("judgedBenchCsv").onclick=()=>{
 const rows=[["chain","id","title","issuerWinner","modelChampion","agree","duels","ms"],...state.benchmark.map(r=>[r.chain,r.id,r.title||"",r.issuerWinner||"",r.modelChampion||"",r.agree??"",r.duels||"",r.ms||""])];
 download("chatevm-vs-issuer-benchmark.csv",rows.map(r=>r.map(x=>{let v=String(x);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'}).join(",")).join("\n"),"text/csv");
};
el("judgedBenchShare").onclick=async()=>{
 const s=judgedBenchmarkSummary(state.benchmark);
 const text=`ChatEVM vs issuer benchmark: the 200k onchain model agreed with paid poidh winners ${s.agree}/${s.done} times (${s.accuracy}%, small sample). Run it live:`;
 try{if(navigator.share)await navigator.share({title:"ChatEVM vs issuer",text,url:location.origin+location.pathname});else await copyText(text+" "+location.origin+location.pathname,el("judgedBenchMeta"))}catch(e){}
};

async function latestIds(chain,depth){
 const starts={base:1601,arbitrum:349,mainnet:54};let latest=starts[chain];
 try{
  const{result}=await chainRpc(chain,"eth_call",[{to:chainInfo(chain).core,data:"0xa0d59787"},"latest"]);
  const counter=Number(BigInt(result));
  if(Number.isSafeInteger(counter)&&counter>0)latest=counter+chainInfo(chain).offset-1;
  else throw new Error("counter unavailable");
 }catch(e){
  for(let i=0;i<30;i++){
   try{const d=await fetchBountyData(chain,latest+1,{throwOnError:true});if(!d)break;latest++}
   catch(err){if(/could not find|HTTP 404|HTTP 400/.test(err.message))break;throw err}
  }
 }
 return Array.from({length:depth},(_,i)=>latest-i).filter(x=>x>0);
}
el("judgedAtlasBtn").onclick=async()=>{
 const btn=el("judgedAtlasBtn");btn.disabled=true;state.atlas=[];state.atlasErrors=[];
 const depth=Number(el("judgedAtlasDepth").value),seen=new Set();
 try{
  for(const chain of["base","arbitrum","mainnet"]){
   el("judgedAtlasMeta").textContent="scanning "+chain+"…";
   try{
    const ids=await latestIds(chain,depth);
    const rows=await fetchManyBounties(chain,ids);
    for(const d of rows){const k=chain+":"+d.id;if(seen.has(k))continue;seen.add(k);d._chain=chain;d.url="https://poidh.xyz/"+chain+"/bounty/"+d.id;state.atlas.push(d)}
    if(rows.length<ids.length)state.atlasErrors.push(chain+": "+(ids.length-rows.length)+" of "+ids.length+" ids did not load");
   }catch(e){state.atlasErrors.push(chain+": "+errorText(e))}
  }
  if(state.atlas.length)award("atlas","Atlas explorer");renderAtlas();
 }catch(e){el("judgedAtlasMeta").textContent="⚠️ "+errorText(e)}
 btn.disabled=false;
};
function renderAtlas(){
 const q=el("judgedAtlasSearch").value.toLowerCase(),f=el("judgedAtlasFilter").value,sort=el("judgedAtlasSort").value;
 let rows=state.atlas.filter(d=>(!q||cleanText(d.title).toLowerCase().includes(q))&&(f==="all"||(f==="zero"?!(d.claims||[]).length&&judgedAtlasStatus(d)==="open":judgedAtlasStatus(d)===f)));
 rows.sort((a,b)=>sort==="claims"?(b.claims?.length||0)-(a.claims?.length||0):sort==="newest"?(Number(b.createdAt)||0)-(Number(a.createdAt)||0)||String(a._chain).localeCompare(String(b._chain))||b.id-a.id:sort==="quiet"?(a.claims?.length||0)-(b.claims?.length||0):(Number(b.priceUsd)||0)-(Number(a.priceUsd)||0));
 const s=judgedAtlasStats(state.atlas),shown=rows.slice(0,60);
 const perChain=["base","arbitrum","mainnet"].map(c=>c+" "+(s.byChain[c]||0)).join(" · ");
 el("judgedAtlasMeta").textContent=`${s.count} bounties scanned (${perChain}) · ${s.open} open · ${s.paid} paid · ${s.canceled} canceled · ${s.claims} claims · $${s.prizeUsd} listed prize · showing ${shown.length} of ${rows.length} matching${state.atlasErrors?.length?" · partial: "+state.atlasErrors.join("; "):""}`;
 const statusLabel=d=>{const st=judgedAtlasStatus(d);return st==="paid"?"🏆 paid":st==="open"?"🟢 open":st==="canceled"?"🚫 canceled":"⚪ closed"};
 el("judgedAtlasOut").innerHTML=`<div class="judged-scroll" tabindex="0" role="region" aria-label="Scrollable results table"><table class="judged-table"><thead><tr><th>Bounty</th><th>Prize</th><th>Claims</th><th>Status</th><th>Use it</th></tr></thead><tbody>${shown.map(d=>`<tr><td><a href="https://poidh.xyz/${esc(d._chain)}/bounty/${esc(d.id)}" target="_blank" rel="noopener noreferrer">${esc(d._chain)} #${esc(d.id)}</a><br>${esc(cleanText(d.title).slice(0,80))}</td><td>$${(Number(d.priceUsd)||0).toFixed(2)}</td><td>${d.claims?.length||0}</td><td>${statusLabel(d)}</td><td><button type="button" class="ghost" data-atlas-play="${esc(d._chain)}:${esc(d.id)}" ${d.winningClaim?"":"disabled"} aria-label="Play ${esc(d._chain)} bounty ${esc(d.id)}">Play</button> <button type="button" class="ghost" data-atlas-trib="${esc(d._chain)}:${esc(d.id)}" aria-label="Tribunal for ${esc(d._chain)} bounty ${esc(d.id)}">Tribunal</button> <button type="button" class="ghost" data-atlas-manga="${esc(d._chain)}:${esc(d.id)}" aria-label="Manga Court for ${esc(d._chain)} bounty ${esc(d.id)}">Manga</button></td></tr>`).join("")}</tbody></table></div>`;
 el("judgedAtlasOut").querySelectorAll("[data-atlas-play]").forEach(b=>b.onclick=()=>{const[c,id]=b.dataset.atlasPlay.split(":");el("chain").value=c;el("bid").value=id;window.scrollTo({top:0,behavior:"smooth"});setTimeout(()=>el("custom").click(),350)});
 el("judgedAtlasOut").querySelectorAll("[data-atlas-trib]").forEach(b=>b.onclick=()=>{const[c,id]=b.dataset.atlasTrib.split(":");el("tribChain").value=c;el("tribId").value=id;el("tribBtn").scrollIntoView({behavior:"smooth"});setTimeout(()=>el("tribBtn").click(),400)});
 el("judgedAtlasOut").querySelectorAll("[data-atlas-manga]").forEach(b=>b.onclick=()=>{const[c,id]=b.dataset.atlasManga.split(":");el("mangaChain").value=c;el("mangaId").value=id;el("mangaLoad").scrollIntoView({behavior:"smooth"});setTimeout(()=>el("mangaLoad").click(),400)});
}
["judgedAtlasSearch","judgedAtlasFilter","judgedAtlasSort"].forEach(id=>el(id).addEventListener("input",renderAtlas));

let arenaSeq=0;
async function loadArena(){
 const seq=++arenaSeq;
 el("judgedArenaMeta").textContent="loading live #1601 field…";
 const d=await fetchBountyData("base",1601,{retries:3,throwOnError:true});
 if(seq!==arenaSeq)return state.arena?.d||d;
 const pickRaw=store.get("gtw-1601-prediction",null);
 state.arena={d,pick:/^\d+$/.test(String(pickRaw??""))?String(pickRaw):null,champion:null,duels:[]};
 renderArena();return d;
}
function renderArena(){
 const a=state.arena;if(!a)return;
 el("judgedArenaMeta").textContent=a.d.claims.length+" live claims · $"+(Number(a.d.priceUsd)||0).toFixed(2)+" · "+(a.d.acceptingClaims?"accepting":"closed");
 el("judgedArenaOut").innerHTML=`<div class="judged-grid">${a.d.claims.map(c=>{const urls=judgedExtractUrls((c.title||"")+" "+(c.description||""));return`<article class="judged-card arena-card" data-picked="${String(a.pick)===String(c.claimId)}"><h3>#${esc(c.claimId)} ${esc(displayTitle(c))}</h3><p>${esc(cleanText(c.description).length>180?cleanText(c.description).slice(0,180).replace(/\s+\S*$/,"")+"…":cleanText(c.description)||"No description text.")}</p><p class="meta">${esc(c.farcasterHandle||c.twitterHandle||(String(c.issuerAddress||"").length>14?String(c.issuerAddress).slice(0,6)+"…"+String(c.issuerAddress).slice(-4):c.issuerAddress||""))}</p><div class="row"><button type="button" class="ghost" data-arena-pick="${esc(c.claimId)}" aria-pressed="${String(a.pick)===String(c.claimId)}" aria-label="Predict claim ${esc(c.claimId)}">${String(a.pick)===String(c.claimId)?"★ Your prediction":"Predict this"}</button>${claimLinksHtml(c,"base",1601)}</div></article>`}).join("")}</div>${a.champion?`<div class="verdict">🤖 ChatEVM bracket champion: <b>#${esc(a.champion.claimId)} ${esc(displayTitle(a.champion))}</b> after ${a.duels.length} duels. ${a.pick?("Your prediction #"+esc(a.pick)+(String(a.pick)===String(a.champion.claimId)?" matches the model.":" differs from the model.")):""}</div>`:""}`;
 el("judgedArenaOut").querySelectorAll("[data-arena-pick]").forEach(b=>b.onclick=()=>{state.arena.pick=b.dataset.arenaPick;store.set("gtw-1601-prediction",state.arena.pick);award("prediction","Rival predictor");renderArena();document.querySelector(`[data-arena-pick="${state.arena.pick}"]`)?.focus()});
}
el("judgedArenaLoad").onclick=async()=>{const b=el("judgedArenaLoad");b.disabled=true;try{await loadArena()}catch(e){el("judgedArenaMeta").textContent="⚠️ "+e.message}b.disabled=false};
el("judgedArenaRun").onclick=async()=>{
 const btn=el("judgedArenaRun"),loadBtn=el("judgedArenaLoad");btn.disabled=true;loadBtn.disabled=true;
 let seq=arenaSeq;
 try{if(!state.arena)await loadArena();seq=++arenaSeq;
  const arena=state.arena;
  if(!arena.d.claims.length)throw new Error("No live claims to duel yet.");
  el("judgedArenaMeta").textContent="ChatEVM dueling the live field on L1…";
  const r=await bracket("base",1601,arena.d.claims,d=>{if(seq===arenaSeq&&state.arena===arena)el("judgedArenaMeta").textContent="duel: "+d.prompt+" → “"+d.reply+"”"});
  if(seq!==arenaSeq||state.arena!==arena)return;
  arena.champion=r.champion;arena.duels=r.duels;if(r.champion)award("arena","Arena runner");renderArena();
 }catch(e){if(seq===arenaSeq)el("judgedArenaMeta").textContent="⚠️ "+e.message}
 btn.disabled=false;loadBtn.disabled=false;
};
el("judgedArenaShare").onclick=async()=>{
 const a=state.arena;const text=a?`My poidh #1601 prediction: claim #${a.pick||"—"}. ChatEVM bracket champion: ${a.champion?"#"+a.champion.claimId+" "+displayTitle(a.champion):"not run yet"}. Duel the field live:`:"Duel the live poidh #1601 field with ChatEVM:";
 try{if(navigator.share)await navigator.share({title:"#1601 rival arena",text,url:location.origin+location.pathname});else await copyText(text+" "+location.origin+location.pathname,el("judgedArenaMeta"))}catch(e){}
};

el("judgedInspBtn").onclick=async()=>{
 const btn=el("judgedInspBtn");btn.disabled=true;
 const chain=el("judgedInspChain").value,id=Number(el("judgedInspId").value);
 if(!Number.isInteger(id)||id<=0||id>1000000000){el("judgedInspMeta").textContent="Enter a valid bounty id.";btn.disabled=false;return}
 el("judgedInspMeta").textContent="inspecting live…";
 try{
  const d=await fetchBountyData(chain,id,{retries:3,throwOnError:true});
  const comp=judgedCompleteness(d);
  const urls=judgedExtractUrls((d.description||"")+" "+(d.claims||[]).map(c=>(c.title||"")+" "+(c.description||"")).join(" "));
  let winnerCheck=null,model=null;
  if(d.winningClaim){
   winnerCheck=await verifyWinnerOnChain(chain,d).catch(()=>null);
   const winner=d.claims.find(c=>c.claimId===d.winningClaim.claimId)||d.winningClaim;
   const challenger=d.claims.find(c=>c.claimId!==winner.claimId);
   if(challenger)model=await duel(chain,id,winner,challenger).catch(e=>({error:e.message}));
  }
  state.inspector={chain,id,title:d.title,completeness:comp,claims:d.claims?.length||0,prizeUsd:Number(d.priceUsd)||0,acceptingClaims:d.acceptingClaims,winningClaim:d.winningClaim?.claimId||null,winnerCheck,model:model&&!model.error?{prompt:model.prompt,reply:model.reply,champion:model.winner.claimId,how:model.how,block:model.block,receipt:model.receipt}:model,urls};
  el("judgedInspOut").innerHTML=`<h3>${esc(chain)} #${esc(id)} — ${esc(cleanText(d.title))}</h3><div class="judged-kpis"><div class="judged-kpi"><span class="meta">Completeness</span><b>${comp.percent}%</b><span class="meta">${comp.ok}/${comp.total} fields</span></div><div class="judged-kpi"><span class="meta">Claims</span><b>${d.claims?.length||0}</b></div><div class="judged-kpi"><span class="meta">Prize</span><b>$${(Number(d.priceUsd)||0).toFixed(2)}</b></div><div class="judged-kpi"><span class="meta">Status</span><b>${d.winningClaim?"Paid":d.acceptingClaims?"Open":"Closed"}</b></div></div>
  <div class="judged-scroll" tabindex="0" role="region" aria-label="Completeness table"><table class="judged-table"><tbody>${comp.rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${r[1]?"✅ present":"⚠️ missing"}</td></tr>`).join("")}</tbody></table></div>
  ${winnerCheck?`<div class="verdict">⛓️ On-chain winner check: claimer ${esc(winnerCheck.claimer)} · ${winnerCheck.match===true?"✅ matches paid winner":winnerCheck.match===false?"⚠️ does not match website winner":"claimer read, no winner address to compare"} · via ${esc(redactRpc(winnerCheck.rpc))}</div>`:""}
  ${model&&!model.error?`<div class="verdict">🤖 Winner vs challenger duel: “${esc(model.prompt)}” → ChatEVM “${esc(model.reply)}” · advances claim #${esc(model.winner.claimId)} (${esc(model.how)}) · L1 block ${esc(model.block)}</div>`:model?`<div class="verdict">⚠️ Model duel failed: ${esc(model.error)}</div>`:""}
  ${urls.length?`<p class="meta">Evidence links: ${urls.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.slice(0,64))}↗</a>`).join(" · ")}</p>`:""}`;
  el("judgedInspMeta").textContent="inspection complete";award("inspector","Bounty inspector");
 }catch(e){el("judgedInspMeta").textContent="⚠️ "+e.message}
 btn.disabled=false;
};
el("judgedInspExport").onclick=()=>download("poidh-inspector-report.json",JSON.stringify(state.inspector||{note:"run inspector first"},null,2));

function promptMeta(){
 const v=el("judgedPromptInput").value;const bytes=new TextEncoder().encode(v).length;
 let est="";try{const b=bpeEstimate(distillPrompt(v));const n=b&&typeof b==="object"?Number(b.est):NaN;est=" · BPE estimate "+(Number.isFinite(n)?n:"?")+" tokens (labelled estimate)"}catch(e){}
 el("judgedPromptMeta").textContent=bytes+"/160 bytes"+est+" · distilled: “"+distillPrompt(v)+"”";
}
el("judgedPromptTemplate").onchange=e=>{el("judgedPromptInput").value=e.target.value;promptMeta()};
el("judgedPromptInput").addEventListener("input",promptMeta);promptMeta();
let promptSeq=0;
async function runPrompt(count){
 const raw=el("judgedPromptInput").value.trim();if(!raw){el("judgedPromptMeta").textContent="type a prompt first — names and numbers are kept";return}
 const seq=++promptSeq,runs=[];
 el("judgedPromptBtn").disabled=true;el("judgedPrompt3").disabled=true;
 el("judgedPromptOut").innerHTML="<p class='meta'>asking Ethereum L1…</p>";
 try{
  for(let i=0;i<count;i++){
   try{const v=await askModel(raw,"judged-prompt-studio:"+raw+":"+i+":"+new Date().toISOString().slice(0,10));
    runs.push({prompt:String(v?.prompt??distillPrompt(raw)),read:String(v?.read??""),reply:String(v?.reply??""),block:v?.block??"latest",seed:String(v?.seed??""),receipt:String(v?.receipt??"")})}
   catch(e){runs.push({error:errorText(e),prompt:distillPrompt(raw)})}
   if(seq!==promptSeq)return;
  }
  state.promptRuns=runs;
  el("judgedPromptOut").innerHTML=state.promptRuns.map((v,i)=>v.error?`<div class="verdict">⚠️ Seed ${i+1}: ${esc(v.error)}</div>`:`<div class="verdict">Seed ${i+1} · asked “${esc(v.prompt)}” · model read “${esc(v.read)}”\n<b>ChatEVM:</b> “${esc(v.reply)}”\nL1 block ${esc(v.block)} · seed 0x${esc(v.seed)} · receipt ${esc(v.receipt)}</div>`).join("")+`<div class="row"><button type="button" class="ghost" id="judgedPromptCopy">Copy replay bundle</button></div>`;
  el("judgedPromptCopy").onclick=()=>copyText(JSON.stringify(state.promptRuns,null,2),el("judgedPromptMeta"));
  if(state.promptRuns.some(v=>!v.error))award("prompt","Prompt studio");
 }finally{
  if(seq===promptSeq){el("judgedPromptBtn").disabled=false;el("judgedPrompt3").disabled=false}
 }
}
el("judgedPromptBtn").onclick=()=>runPrompt(1);
el("judgedPrompt3").onclick=()=>runPrompt(3);

const _uxRaw=store.get("gtw-judged-ux",{});const uxPrefs={};if(_uxRaw&&typeof _uxRaw==="object"&&!Array.isArray(_uxRaw))for(const k of["judged-large","judged-contrast","judged-calm","judged-focus","sound"])uxPrefs[k]=_uxRaw[k]===true;
function applyUx(){["judged-large","judged-contrast","judged-calm","judged-focus"].forEach(c=>document.body.classList.toggle(c,!!uxPrefs[c]));section.querySelectorAll("[data-ux]").forEach(b=>b.setAttribute("aria-pressed",String(!!uxPrefs[b.dataset.ux])))}
applyUx();
section.querySelectorAll("[data-ux]").forEach(b=>b.onclick=()=>{uxPrefs[b.dataset.ux]=!uxPrefs[b.dataset.ux];store.set("gtw-judged-ux",uxPrefs);applyUx();el("judgedUxMeta").textContent=b.textContent+": "+(uxPrefs[b.dataset.ux]?"on":"off")});
let soundOn=!!uxPrefs.sound;
function renderSound(){el("judgedSound").textContent="Sound cues: "+(soundOn?"on":"off")}
renderSound();
el("judgedSound").onclick=()=>{soundOn=!soundOn;uxPrefs.sound=soundOn;store.set("gtw-judged-ux",uxPrefs);renderSound();if(soundOn)beep()};
function beep(){try{const ctx=new(window.AudioContext||window.webkitAudioContext)();const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=660;g.gain.value=.04;o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.09)}catch(e){}}
document.addEventListener("click",e=>{if(soundOn&&e.target.closest("button"))beep()});
function keyboardHelp(){el("judgedUxBox").open=true;el("judgedUxMeta").textContent="Shortcuts: 1–8 pick a card while focus is in the game · Alt+T judge tour · Alt+D daily · Alt+H back home · Alt+? this help. Shortcuts pause while typing."}
el("judgedKeys").onclick=keyboardHelp;
document.addEventListener("keydown",e=>{
 if(e.metaKey||e.ctrlKey||!e.altKey)return;
 const tag=document.activeElement?.tagName;if(["INPUT","TEXTAREA","SELECT"].includes(tag)||document.activeElement?.isContentEditable)return;
 const k=e.key.toLowerCase();
 if(k==="?"){keyboardHelp();el("judgedUxBox").scrollIntoView({behavior:"smooth"})}
 else if(k==="h"&&typeof goHome==="function")goHome();
 else if(k==="t"&&!game)el("tour")?.click();
 else if(k==="d"&&!game)el("daily")?.click();
});
})();
