const ORACLE="0xC5Cb14579c360E560d68De0fd4A50F265813be07";
const FRONTDOOR="0x3165ad535cfde975687fcb1999a7b6f8e9b1c6d0";
const MINTER="0x618659C11E334C5C178C3f6d2053DAAdbc7e1F34";
const RPCS=["https://ethereum.publicnode.com","https://eth.drpc.org","https://ethereum-rpc.publicnode.com","https://rpc.mevblocker.io","https://eth-pokt.nodies.app"];
function validHttpsUrl(v){try{const u=new URL(String(v));return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash?u.href:null}catch(e){return null}}
function isPrivateHostname(host){
 host=String(host||"").toLowerCase().replace(/\.$/,"");
 if(!host||host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal"))return true;
 if(host==="::1"||host.startsWith("fe80:")||host.startsWith("fc")&&host.includes(":")||host.startsWith("fd")&&host.includes(":"))return true;
 const m=host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
 if(!m)return false;
 const a=+m[1],b=+m[2];
 return a===0||a===10||a===127||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||a>=224;
}
function safeHttpsUrl(v){
 try{const u=new URL(String(v));if(u.protocol!=="https:"||u.username||u.password||u.hash||isPrivateHostname(u.hostname))return null;return u.href}catch(e){return null}
}
function safeExternalUrl(v){
 const u=safeHttpsUrl(v);return u;
}
function redactRpc(v){
 try{const u=new URL(String(v));return u.origin+(u.pathname&&u.pathname!=="/"?"…":"")}catch(e){return"RPC"}
}
function formatWeiEth(wei){
 const whole=wei/1000000000000000000n,frac=String(wei%1000000000000000000n).padStart(18,"0").replace(/0+$/,"");
 return String(whole)+(frac?"."+frac:"");
}
async function readTextCapped(response,maxBytes=2097152){
 const len=Number(response.headers.get("content-length")||0);
 if(len>maxBytes)throw new Error("response too large");
 if(!response.body||!response.body.getReader)return await response.text();
 const reader=response.body.getReader(),chunks=[];let total=0;
 for(;;){const{done,value}=await reader.read();if(done)break;total+=value.byteLength;
  if(total>maxBytes){try{await reader.cancel()}catch(e){}throw new Error("response too large")}
  chunks.push(value)}
 const all=new Uint8Array(total);let off=0;for(const c of chunks){all.set(c,off);off+=c.byteLength}
 return new TextDecoder().decode(all);
}
async function readJsonCapped(response,maxBytes=2097152){
 return JSON.parse(await readTextCapped(response,maxBytes));
}
let CUSTOM_RPC=null;try{CUSTOM_RPC=safeHttpsUrl(sessionStorage.getItem("gtw-rpc"));if(CUSTOM_RPC&&!RPCS.includes(CUSTOM_RPC))RPCS.push(CUSTOM_RPC)}catch(e){}
const POIDHV3="0x5555Fa783936C260f77385b4E153B9725feF1719";
const POIDH_CHAINS={base:{id:8453,hex:"0x2105",name:"Base",core:POIDHV3,nft:"0x27e117cc9a8da363442e7bd0618939e3eeeacf6a",offset:986,explorer:"https://basescan.org",rpc:"https://base.publicnode.com"},arbitrum:{id:42161,hex:"0xa4b1",name:"Arbitrum",core:POIDHV3,nft:"0x27e117cc9a8da363442e7bd0618939e3eeeacf6a",offset:180,explorer:"https://arbiscan.io",rpc:"https://arbitrum.publicnode.com"},mainnet:{id:1,hex:"0x1",name:"Ethereum",core:"0xE731dFadBFf20542E10D09D26Fc71445C70d4232",nft:"0x9c5f45d5e1382e4058d334d93c6c01442012a4d9",offset:0,explorer:"https://etherscan.io",rpc:"https://ethereum.publicnode.com"}};
const chainInfo=c=>POIDH_CHAINS[c==="ethereum"?"mainnet":c]||POIDH_CHAINS.base;
const CHAIN_RPCS={base:["https://base.publicnode.com","https://base.drpc.org","https://mainnet.base.org"],arbitrum:["https://arbitrum.publicnode.com","https://arbitrum.drpc.org","https://arb1.arbitrum.io/rpc"],mainnet:["https://ethereum.publicnode.com","https://eth.drpc.org","https://rpc.mevblocker.io"]};
const POOL=[["base",1565],["base",1568],["base",1576],["base",1552],["base",1542],["base",1573],["arbitrum",290],["arbitrum",243],["arbitrum",341],["arbitrum",245],["arbitrum",236],["arbitrum",221],["arbitrum",198],["arbitrum",199]];
const $=id=>document.getElementById(id);
let game=null, roundToken=0;
function shuffle(a,rng=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function seededRand(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^h>>>15,2246822507);h^=h>>>13;return(h>>>0)/4294967296}}
async function sha256hex(s){const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function errorText(e){if(!e)return"unknown error";if(typeof e==="string")return e;if(e.message&&typeof e.message==="string")return e.message;try{const j=JSON.stringify(e);if(j&&j!=="{}")return j.slice(0,240)}catch(_){}return"unknown error"}
function plainText(s){return String(s??"")
 .replace(/!\[([^\]]*)\]\([^)]*\)/g,"$1")
 .replace(/\[([^\]]+)\]\((?:https?:\/\/[^)\s]+)\)/g,"$1")
 .replace(/https?:\/\/\S+/g,"")
 .replace(/<[^>]+>/g," ")
 .replace(/^\s{0,3}#{1,6}\s+/gm,"")
 .replace(/^\s*>\s?/gm,"")
 .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm,"").replace(/\s[-*+]\s+/g," ")
 .replace(/(\*\*|__)(.*?)\1/g,"$2").replace(/(\*|_)([^*_]+)\1/g,"$2")
 .replace(/~~(.*?)~~/g,"$1").replace(/`{1,3}([^`]*)`{1,3}/g,"$1")
 .replace(/\s+/g," ").trim()}
function cleanText(s){return plainText(s)}
function extractUrls(text){return[...new Set(String(text||"").match(/https?:\/\/[^\s)\]}>"']+/g)||[])].map(u=>safeHttpsUrl(u.replace(/[.,;:]+$/,""))).filter(Boolean).slice(0,12)}
function claimLinksHtml(c,chain,id){const urls=extractUrls((c?.title||"")+" "+(c?.description||""));
 const bounty=chain&&id?`<a href="https://poidh.xyz/${escapeHtml(chain)}/bounty/${escapeHtml(id)}" target="_blank" rel="noopener noreferrer">claim #${escapeHtml(c?.claimId??"")} on poidh ↗</a>`:"";
 const ev=urls.map((u,i)=>`<a href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer">${urls.length>1?"evidence "+(i+1):"evidence"} ↗</a>`).join(" · ");
 return[bounty,ev].filter(Boolean).join(" · ")}
function truncText(s,n){const t=cleanText(s);if(t.length<=n)return t;const cut=t.slice(0,n),sp=cut.lastIndexOf(" ");return(sp>20?cut.slice(0,sp):cut).replace(/[\s,;:—-]+$/,"")+"…"}
function displayTitle(c){const t=cleanText(c.title);if(!t)return"Photo claim #"+c.claimId;if(t.length<=90)return t;const cut=t.slice(0,90),sp=cut.lastIndexOf(" ");return(sp>30?cut.slice(0,sp):cut).replace(/[\s,;:—-]+$/,"")+"…"}
async function fetchTimeout(url,opts={},ms=15000){const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),ms);try{return await fetch(url,{...opts,signal:ctl.signal})}finally{clearTimeout(t)}}
async function rpcRaw(url,method,params){
 const r=await fetchTimeout(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})},9000);
 if(!r.ok)throw new Error("RPC HTTP "+r.status);
 const j=await readJsonCapped(r,2097152);
 if(j.error){let m=j.error.message||"rpc error";const d=j.error.data;
  if(typeof d==="string"&&d.startsWith("0x08c379a0")){try{const len=parseInt(d.slice(74,138),16);const reason=hexToText(d.slice(138,138+len*2));if(reason)m+=": "+reason}catch(_){}}
  const e=new Error(m);e.revert=/revert/i.test(m);throw e}
 if(j.result===undefined||j.result===null)throw new Error("empty RPC result");
 if(method.startsWith("eth_")&&typeof j.result!=="string"&&typeof j.result!=="object")throw new Error("malformed RPC result");
 if(typeof j.result==="string"&&j.result.length>2097152)throw new Error("RPC result too large");
 return j.result;
}
async function fetchBlockInfo(){
 try{
  return await Promise.any(RPCS.map(async url=>{
   const blockHex=await rpcRaw(url,"eth_blockNumber",[]);
   return{rpc:url,block:parseInt(blockHex,16),blockHex};
  }));
 }catch(e){throw new Error("All Ethereum RPCs refused the block lookup. Try again in a moment.")}
}
async function rpcCall(to,data,pinned){
 const order=pinned?[pinned.rpc,...RPCS.filter(u=>u!==pinned.rpc)]:RPCS;
 const attempt=async url=>{
  const blockHex=pinned?pinned.blockHex:await rpcRaw(url,"eth_blockNumber",[]);
  const t0=performance.now();
  const result=await rpcRaw(url,"eth_call",[{to,data,gas:"0x1c9c380"},blockHex]);
  if(!result)throw new Error("empty result");
  return{result,rpc:url,block:parseInt(blockHex,16),blockHex,ms:Math.round(performance.now()-t0)};
 };
 // Race the first three RPCs so one hung endpoint cannot stall a duel;
 // a true contract revert rejects on every endpoint and is re-thrown as-is.
 let errs=[];
 try{return await Promise.any(order.slice(0,3).map(attempt))}
 catch(e){errs=e&&e.errors?e.errors:[e]}
 // A lone "revert" next to network errors may be one RPC misbehaving
 // (gas/block), not the contract. Only trust it when corroborated:
 // every error is a revert, or the remaining RPCs agree.
 let last;
 for(const url of order.slice(3)){try{return await attempt(url)}
  catch(e){errs.push(e);last=e.name==="AbortError"?"timeout":e.message}}
 const reverts=errs.filter(x=>x&&x.revert);
 if(reverts.length&&(reverts.length===errs.length||reverts.length>=2))throw reverts[0];
 throw new Error("All Ethereum RPCs refused the call ("+(last||"timeout")+"). Try again in a moment.");
}
function hexToText(h){const pairs=String(h||"").match(/.{2}/g)||[];const b=new Uint8Array(pairs.map(x=>parseInt(x,16)));return new TextDecoder().decode(b)}
async function verifyWinnerOnChain(chain,d){
 const rpcs=CHAIN_RPCS[chain]; if(!rpcs||!Number.isInteger(d.onChainId)||d.onChainId<0)return null;
 const data="0xdc2f8744"+BigInt(d.onChainId).toString(16).padStart(64,"0"); // bounties(uint256)
 for(const url of rpcs){try{
  const chainHex=await rpcRaw(url,"eth_chainId",[]);
  if(parseInt(chainHex,16)!==chainInfo(chain).id)continue;
  const result=await rpcRaw(url,"eth_call",[{to:chainInfo(chain).core,data},"latest"]);
  if(typeof result!=="string"||!/^0x[0-9a-f]+$/i.test(result))continue;
  const words=result.slice(2).match(/.{64}/g); if(!words||words.length<6)continue;
  const issuer="0x"+words[1].slice(24), claimer="0x"+words[5].slice(24);
  if(!/^0x[0-9a-f]{40}$/i.test(issuer)||!/^0x[0-9a-f]{40}$/i.test(claimer))continue;
  const expected=String(d.winningClaim?.winner?.address||"").toLowerCase();
  return{issuer,claimer,match:/^0x[0-9a-f]{40}$/.test(expected)?claimer.toLowerCase()===expected:null,rpc:url};
 }catch(e){}}
 return null;
}
async function chatCall(seed,prompt,pinned){
 const msg=[...new TextEncoder().encode(prompt)].map(x=>x.toString(16).padStart(2,"0")).join("");
 const data="0x"+seed+msg;
 const{result,rpc,block,blockHex,ms}=await rpcCall(ORACLE,data,pinned);
 const hex=String(result||"").slice(2);
 if(hex.length<128)throw new Error("ChatEVM returned an empty reply. Try again.");
 const readLen=parseInt(hex.slice(0,64),16), replyLen=parseInt(hex.slice(64,128),16);
 if(!Number.isFinite(readLen)||!Number.isFinite(replyLen)||128+(readLen+replyLen)*2>hex.length)throw new Error("ChatEVM reply could not be decoded. Try again.");
 const read=hexToText(hex.slice(128,128+readLen*2));
 const reply=hexToText(hex.slice(128+readLen*2,128+(readLen+replyLen)*2));
 const receipt=await sha256hex(seed+"|"+prompt+"|"+reply+"|"+block);
 return{seed,data,read,reply,rpc,prompt,block,blockHex,receipt,ms};
}
const STOP=new Set("the a an and or of for to in on my i me this that with from is are was were be it its at by as so very really just photo pic picture claim poidh bounty".split(" "));
function duelWord(c,used){
 const pickFrom=text=>{
  const words=[...new Set(cleanText(text).toLowerCase().replace(/[^a-z\s-]/g," ").split(/[\s-]+/).filter(w=>w.length>=3&&w.length<=10&&!STOP.has(w)))];
  // Short words first: two long unknown words blow the model's ~12-token
  // window and the duel reverts on L1 (verified live). 4-8 chars is safest.
  words.sort((a,b)=>Math.abs(a.length-6)-Math.abs(b.length-6)||b.length-a.length);
  for(const w of words)if(!used.has(w))return w;
  return null;
 };
 return pickFrom(c.title)||pickFrom(c.description)||("pick"+String(c.claimId).slice(-2));
}
async function duel(chain,bountyId,a,b,pinned){
 const used=new Set();let wa=duelWord(a,used);used.add(wa);let wb=duelWord(b,used);
 if(wb===wa)wb=wb+"x";
 const seed=await sha256hex(`guess-the-winner-duel:${chain}:${bountyId}:${a.claimId}:${b.claimId}`);
 let prompt=wa+" or "+wb, v=null, shrunkFrom=null;
 // Even short-looking pairs can exceed the ~12-token window when both words
 // are unknown to the tokenizer (verified: "wordmark or firework" reverts).
 // Shrink the longer word and re-ask, disclosed in the proof drawer.
 for(let attempt=0;attempt<8&&!v;attempt++){
  try{v=await chatCall(seed,prompt,pinned)}
  catch(e){
   if(!e.revert)throw e;
   if(!shrunkFrom)shrunkFrom=prompt;
   const shrink=w=>w.length>5?w.slice(0,-2):w.length>3?w.slice(0,-1):w;
   if(wa.length>=wb.length&&wa.length>3)wa=shrink(wa);
   else if(wb.length>3)wb=shrink(wb);
   else if(wa.length>3)wa=shrink(wa);
   else throw e;
   if(wa===wb){ // identical words make a meaningless duel; split them
    if(wb.length>3)wb=wb.slice(0,-1);else if(wa.length>3)wa=wa.slice(0,-1);
    if(wa===wb)throw e;
   }
   prompt=wa+" or "+wb;
  }
 }
 if(!v)throw new Error("ChatEVM duel kept reverting even after shrinking the prompt.");
 const reply=v.reply.toLowerCase();
 const hasA=new RegExp("\\b"+wa+"\\b").test(reply), hasB=new RegExp("\\b"+wb+"\\b").test(reply);
 let winner,how;
 if(hasA&&!hasB){winner=a;how="model named \""+wa+"\""}
 else if(hasB&&!hasA){winner=b;how="model named \""+wb+"\""}
 else{const h=await sha256hex(v.reply);winner=parseInt(h.slice(-1),16)%2===0?a:b;how="model named neither/both — disclosed tiebreak: sha256(reply) parity"}
 return{a,b,wa,wb,winner,how,shrunkFrom,...v};
}
function ipfsToHttp(u){
 if(!u||typeof u!=="string"||u.length>2097152)return null;
 const encodePath=path=>path.split("/").filter(Boolean).map(x=>encodeURIComponent(decodeURIComponent(x))).join("/");
 try{
  if(/^ipfs:\/\//i.test(u)){const path=encodePath(u.slice(7).replace(/^ipfs\//i,""));return path?"https://ipfs.io/ipfs/"+path:null}
  if(/^ar:\/\//i.test(u)){const path=encodePath(u.slice(5));return path?"https://arweave.net/"+path:null}
 }catch(e){return null}
 if(/^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(u))return u;
 if(u.startsWith("http://"))u="https://"+u.slice(7);
 return safeHttpsUrl(u);
}
const _imgCache=new Map(),_bountyCache=new Map();
function imageCandidates(u){
 if(!u)return[];
 const out=[u];
 const m=String(u).match(/\/ipfs\/([A-Za-z0-9]+(?:\/[^?#]*)?)/);
 if(m){for(const g of["https://ipfs.io/ipfs/","https://dweb.link/ipfs/","https://gateway.pinata.cloud/ipfs/"]){
  const alt=g+m[1]; if(!out.includes(alt))out.push(alt);
 }}
 return out;
}
async function probeImage(url,ms=3500){
 const started=Date.now();
 // Fast path: 1KB range request verifies the host is alive without
 // downloading multi-MB photos just to deal the cards.
 try{
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),Math.min(ms,2200));
  try{
   const r=await fetch(url,{headers:{Range:"bytes=0-1023"},signal:ctl.signal,referrerPolicy:"no-referrer"});
   const ct=r.headers.get("content-type")||"";
   if(r.body)r.body.cancel().catch(()=>{});
   if(r.ok&&(ct.startsWith("image/")||ct.includes("octet-stream")))return url;
   // 403/404/non-image on fetch is not proof the photo is dead:
   // hotlink protection often blocks fetch but serves <img>. Fall through.
  }finally{clearTimeout(t)}
 }catch(e){/* slow gateway may still serve <img>; fall through */}
 // CORS-blocked or odd host: fall back to a real Image load.
 return new Promise(res=>{
  const im=new Image();let done=false;
  const fin=v=>{if(!done){done=true;res(v)}};
  const t=setTimeout(()=>fin(null),Math.max(600,ms-(Date.now()-started)));
  im.onload=()=>{clearTimeout(t);fin(im.naturalWidth>0?url:null)};
  im.onerror=()=>{clearTimeout(t);fin(null)};
  im.referrerPolicy="no-referrer";im.src=url;
 });
}
async function resolveImage(c){
 const key=c.uri||""; if(_imgCache.has(key))return _imgCache.get(key);
 const p=(async()=>{
 const uri=ipfsToHttp(c.uri); if(!uri)return null;
 let img=null;
 if(/\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(uri))img=uri;
 else{
  // Try the original metadata host first (usually fastest); only race the
  // fallback gateways if it fails. Racing every gateway for every card
  // caused a request storm and 429s.
  const fetchMeta=async cand=>{
   const r=await fetchTimeout(cand,{},4500); if(!r.ok)throw new Error("metadata HTTP "+r.status);
   const ct=r.headers.get("content-type")||"";
   if(ct.startsWith("image/"))return cand;
   const txt=await readTextCapped(r,1048576);const m=JSON.parse(txt);
   let found=ipfsToHttp(m.image||m.image_url||null);
   if(!found){const anim=ipfsToHttp(m.animation_url||null);
    found=anim&&/\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(anim)?anim:null;}
   if(!found)throw new Error("metadata has no image");
   return found;
  };
  const metaCands=imageCandidates(uri);
  try{img=await fetchMeta(metaCands[0])}
  catch(e){
   const metaResults=await Promise.allSettled(metaCands.slice(1).map(fetchMeta));
   const metaOk=metaResults.find(x=>x.status==="fulfilled");
   if(metaOk)img=metaOk.value;
  }
  if(!img)return null;
 }
 if(!img)return null;
 // Some claim photos live on dead hosts (404/503/dead tunnels, verified
 // live in the pool). Probe the URL, fall back across IPFS gateways, and
 // report null so card selection can prefer claims whose photo loads.
 const imgCands=imageCandidates(img);
 const firstProbe=await probeImage(imgCands[0]);
 if(firstProbe)return firstProbe;
 if(imgCands.length<2)return null;
 const probes=await Promise.allSettled(imgCands.slice(1).map(async cand=>{
  const ok=await probeImage(cand);
  if(!ok)throw new Error("photo probe failed");
  return ok;
 }));
 const probeOk=probes.find(x=>x.status==="fulfilled");
 return probeOk?probeOk.value:null;
 })(); _imgCache.set(key,p);
 p.then(v=>{if(!v)_imgCache.delete(key)});
 return p;
}
// Pick round cards preferring claims whose photo actually loads, keeping
// the seeded order stable so challenge links replay the same match.
async function selectCards(d,winner,others,n){
 const need=n-1,ok=[],rest=[];let i=0;
 const cap=others.length,deadline=Date.now()+10000;
 const resolveTimed=c=>Promise.race([
  resolveImage(c).catch(()=>null),
  new Promise(r=>setTimeout(()=>r(null),6000))
 ]);
 // Probe the winner too: if only the winner's photo is dead, the single
 // "photo unavailable" card leaks the answer. When the winner is dead we
 // prefer other dead-photo claims so the placeholder is not unique.
 // Winner and first batch probe concurrently to avoid a serial wait.
 const firstBatch=others.slice(0,Math.min(cap,Math.max(need+1,4)));
 const firstImgsPromise=Promise.all(firstBatch.map(resolveTimed));
 const winnerImg=await Promise.race([resolveImage(winner).catch(()=>null),
  new Promise(r=>setTimeout(()=>r(undefined),4000))]);
 const preferLive=winnerImg!==null;
 while(ok.length<need&&i<cap&&Date.now()<deadline){
  const batch=i===0?firstBatch:others.slice(i,Math.min(cap,i+Math.max(need-ok.length+1,4)));
  i+=batch.length;
  const imgs=i===batch.length?await firstImgsPromise:await Promise.all(batch.map(resolveTimed));
  batch.forEach((c,j)=>((preferLive?imgs[j]:!imgs[j])?ok:rest).push(c));
 }
 return[...ok,...rest,...others.slice(i)].slice(0,need);
}
async function loadBounty(chain,id){
 const key=chain+"/"+id,hit=_bountyCache.get(key);
 if(hit&&Date.now()-hit.at<5*60*1000)return hit.p;
 const p=(async()=>{
 const d=await fetchBountyData(chain,id,{retries:5,timeout:15000,throwOnError:true,allowStale:true,cacheStale:true});
 if(!d||!d.winningClaim)throw new Error("That bounty has no winner yet — pick a finished one.");
 d.claims=(Array.isArray(d.claims)?d.claims:[]).filter(c=>c&&c.claimId!=null);
 if(d.claims.length<2)throw new Error("That bounty has too few claims for a game.");
 if(!d.title)d.title="poidh bounty #"+id;
 return d;
 })(); _bountyCache.set(key,{p,at:Date.now()});
 p.catch(()=>_bountyCache.delete(key));
 return p;
}
// Prefetch the judge-tour round while the judge reads the hero, so the
// one click starts instantly: bounty data + claim photos warmed in cache.
async function prefetchTour(){
 try{
  const d=await loadBounty("base",1565);
  const winner=d.claims.find(c=>c.claimId===d.winningClaim.claimId)||d.winningClaim;
  const rng=seededRand("tour-1565-base-1565");
  const others=shuffle(d.claims.filter(c=>c.claimId!==winner.claimId),rng);
  const picked=await selectCards(d,winner,others,4);
  const cards=shuffle([winner,...picked],rng);
  await Promise.all(cards.map(c=>resolveImage(c)));
  const b=$("tour"); if(b)b.textContent="⚡ About 60-second judge tour (ready)";
 }catch(e){}
}
const _conn=navigator.connection;
if(!location.search&&!location.hash&&!(_conn&&(_conn.saveData||/2g/.test(_conn.effectiveType||"")))){
 if("requestIdleCallback" in window)requestIdleCallback(()=>prefetchTour(),{timeout:1200});
 else setTimeout(prefetchTour,800);
}
function updateScore(){
 $("sYou").textContent=game?game.you:0;$("sBot").textContent=game?game.bot:0;
 $("sYouSub").textContent=game?`${game.you} / ${game.played} correct`:"0 / 0 correct";
 $("sBotSub").textContent=game&&game.played?`${game.bot} / ${game.played} correct`:"200k on L1";
 $("sIss").textContent=game&&game.played?game.played:"—";
 $("prog").style.width=game?Math.min(100,game.played/game.total*100)+"%":"0%";{const _pb=$("progBar");if(_pb)_pb.setAttribute("aria-valuenow",String(Math.round(parseFloat($("prog").style.width)||0)))}
 try{localStorage.setItem("gtw-best-streak",Math.max(game?game.best:0,parseInt(localStorage.getItem("gtw-best-streak"),10)||0))}catch(e){}
}
function lifetime(){try{const L=JSON.parse(localStorage.getItem("gtw-lifetime")||"{}");
 const n=v=>Number.isInteger(v)&&v>=0?v:0;
 const played=n(L.played);return{played,you:Math.min(n(L.you),played),bot:Math.min(n(L.bot),played)}}catch(e){return{played:0,you:0,bot:0}}}
function renderLifetime(){const L=lifetime();const el=$("lifetime");let best=0;try{best=Math.max(0,parseInt(localStorage.getItem("gtw-best-streak"),10)||0)}catch(e){}
 if(el)el.textContent=L.played?`📊 Lifetime accuracy on this device: You ${L.you}/${L.played} (${Math.round(L.you/L.played*100)}%) · ChatEVM ${L.bot}/${L.played} (${Math.round(L.bot/L.played*100)}%)${best?" · best streak 🔥 "+best:""}`:""}
const SAVE_KEY="gtw-saved-match-v1";
function saveMatch(){
 try{
  if(!game||game.idx>=game.total||game.played>=game.total){localStorage.removeItem(SAVE_KEY);return}
  localStorage.setItem(SAVE_KEY,JSON.stringify({v:1,savedAt:Date.now(),diff:$("diff").value,list:game.list,total:game.total,idx:game.idx,you:game.you,bot:game.bot,played:game.played,streak:game.streak,best:game.best,label:game.label,seedCards:game.seedCards,seed:game.seed,target:game.target,targetBot:game.targetBot,history:game.history}));
 }catch(e){}
}
function savedMatch(){
 try{
  const s=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");
  const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  const age=Date.now()-(+s?.savedAt||0);
  const ok=s&&s.v===1&&Array.isArray(s.list)&&s.list.length>=1&&s.list.length<=30&&s.list.every(x=>Array.isArray(x)&&["base","arbitrum","mainnet"].includes(x[0])&&Number.isInteger(x[1])&&x[1]>0&&x[1]<=1000000000)
   &&new Set(s.list.map(x=>x[0]+":"+x[1])).size===s.list.length
   &&int(s.total,1,10)&&s.list.length>=s.total&&int(s.idx,0,s.total-1)&&int(s.played,0,s.total-1)&&s.played<=s.idx
   &&int(s.you,0,s.played)&&int(s.bot,0,s.played)&&int(s.streak,0,s.played)&&int(s.best,0,s.played)
   &&["4","6","8"].includes(String(s.diff))&&age>=-60000&&age<7*24*60*60*1000
   &&typeof s.label==="string"&&s.label.length<=100&&typeof s.seedCards==="string"&&/^[a-zA-Z0-9-]{1,80}$/.test(s.seedCards)
   &&(s.seed==null||(typeof s.seed==="string"&&/^[a-zA-Z0-9-]{1,80}$/.test(s.seed)))
   &&Array.isArray(s.history)&&s.history.length<=s.played&&s.history.every(h=>h&&["base","arbitrum","mainnet"].includes(h.chain)&&int(h.id,1,1000000000)&&int(h.pick,0,1000000000)&&int(h.bot,0,1000000000)&&int(h.winner,0,1000000000))
   &&(s.target==null||int(s.target,0,s.total))&&(s.targetBot==null||int(s.targetBot,0,s.total));
  if(!ok){if(s)localStorage.removeItem(SAVE_KEY);return null}
  return{...s,diff:String(s.diff),list:s.list.map(x=>[x[0],x[1]]),history:Array.isArray(s.history)?s.history.slice(0,s.played):[]};
 }catch(e){return null}
}
function renderResume(){
 const s=savedMatch(),b=$("resume"),d=$("discardSave");if(!b||!d)return;
 if(!s){b.hidden=true;d.hidden=true;return}
 b.hidden=false;d.hidden=false;
 b.textContent=`↩️ Resume match · round ${Math.min(s.idx+1,s.total)}/${s.total} · You ${s.you} vs ChatEVM ${s.bot}`;
}
function clearSavedMatch(){try{localStorage.removeItem(SAVE_KEY)}catch(e){}renderResume()}
async function resumeMatch(){
 const s=savedMatch();if(!s){renderResume();return}
 $("diff").value=s.diff;
 await startGame(s.list,s.total,s.label||"resumed match",s.seedCards,{seed:s.seed,target:s.target??null,targetBot:s.targetBot??null,state:s});
}
function matchSeed(){return Math.random().toString(36).slice(2,10)}
const reducedMotion=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
function scrollGameIfNeeded(){
 const g=$("game");if(!g||g.hidden)return;
 const r=g.getBoundingClientRect();
 if(r.top<0||r.top>innerHeight*.65)g.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"start"});
}
function revealEl(el){let d=el&&el.closest?el.closest("details"):null;while(d){d.open=true;d=d.parentElement?d.parentElement.closest("details"):null}return el}
function goHome(ev){
 // Universal exit for every flow: game, Lab, dare, manga, forge and
 // challenge links. An unfinished match is autosaved first so Resume
 // still works; drafts in the Lab are intentionally left untouched.
 // Back home must never animate a long scroll back up the page: a Lab
 // panel button closes the panels and stays anchored where the player
 // already is; the floating/game button jumps instantly to the setup.
 const btn=ev&&ev.currentTarget?ev.currentTarget:null;
 const anchor=btn&&btn.closest?btn.closest("details.panel,section,.support-head"):null;
 const inHero=anchor&&anchor.classList&&anchor.classList.contains("hero");
 const anchorTop=anchor&&!inHero?anchor.getBoundingClientRect().top:null;
 roundToken++;
 if(game&&game.played<game.total)saveMatch();
 game=null;
 $("game").hidden=true;
 $("setup").hidden=false;
 updateScore();renderLifetime();renderResume();
 document.querySelectorAll("main details,details.panel").forEach(d=>{d.open=false});
 try{history.replaceState(null,"",location.pathname)}catch(e){}
 if(anchor&&anchorTop!==null){
  // Stay in place: keep the panel the player tapped at the same spot
  // in the viewport after everything collapses around it.
  const delta=anchor.getBoundingClientRect().top-anchorTop;
  if(Math.abs(delta)>1)window.scrollBy(0,delta);
 }else{
  const setup=$("setup"),r=setup?setup.getBoundingClientRect():null;
  // Instant jump to the game setup (home): no smooth scroll-up.
  if(r&&(r.top<-40||r.top>innerHeight*.55))setup.scrollIntoView({behavior:"auto",block:"start"});
 }
 const tour=$("tour");if(tour&&(!anchor||inHero))setTimeout(()=>tour.focus({preventScroll:true}),0);
}
function bindHomeButtons(root=document){
 root.querySelectorAll("[data-home],#homeFab,#gameHome").forEach(btn=>{
  if(btn.dataset.homeBound)return;
  btn.dataset.homeBound="1";
  btn.addEventListener("click",goHome);
 });
}
bindHomeButtons();
// Floating Back home only appears once the game setup is off-screen,
// so it never covers content while already home.
(()=>{const fab=$("homeFab"),setup=$("setup");if(!fab||!setup||!("IntersectionObserver" in window))return;fab.hidden=true;new IntersectionObserver(es=>{fab.hidden=es.some(e=>e.isIntersecting)},{rootMargin:"-40px 0px"}).observe(setup)})();
async function startGame(list,total,label,seedCards,opts={}){
 roundToken++;
 $("next").onclick=()=>nextRound();
 game={list,total,idx:0,you:0,bot:0,played:0,streak:0,best:0,label,seedCards:seedCards||opts.seed||matchSeed(),seed:opts.seed||seedCards||null,target:opts.target??null,targetBot:opts.targetBot??null,history:[],failed:new Set(),critic:null,duels:[]};
 if(!game.seed)game.seed=game.seedCards;
 if(opts.state)Object.assign(game,{idx:opts.state.idx,you:opts.state.you,bot:opts.state.bot,played:opts.state.played,streak:opts.state.streak,best:opts.state.best,history:opts.state.history||[]});
 $("setup").hidden=true;$("game").hidden=false;updateScore();saveMatch();scrollGameIfNeeded();
 await nextRound();
}
async function nextRound(){
 const token=++roundToken;
 $("next").hidden=true;$("share").hidden=true;$("copylink").hidden=true;$("challenge").hidden=true;$("forge").hidden=true;$("critic").hidden=true;$("reveal").innerHTML="";game.critic=null;game.duels=[];
 const cb=$("challengeBanner");if(game.target!==null){cb.hidden=false;cb.textContent=`⚔️ Challenge match: beat ${game.target}/${game.total} correct (ChatEVM scored ${game.targetBot??"?"}/${game.total} in this exact match). Same bounties; cards are re-dealt from the same seed (photo probing can vary).`}else cb.hidden=true;
 if(game.idx>=game.total||game.idx>=game.list.length){return finish()}
 let[chain,id]=game.list[game.idx];
 $("roundMeta").textContent=`Round ${game.idx+1} of ${game.total} · ${game.label} · streak 🔥 ${game.streak}`;
 $("bTitle").textContent="Loading bounty…";$("cards").innerHTML="";$("bMeta").textContent="";$("prompt").textContent="";
 let d=null,swaps=0;
 while(!d){
  try{d=await loadBounty(chain,id)}
  catch(e){
   if(token!==roundToken)return;
   // The match list holds the whole pool; spares are entries beyond the
   // rounds being played (or pool entries not in a custom list).
   game.failed.add(chain+"/"+id);
   let spareIdx=game.list.findIndex((x,j)=>j>=game.total&&j!==game.idx&&!game.failed.has(x[0]+"/"+x[1]));
   let spare=spareIdx>=0?game.list[spareIdx]:null;
   if(!spare){const used=new Set(game.list.map(x=>x[0]+"/"+x[1]));spare=POOL.find(x=>!used.has(x[0]+"/"+x[1])&&!game.failed.has(x[0]+"/"+x[1]))||null}
   if(!spare||swaps>=6){$("bTitle").textContent="⚠️ "+e.message;$("prompt").textContent="That bounty could not be loaded. Skip to the next round.";$("next").hidden=false;$("next").textContent="Skip →";game.idx++;saveMatch();return}
   swaps++;
   game.list[game.idx]=spare; // failed bounty leaves the list; never ping-pong back
   [chain,id]=spare;
   $("bTitle").textContent="Loading bounty… (swapped in a fresh one after a fetch failure)";
   saveMatch();
  }
 }
 if(token!==roundToken)return;
 game.current={chain,id,d};
 const winner=d.claims.find(c=>c.claimId===d.winningClaim.claimId)||d.winningClaim;
 const rng=game.seedCards?seededRand(game.seedCards+"-"+chain+"-"+id):Math.random;
 const others=shuffle(d.claims.filter(c=>c.claimId!==winner.claimId),rng);
 const n=Math.min(+$("diff").value,d.claims.length);
 $("bTitle").textContent=d.title;$("prompt").textContent="⏳ Dealing cards with live photos…";
 let picked;
 try{picked=await selectCards(d,winner,others,n)}
 catch(e){if(token!==roundToken)return;$("bTitle").textContent="⚠️ Could not deal this round: "+e.message;$("prompt").textContent="Skip to the next round.";$("next").hidden=false;$("next").textContent="Skip →";game.idx++;saveMatch();return}
 if(token!==roundToken)return;
 const cards=shuffle([winner,...picked],rng);
 // Preload the full photos (probe only checked 1KB) so cards do not deal
 // as black boxes while multi-MB images crawl in on mobile.
 await Promise.race([
  Promise.all(cards.map(async c=>{const u=await resolveImage(c).catch(()=>null);if(!u)return;
   await new Promise(res=>{const im=new Image();im.referrerPolicy="no-referrer";im.onload=im.onerror=()=>res();im.src=u;if(im.decode)im.decode().then(res,res)})})),
  new Promise(r=>setTimeout(r,2500))]);
 if(token!==roundToken)return;
 game.cards=cards;game.winner=winner;game.picked=null;game.duels=[];
 $("bTitle").textContent=d.title;
 const prizeEth=Number(d.amount)/1e18;
 $("bMeta").textContent=`${d._staleAt?"⚠️ poidh fetch failed, last good copy · ":""}${chain} bounty #${id} · ${d.claims.length} claims · prize ${Number.isFinite(prizeEth)?prizeEth.toFixed(prizeEth<0.001?6:4)+" ETH":"—"}${Number(d.priceUsd)>0?" (~$"+Number(d.priceUsd).toFixed(2)+")":""} · winner hidden until you pick`;
 $("prompt").textContent="👉 Which claim did the issuer actually pay? (tap a card, or press 1–"+cards.length+")";saveMatch();
 $("cards").innerHTML=cards.map((c,i)=>`<button type="button" class="claim" data-i="${i}" aria-label="Pick claim ${i+1}: ${escapeHtml(displayTitle(c))}. ${escapeHtml(truncText(c.description,160))}" title="${escapeHtml(displayTitle(c))}">
   <span class="ph" id="ph${i}">⏳ loading photo…</span>
   <span class="body"><span class="claim-title">${escapeHtml(displayTitle(c))}</span><span class="claim-desc">${escapeHtml(cleanText(c.description).length>220?cleanText(c.description).slice(0,220).replace(/\s+\S*$/,"")+"…":cleanText(c.description))}</span><span class="tags"></span></span></button>`).join("");
 scrollGameIfNeeded();
 document.querySelectorAll(".claim").forEach(el=>el.onclick=()=>pick(+el.dataset.i));
 cards.forEach(async(c,i)=>{
   const img=await resolveImage(c);if(token!==roundToken)return;
   const ph=$("ph"+i);if(!ph||!ph.isConnected)return;
   if(img){const im=document.createElement("img");im.decoding="async";im.loading="eager";im.referrerPolicy="no-referrer";im.alt="Claim photo: "+displayTitle(game.cards[+ph.id.slice(2)]||{});
    const cands=imageCandidates(img);let ci=0;
    im.onload=()=>{if(ph.isConnected)ph.replaceWith(im)};
    im.onerror=()=>{ci++;if(ci<cands.length)im.src=cands[ci];else if(ph.isConnected)ph.textContent="🖼️ photo unavailable"};
    im.src=cands[0]}
   else ph.textContent="🖼️ photo unavailable";
 });
}
function celebrate(){
 if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 try{if(navigator.vibrate)navigator.vibrate([40,60,40])}catch(e){}
 const box=document.createElement("div");box.className="confetti";box.setAttribute("aria-hidden","true");
 const cols=["#ffd166","#6ee7b7","#c4b5fd","#f2f4ff"];
 for(let k=0;k<70;k++){const i=document.createElement("i");i.style.left=Math.random()*100+"vw";i.style.background=cols[k%4];i.style.animationDelay=(Math.random()*.35)+"s";i.style.transform=`rotate(${Math.random()*360}deg)`;box.appendChild(i)}
 document.body.appendChild(box);setTimeout(()=>box.remove(),2300)}
async function pick(i){
 if(!game||!game.current||!game.cards||game.picked!==null||i<0||i>=game.cards.length)return;const g=game;g.picked=i;
 const token=roundToken;
 const stale=()=>token!==roundToken||game!==g;
 const{chain,id,d}=g.current;
 const scrollBeforePick=window.scrollY;
 document.querySelectorAll(".claim").forEach((el,j)=>{el.disabled=true;if(j===i)el.classList.add("picked")});
 // Disabling the focused card can make mobile browsers jump to the top.
 requestAnimationFrame(()=>{if(Math.abs(window.scrollY-scrollBeforePick)>2)window.scrollTo(0,scrollBeforePick)});
 $("reveal").innerHTML=`<p class="big">⚔️ ChatEVM knockout bracket</p><p class="meta">Each duel is a free eth_call to the model on Ethereum L1 (simulated, $0 paid). Its own words pick the winner of each duel.</p><div id="duels"></div>`;
 $("reveal").scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"start"});
 let alive=g.cards.map((c,j)=>({c,j})),duels=[];
 const bracketT0=performance.now();
 try{
  while(alive.length>1){
   const pairs=[],bye=[];
   for(let k=0;k<alive.length;k+=2){
    if(k+1>=alive.length){bye.push(alive[k]);continue}
    pairs.push([alive[k],alive[k+1]]);
   }
   if(alive.length===3){
    // 6-card bracket: 3 winners, one gets a bye to the final. Pick the bye
    // by match seed instead of always favouring the last pair's winner.
    const rot=parseInt((await sha256hex(g.seedCards+":"+id+":bye")).slice(0,2),16)%3;
    bye.length=0;bye.push(alive[rot]);
    const rest=alive.filter((_,j)=>j!==rot);pairs.length=0;pairs.push([rest[0],rest[1]]);
   }
   const pinned=await fetchBlockInfo();if(stale())return;
   $("duels").innerHTML=duels.map((x,m)=>duelHtml(x,m)).join("")+`<p class="meta">⚡ ${pairs.length} duel${pairs.length>1?"s":""} running in parallel on L1 block ${pinned.block}…</p>`;
   const duelRetry=async(A,B)=>{try{return await duel(chain,id,A.c,B.c,pinned)}
    catch(e){if(e.revert)throw e;await new Promise(r=>setTimeout(r,1200));return duel(chain,id,A.c,B.c,pinned)}};
   const results=await Promise.all(pairs.map(([A,B])=>duelRetry(A,B)));if(stale())return;
   const next=[];
   results.forEach((dv,k)=>{
    const[A,B]=pairs[k];
    const winEntry=dv.winner.claimId===A.c.claimId?A:B;
    duels.push({...dv,winJ:winEntry.j});
    next.push(winEntry);
   });
   next.push(...bye);
   alive=next;
   $("duels").innerHTML=duels.map((x,m)=>duelHtml(x,m)).join("");
  }
  g.bracketMs=Math.round(performance.now()-bracketT0);
 }catch(e){
  if(stale())return;
  $("reveal").innerHTML=`<div class="verdict">⚠️ ${escapeHtml(e.message)}</div>`;
  g.picked=null;document.querySelectorAll(".claim").forEach(el=>el.disabled=false);return;
 }
 if(stale())return;
 g.duels=duels;
 const botIdx=alive[0].j;
 const winIdx=g.cards.findIndex(c=>c.claimId===g.winner.claimId);
 g.played++;g.idx++;g.history.push({chain,id,pick:g.cards[i].claimId,bot:g.cards[botIdx].claimId,winner:g.winner.claimId});
 const youRight=i===winIdx, botRight=botIdx===winIdx;
 if(youRight){g.you++;g.streak++;g.best=Math.max(g.best,g.streak)}else g.streak=0;
 if(botRight)g.bot++;
 try{const L=lifetime();L.played++;if(youRight)L.you++;if(botRight)L.bot++;localStorage.setItem("gtw-lifetime",JSON.stringify(L))}catch(e){}
 updateScore();renderLifetime();saveMatch();
 document.querySelectorAll(".claim").forEach((el,j)=>{
   if(j===winIdx)el.classList.add("winner");
   if(j===botIdx)el.classList.add("botpick");
   const tags=el.querySelector(".tags");
   if(j===i)tags.innerHTML+=`<span class="tag y">YOUR PICK</span>`;
   if(j===botIdx)tags.innerHTML+=`<span class="tag b">CHATEVM CHAMPION</span>`;
   if(j===winIdx)tags.innerHTML+=`<span class="tag i">🏆 ISSUER PAID THIS</span>`;
 });
 const headline=youRight&&botRight?"🎉 You and the 200k brain both nailed it!":youRight?"🎉 You beat ChatEVM this round!":botRight?"🤖 ChatEVM out-guessed you. The dumb model sends its regards.":"😅 Neither of you. The issuer remains mysterious.";
 const poidhUrl=`https://poidh.xyz/${chain}/bounty/${id}`;
 const stamp=botRight?`<span class="stamp">CHATEVM AGREES WITH ISSUER</span>`:`<span class="stamp">CHATEVM DISAGREES</span>`;
 $("reveal").insertAdjacentHTML("afterbegin",`<p class="big">${headline} ${stamp}</p>
 <p class="meta">Bracket finished in ${g.bracketMs?g.bracketMs+"ms":"—"} (duels parallel per level, one pinned L1 block each). Issuer paid: <b>${escapeHtml(displayTitle(g.winner))}</b> · ChatEVM champion: <b>${escapeHtml(displayTitle(g.cards[botIdx]))}</b> · <a href="${escapeHtml(poidhUrl)}" target="_blank" rel="noopener noreferrer">view bounty on poidh ↗</a></p>
 <p class="meta" id="onchainVerify">⛓️ Verifying the winner directly in the PoidhV3 contract…</p>`);
 verifyWinnerOnChain(chain,d).then(v=>{if(stale())return;const el=$("onchainVerify");if(!el)return;
  el.innerHTML=v?(v.match===true
   ?`⛓️ Winner verified <b>on-chain</b>: PoidhV3 <code>${chainInfo(chain).core}</code> bounties(${escapeHtml(d.onChainId)}).claimer = <code>${escapeHtml(v.claimer)}</code> ✅ matches the paid winner (read live via ${escapeHtml(redactRpc(v.rpc))}, not just poidh /data)`
   :v.match===false?`⚠️ On-chain check <b>mismatch</b>: PoidhV3 bounties(${escapeHtml(d.onChainId)}).claimer = <code>${escapeHtml(v.claimer)}</code> does not match the winner poidh data shows. Treat the reveal as unverified.`
   :`⛓️ On-chain claimer read live: PoidhV3 bounties(${escapeHtml(d.onChainId)}).claimer = <code>${escapeHtml(v.claimer)}</code> (poidh data did not include a winner address to compare, so this is not a match claim).`)
  :`⛓️ On-chain check unavailable right now — winner shown from poidh public data, not verified.`});
 $("next").hidden=false;$("next").textContent=g.idx>=g.total?"See final score →":"Next round →";
 $("share").hidden=false;$("copylink").hidden=false;$("challenge").hidden=false;$("forge").hidden=false;$("critic").hidden=false;
 if(youRight)celebrate();/* Keep the player where they are: no forced scroll jump after reveal. */
}

// --- BPE subword estimator (honest: ChatEVM's exact vocab is not public) ---
// Real byte-pair merge process over a compact English merge table, plus a
// token estimate calibrated on verified live cases: 6 common words fit the
// ~12-token window, 7 revert; "unconditional or notification" reverts.
// The chain stays the final judge; shrink-on-revert is disclosed per duel.
const BPE_MERGES=["th","he","in","er","an","re","on","at","en","nd","ti","es","or","te","of","ed","is","it","al","ar","st","to","nt","ng","se","ha","as","ou","io","le","ve","co","me","de","hi","ri","ro","ic","ne","ea","ra","ce","li","ch","ll","be","ma","si","om","ur","ca","el","ta","la","ns","di","fo","ho","pe","ec","pr","no","ct","us","ac","ot","il","tr","ly","nc","et","ut","ss","so","rs","un","lo","wa","ge","ie","wh","ki","or ","the","and","ing","ion","tio","ent","ati","for","her","ter","hat","tha","ere","ate","his","con","res","ver","all","ons","nce","men","ith","ted","ers","pro","thi","wit","are","ess","not","ive","was","ect","rea","com","eve","per","int","est","sta","cti","ica","ist","ear","ain","one","our","iti","rat","win","win ","or d"];
const BPE_KNOWN=new Set("the a an and or of to in is it cat dog sun moon star fish bird who wins this bounty look new fun art win king queen dragon princess photo judge court love hate good bad best real fake gold silver red blue green black white happy sad funny cool".split(" "));
function bpeTokens(prompt){
 let toks=[...String(prompt).toLowerCase()].map(c=>c);
 for(const m of BPE_MERGES){
  if(m.length<2)continue;
  const out=[];let i=0;
  while(i<toks.length){
   // try to match merge m spanning consecutive tokens
   let acc="",j=i;
   while(j<toks.length&&acc.length<m.length){acc+=toks[j];j++}
   if(acc===m){out.push(m);i=j}else{out.push(toks[i]);i++}
  }
  toks=out;
 }
 return toks;
}
function bpeEstimate(prompt){
 const words=String(prompt).toLowerCase().split(/\s+/).filter(Boolean);
 let est=Math.max(0,words.length-1); // spaces cost tokens too (calibrated)
 for(const w of words)est+=BPE_KNOWN.has(w)?1:Math.max(1,Math.ceil(w.length/2));
 return{est,limit:12,tokens:bpeTokens(prompt),risk:est>12?"over":est>=9?"tight":"safe"};
}
function bpeHtml(prompt){
 const b=bpeEstimate(prompt);
 const chips=b.tokens.map(t=>t===" "?'<span class="sp">␣</span>':`<span>${escapeHtml(t)}</span>`).join("");
 return `<div class="meta">BPE subwords (estimate, model vocab is not public):</div><div class="bpe">${chips}</div><div class="meter"><i class="${b.risk==="safe"?"":"hot"}" style="width:${Math.min(100,b.est/b.limit*100)}%"></i></div><div class="meta">estimated ${b.est}/${b.limit} model tokens — ${b.risk}; the chain is the final judge and any shrink-on-revert is disclosed above.</div>`;
}
function duelHtml(x,m){
 const aWin=x.winner.claimId===x.a.claimId;
 const side=(c,word,win,label)=>`<div class="claimant ${win?"win":"lose"}"><div class="who">${label}</div><div class="ttl">${escapeHtml(displayTitle(c).slice(0,80))}</div><span class="wordchip">“${escapeHtml(word)}”</span>${win?'<div class="gavel">🔨 advances</div>':""}</div>`;
 return `<div class="tribunal"><h3>⚖️ Tribunal duel ${m+1}</h3>
<div class="bench">${side(x.a,x.wa,aWin,"Claimant A")}<div class="vs">VS</div>${side(x.b,x.wb,!aWin,"Claimant B")}</div>
<div class="speech">Asked ChatEVM: “${escapeHtml(x.prompt)}”${x.shrunkFrom?` (shrunk from “${escapeHtml(x.shrunkFrom)}” — the long pair reverted on L1, disclosed)`:""}<br><b>ChatEVM:</b> “${escapeHtml(x.reply)}”<br>→ advances: <b>${escapeHtml(displayTitle(x.winner).slice(0,60))}</b> (${escapeHtml(x.how)})</div>
<details><summary>Verify this duel (proof drawer)</summary><div class="verdict">oracle ${ORACLE} (front-door ${FRONTDOOR})
${bpeHtml(x.prompt)}
seed 0x${x.seed}
calldata <code>${x.data}</code>
L1 block ${x.block??"latest"}${x.ms?` · eth_call ${x.ms}ms`:""} · sealed receipt sha256(seed|prompt|reply|block) = <code>${x.receipt||""}</code>
via ${escapeHtml(redactRpc(x.rpc))} · <button type="button" class="ghost" style="padding:4px 12px" data-rerun="${m}">↻ Re-run on L1</button> <span class="rr"></span>
<button type="button" class="ghost" style="padding:4px 12px" data-proof="cast" data-m="${m}">Copy cast call</button>
<button type="button" class="ghost" style="padding:4px 12px" data-proof="curl" data-m="${m}">Copy JSON-RPC curl</button>
<button type="button" class="ghost" style="padding:4px 12px" data-proof="receipt" data-m="${m}">Copy sealed receipt</button> <button type="button" class="ghost" style="padding:4px 12px" data-replay="${m}">Verify via front-door replay()</button> <span class="pr"></span></div></details></div>`;
}
document.addEventListener("click",async e=>{
 const btn=e.target.closest("[data-rerun]");if(!btn||!game||!game.duels)return;
 const x=game.duels[+btn.dataset.rerun];if(!x)return;
 btn.disabled=true;btn.textContent="calling L1…";
 try{const v=await chatCall(x.seed,x.prompt);
  btn.parentElement.querySelector(".rr").textContent=`→ “${v.reply}” `+(v.reply===x.reply?"(identical = verified ✅)":"(differs — report this!)");
 }catch(err){btn.parentElement.querySelector(".rr").textContent="⚠️ "+err.message}
 btn.disabled=false;btn.textContent="↻ Re-run on L1";
});
function finish(){
 clearSavedMatch();
 $("roundMeta").textContent="Game over";
 const vsTarget=game.target===null?"":game.you>game.target?` ⚔️ Challenge beaten: you ${game.you} vs target ${game.target}.`:game.you===game.target?` ⚔️ Challenge tied at ${game.target}.`:` ⚔️ Challenge lost: you ${game.you} vs target ${game.target}.`;
 $("bTitle").textContent=!game.played?"No rounds completed":game.you>game.bot?"🏆 You out-guessed the onchain brain!":game.you===game.bot?"🤝 Dead heat with 200,000 parameters.":"🤖 ChatEVM wins this time. Rematch?";
 $("bMeta").textContent="";const L=lifetime();$("prompt").textContent=game.played?`Final: You ${game.you}/${game.played} · ChatEVM ${game.bot}/${game.played} · best streak 🔥 ${game.best}.${vsTarget} Lifetime: You ${L.you}/${L.played} vs ChatEVM ${L.bot}/${L.played}.`:"Those bounties could not be loaded. Try the judge tour or another bounty id.";
 $("cards").innerHTML="";$("reveal").innerHTML="";
 $("next").hidden=false;$("next").textContent="↻ Play again";$("share").hidden=!$game.played;$("challenge").hidden=!$game.played;$("forge").hidden=!$game.played;$("critic").hidden=!$game.played;$("copylink").hidden=true;
 if(game.you>game.bot)celebrate();$("next").onclick=()=>{location.href=location.pathname};
}
$("next").onclick=()=>nextRound();
$("start").onclick=()=>{const seed=matchSeed();startGame(shuffle(POOL,seededRand("match-"+seed)),+$("rounds").value,"match "+seed,"match-"+seed,{seed})};
$("tour").onclick=()=>{$("diff").value="4";startGame([["base",1565]],1,"about 60-second judge tour","tour-1565",{seed:"tour-1565"});setTimeout(()=>scrollGameIfNeeded(),300)};
$("daily").onclick=()=>{const day=new Date().toISOString().slice(0,10);const rng=seededRand("daily-"+day);$("diff").value="6";startGame(shuffle(POOL,rng),5,"daily "+day+" (UTC)","daily-"+day,{seed:"daily-"+day})};
$("resume").onclick=()=>resumeMatch();
$("discardSave").onclick=()=>{clearSavedMatch();$("setupMsg").textContent="Saved match discarded."};
let customSeq=0;
$("custom").onclick=async()=>{const id=+$("bid").value;if(!Number.isInteger(id)||id<=0||id>1000000000){$("setupMsg").textContent="Enter a valid bounty id (a whole number above 0).";return}
 const chain=$("chain").value,seq=++customSeq,tokenAtClick=roundToken;
 $("setupMsg").textContent="Checking bounty…";$("custom").disabled=true;
 try{await loadBounty(chain,id);
  if(seq!==customSeq||tokenAtClick!==roundToken||game){$("setupMsg").textContent="Custom bounty ready, but another game already started — finish it or reload to play the custom one.";return}
  startGame([[chain,id]],1,"custom bounty","custom-"+chain+"-"+id,{seed:"custom-"+chain+"-"+id})}
 catch(e){if(seq===customSeq)$("setupMsg").textContent="⚠️ "+e.message}
 finally{if(seq===customSeq)$("custom").disabled=false}};
$("bid").addEventListener("keydown",e=>{if(e.key==="Enter")$("custom").click()});
$("copylink").onclick=async()=>{
 const{chain,id}=game.current;
 const url=location.origin+location.pathname+`?chain=${chain}&id=${id}&diff=${$("diff").value}&cards=${encodeURIComponent(game.seedCards)}`;
 try{await navigator.clipboard.writeText(url);$("copylink").textContent="✅ Link copied"}catch(e){prompt("Copy this round link:",url)}
 setTimeout(()=>$("copylink").textContent="🔗 Copy round link",2000);
};
$("challenge").onclick=async()=>{
 const u=new URL(location.origin+location.pathname);
 u.searchParams.set("match",game.seed);u.searchParams.set("rounds",Math.max(1,game.played||game.total));
 u.searchParams.set("cards",game.seedCards);
 u.searchParams.set("diff",$("diff").value);u.searchParams.set("target",game.you);u.searchParams.set("bot",game.bot);
 if(game.list.length===1){u.searchParams.set("chain",game.list[0][0]);u.searchParams.set("id",game.list[0][1])}
 else u.searchParams.set("list",game.list.slice(0,Math.max(1,game.played||game.total)).map(x=>x[0]+":"+x[1]).join(","));
 const url=u.toString();
 const text=`⚔️ Guess the Winner challenge: I scored ${game.you}/${game.played} vs ChatEVM ${game.bot}/${game.played}. Same bounties and onchain duels — beat me:`;
 try{
  if(navigator.share){await navigator.share({title:"Guess the Winner challenge",text,url});$("challenge").textContent="✅ Challenge shared"}
  else{await navigator.clipboard.writeText(text+" "+url);$("challenge").textContent="✅ Challenge link copied"}
 }catch(e){if(e.name!=="AbortError")prompt("Copy this challenge link:",url)}
 setTimeout(()=>$("challenge").textContent="⚔️ Challenge a friend",2500);
};
$("share").onclick=async()=>{
 const c=document.createElement("canvas");c.width=1200;c.height=630;const x=c.getContext("2d");
 x.fillStyle="#0b0e1a";x.fillRect(0,0,1200,630);x.fillStyle="#ffd166";x.font="900 64px system-ui";
 x.fillText("🏆 Guess the Winner",60,110);x.fillStyle="#f2f4ff";x.font="700 44px system-ui";
 x.fillText(`You ${game.you}/${game.played}  vs  ChatEVM ${game.bot}/${game.played}`,60,220);
 x.font="400 32px system-ui";x.fillStyle="#9aa3c7";
 x.fillText("Real finished poidh bounties. Real onchain model duels.",60,300);
 x.fillText("Built for poidh bounty #1601 · ChatEVM × poidh",60,360);
 const lastH=game.history[game.history.length-1];
 if(lastH)x.fillText(lastH.bot===lastH.winner?"ChatEVM AGREED with the issuer":"ChatEVM DISAGREED with the issuer",60,420);
 if(game.critic&&game.critic.length){x.font="400 26px system-ui";let _line="Art critic: "+game.critic[0];while(_line.length>10&&x.measureText(_line).width>1080)_line=_line.slice(0,-2);x.fillText(_line,60,470)}
 x.fillText(location.host+location.pathname,60,540);
 const blob=await new Promise(r=>c.toBlob(r,"image/png"));
 const file=blob?new File([blob],"guess-the-winner-score.png",{type:"image/png"}):null;
 if(file&&navigator.canShare&&navigator.canShare({files:[file]})){
  try{await navigator.share({title:"Guess the Winner score",text:`You ${game.you}/${game.played} vs ChatEVM ${game.bot}/${game.played} — real poidh bounties, real onchain duels.`,files:[file]});return}catch(e){if(e.name==="AbortError")return}
 }
 const a=document.createElement("a");a.download="guess-the-winner-score.png";a.href=c.toDataURL("image/png");a.click();
};

document.addEventListener("click",async e=>{
 const btn=e.target.closest("[data-replay]");if(!btn||!game||!game.duels)return;
 const x=game.duels[+btn.dataset.replay];if(!x)return;
 btn.disabled=true;btn.textContent="replaying on L1…";
 try{
  const{result,rpc}=await rpcCall(FRONTDOOR,replayCalldata(x.seed,x.prompt));
  const reply=decodeReplayReply(result);
  btn.parentElement.querySelector(".pr").textContent=`front-door replay() → “${reply}” `+(reply===x.reply?"(identical = ChatEVM authorship proven ✅ via "+redactRpc(rpc)+")":"(differs — report this!)");
 }catch(err){btn.parentElement.querySelector(".pr").textContent="⚠️ "+err.message}
 btn.disabled=false;btn.textContent="Verify via front-door replay()";
});
document.addEventListener("click",async e=>{
 const btn=e.target.closest("[data-proof]");if(!btn||!game||!game.duels)return;
 const x=game.duels[+btn.dataset.m];if(!x)return;
 const blk=x.blockHex||"latest";
 const cast=`cast call ${ORACLE} ${x.data} --block ${x.block??"latest"} --rpc-url https://ethereum.publicnode.com`;
 const curl=`curl -s https://ethereum.publicnode.com -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_call","params":[{"to":"${ORACLE}","data":"${x.data}","gas":"0x1c9c380"},"${blk}"]}'`;
 const receipt=JSON.stringify({oracle:ORACLE,frontDoor:FRONTDOOR,seed:"0x"+x.seed,prompt:x.prompt,reply:x.reply,block:x.block,calldata:x.data,sealedReceipt:x.receipt,verify:"sha256(seedHex|prompt|reply|block)"},null,2);
 const text=btn.dataset.proof==="cast"?cast:btn.dataset.proof==="receipt"?receipt:curl;
 try{await navigator.clipboard.writeText(text);btn.parentElement.querySelector(".pr").textContent="✅ copied — same seed + prompt returns the identical reply"}
 catch(err){prompt("Copy this proof command:",text)}
});

// --- Rematch Forge real transaction (dry-run first, user signs) ---
function abiEncodeStringPair(selector,a,b){
 const enc=s=>{const bytes=new TextEncoder().encode(s);const hex=[...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
  return bytes.length.toString(16).padStart(64,"0")+hex.padEnd(Math.ceil(bytes.length/32)*64,"0")};
 const ea=enc(a),eb=enc(b);
 return selector+(64).toString(16).padStart(64,"0")+(64+ea.length/2).toString(16).padStart(64,"0")+ea+eb;
}
function parseEthWei(v){
 const m=String(v).trim().match(/^(?:(\d+)(?:\.(\d{1,18}))?|\.(\d{1,18}))$/); if(!m)return null;
 return BigInt(m[1]||"0")*10n**18n+BigInt((m[2]||m[3]||"").padEnd(18,"0")||"0");
}
async function baseRpc(method,params){
 let last;
 for(const url of CHAIN_RPCS.base){try{
  const chainHex=await rpcRaw(url,"eth_chainId",[]);
  if(parseInt(chainHex,16)!==8453)throw new Error("Base RPC is on the wrong chain");
  return{result:await rpcRaw(url,method,params),rpc:url}
 }catch(e){if(e.revert)throw e;last=e}}
 throw last||new Error("Base RPCs refused");
}
function replayCalldata(seed,prompt){
 const bytes=new TextEncoder().encode(prompt);
 const hex=[...bytes].map(x=>x.toString(16).padStart(2,"0")).join("");
 return "0xdc39e370"+(64).toString(16).padStart(64,"0")+seed+bytes.length.toString(16).padStart(64,"0")+hex.padEnd(Math.ceil(bytes.length/32)*64,"0");
}
function decodeReplayReply(result){
 const hex=String(result||"").slice(2);
 const readLen=parseInt(hex.slice(256,320),16);
 if(!Number.isFinite(readLen))throw new Error("replay reply could not be decoded");
 const replyLenAt=320+Math.ceil(readLen/32)*64;
 const replyLen=parseInt(hex.slice(replyLenAt,replyLenAt+64),16);
 if(!Number.isFinite(replyLen))throw new Error("replay reply could not be decoded");
 return hexToText(hex.slice(replyLenAt+64,replyLenAt+64+replyLen*2));
}
$("forge").onclick=()=>{
 const last=game.history[game.history.length-1];
 const champ=game.duels&&game.duels.length?game.duels[game.duels.length-1].winner:null;
 const theme=champ?displayTitle(champ):"the onchain brain";
 const word=game.duels&&game.duels.length?(game.duels[game.duels.length-1].winner.claimId===game.duels[game.duels.length-1].a.claimId?game.duels[game.duels.length-1].wa:game.duels[game.duels.length-1].wb):"rematch";
 const title=`Rematch: beat "${word}" — photo proof or it didn't happen`;
 const lastH=game.history[game.history.length-1];
 const agreed=lastH&&lastH.bot===lastH.winner;
 const desc=`Forged from a Guess the Winner match (You ${game.you}/${game.played} vs ChatEVM ${game.bot}/${game.played}). ChatEVM's champion theme was "${theme}" and ${agreed?"the issuer had paid that very claim":"the issuer had paid a different claim"}. Now do it for real: post an original photo on the theme "${word}", taken by you, no AI, no downloads. Most original photo wins. One claim per person.`;
 const draft=title+"\n\n"+desc;
 let box=$("forgeBox");
 if(!box){box=document.createElement("div");box.id="forgeBox";box.className="verdict";$("reveal").appendChild(box)}
 box.innerHTML=`⚒️ <b>Rematch Forge</b> — post this rematch as a real poidh bounty on Base\n\n<b>${escapeHtml(title)}</b>\n\n${escapeHtml(desc)}\n\n<label class="meta">Prize (ETH on Base, PoidhV3 minimum 0.001): <input id="forgeAmt" value="0.001" size="8" inputmode="decimal"></label>\n<button type="button" class="ghost" style="padding:4px 12px" id="forgeDry">Dry-run simulated tx on Base</button> <button type="button" class="ghost" style="padding:4px 12px" id="forgeCast">Copy cast send</button> <button type="button" class="ghost" style="padding:4px 12px" id="forgeSend">Send with my wallet</button> <button type="button" class="ghost" style="padding:4px 12px" id="forgeCopy">Copy draft</button> <a href="https://poidh.xyz/base/bounty/create" target="_blank" rel="noopener noreferrer">Open poidh create ↗</a>\n<span class="meta" id="forgeStatus">Preview: createSoloBounty(title, description) payable to PoidhV3 ${POIDHV3} on Base. Dry-run is a free eth_call simulation — nothing is signed or sent unless you click Send and confirm in your own wallet.</span>`;
 box.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"center"});
 const forgeTx=()=>{const wei=parseEthWei($("forgeAmt").value);if(wei===null||wei<1000000000000000n||wei>1000000000000000000n)return null;
  return{wei,data:abiEncodeStringPair("0xd4ea4227",title,desc)}};
 const confirmLarge=tx=>tx.wei<=10000000000000000n||confirm(`Prize is ${formatWeiEth(tx.wei)} ETH, above 0.01 ETH. Continue only if that amount is intentional.`);
 let forgeBusy=false;
 const setForgeBusy=v=>{forgeBusy=v;["forgeAmt","forgeDry","forgeCast","forgeSend","forgeCopy"].forEach(id=>{const el=$(id);if(el)el.disabled=v})};
 $("forgeDry").onclick=async()=>{
  if(forgeBusy)return;const tx=forgeTx(),st=$("forgeStatus");
  if(!tx){st.textContent="⚠️ Enter a valid ETH amount (minimum 0.001, maximum 1).";return}
  setForgeBusy(true);st.textContent="Simulating transaction on Base…";
  try{
   const from="0x000000000000000000000000000000000000dEaD";
   const call={from,to:POIDHV3,data:tx.data,value:"0x"+tx.wei.toString(16)};
   const override={[from]:{balance:"0x"+(tx.wei+1000000000000000000n).toString(16)}};
   const sim=await baseRpc("eth_call",[call,"latest",override]);
   let gas="";try{const g=await baseRpc("eth_estimateGas",[call,"latest",override]);gas=", estimated gas "+parseInt(g.result,16).toLocaleString()}catch(e){}
   st.textContent=`✅ Dry-run passed on Base via ${redactRpc(sim.rpc)}: createSoloBounty with ${formatWeiEth(tx.wei)} ETH passed simulation${gas}. Simulation used a funded test sender, so it does not prove your wallet balance. Nothing sent yet.`;
  }catch(e){st.textContent="⚠️ Dry-run reverted: "+e.message+" (below the 0.001 ETH minimum this is expected — raise the prize and retry.)"}
  finally{setForgeBusy(false)}
 };
 $("forgeCast").onclick=async()=>{
  if(forgeBusy)return;const tx=forgeTx();if(!tx){$("forgeStatus").textContent="⚠️ Enter a valid ETH amount first (0.001–1 ETH).";return}
  if(!confirmLarge(tx)){$("forgeStatus").textContent="Cancelled. Nothing copied or sent.";return}
  const cmd=`cast send ${POIDHV3} ${tx.data} --value ${formatWeiEth(tx.wei)}ether --rpc-url https://base.publicnode.com`;
  try{await navigator.clipboard.writeText(cmd);$("forgeStatus").textContent=`✅ cast send copied. Decoded summary: Base · PoidhV3 ${POIDHV3} · createSoloBounty · ${formatWeiEth(tx.wei)} ETH prize. It sends only when you run it with your own key.`}
  catch(e){prompt("Copy this cast send command:",cmd)}
 };
 $("forgeSend").onclick=async()=>{
  if(forgeBusy)return;const tx=forgeTx(),st=$("forgeStatus");
  if(!tx){st.textContent="⚠️ Enter a valid ETH amount (minimum 0.001, maximum 1).";return}
  if(!confirmLarge(tx)){st.textContent="Cancelled. Nothing was sent.";return}
  if(!window.ethereum){st.textContent="⚠️ No wallet found in this browser — use Copy cast send or Open poidh create instead.";return}
  setForgeBusy(true);
  try{
   st.textContent="Dry-running the rematch transaction on Base before opening your wallet…";
   const from="0x000000000000000000000000000000000000dEaD";
   await baseRpc("eth_call",[{from,to:POIDHV3,data:tx.data,value:"0x"+tx.wei.toString(16)},"latest",{[from]:{balance:"0x"+(tx.wei+1000000000000000000n).toString(16)}}]);
   st.textContent="Waiting for your wallet… check the preview there: Base, PoidhV3, "+formatWeiEth(tx.wei)+" ETH prize.";
   const accounts=await window.ethereum.request({method:"eth_requestAccounts"});
   if(!Array.isArray(accounts)||!/^0x[0-9a-f]{40}$/i.test(String(accounts[0]||"")))throw new Error("wallet returned no valid account — nothing was sent");
   try{await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x2105"}]})}catch(e){if(e.code!==4902)throw e;
    await window.ethereum.request({method:"wallet_addEthereumChain",params:[{chainId:"0x2105",chainName:"Base",nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:["https://base.publicnode.com"],blockExplorerUrls:["https://basescan.org"]}]});
    await window.ethereum.request({method:"wallet_switchEthereumChain",params:[{chainId:"0x2105"}]})}
   const chainNow=await window.ethereum.request({method:"eth_chainId"});
   if(chainNow!=="0x2105")throw new Error("wallet is not on Base (chain "+chainNow+") — nothing was sent");
   const accountsNow=await window.ethereum.request({method:"eth_accounts"});
   if(!accountsNow[0]||accountsNow[0].toLowerCase()!==accounts[0].toLowerCase())throw new Error("wallet account changed — nothing was sent");
   await baseRpc("eth_call",[{from:accounts[0],to:POIDHV3,data:tx.data,value:"0x"+tx.wei.toString(16)},"latest"]);
   st.textContent="Simulation passed from your account. Confirm in your wallet: Base, PoidhV3, "+formatWeiEth(tx.wei)+" ETH prize.";
   const hash=await window.ethereum.request({method:"eth_sendTransaction",params:[{from:accounts[0],to:POIDHV3,data:tx.data,value:"0x"+tx.wei.toString(16)}]});
   if(!/^0x[0-9a-f]{64}$/i.test(String(hash)))throw new Error("wallet returned an invalid transaction hash — check your wallet activity before retrying");
   st.innerHTML=`✅ Rematch bounty sent: <a href="https://basescan.org/tx/${escapeHtml(hash)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hash)}</a>`;
  }catch(e){st.textContent=e&&e.code===4001?"You cancelled in the wallet. Nothing was sent.":"⚠️ Wallet: "+(e.message||e)}
  finally{setForgeBusy(false)}
 };
 $("forgeCopy").onclick=async()=>{try{await navigator.clipboard.writeText(draft);$("forgeCopy").textContent="✅ Draft copied"}catch(e){prompt("Copy this bounty draft:",draft)}};
};

function distillPrompt(raw){
 // Keep names and numbers intact: "Raja 123" must not become "raja".
 // Diacritics are folded (model vocab is plain), digits/case are kept.
 const folded=String(raw||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"");
 const words=folded.replace(/[^A-Za-z0-9\s-]/g," ").split(/[\s-]+/)
  .filter(w=>w.length>=2||/^\d+$/.test(w)).map(w=>w.slice(0,12));
 return words.slice(0,4).join(" ");
}
async function askModel(rawPrompt,seedLabel){
 let prompt=distillPrompt(rawPrompt);const original=prompt;let shrunk=false;
 while(prompt){
  const seed=await sha256hex(seedLabel+":"+prompt);
  try{const v=await chatCall(seed,prompt);return{...v,original,shrunk}}
  catch(e){
   if(!e.revert)throw e;
   if(!prompt.includes(" "))throw new Error("That word is too long for the 200k brain — try a shorter, simpler word.");
   prompt=prompt.split(" ").slice(0,-1).join(" ");shrunk=true;
  }
 }
 throw new Error("Prompt distilled to nothing — try short simple words.");
}
$("askBtn").onclick=async()=>{
 const raw=$("askInput").value.trim();if(!raw){$("askMeta").textContent="type a short question first";return}
 $("askBtn").disabled=true;$("askMeta").textContent="calling L1…";
 try{
  const v=await askModel(raw,"guess-the-winner-ask");
  $("askOut").hidden=false;
  $("askOut").textContent=`Asked ChatEVM: “${v.prompt}”${v.shrunk?` (shrunk from “${v.original}” — chain said too long, last word dropped)`:""}\nIt read: “${v.read}”\nChatEVM: “${v.reply}”\nL1 block ${v.block} · seed 0x${v.seed}\nsealed receipt ${v.receipt} · via ${redactRpc(v.rpc)}`;
  $("askMeta").textContent="raw reply, verbatim";
 }catch(e){$("askOut").hidden=false;$("askOut").textContent="⚠️ "+e.message;$("askMeta").textContent=""}
 $("askBtn").disabled=false;
};
$("askInput").addEventListener("keydown",e=>{if(e.key==="Enter")$("askBtn").click()});
function normalizeClaim(c){
 if(!c||typeof c!=="object"||Array.isArray(c))return null;
 const claimId=Number(c.claimId);
 if(!Number.isInteger(claimId)||claimId<0||claimId>1000000000)return null;
 const str=(v,n)=>typeof v==="string"?v.slice(0,n):"";
 const winner=c.winner&&typeof c.winner==="object"?{address:/^0x[0-9a-f]{40}$/i.test(String(c.winner.address||""))?String(c.winner.address):""}:undefined;
 return{...c,claimId,title:str(c.title,500),description:str(c.description,20000),uri:str(c.uri,4096),
  issuerAddress:/^0x[0-9a-f]{40}$/i.test(String(c.issuerAddress||""))?String(c.issuerAddress):"",
  farcasterHandle:str(c.farcasterHandle,100),twitterHandle:str(c.twitterHandle,100),...(winner?{winner}:{})};
}
function normalizeBountyData(d,expectedId){
 if(!d||typeof d!=="object"||Array.isArray(d)||!Array.isArray(d.claims))return null;
 const id=Number(d.id);
 if(!Number.isInteger(id)||id!==expectedId||id<=0||id>1000000000)return null;
 const onChainId=d.onChainId==null?null:Number(d.onChainId);
 if(onChainId!==null&&(!Number.isInteger(onChainId)||onChainId<0||onChainId>1000000000))return null;
 const claims=d.claims.slice(0,500).map(normalizeClaim).filter(Boolean);
 const winningClaim=d.winningClaim?normalizeClaim(d.winningClaim):null;
 const str=(v,n)=>typeof v==="string"?v.slice(0,n):"";
 return{...d,id,onChainId,claims,winningClaim,title:str(d.title,1000),description:str(d.description,50000),
  amount:/^\d{1,40}$/.test(String(d.amount??""))?String(d.amount):"0",
  priceUsd:Number.isFinite(Number(d.priceUsd))?Math.max(0,Number(d.priceUsd)):0,
  acceptingClaims:d.acceptingClaims===true,isCanceled:d.isCanceled===true,
  createdAt:Number.isFinite(Number(d.createdAt))?Number(d.createdAt):0,url:`https://poidh.xyz/base/bounty/${id}`};
}
async function fetchManyBounties(chain,ids){
 const out=[];
 for(let i=0;i<ids.length;i+=12){
  const batch=await Promise.all(ids.slice(i,i+12).map(id=>fetchBountyData(chain,id)));
  out.push(...batch.filter(Boolean));
 }
 return out;
}
function normalizePoidhChain(chain){return chain==="ethereum"?"mainnet":chain}
const _bountyInflight=new Map();
function bountyCacheKey(chain,id){return "gtw-bounty-"+chain+"-"+id}
function readBountyStale(chain,id){
 try{const raw=localStorage.getItem(bountyCacheKey(chain,id));if(!raw||raw.length>524288)return null;
  const x=JSON.parse(raw);if(!x||!Number.isFinite(x.at)||Date.now()-x.at>24*60*60*1000||x.at>Date.now()+60000)return null;
  const data=normalizeBountyData(x.data,id);if(!data)return null;
  data._staleAt=x.at;data.url=`https://poidh.xyz/${chain}/bounty/${id}`;data._chain=chain;return data}catch(e){return null}
}
function writeBountyStale(chain,id,d){
 try{const copy={...d};delete copy._staleAt;
  const raw=JSON.stringify({at:Date.now(),data:copy});if(raw.length>524288)return;
  localStorage.setItem(bountyCacheKey(chain,id),raw);
  // Cap the stale cache so hunt/board scans cannot evict the saved match.
  const keys=Object.keys(localStorage).filter(k=>k.startsWith("gtw-bounty-"));
  if(keys.length>8){keys.sort((a,b)=>{try{return(JSON.parse(localStorage.getItem(a)).at||0)-(JSON.parse(localStorage.getItem(b)).at||0)}catch(e){return 0}});
   keys.slice(0,keys.length-8).forEach(k=>localStorage.removeItem(k));}
 }catch(e){}
}
async function fetchBountyData(chain,id,opts={}){
 chain=normalizePoidhChain(chain);
 const key=chain+"/"+id;
 if(_bountyInflight.has(key)){
  // Another caller is already fetching this bounty with its own options.
  // Share its result, but honour this caller's error contract: a caller
  // that needs throw/allowStale retries fresh instead of inheriting null.
  try{const shared=await _bountyInflight.get(key);
   if(shared)return shared;
   if(!opts.throwOnError&&!opts.allowStale)return null;
  }catch(e){if(!opts.throwOnError)return null}
  const cur=_bountyInflight.get(key);if(cur)_bountyInflight.delete(key);
 }
 const p=(async()=>{
  const retries=opts.retries??1, timeout=opts.timeout??12000;
  const hosts=["https://poidh.xyz","https://www.poidh.xyz"];
  let last=null,notFound=false;
  for(let attempt=0;attempt<=retries;attempt++){
   const host=hosts[attempt%hosts.length];
   try{
    const r=await fetchTimeout(`${host}/${chain}/bounty/${id}/data`,{cache:"no-store",headers:{accept:"application/json"}},timeout);
    if(r.status===404||r.status===400){notFound=true;throw new Error("poidh could not find "+chain+" bounty #"+id+" (HTTP "+r.status+"). Check the chain and id.")}
    if(!r.ok)throw new Error("poidh returned HTTP "+r.status);
    const raw=await readJsonCapped(r,2097152);
    const d=normalizeBountyData(raw,id);
    if(!d)throw new Error("poidh returned incomplete or mismatched bounty data");
    d.url=`https://poidh.xyz/${chain}/bounty/${id}`;d._chain=chain;
    if(opts.cacheStale)writeBountyStale(chain,id,d);
    return d;
   }catch(e){
    last=e;
    if(notFound)break;
    if(attempt<retries)await new Promise(r=>setTimeout(r,Math.min(4000,500*Math.pow(1.8,attempt))+Math.random()*350));
   }
  }
  if(notFound){
   if(opts.throwOnError)throw last;
   return null;
  }
  const stale=opts.allowStale?readBountyStale(chain,id):null;
  if(stale)return stale;
  if(opts.throwOnError)throw new Error("Could not load "+chain+" bounty #"+id+" from poidh after "+(retries+1)+" tries across poidh.xyz and www.poidh.xyz ("+(last?.name==="AbortError"?"timeout":last?.message||"network error")+"). This is a loading failure, not proof that the bounty has no claims. Wait a few seconds and try again.");
  return null;
 })();
 _bountyInflight.set(key,p);
 p.finally(()=>{if(_bountyInflight.get(key)===p)_bountyInflight.delete(key)}).catch(()=>{});
 return p;
}
const SKILL_WORDS={photo:["photo","pic","picture","image","selfie","screenshot"],build:["build","app","website","code","contract","deploy","game"],video:["video","clip","record","film"],writing:["write","story","essay","poem","idea","name"],fun:["fun","meme","funny","challenge","dance","sing"]};
function bountyUsd(d){return Number(d.priceUsd)||0}
function huntScore(d,skill){
 const text=(d.title+" "+(d.description||"")).toLowerCase();
 const hits=(SKILL_WORDS[skill]||[]).filter(w=>text.includes(w)).length;
 return bountyUsd(d)/(1+(Array.isArray(d.claims)?d.claims.length:0))+Math.min(2,hits)*0.5;
}
function dustScore(d){
 const ageDays=Math.max(0,(Date.now()/1000-Number(d.createdAt||0))/86400);
 return ageDays*bountyUsd(d)/(1+(Array.isArray(d.claims)?d.claims.length:0));
}
async function latestBountyId(chain){
 const starts={base:1601,arbitrum:349,mainnet:54};let latest=starts[chain]||1,source="known recent id";
 if(typeof chainRpc==="function"){
  try{const{result}=await chainRpc(chain,"eth_call",[{to:chainInfo(chain).core,data:"0xa0d59787"},"latest"]);
   const counter=Number(BigInt(result));
   if(Number.isSafeInteger(counter)&&counter>0){latest=counter+chainInfo(chain).offset-1;source="PoidhV3 bounty counter"}}
  catch(e){}
 }
 if(source!=="PoidhV3 bounty counter"){
  for(let probe=0;probe<20;probe++){
   try{const nxt=await fetchBountyData(chain,latest+1,{throwOnError:true});if(!nxt)break;latest++}
   catch(e){if(/could not find|HTTP 404|HTTP 400/.test(errorText(e)))break;throw e}
  }
  source="bounded live probe";
 }
 return{latest,source};
}
$("huntBtn").onclick=async()=>{
 const btn=$("huntBtn"),out=$("huntOut"),skill=$("skill").value;
 btn.disabled=true;out.innerHTML="";$("huntMeta").textContent="discovering latest Base, Arbitrum and Ethereum bounty ids live…";
 try{
  const chains=["base","arbitrum","mainnet"],latestBy={},open=[];
  for(const chain of chains){
   try{
    const{latest,source}=await latestBountyId(chain);latestBy[chain]={latest,source};
    $("huntMeta").textContent=`latest ${chain} #${latest} (${source}) · scanning newest bounties…`;
    let scannedTo=latest,found=0;
    while(found<4&&scannedTo>Math.max(0,latest-80)){
     const ids=[];for(let i=scannedTo;i>Math.max(0,scannedTo-20);i--)ids.push(i);
     scannedTo-=20;
     const batch=await fetchManyBounties(chain,ids);
     const fresh=batch.filter(d=>d.acceptingClaims&&!d.winningClaim&&!d.isCanceled);
     fresh.forEach(d=>d._chain=chain);open.push(...fresh);found+=fresh.length;
    }
   }catch(e){latestBy[chain]={error:errorText(e)}}
  }
  const ranked=open.map(d=>({d,score:huntScore(d,skill)})).sort((a,b)=>b.score-a.score);
  const latestText=chains.map(c=>latestBy[c]?.latest?`${c} #${latestBy[c].latest}`:`${c} unavailable`).join(" · ");
  let html=`<div class="verdict">🧭 Next-bounty hunter across Base, Arbitrum and Ethereum (formula printed, nothing hidden): score = prize USD / (1 + claims) + min(2, skill keyword hits) × 0.5. Latest ids: ${escapeHtml(latestText)}; scanned ranges read live.\n`;
  if(!ranked.length)html+=`No open bounties found in the scanned ranges right now.\n`;
  ranked.slice(0,6).forEach((x,i)=>{html+=`\n${i+1}. <a href="https://poidh.xyz/${escapeHtml(x.d._chain)}/bounty/${encodeURIComponent(x.d.id)}" target="_blank" rel="noopener noreferrer">${escapeHtml(x.d._chain)} #${escapeHtml(x.d.id)} ${escapeHtml(cleanText(x.d.title).slice(0,70))}</a> · $${bountyUsd(x.d).toFixed(2)} · ${Array.isArray(x.d.claims)?x.d.claims.length:0} claims · score ${x.score.toFixed(2)}`});
  html+=`</div>`;
  out.innerHTML=html;
  if(ranked.length>=2){
   $("huntMeta").textContent="ChatEVM dueling the top two on L1…";
   const day=new Date().toISOString().slice(0,10);
   const dv=await duel("base","hunt-"+day,{claimId:ranked[0].d.id,title:ranked[0].d.title},{claimId:ranked[1].d.id,title:ranked[1].d.title});
   const champ=(ranked.find(x=>x.d.id===dv.winner.claimId&&x.d.title===dv.winner.title)||ranked[0]).d;
   const pitch=`Pitch starter for poidh ${champ._chain} #${champ.id} "${cleanText(champ.title).slice(0,80)}": I will do exactly what the brief asks, with original proof only (pics or it didn't happen), and post the evidence publicly. ChatEVM blessing: "${dv.reply}" — https://poidh.xyz/${champ._chain}/bounty/${champ.id}`;
   out.insertAdjacentHTML("beforeend",`<div class="verdict">⚔️ Hunter duel: “${escapeHtml(dv.prompt)}” → ChatEVM: “${escapeHtml(dv.reply)}” (${escapeHtml(dv.how)})\n🏆 Hunt champion: <a href="https://poidh.xyz/${escapeHtml(champ._chain)}/bounty/${escapeHtml(champ.id)}" target="_blank" rel="noopener noreferrer">${escapeHtml(champ._chain)} #${escapeHtml(champ.id)} ${escapeHtml(cleanText(champ.title).slice(0,70))}</a> · blessing is the raw reply above, verbatim.\nL1 block ${dv.block} · sealed receipt ${dv.receipt}\n<button type="button" class="ghost" style="padding:4px 12px" id="pitchCopy">Copy pitch starter</button> <span class="meta" id="pitchMeta"></span></div>`);
   $("pitchCopy").onclick=async()=>{try{await navigator.clipboard.writeText(pitch);$("pitchMeta").textContent="✅ copied"}catch(e){prompt("Copy this pitch starter:",pitch)}};
  }
  $("huntMeta").textContent="looking for a forgotten zero-claim bounty to rescue on all three chains…";
  let rescue=open.filter(d=>(Array.isArray(d.claims)&&d.claims.length===0));
  if(!rescue.length){
   const day=new Date().toISOString().slice(0,10);
   for(const chain of chains){
    const latest=latestBy[chain]?.latest;if(!latest||latest<30)continue;
    const rng=seededRand("rescue-"+chain+"-"+day);
    const lo=Math.max(1,latest-900),hi=Math.max(lo+1,latest-20),sample=new Set();
    while(sample.size<Math.min(8,hi-lo))sample.add(lo+Math.floor(rng()*(hi-lo)));
    const older=await fetchManyBounties(chain,[...sample]);
    older.forEach(d=>d._chain=chain);
    rescue.push(...older.filter(d=>d.acceptingClaims&&!d.winningClaim&&!d.isCanceled&&(Array.isArray(d.claims)&&d.claims.length===0)));
   }
  }
  if(rescue.length){
   const best=rescue.map(d=>({d,dust:dustScore(d)})).sort((a,b)=>b.dust-a.dust)[0];
   const age=Math.round(Math.max(0,(Date.now()/1000-Number(best.d.createdAt||0))/86400));
   const post=`Rescuing a forgotten poidh bounty: ${best.d._chain} #${best.d.id} "${cleanText(best.d.title).slice(0,80)}" — $${bountyUsd(best.d).toFixed(2)}, zero claims, waiting ${age} days. Pics or it didn't happen: https://poidh.xyz/${best.d._chain}/bounty/${best.d.id}`;
   out.insertAdjacentHTML("beforeend",`<div class="verdict">🪦 Forgotten-bounty rescue across Base, Arbitrum and Ethereum (dust score = age days × prize USD / (claims + 1), formula printed):\n<a href="https://poidh.xyz/${escapeHtml(best.d._chain)}/bounty/${escapeHtml(best.d.id)}" target="_blank" rel="noopener noreferrer">${escapeHtml(best.d._chain)} #${escapeHtml(best.d.id)} ${escapeHtml(cleanText(best.d.title).slice(0,70))}</a> · $${bountyUsd(best.d).toFixed(2)} · 0 claims · ${age} days waiting · dust ${best.dust.toFixed(1)}\n<button type="button" class="ghost" style="padding:4px 12px" id="rescueCopy">Copy rescue post</button> <span class="meta" id="rescueMeta"></span></div>`);
   $("rescueCopy").onclick=async()=>{try{await navigator.clipboard.writeText(post);$("rescueMeta").textContent="✅ copied"}catch(e){prompt("Copy this rescue post:",post)}};
  }else{
   out.insertAdjacentHTML("beforeend",`<div class="verdict">🪦 No zero-claim open bounty found in today's Base, Arbitrum and Ethereum rescue sample — the graveyard is, for once, empty. Try again tomorrow (sample reseeds daily).</div>`);
  }
  $("huntMeta").textContent="done — live poidh data on three chains and live L1 duel";
 }catch(e){out.innerHTML=`<div class="verdict">⚠️ ${escapeHtml(errorText(e))}</div>`;$("huntMeta").textContent=""}
 btn.disabled=false;
};
$("critic").onclick=async()=>{
 if(!game||!game.duels||!game.duels.length)return;
 const btn=$("critic");btn.disabled=true;btn.textContent="🎨 critic calling L1…";
 const champ=game.duels[game.duels.length-1].winner;
 const word=duelWord(champ,new Set());
 const lenses=[["composition","look"],["originality","new"],["funny","fun"]];
 let box=$("criticBox");
 if(!box){box=document.createElement("div");box.id="criticBox";box.className="tribunal";$("reveal").appendChild(box)}
 box.innerHTML=`🎨 <b>ChatEVM art critic</b> on champion “${escapeHtml(displayTitle(champ))}” (3 lenses calling L1, raw replies verbatim)…`;
 try{
  const lines=[],criticData=[];
  for(const [lens,short] of lenses){
   let w=word,prompt=w+" "+short,v=null;
   const seed=await sha256hex(`guess-the-winner-critic:${game.current.chain}:${game.current.id}:${champ.claimId}:${lens}`);
   try{
    for(let attempt=0;attempt<6&&!v;attempt++){
     try{v=await chatCall(seed,prompt)}
     catch(e){if(!e.revert||w.length<=3)throw e;w=w.slice(0,-2);prompt=w+" "+short}
    }
   }catch(e){lines.push(`${lens}: unavailable (${e.message})`);criticData.push({lens,prompt,reply:"⚠️ this lens could not reach L1 — try again",block:"—"});continue}
   lines.push(`${lens}: “${v.reply}” (asked “${prompt}”, L1 block ${v.block})`);
   criticData.push({lens,prompt,reply:v.reply,block:v.block});
  }
  game.critic=lines;
  const icons={composition:"🖼️",originality:"✨",funny:"😂"};
  box.innerHTML=`🎨 <b>ChatEVM art critic</b> on champion “${escapeHtml(displayTitle(champ))}” — 3 lenses, raw replies verbatim, no invented scores:<div class="lenses">${criticData.map(c=>`<div class="lens"><div class="who">${icons[c.lens]||"🎨"} ${escapeHtml(c.lens)}</div><div class="say">“${escapeHtml(c.reply)}”</div><div class="meta">asked “${escapeHtml(c.prompt)}” · L1 block ${c.block}</div></div>`).join("")}</div>`;
 }catch(e){box.textContent="⚠️ "+e.message}
 btn.disabled=false;btn.textContent="🎨 ChatEVM art critic";
 box.scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"center"});
};



// Animated Christmas snow (canvas, like poidh's seasonal overlay):
// visible falling flakes with sway, pointer-events none, pauses when the
// tab is hidden, respects reduced-motion and data-saver.
(function initSnow(){
 const canvas=document.getElementById("snow");if(!canvas)return;
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 const saver=navigator.connection&&navigator.connection.saveData;
 if(reduced||saver){canvas.remove();return}
 const ctx=canvas.getContext("2d");let W=0,H=0,flakes=[],raf=0,last=0;
 function resize(){
  const dpr=Math.min(1.5,window.devicePixelRatio||1);
  W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;
  canvas.style.width=W+"px";canvas.style.height=H+"px";ctx.setTransform(dpr,0,0,dpr,0,0);
  const n=Math.max(40,Math.min(100,Math.round(W*H/18000)));
  if(flakes.length>n)flakes.length=n;
  while(flakes.length<n)flakes.push({x:Math.random()*W,y:Math.random()*H,r:.8+Math.random()*2.6,
   vy:22+Math.random()*55,phase:Math.random()*Math.PI*2,sway:8+Math.random()*24,
   o:.35+Math.random()*.65});
  for(const f of flakes){f.x=Math.min(f.x,W);f.y=Math.min(f.y,H)}
 }
 function frame(t){
  raf=requestAnimationFrame(frame);
  if(t-last<32)return; // ~30fps is plenty for snow and saves battery
  const dt=Math.min(.05,(t-last)/1000||.016);last=t;
  ctx.clearRect(0,0,W,H);
  for(const f of flakes){
   f.y+=f.vy*dt;f.phase+=dt*1.4;f.x+=Math.sin(f.phase)*f.sway*dt;
   if(f.y>H+6){f.y=-6;f.x=Math.random()*W}
   if(f.x>W+6)f.x=-6;if(f.x<-6)f.x=W+6;
   ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,Math.PI*2);
   ctx.fillStyle="rgba(255,255,255,"+f.o+")";ctx.fill();
  }
 }
 function start(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
 function stop(){cancelAnimationFrame(raf);raf=0;ctx.clearRect(0,0,W,H)}
 resize();addEventListener("resize",resize);
 document.addEventListener("visibilitychange",()=>document.hidden?stop():start());
 start();
})();
