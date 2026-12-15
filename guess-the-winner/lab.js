// --- The Lab: tribunal / forge / NFT critic / BPE inspector (original code) ---
const POIDH_NFT="0x27e117cc9a8da363442e7bd0618939e3eeeacf6a";
const chainCore=c=>chainInfo(c).core,chainNft=c=>chainInfo(c).nft,verifiedRpcs=new Set();
async function verifyRpcChain(url,chain){const k=chain+"|"+url;if(verifiedRpcs.has(k))return;const id=await rpcRaw(url,"eth_chainId",[]);if(parseInt(id,16)!==chainInfo(chain).id)throw new Error("RPC is on the wrong chain");verifiedRpcs.add(k)}
async function chainRpc(chain,method,params){
 let last;
 for(const url of CHAIN_RPCS[chain]||CHAIN_RPCS.base){try{await verifyRpcChain(url,chain);return{result:await rpcRaw(url,method,params),rpc:url}}catch(e){if(e.revert)throw e;last=e}}
 throw last||new Error(chain+" RPCs refused");
}
function abiWord(n){return BigInt(n).toString(16).padStart(64,"0")}
function decodeAbiString(hex,offsetChars){
 const len=parseInt(hex.slice(offsetChars,offsetChars+64),16);
 if(!Number.isFinite(len)||len>100000)throw new Error("string decode failed");
 return hexToText(hex.slice(offsetChars+64,offsetChars+64+len*2));
}
function decodeClaim(result){
 const hex=String(result||"").slice(2),w=i=>hex.slice(i*64,i*64+64);
 return{id:parseInt(w(0),16),issuer:"0x"+w(1).slice(24),bountyId:parseInt(w(2),16),
  name:decodeAbiString(hex,parseInt(w(4),16)*2),description:decodeAbiString(hex,parseInt(w(5),16)*2),
  accepted:parseInt(w(7),16)!==0};
}
const strictId=v=>/^\d+$/.test(String(v).trim())?parseInt(String(v).trim(),10):NaN;
let tribunalCancelled=false;
$("tribCancel").onclick=()=>{tribunalCancelled=true;$("tribCancel").hidden=true;$("tribMeta").textContent="Tribunal cancellation requested — current L1 batch may finish, no final verdict will be treated as complete."};
$("tribBtn").onclick=async()=>{tribunalCancelled=false;const _tc=$("tribCancel");if(_tc)_tc.hidden=true;
 const btn=$("tribBtn"),out=$("tribOut"),meta=$("tribMeta");
 const raw=$("tribId").value.trim();
 const m=raw.match(/(base|arbitrum|mainnet|ethereum)\/bounty\/(\d+)/i);
 const chain=normalizePoidhChain(m?m[1].toLowerCase():$("tribChain").value), id=m?+m[2]:strictId(raw);
 if(m)$("tribChain").value=chain;
 if(!Number.isInteger(id)||id<=0){meta.textContent="Enter a bounty id or paste a poidh bounty URL.";if(_tc)_tc.hidden=true;return}
 if(_tc)_tc.hidden=false;btn.disabled=true;document.querySelectorAll(".preset").forEach(b=>b.disabled=true);
 out.innerHTML="";meta.textContent="Loading bounty claims from poidh (retrying automatically if the network hiccups)…";
 try{
  const d=await fetchBountyData(chain,id,{retries:5,timeout:15000,throwOnError:true,allowStale:true});
  if(!Array.isArray(d.claims))throw new Error("poidh loaded "+chain+" #"+id+", but its claim list was missing. Try again in a moment.");
  if(!d.claims.length){meta.textContent="ℹ️ "+chain+" bounty #"+id+" loaded successfully, and it genuinely has 0 claims right now. Pick another bounty or a preset below.";return}
  let onchainCount=null;
  if(d.onChainId!=null&&CHAIN_RPCS[chain]){
   // Parallel batches: the old one-by-one walk could stall the tribunal
   // for a minute when an RPC was slow. First revert ends the walk.
   onchainCount=0;
   const cap=d.claims.length+2;let done=false,walkIncomplete=false;
   for(let i=0;i<cap&&!done;i+=6){if(tribunalCancelled)throw new Error("Tribunal cancelled — no verdict was produced.");
    const idx=Array.from({length:Math.min(6,cap-i)},(_,j)=>i+j);
    const settled=await Promise.allSettled(idx.map(j=>chainRpc(chain,"eth_call",[{to:chainCore(chain),data:"0x34414835"+abiWord(d.onChainId)+abiWord(j)},"latest"])));
    for(const x of settled){
     if(x.status==="fulfilled")onchainCount++;
     else if(x.reason&&x.reason.revert){done=true;break}
     else{walkIncomplete=true;done=true;break}
    }
   }
   if(walkIncomplete)onchainCount="≥"+onchainCount+" (walk interrupted by RPC error)";
  }
  let claims=d.claims.slice(0,100);const claimsCapped=d.claims.length>claims.length;
  meta.textContent=`${d._staleAt?"⚠️ poidh fetch failed, showing last good copy from "+new Date(d._staleAt).toLocaleTimeString()+" · ":""}${d.claims.length} claims loaded (${claimsCapped?"first 100 judged for safety":"all judged"}, bounded concurrency) · contract bountyClaims walk found ${onchainCount===null?"not checked on this chain":(typeof onchainCount==="number"&&onchainCount>=d.claims.length+2?"≥":"")+onchainCount} · pinning one L1 block…`;
  const pinned=await fetchBlockInfo();
  const judged=[];let failed=0;
  for(let i=0;i<claims.length;i+=6){if(tribunalCancelled)throw new Error("Tribunal cancelled — no verdict was produced.");
   const settled=await Promise.allSettled(claims.slice(i,i+6).map(async c=>{
    let word=distillPrompt((c.title||"")+" "+(c.description||""))||duelWord(c,new Set());
    const seed=await sha256hex(`guess-the-winner-tribunal:${chain}:${d.onChainId??id}:${c.claimId}`);
    let v=null,prompt=word;
    for(let a=0;a<8&&!v;a++){
     try{v=await chatCall(seed,prompt,pinned)}
     catch(e){
      if(!e.revert||word.length<=3)throw e;
      word=word.split(/\s+/).slice(0,-1).join(" ")||word.slice(0,-2);prompt=word;
     }
    }
    const score=parseInt((await sha256hex(v.reply)).slice(0,8),16)%10000;
    return{c,prompt,reply:v.reply,score,seed};
   }));
   for(const x of settled){if(x.status==="fulfilled")judged.push(x.value);else failed++}
   meta.textContent=`Judging on L1 block ${pinned.block}: ${judged.length}/${claims.length} replies in${failed?" · "+failed+" failed and skipped":""}…`;
  }
  if(!judged.length)throw new Error("Claims loaded, but every ChatEVM tribunal call failed. Try again in a moment.");
  judged.sort((a,b)=>b.score-a.score||a.c.claimId-b.c.claimId);
  const humanId=d.winningClaim?.claimId;
  const complete=!claimsCapped&&!failed&&judged.length===claims.length&&!d._staleAt&&(typeof onchainCount!=="number"||onchainCount===claims.length);const agree=complete&&humanId!=null&&judged[0].c.claimId===humanId;const compareText=!complete?"comparison withheld until the read is complete":agree?"<b>AGREES</b> ✅ with the human":"<b>DISAGREES</b> with the human";
  out.innerHTML=`<p class="meta">⚖️ Tribunal ${complete?"verdict":"provisional ranking — incomplete read, no winner declared"} for ${escapeHtml(cleanText(d.title).slice(0,70))} — score = sha256(reply) mod 10,000, deliberately arbitrary, printed here so nobody mistakes it for wisdom.${humanId!=null?` Issuer paid claim #${escapeHtml(humanId)}: ChatEVM ${compareText}.`:" No human winner yet."}${failed?` ${failed} claim(s) skipped after L1 errors.`:""}</p>`+
   judged.map((j,i)=>`<div class="rankrow ${j.c.claimId===humanId?"human":""}"><b>#${i+1}</b><div><b>${escapeHtml(displayTitle(j.c).slice(0,64))}</b>${j.c.claimId===humanId?' <span class="tag i">🏆 ISSUER PAID</span>':""}<div class="meta">asked “${escapeHtml(j.prompt)}” → “${escapeHtml(j.reply)}”</div><div class="meta">${claimLinksHtml(j.c,chain,id)}</div><div class="bar"><i style="width:${j.score/100}%"></i></div></div><b>${j.score}</b></div>`).join("");
  meta.textContent=`Done: ${judged.length}/${claims.length} claims judged${complete?" · complete":" · INCOMPLETE"} on shared L1 block ${pinned.block}. Same bounty + same claims = same replies, forever.`;
 }catch(e){meta.textContent="⚠️ "+e.message}
 finally{btn.disabled=false;const _tc=$("tribCancel");if(_tc)_tc.hidden=true;document.querySelectorAll(".preset").forEach(b=>b.disabled=false)}
};
function forgeLabTx(){
 const title=$("forgeLabTitle").value.trim(),desc=$("forgeLabDesc").value.trim();
 const wei=parseEthWei($("forgeLabAmt").value);
 if(!title||title.length>200||!desc||desc.length>5000||wei===null||wei<1000000000000000n||wei>1000000000000000000n)return null;
 const kind=$("forgeLabKind").value;
 return{title,desc,wei,kind,chain:document.getElementById("forgeLabChain")?.value||"base",data:abiEncodeStringPair(kind==="open"?"0x8c1d93c5":"0xd4ea4227",title,desc)};
}
$("forgeLabAsk").onclick=async()=>{
 const raw=$("forgeLabPrompt").value.trim()||"dragon photo";
 $("forgeLabReply").textContent="Asking ChatEVM on L1…";
 try{
  const v=await askModel(raw,"guess-the-winner-forge-lab");
  $("forgeLabReply").textContent=`ChatEVM: “${v.reply}” (asked “${v.prompt}”, L1 block ${v.block})`;
  if(!$("forgeLabTitle").value)$("forgeLabTitle").value=`Forged by ChatEVM: “${v.reply.slice(0,60)}” — photo proof`;
  if(!$("forgeLabDesc").value)$("forgeLabDesc").value=`ChatEVM, the 200k-parameter model inside Ethereum, said: "${v.reply}". Stage an original photo inspired by that line, taken by you, no AI, no downloads. Most original photo wins. One claim per person.`;
 updateForgePreview();
}catch(e){$("forgeLabReply").textContent="⚠️ "+e.message}
};
// Forge preview + auto dry-run + poidh.xyz review link + wallet posting.
// The exact transaction is shown and simulated (state-override eth_call, so
// no wallet and nothing sent) before anything is signed. Posting works
// with an EIP-6963-discovered wallet, or with no wallet at all through
// poidh.xyz's own review-and-sign page.
const BOUNTY_CREATED_TOPIC="0xd265c5d6a9224c4853317e9e3262b0605b45f0e87c8bfd17d020e54a87c439af";
const discoveredWallets=[];
window.addEventListener("eip6963:announceProvider",ev=>{
 if(ev.detail&&ev.detail.provider&&!discoveredWallets.some(w=>w.provider===ev.detail.provider))discoveredWallets.push(ev.detail);
});
try{window.dispatchEvent(new Event("eip6963:requestProvider"))}catch(e){}
const pickWalletProvider=()=>(discoveredWallets[0]&&discoveredWallets[0].provider)||window.ethereum||null;
function forgeSignUrl(tx){
 const q=new URLSearchParams({action:"create_bounty",chain:tx.chain,type:tx.kind,title:tx.title,description:tx.desc,amountEth:formatWeiEth(tx.wei)});
 return "https://poidh.xyz/tx?"+q.toString();
}
async function simulateForgeTx(tx){
 const from="0x000000000000000000000000000000000000dEaD";
 const call={from,to:chainCore(tx.chain),data:tx.data,value:"0x"+tx.wei.toString(16)};
 const override={[from]:{balance:"0x"+(tx.wei+1000000000000000000n).toString(16)}};
 const sim=await chainRpc(tx.chain,"eth_call",[call,"latest",override]);
 let gas=null;
 try{const g=await chainRpc(tx.chain,"eth_estimateGas",[call,"latest",override]);gas=parseInt(g.result,16)}catch(e){}
 return{rpc:sim.rpc,gas};
}
let forgeSimTimer=null,forgeSimSeq=0;
function updateForgePreview(){
 const tx=forgeLabTx(),st=$("forgeLabStatus");
 const sign=$("forgeLabSign");
 if(!tx){
  forgeSimSeq++;clearTimeout(forgeSimTimer);
  $("forgePvTitle").textContent="";$("forgePvDesc").textContent="";$("forgePvTx").textContent="";
  st.textContent="Preview appears here before anything is signed. Fill title (max 200 chars), description (max 5,000 chars) and prize 0.001–1 ETH; the simulated transaction auto dry-runs against the selected chain.";
  $("forgeAmtHint").textContent="Fill title (max 200 chars), description (max 5,000 chars) and a prize of 0.001–1 ETH.";
  if(sign){sign.removeAttribute("href");sign.setAttribute("aria-disabled","true");sign.tabIndex=-1}
  return;
 }
 $("forgeAmtHint").textContent="poidh's minimum is 0.001 ETH. Open: anyone can add to the reward and chip-ins vote. Solo: only you fund it, you pick the winner.";
 $("forgePvTitle").textContent=tx.title;
 $("forgePvDesc").textContent=tx.desc;
 $("forgePvTx").textContent=(tx.kind==="open"?"createOpenBounty":"createSoloBounty")+"(title, description) on "+chainCore(tx.chain)+" ("+chainInfo(tx.chain).name+"), value "+formatWeiEth(tx.wei)+" ETH, "+((tx.data.length-2)/2)+" bytes of calldata.";
 if(sign){sign.href=forgeSignUrl(tx);sign.removeAttribute("aria-disabled");sign.tabIndex=0}
 const seq=++forgeSimSeq;
 st.textContent="Checking the transaction against "+chainInfo(tx.chain).name+"…";
 clearTimeout(forgeSimTimer);
 forgeSimTimer=setTimeout(async()=>{
  try{
   const min=await chainRpc(tx.chain,"eth_call",[{to:chainCore(tx.chain),data:"0xd5670525"},"latest"]);
   const minWei=BigInt(min.result);
   const sim=await simulateForgeTx(tx);
   if(seq!==forgeSimSeq)return;
   st.innerHTML=`✅ Dry run on ${chainInfo(tx.chain).name} just now via ${escapeHtml(redactRpc(sim.rpc))}: simulation passed${sim.gas?` (about ${Math.round(sim.gas/1000)}k gas)`:""} (on-chain minimum ${Number(minWei)/1e18} ETH). Nothing was sent.<br>calldata <code>${tx.data.slice(0,74)}…</code>`;
  }catch(e){
   if(seq!==forgeSimSeq)return;
   st.textContent="⚠️ Dry run on "+chainInfo(tx.chain).name+" failed: "+errorText(e)+" (below the 0.001 ETH minimum this is expected — raise the prize and retry.)";
  }
 },400);
}
["forgeLabTitle","forgeLabDesc","forgeLabAmt","forgeLabKind","forgeLabChain"].forEach(id=>{
 $(id).addEventListener("input",updateForgePreview);
 $(id).addEventListener("change",updateForgePreview);
});
$("forgeLabDry").onclick=updateForgePreview;
$("forgeLabCast").onclick=async()=>{
 const tx=forgeLabTx();if(!tx){$("forgeLabStatus").textContent="⚠️ Fill the draft first (title max 200, description max 5,000, prize 0.001–1 ETH).";return}
 if(tx.wei>10000000000000000n&&!confirm(`Prize is ${formatWeiEth(tx.wei)} ETH, above 0.01 ETH. Continue only if intentional.`)){$("forgeLabStatus").textContent="Cancelled. Nothing copied or sent.";return}
 const cmd=`cast send ${chainCore(tx.chain)} ${tx.data} --value ${formatWeiEth(tx.wei)}ether --rpc-url ${chainInfo(tx.chain).rpc}`;
 try{await navigator.clipboard.writeText(cmd);$("forgeLabStatus").textContent=`✅ cast send copied. Decoded summary: ${chainInfo(tx.chain).name} · PoidhV3 ${chainCore(tx.chain)} · ${tx.kind==="open"?"createOpenBounty":"createSoloBounty"} · ${formatWeiEth(tx.wei)} ETH prize. It sends only when you run it with your own key.`}
 catch(e){prompt("Copy this cast send command:",cmd)}
};
async function waitBaseReceipt(hash,chain="base"){
 for(let i=0;i<90;i++){
  try{const r=await chainRpc(chain,"eth_getTransactionReceipt",[hash]);
   if(r.result&&typeof r.result==="object")return{receipt:r.result,timeout:false}}catch(e){}
  await new Promise(r=>setTimeout(r,2000));
 }
 return{receipt:null,timeout:true};
}
function bountyIdFromReceipt(receipt,chain="base"){
 for(const l of(receipt&&receipt.logs)||[]){
  if(l.address&&l.address.toLowerCase()===chainCore(chain).toLowerCase()&&l.topics&&l.topics[0]===BOUNTY_CREATED_TOPIC)
   if(!/^0x[0-9a-f]{64}$/i.test(String(l.topics[1]||"")))return null;
   const id=Number(BigInt(l.topics[1]));return Number.isSafeInteger(id)&&id>=0?id:null;
 }
 return null;
}
async function sendForgeWithWallet(tx,st){
 const provider=pickWalletProvider();
 if(!provider){st.textContent="⚠️ No browser wallet found on this device — use “Review and post on poidh.xyz” instead, it needs no wallet here.";return null}
 if(discoveredWallets.length>1){
  const names=discoveredWallets.map((w,i)=>(i+1)+". "+String((w.info&&w.info.name)||"wallet").replace(/[\r\n]+/g," ").slice(0,60)+" ("+String((w.info&&w.info.rdns)||"unknown").replace(/[\r\n]+/g," ").slice(0,80)+")").join("\n");
  const pick=prompt("More than one wallet found. Type the number to use:\n"+names,"1");
  const chosen=discoveredWallets[(parseInt(pick,10)||1)-1];
  if(!chosen){st.textContent="Wallet choice cancelled. Nothing was sent.";return null}
  return sendForgeWithProvider(chosen.provider,tx,st);
 }
 return sendForgeWithProvider(provider,tx,st);
}
async function sendForgeWithProvider(provider,tx,st){
 const info=chainInfo(tx.chain);st.textContent="Asking your wallet to connect… check the preview there: "+info.name+", PoidhV3, "+formatWeiEth(tx.wei)+" ETH.";
 const accounts=await provider.request({method:"eth_requestAccounts"});if(!Array.isArray(accounts)||!/^0x[0-9a-f]{40}$/i.test(String(accounts[0]||"")))throw new Error("wallet returned no valid account — nothing was sent");
 const chainId=await provider.request({method:"eth_chainId"});
 if(chainId!==info.hex){
  st.textContent="Switching your wallet to "+info.name+"…";
  try{await provider.request({method:"wallet_switchEthereumChain",params:[{chainId:info.hex}]})}
  catch(e){
   if(e&&e.code===4902){
    await provider.request({method:"wallet_addEthereumChain",params:[{chainId:info.hex,chainName:info.name,nativeCurrency:{name:"Ether",symbol:"ETH",decimals:18},rpcUrls:[info.rpc],blockExplorerUrls:[info.explorer]}]});
    await provider.request({method:"wallet_switchEthereumChain",params:[{chainId:info.hex}]});
   }else throw e;
  }
 }
 const chainNow=await provider.request({method:"eth_chainId"});
 if(chainNow!==info.hex)throw new Error("wallet is not on "+info.name+" (chain "+chainNow+") — nothing was sent");
 const accountsNow=await provider.request({method:"eth_accounts"});if(!accountsNow[0]||accountsNow[0].toLowerCase()!==accounts[0].toLowerCase())throw new Error("wallet account changed — nothing was sent");
 await chainRpc(tx.chain,"eth_call",[{from:accounts[0],to:chainCore(tx.chain),data:tx.data,value:"0x"+tx.wei.toString(16)},"latest"]);
 st.textContent="Simulation passed from your account. Confirm the bounty in your wallet: "+info.name+", PoidhV3, "+formatWeiEth(tx.wei)+" ETH.";
 const hash=await provider.request({method:"eth_sendTransaction",params:[{from:accounts[0],to:chainCore(tx.chain),data:tx.data,value:"0x"+tx.wei.toString(16)}]});
 if(!/^0x[0-9a-f]{64}$/i.test(String(hash)))throw new Error("wallet returned an invalid transaction hash — check wallet activity before retrying");st.innerHTML=`Sent. Waiting for ${info.name} to include it: <a href="${info.explorer}/tx/${escapeHtml(hash)}" target="_blank" rel="noopener noreferrer">${escapeHtml(hash.slice(0,10))}…</a>`;
 const waited=await waitBaseReceipt(hash,tx.chain);
 if(waited.timeout){const e=new Error("transaction sent but receipt not seen yet");e.txHash=hash;e.txState="pending";e.txChain=tx.chain;throw e}
 const receipt=waited.receipt;
 if(receipt.status!=="0x1"){const e=new Error("transaction reverted on "+info.name);e.txHash=hash;e.txState="reverted";e.txChain=tx.chain;throw e}
 return{hash,onchainId:bountyIdFromReceipt(receipt,tx.chain)};
}
let forgeLabBusy=false;
$("forgeLabSign").addEventListener("click",e=>{
 const tx=forgeLabTx();
 if(!tx){e.preventDefault();$("forgeLabStatus").textContent="⚠️ Fill title (max 200), description (max 5,000) and a prize of 0.001–1 ETH before posting.";return}
 if(forgeLabBusy){e.preventDefault();return}
 if(tx.wei>10000000000000000n&&!confirm(`Prize is ${formatWeiEth(tx.wei)} ETH, above 0.01 ETH. Continue to poidh review only if intentional.`)){e.preventDefault();$("forgeLabStatus").textContent="Cancelled. Nothing was sent."}
});
$("forgeLabSend").onclick=async()=>{
 if(forgeLabBusy)return;
 const tx=forgeLabTx(),st=$("forgeLabStatus");
 if(!tx){st.textContent="⚠️ Fill title (max 200), description (max 5,000) and a prize of 0.001–1 ETH first.";return}
 if(tx.wei>10000000000000000n&&!confirm(`Prize is ${formatWeiEth(tx.wei)} ETH, above 0.01 ETH. Continue only if intentional.`)){st.textContent="Cancelled. Nothing was sent.";return}
 forgeLabBusy=true;
 const forgeControls=["forgeLabTitle","forgeLabDesc","forgeLabAmt","forgeLabKind","forgeLabChain","forgeLabDry","forgeLabCast","forgeLabSend","forgeLabAsk","forgeLabPrompt"];
 forgeControls.forEach(id=>{const el=$(id);if(el)el.disabled=true});
 const sign=$("forgeLabSign");if(sign){sign.setAttribute("aria-disabled","true");sign.tabIndex=-1}
 try{
  st.textContent="Dry-running the simulated transaction before opening your wallet…";
  await simulateForgeTx(tx);
  const sent=await sendForgeWithWallet(tx,st);
  if(sent){
   const web=sent.onchainId!==null?sent.onchainId+chainInfo(tx.chain).offset:null;
   st.innerHTML=`✅ Your bounty is live on poidh: ${web?`<a href="https://poidh.xyz/${tx.chain}/bounty/${escapeHtml(web)}" target="_blank" rel="noopener noreferrer">bounty #${escapeHtml(web)}</a>`:`<a href="${chainInfo(tx.chain).explorer}/tx/${escapeHtml(sent.hash)}" target="_blank" rel="noopener noreferrer">view the transaction</a>`}. Share it so people can claim.`;
   if(typeof loadDareBoard==="function")loadDareBoard();
  }
 }catch(e){
  if(e&&e.txHash&&e.txState==="pending"){
   st.innerHTML=`⚠️ Transaction sent but receipt not seen yet. Do not send again. Check <a href="${chainInfo(e.txChain).explorer}/tx/${escapeHtml(e.txHash)}" target="_blank" rel="noopener noreferrer">${escapeHtml(e.txHash.slice(0,10))}…</a> in the explorer.`;
  }else if(e&&e.txHash&&e.txState==="reverted"){
   st.innerHTML=`⚠️ Transaction reverted, so no bounty was created. Receipt: <a href="${chainInfo(e.txChain).explorer}/tx/${escapeHtml(e.txHash)}" target="_blank" rel="noopener noreferrer">${escapeHtml(e.txHash.slice(0,10))}…</a>`;
  }else st.textContent=e&&e.code===4001?"You cancelled in the wallet. Nothing was sent.":"⚠️ Not posted: "+(e.message||e);
 }finally{
  forgeLabBusy=false;
  forgeControls.forEach(id=>{const el=$(id);if(el)el.disabled=false});
  const txNow=forgeLabTx();if(sign&&txNow){sign.href=forgeSignUrl(txNow);sign.removeAttribute("aria-disabled");sign.tabIndex=0}
 }
};
updateForgePreview();
$("nftBtn").onclick=async()=>{
 const btn=$("nftBtn"),out=$("nftOut"),meta=$("nftMeta"),chain=$("nftChain").value,id=strictId($("nftId").value);
 if(!Number.isInteger(id)||id<0){meta.textContent="Pick a claim from the finder above, or enter its on-chain token ID (example 5358 = the first #1601 claim). This is NOT the bounty number (1601) and NOT the big website claim number (10674).";return}
 btn.disabled=true;out.innerHTML="";meta.textContent="Reading claims("+id+") + tokenURI("+id+") on "+chain+"…";
 try{
  const claimRes=await chainRpc(chain,"eth_call",[{to:chainCore(chain),data:"0xa888c2cd"+abiWord(id)},"latest"]);
  const claim=decodeClaim(claimRes.result);
  if(claim.id!==id||!claim.issuer||claim.issuer===ZERO_ADDR)throw new Error("token #"+id+" does not exist on "+chain+" — pick one from the finder above.");
  let media="";
  try{
   const uriRes=await chainRpc(chain,"eth_call",[{to:chainNft(chain),data:"0xc87b56dd"+abiWord(id)},"latest"]);
   const hex=String(uriRes.result).slice(2);
   let uri=decodeAbiString(hex,parseInt(hex.slice(0,64),16)*2);
   if(uri.startsWith("data:application/json")){
    try{const j=JSON.parse(uri.includes("base64,")?atob(uri.split("base64,")[1]):decodeURIComponent(uri.split(",").slice(1).join(",")));
     uri=ipfsToHttp(j.animation_url||j.image||j.image_url||"")||""}catch(e){uri=""}
   }else uri=ipfsToHttp(uri)||"";
   if(/^https:\/\//.test(uri)){
    if(/\.(png|jpe?g|gif|webp|avif|svg|mp4|webm|mov)(\?|$)/i.test(uri))media=uri;
    else{try{const r=await fetchTimeout(uri,{},8000);if(!r.ok)throw new Error("metadata HTTP "+r.status);
     const ct=r.headers.get("content-type")||"";
     if(ct.startsWith("image/"))media=uri;
     else{const txt=await readTextCapped(r,1048576);const j=JSON.parse(txt);let m=j.animation_url||j.image||j.image_url||"";if(m&&!/^(https?:|ipfs:|ar:|data:image\/|data:video\/)/i.test(m)){try{m=new URL(m,uri).href}catch(e){m=""}}media=ipfsToHttp(m)||(/^(data:video\/(mp4|webm|ogg);base64,[a-z0-9+/=\s]+)$/i.test(m)&&m.length<=2097152?m:"")}
    }catch(e){media=""}}
   }
  }catch(e){}
  meta.textContent=`On-chain claim token #${claim.id} · belongs to on-chain bounty #${claim.bountyId} · issuer ${claim.issuer}${claim.accepted?" · accepted 🏆":""}`;
  out.innerHTML=`<div class="ttl" style="font-weight:800">${escapeHtml(cleanText(claim.name).slice(0,90)||"Claim #"+id)}</div>
  <p class="meta">${escapeHtml(cleanText(claim.description).slice(0,300))}</p>
  ${media?(/\.(mp4|webm|mov)(\?|$)/i.test(media)?`<video class="nftmedia" src="${escapeHtml(media)}" controls playsinline preload="metadata"></video>`:`<img class="nftmedia js-gateway-img js-remove-on-error" src="${escapeHtml(media)}" alt="Claim proof media for token ${id}" referrerpolicy="no-referrer">`):'<p class="meta">🖼️ media could not be resolved from tokenURI</p>'}
  <div class="lenses" id="nftLenses"><p class="meta">🎨 Critic calling L1 through 3 lenses…</p></div>
  <p class="meta">Proof: <button type="button" class="ghost" style="padding:4px 12px" id="nftProof">Copy cast call</button> <span id="nftProofMeta"></span></p>`;
  $("nftProof").onclick=async()=>{
   const cmd=`cast call ${chainCore(chain)} 0xa888c2cd${abiWord(id)} --rpc-url ${chainInfo(chain).rpc}`;
   try{await navigator.clipboard.writeText(cmd);$("nftProofMeta").textContent="✅ copied"}catch(e){prompt("Copy this cast call:",cmd)}
  };
  const word=duelWord({title:claim.name,description:claim.description,claimId:id},new Set());
  const lenses=[["composition","look"],["originality","new"],["funny","fun"]];
  const cards=[];
  for(const [lens,short] of lenses){
   let w=word,prompt=w+" "+short,v=null;
   const seed=await sha256hex(`guess-the-winner-nft-critic:${chain}:${id}:${lens}`);
   try{
    for(let a=0;a<6&&!v;a++){
     try{v=await chatCall(seed,prompt)}
     catch(e){if(!e.revert||w.length<=3)throw e;w=w.slice(0,-2);prompt=w+" "+short}
    }
    cards.push({lens,prompt,reply:v.reply,block:v.block});
   }catch(e){cards.push({lens,prompt,reply:"⚠️ this lens could not reach L1 — try again",block:"—"})}
  }
  const icons={composition:"🖼️",originality:"✨",funny:"😂"};
  $("nftLenses").innerHTML=cards.map(c=>`<div class="lens"><div class="who">${icons[c.lens]} ${c.lens}</div><div class="say">“${escapeHtml(c.reply)}”</div><div class="meta">asked “${escapeHtml(c.prompt)}” · L1 block ${c.block}</div></div>`).join("");
 }catch(e){meta.textContent="⚠️ "+e.message}
 btn.disabled=false;
};

// NFT Critic finder: website claim numbers (10674) and bounty numbers
// (1601) are NOT the on-chain token ID (5358). Walk bountyClaims on the
// contract so users pick by title and never have to guess the mapping.
let nftFinderSeq=0;
async function nftLoadFinder(){
 const seq=++nftFinderSeq;
 const chain=$("nftChain").value,bid=strictId($("nftBountyId").value);
 const sel=$("nftPick"),meta=$("nftMeta");
 if(!Number.isInteger(bid)||bid<=0){meta.textContent="Enter a bounty number first (example 1601), then pick its claim.";return}
 sel.innerHTML='<option value="">loading claims from contract…</option>';
 meta.textContent="finding claim token IDs for "+chain+" bounty #"+bid+"…";
 try{
  const d=await fetchBountyData(chain,bid,{retries:5,timeout:15000,throwOnError:true,allowStale:true});
  if(seq!==nftFinderSeq)return;
  if(d.onChainId==null)throw new Error("that bounty has no on-chain id in poidh data");
  const tokenIds=[];let done=false,walkIncomplete=false;
  const walkCap=Math.min(112,Math.max(6,d.claims.length+12));
  for(let i=0;i<walkCap&&!done;i+=6){
   const idx=Array.from({length:Math.min(6,walkCap-i)},(_,j)=>i+j);
   const settled=await Promise.allSettled(idx.map(j=>chainRpc(chain,"eth_call",[{to:chainCore(chain),data:"0x34414835"+abiWord(d.onChainId)+abiWord(j)},"latest"])));
   for(const x of settled){
    if(x.status==="fulfilled"){
     const result=String(x.value.result||"");
     if(!/^0x[0-9a-f]{64}$/i.test(result)){done=true;break}
     const tid=Number(BigInt(result));
     if(!Number.isSafeInteger(tid)||tid<0||tid>1000000000){walkIncomplete=true;done=true;break}
     tokenIds.push(tid);
    }
    else if(x.reason&&x.reason.revert){done=true;break}
    else{walkIncomplete=true;done=true;break}
   }
  }
  if(!done)walkIncomplete=true;
  if(!tokenIds.length){sel.innerHTML='<option value="">no on-chain claims yet</option>';meta.textContent="ℹ️ "+chain+" bounty #"+bid+" has no on-chain claims yet.";return}
  const names=new Array(tokenIds.length).fill("");
  for(let i=0;i<tokenIds.length;i+=6){
   await Promise.all(tokenIds.slice(i,i+6).map(async(tid,j)=>{
    try{const r=await chainRpc(chain,"eth_call",[{to:chainCore(chain),data:"0xa888c2cd"+abiWord(tid)},"latest"]);
     names[i+j]=decodeClaim(r.result).name}catch(e){}
   }));
  }
  if(seq!==nftFinderSeq)return;
  sel.innerHTML=tokenIds.map((tid,i)=>`<option value="${tid}">token #${tid} · ${escapeHtml(cleanText(names[i]).slice(0,55)||"claim")}</option>`).join("");
  if(!$("nftId").value||tokenIds.includes(+$("nftId").value)){$("nftId").value=tokenIds[tokenIds.length-1];sel.value=String(tokenIds[tokenIds.length-1])}
  meta.textContent=`✅ ${tokenIds.length} claim token(s) found for ${chain} bounty #${bid} (on-chain bounty #${d.onChainId})${walkIncomplete?" — walk interrupted by an RPC error, list may be incomplete":""}. Pick one — token ID filled in for you.`;
 }catch(e){if(seq===nftFinderSeq){sel.innerHTML='<option value="">finder failed — try again</option>';meta.textContent="⚠️ "+e.message}}
}
$("nftFind").onclick=nftLoadFinder;
$("nftPick").addEventListener("change",e=>{if(e.target.value)$("nftId").value=e.target.value});
$("nftChain").addEventListener("change",()=>{$("nftPick").innerHTML='<option value="">load claims for this chain…</option>'});
/* NFT finder loads lazily when the Lab scrolls into view (see below). */
$("bpeInput").addEventListener("input",()=>{
 const raw=$("bpeInput").value,out=$("bpeOut");
 if(!raw.trim()){out.innerHTML="";return}
 const bytes=new TextEncoder().encode(raw).length;
 const longest=raw.split(/\s+/).reduce((m,w)=>Math.max(m,w.length+1),0);
 const distilled=distillPrompt(raw);
 out.innerHTML=bpeHtml(raw.trim().toLowerCase())+
  `<div class="meta">UTF-8 bytes ${bytes}/160 ${bytes<=160?"✅":"⚠️ over"} · longest pre-token ${longest}/24 chars ${longest<=24?"✅":"⚠️ over"}<br>Sanitized prompt the game would send: “${escapeHtml(distilled||"(nothing usable)")}”</div>`;
});
$("pingBtn").onclick=async()=>{
 $("pingMeta").textContent="calling L1…";
 try{
  const seed=await sha256hex("guess-the-winner-ping:"+Date.now());
  const v=await chatCall(seed,"who wins");
  $("pingOut").hidden=false;
  $("pingOut").textContent=`ChatEVM: “${v.reply}”\nlatency ${v.ms}ms · L1 block ${v.block} · via ${redactRpc(v.rpc)}\nseed 0x${v.seed}\nsealed receipt ${v.receipt}`;
  $("pingMeta").textContent="raw reply, verbatim";
 }catch(e){$("pingMeta").textContent="⚠️ "+e.message}
};
$("rpcSave").onclick=async()=>{
 const url=$("rpcInput").value.trim();
 const safe=safeHttpsUrl(url);
 if(!safe){$("rpcMeta").textContent="⚠️ Enter a public https:// RPC URL without credentials, fragment, localhost or private IP.";return}
 try{await verifyRpcChain(url,"mainnet")}catch(e){$("rpcMeta").textContent="⚠️ RPC rejected: "+e.message;return}
 try{sessionStorage.setItem("gtw-rpc",safe)}catch(e){}
 CUSTOM_RPC=safe;if(!RPCS.includes(safe))RPCS.push(safe);
 $("rpcMeta").textContent="✅ Saved for this session as a fallback. Warning: an RPC can lie, so public RPCs are tried first and the custom endpoint is shown redacted.";
};

// --- Dare Lab / Manga Court / presets / card() (original code) ---
// Dare mechanics rebuilt to full parity with the strongest dare entry:
// front-door chat() draws with fresh-caller seeds, readability ranking,
// seed-picked proof mode, machine-readable authorship tag, exact replay
// verification, on-chain sequel cards + dare board, shareable replay links.
const PROOF_MODES=[
 {name:"Frame the answer",ask:"Take one original photo that makes the line visible."},
 {name:"Perform the answer",ask:"Record a clip under 30 seconds performing your reading of the line."},
 {name:"Build the answer",ask:"Make a physical object inspired by the line and photograph the result."},
 {name:"Spot the answer",ask:"Find a sign, scene, or object nearby that echoes the line and photograph it."},
 {name:"Pass it on",ask:"Do a small kind act inspired by the line; show proof without faces unless they consent."}];
const proofModeOf=seed=>PROOF_MODES[parseInt(String(seed).slice(-2),16)%PROOF_MODES.length];
const COMMON_WORDS=new Set("a about above across act add advice after again against age ago agree air all almost alone along already also always am among an and anger angry animal another answer answers any anyone anything are arithmetic around art as ask asked asking at away back bad bake be beautiful because become bed been before begin being believe best better between big bike bird bit block blue bold book boredom born both box brain brave braver bread break bring brother build busy but buy by call calm came can cannot care carry cat chain change chart check child choose city clean clear clearly close coffee cold come complete cook could count cry curious dance dark day days dear decide decided define deserve did different dig do does dog done door down draw dream dress drink drive each early earth easy eat else end enough even ever every everyone everything expect eye eyes face fair fall far farewell fast fear feel few fight find fine finish fire first fix floor flower fly follow food for forget forgive found free friend friends from full fun funny future game garden gas gave get gift give glad go god going gold good got great green ground grow had half hand handle happy hard has hat have he head hear heard heart hello help her here high hill him his hold home hope hot hour house how human i idea if important in inside interesting is it its joy just keep kind kindly know language large last late laugh learn least leave left less let letter life light like line listen little live long look looking lose lost lot love low luck machine made make makes man many market may maybe me mean meet mind mint minute mode money month moon more morning most mostly mother move much music must my name near need never new next nice night no none not note nothing now numbers of off often oh old on once one only onion open opening or other our out outside over own paint paper park part pass past pay people perfect person phone pick picture place plan plant play please pocket point poor pour power proof prove put question quiet rain rare read ready real really reason red remember rest right ring river road roast rock room run said same say says sea secret see seen sell send shared she shoe short should show side sign signal simple sing sit sky sleep slow small smile so some someone something sometimes song soon sorry sound speak spend stairs stand star start stay step still stone stop story strange street strong sun sure table take talk tea tell text than thank that the their them then there these they thing things think thinking this those though three through time tiny tired to today together told tomorrow tone too took touch toward town tree true trust try turn two under understand understood until up us use very visit voice wait walk wall wallet want warm was watch water way we wear weather week weights well went were what when where which while white who whole why will win wind window wish with without woman wonder word words work world worth would write wrong yes yesterday yet you young your yourself".split(" "));
// Readability rule, printed: share of common-English words in the line,
// plus a small bonus for ending a sentence. Used only to rank the 3 draws.
function readability(line){
 const words=String(line).toLowerCase().match(/[a-z']+/g)||[];
 if(!words.length)return 0;
 const known=words.filter(w=>COMMON_WORDS.has(w)||COMMON_WORDS.has(w.replace(/'s$|s$|ed$|ing$/,""))).length;
 return known/words.length+(/[.!?]$/.test(String(line).trim())?0.05:0);
}
const cleanDareLine=s=>String(s).replace(/[\u0000-\u001f\u007f]/g," ").replace(/["\[\]]/g,"'").replace(/\s+/g," ").trim();
const textToHex=s=>"0x"+[...new TextEncoder().encode(s)].map(x=>x.toString(16).padStart(2,"0")).join("");
function clipBytesStr(s,max){let out="";for(const ch of s){if(new TextEncoder().encode(out+ch).length>max)break;out+=ch}return out}
async function ethCallL1(to,data,from){
 const attempt=async url=>{
  const params=[{to,data,gas:"0x1000000"},"latest"];
  if(from)params[0].from=from;
  const result=await rpcRaw(url,"eth_call",params);
  if(!result||result==="0x")throw new Error("empty result");
  return{result,rpc:url};
 };
 let errs=[];
 try{return await Promise.any(RPCS.slice(0,3).map(attempt))}
 catch(e){errs=e&&e.errors?e.errors:[e]}
 let last;
 for(const url of RPCS.slice(3)){try{return await attempt(url)}catch(e){errs.push(e);last=e}}
 const reverts=errs.filter(x=>x&&x.revert);
 if(reverts.length&&(reverts.length===errs.length||reverts.length>=2))throw reverts.find(x=>/too long/i.test(x.message))||reverts[0];
 throw last||new Error("All Ethereum RPCs refused the call");
}
function decodeAnswerStruct(result){
 const hex=String(result||"").slice(2);
 if(hex.length<192)throw new Error("ChatEVM answer could not be decoded");
 const base=parseInt(hex.slice(0,64),16)*2;
 const strAt=o=>{const len=parseInt(hex.slice(o,o+64),16);if(!Number.isFinite(len)||o+64+len*2>hex.length)throw new Error("ChatEVM answer could not be decoded");return hexToText(hex.slice(o+64,o+64+len*2))};
 return{read:strAt(base+parseInt(hex.slice(base,base+64),16)*2),
  reply:strAt(base+parseInt(hex.slice(base+64,base+128),16)*2),
  seed:"0x"+hex.slice(base+128,base+192)};
}
function randomCaller(){
 const b=new Uint8Array(20);crypto.getRandomValues(b);
 return "0x"+[...b].map(x=>x.toString(16).padStart(2,"0")).join("");
}
// One front-door chat() draw. The caller address feeds the seed, so a fresh
// random caller is a fresh roll. Prompts over the ~12-token window revert
// "too long" and are cut word by word from the end, disclosed to the user.
async function askFrontDoor(rawPrompt){
 let words=clipBytesStr(String(rawPrompt||"").trim(),160).split(/\s+/).filter(Boolean);
 if(!words.length)throw new Error("Type something for the model first.");
 const original=words.join(" ");
 const blockP=fetchBlockInfo().then(x=>x.block).catch(()=>null);
 for(;;){
  const prompt=words.join(" ");
  const bytes=new TextEncoder().encode(prompt);
  const data="0x5277e753"+(32).toString(16).padStart(64,"0")+bytes.length.toString(16).padStart(64,"0")+
   [...bytes].map(x=>x.toString(16).padStart(2,"0")).join("").padEnd(Math.ceil(bytes.length/32)*64,"0");
  try{
   const{result,rpc}=await ethCallL1(FRONTDOOR,data,randomCaller());
   const a=decodeAnswerStruct(result);
   return{...a,prompt,promptHex:textToHex(prompt),trimmed:prompt!==original,block:await blockP,rpc};
  }catch(e){
   if(!/too long/i.test(e.message)||words.length<=1)throw e;
   words.pop();
  }
 }
}
async function replayFrontDoor(prompt,seed){
 const{result,rpc}=await ethCallL1(FRONTDOOR,replayCalldata(seed.replace(/^0x/,""),prompt));
 return{...decodeAnswerStruct(result),rpc};
}
const dareTitleFor=reply=>{let line=cleanDareLine(reply);if(line.length>180)line=line.slice(0,177).replace(/\s+\S*$/,"")+"…";return `ChatEVM dare: "${line}"`};
function dareDescriptionFor(d){
 const m=proofModeOf(d.seed);
 const lines=[
  "ChatEVM, a 200,000-parameter language model that runs entirely inside Ethereum L1, wrote this dare:","",
  `"${cleanDareLine(d.reply)}"`,"",
  `How to prove it (the model's seed picked this too): ${m.name}. ${m.ask}`,"",
  "Claim with your photo or short video and one sentence on how you read the line. The best real-world answer to the line wins.",
  "Original proof only, no AI, no downloads. One claim per person. Keep it safe, legal and kind."];
 if(d.sequel)lines.push("",`This dare is a sequel. ChatEVM read the start of the winning claim of poidh bounty #${d.sequel.websiteId} ("${cleanDareLine(d.sequel.claimName).slice(0,80)}") and wrote the line above.`);
 lines.push("",
  `Drawn at https://guess-the-winner-red.vercel.app — anyone can check it: ChatEVM's replay(prompt, seed) on Ethereum mainnet (model ${FRONTDOOR}) returns this exact line.`,
  `[guess-dare v1 prompt=${d.promptHex} seed=${d.seed}${d.sequel?` sequel=${d.sequel.websiteId}`:""}]`);
 return lines.join("\n");
}
function parseDareTag(description){
 const s=String(description||"");
 let m=s.match(/\[(?:guess-dare|chatevm-dare) v1 prompt=(0x[0-9a-fA-F]*) seed=(0x[0-9a-fA-F]{64})(?: sequel=(\d+))?\]/);
 if(m)return{promptHex:m[1].toLowerCase(),seed:m[2].toLowerCase(),sequel:m[3]?Number(m[3]):null};
 m=s.match(/guess-the-winner-dare prompt=(\S+) seed=([0-9a-f]{64})/i);
 if(m){try{return{promptHex:textToHex(decodeURIComponent(m[1])),seed:"0x"+m[2].toLowerCase(),sequel:null}}catch(e){return null}}
 return null;
}
function quotedDareLine(title,description){
 const t=String(title||"").match(/^ChatEVM dare: "(.*)"$/);
 if(t)return t[1];
 const q=String(description||"").match(/\n"(.+)"\n/);
 return q?q[1]:null;
}
async function verifyDareBounty(b){
 const tag=parseDareTag(b&&b.description);
 if(!tag)return{status:"untagged"};
 const claimed=quotedDareLine(b.name,b.description);
 const descLine=(String(b.description||"").match(/\n"(.+)"\n/)||[])[1]||null;
 const prompt=hexToText(tag.promptHex.slice(2));
 const a=await replayFrontDoor(prompt,tag.seed);
 const line=cleanDareLine(a.reply),mode=proofModeOf(tag.seed);
 const ok=claimed===line&&descLine===line&&String(b.description||"").includes(mode.name);
 return{status:ok?"verified":"mismatch",claimed,descLine,replayed:a.reply,read:a.read,tag,proofMode:mode.name};
}
// --- PoidhV3 contract reads on Base (batch JSON-RPC, original code) ---
const WEBSITE_OFFSET=986; // poidh.xyz/base/bounty/<on-chain id + 986> on Base
async function baseBatch(calls){
 if(!Array.isArray(calls)||calls.length>1000||calls.some(x=>typeof x!=="string"||!/^0x[0-9a-f]+$/i.test(x)||x.length>10000))throw new Error("invalid contract batch");
 const out=new Array(calls.length).fill(null);
 const starts=[];for(let i=0;i<calls.length;i+=25)starts.push(i);
 let nextChunk=0;
 async function batchWorker(){
  while(nextChunk<starts.length){
  const i=starts[nextChunk++];
  const chunk=calls.slice(i,i+25);
  const body=chunk.map((data,k)=>({jsonrpc:"2.0",id:i+k,method:"eth_call",params:[{to:POIDHV3,data},"latest"]}));
  let done=false;
  for(const url of CHAIN_RPCS.base){
   try{
    await verifyRpcChain(url,"base");
    const r=await fetchTimeout(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)},20000);
    if(!r.ok)throw new Error("batch HTTP "+r.status);
    const j=await readJsonCapped(r,4194304);
    if(!Array.isArray(j)||j.length!==chunk.length)throw new Error("batch not supported");
    const seen=new Set();
    for(const item of j){
     if(!item||item.error||typeof item.result!=="string"||item.result.length>2097152)throw new Error("batch item error");
     if(!Number.isInteger(item.id)||item.id<i||item.id>=i+chunk.length||seen.has(item.id))throw new Error("batch id invalid");
     seen.add(item.id);
    }
    for(const item of j)out[item.id]=item.result;
    done=true;break;
   }catch(e){}
  }
  if(!done)await Promise.all(chunk.map(async(data,k)=>{
   try{out[i+k]=(await chainRpc("base","eth_call",[{to:POIDHV3,data},"latest"])).result}catch(e){}
  }));
  }
 }
 await Promise.all(Array.from({length:Math.min(4,starts.length)},()=>batchWorker()));
 return out;
}
function decodeBountyStruct(result){
 const hex=String(result||"").slice(2);
 if(hex.length<64*8)return null;
 const w=i=>hex.slice(i*64,i*64+64);
 try{
  return{id:parseInt(w(0),16),issuer:"0x"+w(1).slice(24),
   name:decodeAbiString(hex,parseInt(w(2),16)*2),
   description:decodeAbiString(hex,parseInt(w(3),16)*2),
   amount:BigInt("0x"+w(4)),claimer:"0x"+w(5).slice(24),
   createdAt:parseInt(w(6),16),claimId:parseInt(w(7),16)};
 }catch(e){return null}
}
async function bountyCounterBase(){
 const{result}=await chainRpc("base","eth_call",[{to:POIDHV3,data:"0xa0d59787"},"latest"]);
 return Number(BigInt(result));
}
async function readBountiesOnchain(ids){
 const res=await baseBatch(ids.map(id=>"0xdc2f8744"+abiWord(id)));
 return res.map(h=>{try{return decodeBountyStruct(h)}catch(e){return null}});
}
async function readClaimsOnchain(ids){
 const res=await baseBatch(ids.map(id=>"0xa888c2cd"+abiWord(id)));
 return res.map(h=>{try{return h?decodeClaim(h):null}catch(e){return null}});
}
const ZERO_ADDR="0x0000000000000000000000000000000000000000";
function bountyStateOnchain(b){
 if(!b)return"missing";
 const c=b.claimer.toLowerCase();
 if(c===ZERO_ADDR)return"open";
 if(c===b.issuer.toLowerCase())return"cancelled";
 return"paid";
}
const fmtEthWei=wei=>{const v=Number(wei)/1e18;if(v>0&&v<0.0001)return"<0.0001";const s=v.toFixed(4);return s.replace(/\.?0+$/,"")||"0"};
let lastDare=null,lastAutoForgeTitle="",lastAutoForgeDesc="";
function showDareTicket(d,kicker){
 lastDare=d;
 const m=proofModeOf(d.seed);
 const share=location.origin+location.pathname+"#d="+d.promptHex+"."+d.seed+(d.sequel?"."+d.sequel.websiteId:"");
 $("dareOut").innerHTML=`<div class="verdict">🎲 <b>${escapeHtml(d.sequel?"Sequel to poidh #"+d.sequel.websiteId:kicker||"ChatEVM dares you")}</b>
<span style="font-size:20px">“${escapeHtml(cleanDareLine(d.reply))}”</span>
<b>${escapeHtml(m.name)}.</b> ${escapeHtml(m.ask)}
Dare ${escapeHtml(d.seed.slice(2,8).toUpperCase())} · ${d.replayed?"replayed at":"Ethereum block"} ${d.block?Number(d.block).toLocaleString("en-US"):"now"} · the model read “${escapeHtml(d.read)}” · ${d.draws?`clearest of ${d.draws} draws (readability rule printed in the Lab notes)`:"rewritten from its seed"}
Prompt “${escapeHtml(d.prompt)}” · seed ${escapeHtml(d.seed)}
<span id="dareDraftState">Forge Lab draft above is filled with the exact title, proof mode and authorship tag — preview it, dry-run it, then post only from your own wallet if you choose.</span>
<button type="button" class="ghost" style="padding:4px 12px" id="dareAgain">Draw again</button> <button type="button" class="ghost" style="padding:4px 12px" id="dareShare">Share dare</button> <button type="button" class="ghost" style="padding:4px 12px" id="dareCard">Dare PNG</button> <button type="button" class="ghost" style="padding:4px 12px" id="dareVerify">Verify authorship via replay()</button> <a href="https://etherscan.io/address/${FRONTDOOR}#readContract" target="_blank" rel="noopener noreferrer">Replay it yourself on Etherscan ↗</a> <span class="meta" id="dareVerifyMeta"></span></div>`;
 const nextTitle=dareTitleFor(d.reply),nextDesc=dareDescriptionFor(d);
 const userEdited=($("forgeLabTitle").value&&$("forgeLabTitle").value!==lastAutoForgeTitle)||($("forgeLabDesc").value&&$("forgeLabDesc").value!==lastAutoForgeDesc);
 if(!userEdited||confirm("Replace your edited Forge Lab draft with this dare?")){
  $("forgeLabTitle").value=nextTitle;$("forgeLabDesc").value=nextDesc;
  lastAutoForgeTitle=nextTitle;lastAutoForgeDesc=nextDesc;
 }else{
  const ds=$("dareDraftState");if(ds)ds.textContent="Your edited Forge Lab draft was kept, so this dare was not copied into it.";
 }
 try{history.replaceState(null,"","#d="+d.promptHex+"."+d.seed+(d.sequel?"."+d.sequel.websiteId:""))}catch(e){}
 if(typeof updateForgePreview==="function")updateForgePreview();
 $("dareAgain").onclick=()=>drawDare(d.prompt,d.sequel);
 $("dareShare").onclick=async()=>{const text="ChatEVM dare: "+cleanDareLine(d.reply);try{if(navigator.share)await navigator.share({title:"ChatEVM dare",text,url:share});else{await navigator.clipboard.writeText(share);$("dareVerifyMeta").textContent="✅ dare link copied — it recomputes the line from L1"}}catch(e){if(e.name!=="AbortError")prompt("Copy link to this dare:",share)}};
 $("dareCard").onclick=()=>{const c=document.createElement("canvas");c.width=1200;c.height=630;const x=c.getContext("2d");x.fillStyle="#07120d";x.fillRect(0,0,1200,630);x.fillStyle="#e9c46a";x.font="bold 44px system-ui";x.fillText("CHATEVM DARE",70,100);x.fillStyle="#fff8e7";x.font="bold 58px system-ui";const words=cleanDareLine(d.reply).split(/\s+/);let line="",y=210;for(const w of words){if((line+" "+w).length>34){x.fillText(line,70,y);y+=72;line=w}else line=line?line+" "+w:w}if(line)x.fillText(line,70,y);x.font="32px system-ui";x.fillStyle="#c3d4bf";x.fillText(m.name+" · replayable on Ethereum L1",70,540);x.fillText("guess-the-winner-red.vercel.app",70,590);c.toBlob(async blob=>{const f=new File([blob],"chatevm-dare.png",{type:"image/png"});try{if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:"ChatEVM dare",url:share});else{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=f.name;a.click()}}catch(e){if(e.name!=="AbortError")$("dareVerifyMeta").textContent="⚠️ PNG share failed"}},"image/png")};
 $("dareVerify").onclick=async()=>{try{const a=await replayFrontDoor(d.prompt,d.seed);$("dareVerifyMeta").textContent=`replay() → “${a.reply}” `+(cleanDareLine(a.reply)===cleanDareLine(d.reply)?"identical = authorship proven ✅":"differs — report this!")}catch(e){$("dareVerifyMeta").textContent="⚠️ "+e.message}};
}
let dareBusy=false,dareSeq=0;
async function drawDare(raw,sequel){
 if(dareBusy){$("dareMeta").textContent="A dare draw is already running — wait for it to finish.";return null}
 dareBusy=true;const seq=++dareSeq;
 const b=$("dareBtn");b.disabled=true;
 $("dareMeta").textContent="ChatEVM is thinking on Ethereum mainnet…";
 try{
  const first=await askFrontDoor(raw);
  const more=(await Promise.allSettled([0,1].map(()=>askFrontDoor(first.prompt))))
   .filter(r=>r.status==="fulfilled").map(r=>r.value);
  const got=[first,...more].sort((x,y)=>readability(y.reply)-readability(x.reply));
  if(seq!==dareSeq)return null;
  showDareTicket({...got[0],sequel:sequel||null,draws:got.length},"ChatEVM dares you");
  $("dareMeta").textContent=first.trimmed?`The model reads only about seven words, so it got: “${first.prompt}”. Forge draft filled above.`:"Clearest draw kept; Forge draft filled above.";
  return got[0];
 }catch(e){
  $("dareMeta").textContent="⚠️ The model did not answer: "+e.message+". Try again in a moment.";
  throw e;
 }finally{dareBusy=false;b.disabled=false}
}
function dareByteCount(){$("dareBytes").textContent=new TextEncoder().encode($("darePrompt").value).length}
$("darePrompt").addEventListener("input",dareByteCount);dareByteCount();
document.querySelectorAll(".dareChip").forEach(c=>c.onclick=()=>{$("darePrompt").value=c.textContent;dareByteCount();drawDare(c.textContent).catch(()=>{})});
$("dareBtn").onclick=()=>drawDare($("darePrompt").value.trim()||"give me a dare").catch(()=>{});
const heroDareBtn=document.getElementById("heroDare");
if(heroDareBtn)heroDareBtn.onclick=()=>{revealEl(document.getElementById("dareLab"));document.getElementById("dareLab").scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"start"});drawDare($("darePrompt").value.trim()||"give me a dare").catch(()=>{})};
$("darePrompt").addEventListener("keydown",e=>{if(e.key==="Enter")$("dareBtn").click()});
$("seqBtn").onclick=async()=>{
 const chain=$("seqChain").value,id=strictId($("seqId").value);
 if(!Number.isInteger(id)||id<=0){$("dareMeta").textContent="Enter a finished bounty id.";return}
 $("dareMeta").textContent="reading winning claim…";
 try{
  const d=await fetchBountyData(chain,id);
  if(!d||!d.winningClaim)throw new Error("That bounty has no winner yet.");
  const w=d.claims.find(c=>c.claimId===d.winningClaim.claimId)||d.winningClaim;
  await drawDare(displayTitle(w),{websiteId:id,claimName:displayTitle(w)});
 }catch(e){$("dareMeta").textContent="⚠️ "+e.message}
};
// Sequel cards: finished (paid) bounties read from the contract, winning
// claim name becomes the next prompt, proof photo first. Cached on-device;
// a finished bounty never changes. Pacing respects poidh /data rate limits.
async function loadSequelCards(){
 const row=$("seqCards");
 try{
  const n=await bountyCounterBase();
  const ids=[];for(let i=n-1;i>=Math.max(0,n-200);i--)ids.push(i);
  const bs=(await readBountiesOnchain(ids)).filter(b=>b&&bountyStateOnchain(b)==="paid"&&!parseDareTag(b.description));
  const claims=await readClaimsOnchain(bs.map(b=>b.claimId));
  const cands=bs.map((b,i)=>({b,c:claims[i]}))
   .filter(x=>x.c&&x.c.name.trim().length>=4&&!/^test\b/i.test(x.c.name.trim())).slice(0,24);
  let cache={};try{const rawCache=JSON.parse(localStorage.getItem("gtw-seq-v2")||"{}");
 if(rawCache&&typeof rawCache==="object"&&!Array.isArray(rawCache)){
  for(const[k,v]of Object.entries(rawCache).slice(0,80)){
   if(/^\d+$/.test(k)&&v&&typeof v==="object"&&Number.isFinite(v.at)&&/^\d{1,40}$/.test(String(v.amount??"0")))
    cache[k]={image:ipfsToHttp(v.image)||null,amount:String(v.amount??"0"),at:v.at};
  }
 }}catch(e){}
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const noImg=[];let next=0,shown=0;
  const cardHtml=(x,img)=>{
   const web=x.b.id+WEBSITE_OFFSET;
   const paid=x.d&&x.d.amount?BigInt(x.d.amount):x.b.amount;
   return`<div class="lens" style="margin:8px 0">${img?`<img class="nftmedia js-gateway-img js-remove-on-error" src="${escapeHtml(img)}" alt="Winning proof for ${escapeHtml(cleanText(x.b.name).slice(0,60))}" referrerpolicy="no-referrer">`:""}
   <div class="who">Finished bounty</div><b>${escapeHtml(cleanText(x.b.name).slice(0,80))}</b>
   <div class="meta">Winning claim: “${escapeHtml(x.c.name.trim().slice(0,80))}” · <a href="https://poidh.xyz/base/bounty/${web}" target="_blank" rel="noopener noreferrer">poidh #${web}</a>, ${fmtEthWei(paid)} ETH paid out</div>
   <button type="button" class="ghost seqWrite" data-web="${web}" data-name="${escapeHtml(x.c.name.trim().slice(0,120))}" style="padding:6px 14px;margin-top:8px">Write the sequel</button></div>`;
  };
  async function worker(){
   while(next<cands.length&&shown<8){
    const x=cands[next++];
    let d=cache[x.b.id];
    if(d&&(!d.at||Date.now()-d.at>7*24*60*60*1000))d=null;
    if(!d){
     let full=await fetchBountyData("base",x.b.id+WEBSITE_OFFSET);
     if(!full){await pause(1500);full=await fetchBountyData("base",x.b.id+WEBSITE_OFFSET)}
     if(full){
      const img=full.winningClaim?await resolveImage({uri:full.winningClaim.uri}).catch(()=>null):null;
      d={image:img,amount:full.amount,at:Date.now()};cache[x.b.id]=d;
     }
     await pause(250);
    }
    x.d=d;
    const img=d&&d.image?await probeImage(d.image,7000):null;
    if(img&&shown<8){if(!shown)row.innerHTML="";row.insertAdjacentHTML("beforeend",cardHtml(x,img));shown++}
    else noImg.push(x);
   }
  }
  await Promise.all([worker(),worker()]);
  try{
   const entries=Object.entries(cache).sort((a,b)=>(b[1].at||0)-(a[1].at||0)).slice(0,40);
   localStorage.setItem("gtw-seq-v2",JSON.stringify(Object.fromEntries(entries)));
  }catch(e){}
  if(!shown)row.innerHTML="";
  for(const x of noImg.sort((p,q)=>q.b.id-p.b.id).slice(0,Math.max(0,4-shown))){row.insertAdjacentHTML("beforeend",cardHtml(x,null));shown++}
  if(!shown)row.innerHTML='<p class="meta">No finished bounties came back from Base just now. Reload to try again.</p>';
  row.querySelectorAll(".seqWrite").forEach(btn=>btn.onclick=()=>{
   $("darePrompt").value=clipBytesStr(btn.dataset.name,160);dareByteCount();
   $("darePrompt").scrollIntoView({behavior:reducedMotion()?"auto":"smooth",block:"center"});
   drawDare(btn.dataset.name,{websiteId:Number(btn.dataset.web),claimName:btn.dataset.name}).catch(()=>{});
  });
 }catch(e){
  row.innerHTML=`<p class="meta">Could not read poidh on Base (${escapeHtml(e.message)}). Reload to try again.</p>`;
 }finally{row.removeAttribute("aria-busy")}
}
// Dare board: dare bounties read straight from the contract (window of the
// newest 300, memoised scan on-device), each replay-checked before it
// shows as genuine. Forged tags are flagged, never hidden.
async function loadDareBoard(){
 const out=$("dareBoardOut"),meta=$("dareBoardMeta"),btn=$("dareBoardBtn");
 btn.disabled=true;meta.textContent="Reading the poidh contract on Base…";
 try{
  const n=await bountyCounterBase();
  let memo={};try{const rawMemo=JSON.parse(localStorage.getItem("gtw-dare-board-v2")||"{}");
   if(rawMemo&&typeof rawMemo==="object"&&!Array.isArray(rawMemo))memo={
    ids:Array.isArray(rawMemo.ids)?rawMemo.ids.filter(x=>Number.isInteger(x)&&x>=0&&x<=1000000000).slice(0,1000):[],
    scanned:Number.isInteger(rawMemo.scanned)&&rawMemo.scanned>=0&&rawMemo.scanned<=1000000000?rawMemo.scanned:0,
    full:rawMemo.full===true};
  }catch(e){}
  const known=new Set(memo.ids||[]);
  // Scan the whole contract history in batches (counter is only ~600),
  // memoised after the first full scan; older dares are never invisible.
  const from=memo.full?Math.max(0,(memo.scanned||0)+1):0;
  const ids=[];for(let i=n-1;i>=from;i--)ids.push(i);
  meta.textContent=`Reading ${ids.length} bounties from the poidh contract on Base…`;
  const scanned=await readBountiesOnchain(ids);
  scanned.forEach(b=>{if(b&&parseDareTag(b.description))known.add(b.id)});
  const complete=scanned.every(Boolean);
  try{localStorage.setItem("gtw-dare-board-v2",JSON.stringify({ids:[...known],scanned:complete?n-1:memo.scanned||0,full:complete||!!memo.full}))}catch(e){}
  const dareIds=[...known].sort((a,b)=>b-a);
  const bs=(await readBountiesOnchain(dareIds)).filter(b=>b&&parseDareTag(b.description));
  meta.textContent=`Read from poidh on Base at ${new Date().toLocaleTimeString()}: ${n} bounties on the contract, ${bs.length} of them dares.`;
  if(!bs.length){
   out.innerHTML='<div class="verdict">No dares on the board yet. Draw one above and put a reward on it in the Forge Lab — it shows here as soon as Base includes it.</div>';
   return;
  }
  out.innerHTML=bs.map(b=>{
   const web=b.id+WEBSITE_OFFSET,tag=parseDareTag(b.description),state=bountyStateOnchain(b);
   const line=quotedDareLine(b.name,b.description)||b.name;
   return`<div class="verdict dare-board-card" data-state="${state}" data-web="${web}">🎲 “${escapeHtml(cleanDareLine(line))}”
${escapeHtml(proofModeOf(tag.seed).name)} · <a href="https://poidh.xyz/base/bounty/${web}" target="_blank" rel="noopener noreferrer">poidh #${web}</a>, ${fmtEthWei(b.amount)} ETH, ${state==="open"?"open for claims":state==="paid"?"paid out":"cancelled"} · ${b.createdAt?Math.max(0,Math.floor((Date.now()/1000-b.createdAt)/86400))+"d old":"age unknown"} · <span class="boardClaims" id="boardClaims${b.id}">claims…</span><span class="meta" id="boardBadge${b.id}">Checking with ChatEVM…</span></div>`;
  }).join("");
  let boardNext=0;
  async function boardWorker(){
   while(boardNext<bs.length){
    const b=bs[boardNext++];
    try{const d=await fetchBountyData("base",b.id+WEBSITE_OFFSET);
     const el=$("boardClaims"+b.id);if(el)el.textContent=d&&Array.isArray(d.claims)?d.claims.length+" claims":"claims unknown";
    }catch(e){}
    try{const v=await verifyDareBounty(b);const el=$("boardBadge"+b.id);if(!el)continue;
     el.closest(".dare-board-card").dataset.genuine=v.status==="verified"?"1":"0";
     el.textContent=v.status==="verified"?"✅ ChatEVM wrote this. Replayed on Ethereum just now.":"⚠️ Does not match what ChatEVM writes for this seed — treat as forged.";
    }catch(e){const el=$("boardBadge"+b.id);if(el)el.textContent="Could not reach Ethereum to check."}
    if(typeof window.applyDareBoardFilter==="function")window.applyDareBoardFilter();
   }
  }
  await Promise.all(Array.from({length:Math.min(4,bs.length)},()=>boardWorker()));
 }catch(e){
  meta.textContent="⚠️ Could not read poidh on Base ("+e.message+"). Reload to try again.";
 }finally{btn.disabled=false}
}
$("dareBoardBtn").onclick=loadDareBoard;
async function verifyDareInput(raw){
 const out=$("dareCheckOut");
 const rawText=String(raw||"").trim().replace(/\/data$|\/$/,"");
 const otherChain=rawText.match(/(arbitrum|mainnet|ethereum)\/bounty\/(\d+)/i);
 if(otherChain){out.innerHTML=`<div class="verdict">This checker is Base-only. That link is ${escapeHtml(otherChain[1].toLowerCase())} bounty #${escapeHtml(otherChain[2])}, so it was not checked as a Base bounty.</div>`;return}
 const m=rawText.match(/^(?:https?:\/\/(?:www\.)?poidh\.xyz\/base\/bounty\/|base\/bounty\/)?(\d+)$/i);
 if(!m){out.innerHTML='<div class="verdict">Paste a Base poidh link like https://poidh.xyz/base/bounty/1601, or just the number.</div>';return}
 const web=Number(m[1]),onchain=web-WEBSITE_OFFSET;
 if(onchain<0){out.innerHTML=`<div class="verdict">Base bounty numbers on poidh start at ${WEBSITE_OFFSET}. Check the number.</div>`;return}
 out.innerHTML=`<div class="verdict">Reading poidh #${web} from the Base contract…</div>`;
 try{
  const[b]=await readBountiesOnchain([onchain]);
  if(!b||!b.issuer||b.issuer===ZERO_ADDR){out.innerHTML=`<div class="verdict">There is no poidh bounty #${web} on Base.</div>`;return}
  if(!parseDareTag(b.description)){
   out.innerHTML=`<div class="verdict"><b>${escapeHtml(cleanText(b.name).slice(0,90))}</b>\nThis bounty does not carry a ChatEVM dare tag, so there is nothing to replay. Want one? Draw a dare above.</div>`;
   return;
  }
  out.innerHTML=`<div class="verdict">Found a ChatEVM dare. Asking ChatEVM on Ethereum to write it again…</div>`;
  const v=await verifyDareBounty(b);
  out.innerHTML=`<div class="verdict">${v.status==="verified"?"✅ <b>Genuine. ChatEVM wrote this line.</b>":"⚠️ <b>Not genuine. The line does not match ChatEVM.</b>"}
The bounty says: “${escapeHtml(v.claimed||"(no quoted line)")}”
ChatEVM replay says: “${escapeHtml(v.replayed)}”
Prompt the model read: “${escapeHtml(v.read)}”
Seed: ${escapeHtml(v.tag.seed)}${v.tag.sequel?`\nSequel to: poidh #${v.tag.sequel}`:""}
<a href="https://poidh.xyz/base/bounty/${web}" target="_blank" rel="noopener noreferrer">Open poidh #${web}</a></div>`;
 }catch(e){
  out.innerHTML=`<div class="verdict">⚠️ Could not finish the check: ${escapeHtml(e.message)}. Try again.</div>`;
 }
}
$("dareCheckBtn").onclick=()=>verifyDareInput($("dareCheckId").value);
$("dareCheckId").addEventListener("keydown",e=>{if(e.key==="Enter")$("dareCheckBtn").click()});
// Shared dare links recompute the line from L1 (#d=promptHex.seed[.sequel]),
// so a link cannot carry a fake line. Legacy query links still work.
async function dareFromLink(){
 const h=location.hash.slice(1);
 let m=h.match(/^d=(0x[0-9a-f]{2,320})\.(0x[0-9a-f]{64})(?:\.(\d{1,10}))?$/i);
 if(m){
  $("dareMeta").textContent="Recomputing this dare with ChatEVM on Ethereum…";
  try{
   const prompt=hexToText(m[1].slice(2));
   const[a,blk]=await Promise.all([replayFrontDoor(prompt,m[2].toLowerCase()),fetchBlockInfo().then(x=>x.block).catch(()=>null)]);
   $("darePrompt").value=prompt;dareByteCount();
   revealEl(document.getElementById("dareLab"));document.getElementById("dareLab").scrollIntoView({block:"start"});showDareTicket({...a,prompt,promptHex:m[1].toLowerCase(),seed:m[2].toLowerCase(),block:blk,replayed:true,
    sequel:m[3]&&Number(m[3])<=1000000000?{websiteId:Number(m[3]),claimName:prompt}:null},"Shared dare, rewritten by ChatEVM just now");
   $("dareMeta").textContent="";
  }catch(e){$("dareMeta").textContent="⚠️ Could not recompute the shared dare: "+e.message}
  return;
 }
 m=h.match(/^v=(\d+)$/);
 if(m){$("dareCheckId").value=m[1];verifyDareInput(m[1]);return}
 const q2=new URLSearchParams(location.search);
 if(q2.get("darePrompt")&&/^[0-9a-f]{64}$/i.test(q2.get("dareSeed")||"")){
  try{
   const prompt=clipBytesStr(q2.get("darePrompt"),160),seed="0x"+q2.get("dareSeed").toLowerCase();
   const a=await replayFrontDoor(prompt,seed);
   showDareTicket({...a,prompt,promptHex:textToHex(prompt),seed,block:null,replayed:true,sequel:null},"Shared dare, rewritten by ChatEVM just now");
  }catch(e){$("dareMeta").textContent="⚠️ dare replay: "+e.message}
 }
}
dareFromLink();window.addEventListener("hashchange",()=>{if(/^#(d|v)=/.test(location.hash)){revealEl(document.getElementById("dareLab"));document.getElementById("dareLab").scrollIntoView({block:"start"});dareFromLink()}});

let mangaData=null,mangaLoadSeq=0,mangaTrySeq=0;
function mangaInvalidate(){
 mangaData=null;mangaLoadSeq++;mangaTrySeq++;
 $("mangaClaim").innerHTML='<option value="">Load defendants first…</option>';
 $("mangaOut").innerHTML="";
}
$("mangaChain").addEventListener("change",mangaInvalidate);
$("mangaId").addEventListener("input",mangaInvalidate);
async function mangaLoadDefendants(){
 const chain=normalizePoidhChain($("mangaChain").value),id=strictId($("mangaId").value),seq=++mangaLoadSeq;
 if(!Number.isInteger(id)||id<=0){$("mangaMeta").textContent="Enter a bounty id.";return null}
 $("mangaLoad").disabled=true;$("mangaTry").disabled=true;
 $("mangaMeta").textContent="loading defendants from poidh (retrying automatically if needed)…";
 try{
  const d=await fetchBountyData(chain,id,{retries:5,timeout:15000,throwOnError:true,allowStale:true});
  if(seq!==mangaLoadSeq)return null;
  if(!Array.isArray(d.claims))throw new Error("poidh loaded the bounty, but its claim list was missing. Try again.");
  if(!d.claims.length){mangaData=null;$("mangaClaim").innerHTML='<option value="">No claims on this bounty yet</option>';$("mangaMeta").textContent="ℹ️ "+chain+" bounty #"+id+" loaded successfully, but it genuinely has 0 claims. Manga Court needs a claim to put on trial.";return null}
  mangaData={chain,id,d};
  $("mangaClaim").innerHTML=d.claims.map((c,i)=>`<option value="${i}">#${escapeHtml(c.claimId)} ${escapeHtml(displayTitle(c).slice(0,60))}</option>`).join("");
  $("mangaMeta").textContent=`${d._staleAt?"⚠️ poidh fetch failed, last good copy from "+new Date(d._staleAt).toLocaleTimeString()+" · ":"✅ "}${d.claims.length} defendants loaded from ${chain} #${id}. Pick one, then unseal.`;
  return mangaData;
 }catch(e){
  if(seq===mangaLoadSeq){mangaData=null;$("mangaMeta").textContent="⚠️ "+e.message}
  return null;
 }finally{
  if(seq===mangaLoadSeq){$("mangaLoad").disabled=false;$("mangaTry").disabled=false}
 }
}
$("mangaLoad").onclick=mangaLoadDefendants;
async function probeUrl(url,ms=7000){
 url=safeHttpsUrl(url);if(!url)return{state:"broken",status:0};
 // Returns {state:"ok"|"broken"|"unknown",status}. A link only counts as
 // evidence when it actually answers; CORS-blocked hosts are "unknown",
 // never silently scored as working (the old checklist gave 6/6 on
 // presence alone, even for 404 links).
 try{
  const r=await fetchTimeout(url,{method:"GET",cache:"no-store",referrerPolicy:"no-referrer"},ms);
  try{if(r.body)r.body.cancel()}catch(e){}
  if(r.ok)return{state:"ok",status:r.status};
  if(r.status===404||r.status===410)return{state:"broken",status:r.status};
  return{state:"unknown",status:r.status};
 }catch(e){return{state:"unknown",status:0}}
}
async function probeGithub(url){
 const m=String(url).match(/github\.com\/([^/\s)]+)\/([^/\s)#?]+)/i);
 if(!m)return{state:"broken",status:0};
 const repo=m[2].replace(/\.git$/,"");
 try{
  const r=await fetchTimeout("https://api.github.com/repos/"+encodeURIComponent(m[1])+"/"+encodeURIComponent(repo),{headers:{accept:"application/vnd.github+json"}},7000);
  if(r.ok)return{state:"ok",status:r.status};
  if(r.status===404)return{state:"broken",status:404};
  return{state:"unknown",status:r.status};
 }catch(e){return{state:"unknown",status:0}}
}
function pickLiveUrl(urls){
 const blocked=new Set(["github.com","www.github.com","poidh.xyz","www.poidh.xyz","chatevm.abxfs.app","etherscan.io","basescan.org","x.com","www.x.com","twitter.com","www.twitter.com","youtube.com","www.youtube.com","youtu.be","warpcast.com","docs.google.com","notion.so","www.notion.so"]);
 for(const raw of urls){
  const clean=safeHttpsUrl(String(raw).replace(/[),.;\]]+$/,""));
  if(!clean)continue;
  const u=new URL(clean),host=u.hostname.toLowerCase();
  if(blocked.has(host))continue;
  if(/\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(u.pathname))continue;
  if(/(og|screenshot|claim)[^/]*\.(png|jpe?g|svg)$/i.test(u.pathname))continue;
  return clean;
 }
 return "";
}
$("mangaTry").onclick=async()=>{const seq=++mangaTrySeq;
 const chainNow=normalizePoidhChain($("mangaChain").value),idNow=parseInt($("mangaId").value,10);
 if(!mangaData||mangaData.chain!==chainNow||mangaData.id!==idNow){
  if(!await mangaLoadDefendants())return;
 }
 const{chain,id,d}=mangaData;
 const selected=parseInt($("mangaClaim").value,10);
 const c=d.claims[Number.isInteger(selected)?selected:0];
 if(!c){$("mangaMeta").textContent="⚠️ Pick a defendant claim first.";return}
 const desc=String(c.description||"");
 const evidenceText=[c.title,desc].filter(Boolean).join("\n");
 const urls=[...evidenceText.matchAll(/https?:\/\/[^\s<>"']+/g)].map(x=>x[0].replace(/[),.;\]]+$/,""));
 const live=pickLiveUrl(urls);
 const repoUrl=urls.find(u=>/github\.com\/[^/\s)]+\/[^/\s)]+/i.test(u))||"";
 const ogUrl=urls.find(u=>/(^|[/._-])og([._-]|\.)[^/\s]*\.(png|jpe?g|svg)(\?|$)/i.test(u))||"";
 $("mangaTry").disabled=true;$("mangaClaim").disabled=true;
 $("mangaMeta").textContent="💼 briefcase unsealed — verifying every evidence link for real (not just checking it exists)…";
 try{
  const img=await resolveImage(c).catch(()=>null);
  const [liveProbe,repoProbe,ogProbe]=await Promise.all([
   live?probeUrl(live):Promise.resolve({state:"broken",status:0}),
   repoUrl?probeGithub(repoUrl):Promise.resolve({state:"broken",status:0}),
   (async()=>{
     const cands=ogUrl?[ogUrl]:live?[new URL("og.png",live.endsWith("/")?live:live+"/").href,new URL("/og.png",live).href]:[];
     let last={state:"broken",status:0};
     for(const u of [...new Set(cands)]){
       const pr=await probeUrl(u);
       if(pr.state==="ok")return pr;
       if(pr.state==="unknown"&&await probeImage(u))return{state:"ok",status:200};
       last=pr;
     }
     // No explicit OG link and guessed paths 404: that is evidence the
     // usual OG location is missing, but a custom path could exist.
     return ogUrl?last:{state:last.status===404?"unknown":"broken",status:last.status};
   })()
  ]);
  const hostIs=(u,hosts)=>{try{return hosts.includes(new URL(u).hostname.toLowerCase())}catch(e){return false}};
  const creditChat=urls.some(u=>hostIs(u,["chatevm.abxfs.app"]))?{state:"ok",note:"link in claim"}
    :/chatevm/i.test(evidenceText)?{state:"unknown",note:"mentioned, no link"}:{state:"broken",note:"missing"};
  const creditPoidh=urls.some(u=>hostIs(u,["poidh.xyz","www.poidh.xyz"]))?{state:"ok",note:"link in claim"}
    :/poidh/i.test(evidenceText)?{state:"unknown",note:"mentioned, no link"}:{state:"broken",note:"missing"};
  const checks=[
   ["live app link",liveProbe,live||"no live URL in claim"],
   ["GitHub repo",repoProbe,repoUrl||"no repo link in claim"],
   ["OG image",ogProbe,ogUrl||(live?new URL("og.png",live.endsWith("/")?live:live+"/").href+" (guessed path, no explicit OG link)":"no OG link in claim")],
   ["ChatEVM credit",creditChat,creditChat.note],
   ["poidh credit",creditPoidh,creditPoidh.note],
   ["proof image",{state:img?"ok":"broken",status:img?200:404},img?"photo loads":"photo host dead / missing"]
  ];
  const score=checks.filter(x=>x[1].state==="ok").length;
  const unknown=checks.filter(x=>x[1].state==="unknown").length;
  const icon=s=>s==="ok"?"✅":s==="broken"?"❌":"⚠️";
  $("mangaMeta").textContent="evidence verified ("+score+" ok"+(unknown?", "+unknown+" unverifiable from browser":"")+") — ChatEVM testifying on L1…";
  const v=await askModel(displayTitle(c),"guess-the-winner-manga:"+chain+":"+id+":"+c.claimId);
  if(seq!==mangaTrySeq)return;
  const judged=checks.length-unknown;
  const ruling=judged===0?"UNVERIFIABLE from this browser — no ruling":score/judged>=0.8?"NOT GUILTY of being boring":score/judged>=0.5?"GUILTY of minor paperwork crimes":"GUILTY — evidence missing or broken";
  const shareText=`Manga Court verdict on poidh #${id} claim #${c.claimId}: ${ruling} (evidence ${score}/${judged} verified${unknown?", "+unknown+" unverifiable":""}). ChatEVM said "${v.reply}"`;
  $("mangaOut").innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:10px">
<div class="lens"><div class="who">📖 Panel 1 · Defendant</div><div style="font-size:34px">🧑‍⚖️</div><b>${escapeHtml(displayTitle(c).slice(0,70))}</b><div class="meta">claim #${escapeHtml(c.claimId)} · ${escapeHtml(c.farcasterHandle||c.twitterHandle||(String(c.issuerAddress||"").length>14?String(c.issuerAddress).slice(0,6)+"…"+String(c.issuerAddress).slice(-4):c.issuerAddress||""))}</div><div class="meta">${claimLinksHtml(c,chain,id)}</div><p class="meta">${escapeHtml(truncText(c.description,280))}</p>${img?`<img class="nftmedia js-gateway-img" src="${escapeHtml(img)}" alt="Proof image for ${escapeHtml(displayTitle(c).slice(0,60))}" referrerpolicy="no-referrer" data-cands="${escapeHtml(imageCandidates(img).join("|"))}">`:'<div class="meta">Proof image could not be loaded.</div>'}</div>
<div class="lens"><div class="who">💼 Panel 2 · Evidence (links actually fetched)</div>${checks.map(x=>`<div>${icon(x[1].state)} ${x[0]} <span class="meta">${x[1].state==="ok"?"verified"+(x[1].status?" HTTP "+x[1].status:""):x[1].state==="broken"?"broken/missing"+(x[1].status?" HTTP "+x[1].status:""):"not counted — unverifiable from browser"} · ${escapeHtml(String(x[2]).slice(0,90))}</span></div>`).join("")}<div class="bar"><i style="width:${judged?score/judged*100:0}%"></i></div><div class="meta">Evidence Duel Meter ${score}/${judged} verified${unknown?" · "+unknown+" unverifiable, not counted against the defendant":""} (checklist printed, not model wisdom)</div></div>
<div class="lens"><div class="who">📺 Panel 3 · Retro TV</div><div style="position:relative;background:linear-gradient(135deg,#1d4a32,#7a2a2a);border:2px solid #888;border-radius:8px;overflow:hidden;min-height:180px">
${img?`<img src="${escapeHtml(img)}" alt="Claim proof preview for ${escapeHtml(displayTitle(c).slice(0,60))}" loading="eager" referrerpolicy="no-referrer" data-cands="${escapeHtml(imageCandidates(img).join("|"))}" class="js-gateway-img" style="width:100%;height:180px;object-fit:cover;display:block;opacity:.92">`:`<div style="padding:28px 16px;text-align:center"><div style="font-size:34px">📺</div><b>${escapeHtml(displayTitle(c).slice(0,60))}</b><div class="meta">No proof photo on this claim — the live app link below is the evidence.</div></div>`}
</div><div id="mangaTvSlot"></div>
<div class="meta" style="margin-top:6px">TV shows the claim proof first so it is never blank. ${live?`Live app: <a href="${escapeHtml(live)}" target="_blank" rel="noopener noreferrer">${escapeHtml(live.replace(/^https?:\/\//,"").slice(0,60))} ↗</a> · status ${liveProbe.state}${liveProbe.status?" HTTP "+liveProbe.status:""}`:"No live URL extracted from claim."}</div>
${live?`<div class="row" style="margin-top:6px"><button type="button" class="ghost" id="mangaTvLoad" style="padding:6px 14px">▶ Load live preview in TV</button></div><div class="meta" id="mangaTvMeta">Some sites block embedding (X-Frame-Options/CSP); if the TV stays blank after loading, open the live app link instead.</div>`:""}</div>
<div class="lens"><div class="who">🔨 Panel 4 · Ruling</div><div class="say">“${escapeHtml(v.reply)}”</div><div class="meta">asked “${escapeHtml(v.prompt)}” · L1 block ${v.block} · seed 0x${v.seed.slice(0,10)}…</div><b>${ruling}</b><div class="row" style="margin-top:8px"><button type="button" class="ghost" id="mangaReask">REPLAY TESTIMONY</button><button type="button" class="ghost" id="mangaCast">Copy cast call</button></div><div class="row" style="margin-top:8px"><a target="_blank" rel="noopener noreferrer" href="https://x.com/intent/post?text=${encodeURIComponent(shareText)}">Share verdict to X ↗</a><a target="_blank" rel="noopener noreferrer" href="https://warpcast.com/~/compose?text=${encodeURIComponent(shareText)}">Share to Farcaster ↗</a></div><div class="meta">Winner selection follows the bounty type (issuer for solo, chip-in vote for open).</div></div></div>`;
  const tvBtn=$("mangaTvLoad");
  if(tvBtn)tvBtn.onclick=()=>{
   tvBtn.disabled=true;$("mangaTvMeta").textContent="loading live preview…";
   if(!/^https:\/\//i.test(live)||new URL(live).origin===location.origin){
    $("mangaTvMeta").textContent="preview refused for safety (non-https or same-origin URL) — use the live app link.";tvBtn.disabled=false;return}
   const frame=document.createElement("iframe");
   frame.title="Live app preview";frame.src=live;
   frame.setAttribute("sandbox","allow-scripts");
   frame.referrerPolicy="no-referrer";frame.loading="lazy";frame.setAttribute("allow","");frame.setAttribute("credentialless","");
   frame.style.cssText="width:100%;height:260px;border:2px solid #888;border-radius:8px;background:#fff;display:block;margin-top:8px";
   let loaded=false;
   frame.onload=()=>{loaded=true;$("mangaTvMeta").textContent="preview loaded below the proof photo — if that frame looks blank, the site blocks embedding; use the live app link. The proof above stays either way."};
   setTimeout(()=>{if(!loaded){frame.remove();tvBtn.disabled=false;$("mangaTvMeta").textContent="preview never loaded (embed blocked or too slow) — removed it so the TV is not blank. Proof photo above + live app link are the evidence."}},9000);
   $("mangaTvSlot").appendChild(frame);
  };
  $("mangaReask").onclick=()=>$("mangaTry").click();
  $("mangaCast").onclick=async()=>{const cmd=`cast call ${FRONTDOOR} ${replayCalldata(v.seed,v.prompt)} --rpc-url https://ethereum.publicnode.com`;try{await navigator.clipboard.writeText(cmd);$("mangaMeta").textContent="✅ cast call copied"}catch(e){prompt("Copy cast call:",cmd)}};
  $("mangaMeta").textContent="🔨 gavel down — evidence "+score+"/"+judged+" verified, verdict card ready to share";
 }catch(e){if(seq===mangaTrySeq)$("mangaMeta").textContent="⚠️ Manga Court could not finish: "+e.message}
 if(seq===mangaTrySeq){$("mangaTry").disabled=false;$("mangaClaim").disabled=false}
};
/* Manga defendants load lazily with the Lab (see below). */
document.querySelectorAll(".preset").forEach(b=>b.onclick=()=>{$("tribChain").value="base";$("tribId").value=b.dataset.preset;$("tribBtn").click()});
$("cardBtn").onclick=async()=>{$("pingMeta").textContent="reading card() on L1…";try{const{result,rpc,block}=await rpcCall(FRONTDOOR,"0x9ec8f8aa");const hex=String(result).slice(2);let text="";try{text=decodeAbiString(hex,parseInt(hex.slice(0,64),16)*2)}catch(e){text=hexToText(hex).replace(/[^\x20-\x7e\n]/g," ").trim()}$("pingOut").hidden=false;$("pingOut").textContent=`card() live from ChatEVM front-door (L1 block ${block}, via ${rpc}):\n${text.slice(0,1200)}`;$("pingMeta").textContent="model card read on-chain"}catch(e){$("pingMeta").textContent="⚠️ "+e.message}};

// Back-home control inside every Lab/details flow, in addition to the
// always-visible floating button. This keeps the exit discoverable even
// after a long tribunal/dare/manga/forge result.
(function addLabHomeButtons(){
 document.querySelectorAll(".lab,details.panel").forEach(section=>{
  if(section.querySelector(":scope > .home-row"))return;
  const row=document.createElement("div");
  row.className="home-row";
  row.innerHTML='<button class="ghost" type="button" data-home>⌂ Back home</button>';
  const anchor=section.querySelector(":scope > summary,:scope > h3");
  if(anchor)anchor.after(row);else section.prepend(row);
 });
 bindHomeButtons();
})();

renderLifetime();renderResume();
document.addEventListener("keydown",e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.target&&/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(!game||game.picked!==null||!game.cards||$("game").hidden)return;if(!$("game").contains(document.activeElement))return;
 const n=parseInt(e.key,10);
 if(n>=1&&n<=game.cards.length)pick(n-1);
});
const EXCHANGE_SELECTOR="0x53556559";
$("seance").onclick=async()=>{
 $("seance").disabled=true;$("seanceMeta").textContent="reading Ethereum…";
 try{
  let id,read="",reply="",rpc="";
  for(let attempt=0;attempt<4&&!(reply&&read.length>=3);attempt++){
   id=Math.floor(Math.random()*10000);
   const data=EXCHANGE_SELECTOR+id.toString(16).padStart(64,"0");
   let out;try{out=await rpcCall(MINTER,data)}catch(e){continue}
   rpc=out.rpc;
   const hex=String(out.result||"").slice(2);
   if(hex.length<128)continue;
   const off=(n)=>parseInt(hex.slice(n*64,(n+1)*64),16)*2;
   const strAt=(o)=>{const len=parseInt(hex.slice(o,o+64),16);if(!Number.isFinite(len)||o+64+len*2>hex.length)return"";return hexToText(hex.slice(o+64,o+64+len*2))};
   read=strAt(off(0));reply=strAt(off(1));
  }
  if(!reply)throw new Error("The archive returned an empty exchange. Summon again.");
  $("seanceOut").hidden=false;
  $("seanceOut").textContent=`🕯️ ChatEVM #${id} (stored on Ethereum forever)\nHuman: “${read||"(empty prompt)"}”\nChatEVM: “${reply}”`;
  $("seanceMeta").textContent="via "+redactRpc(rpc);
 }catch(e){$("seanceOut").hidden=false;$("seanceOut").textContent="⚠️ "+e.message;$("seanceMeta").textContent=""}
 $("seance").disabled=false;
};
fetchTimeout("https://poidh.xyz/base/bounty/1601/data",{},15000).then(r=>readJsonCapped(r,2097152)).then(raw=>{const d=normalizeBountyData(raw,1601);
 if(d&&Array.isArray(d.claims)&&Number.isFinite(Number(d.amount)))$("fieldBadge").textContent=`poidh bounty #1601 live · ${(Number(d.amount)/1e18).toFixed(4)} ETH · ${d.claims.length} rival claims and counting`;
}).catch(()=>{});
const q=new URLSearchParams(location.search);
if(q.get("match")){
 const seed=q.get("match").replace(/[^a-zA-Z0-9-]/g,"").slice(0,40);
 const rounds=Math.min(10,Math.max(1,Math.floor(+q.get("rounds"))||5));
 const diff=["4","6","8"].includes(q.get("diff"))?q.get("diff"):"6";$("diff").value=diff;
 const target=/^\d+$/.test(q.get("target")||"")?Math.min(rounds,+q.get("target")):null;
 const targetBot=/^\d+$/.test(q.get("bot")||"")?Math.min(rounds,+q.get("bot")):null;
 const seedCards=(q.get("cards")||"").replace(/[^a-zA-Z0-9-]/g,"").slice(0,60)||(seed.startsWith("daily-")||seed.startsWith("custom-")||seed.startsWith("tour-")?seed:"match-"+seed);
 const qid=Number.isInteger(+q.get("id"))&&+q.get("id")>0&&+q.get("id")<=1000000000?+q.get("id"):null;
 const listed=[...new Map((q.get("list")||"").split(",").slice(0,20).map(x=>x.split(":")).filter(x=>["base","arbitrum","mainnet"].includes(x[0])&&/^\d+$/.test(x[1]||"")&&+x[1]>0&&+x[1]<=1000000000).map(x=>[x[0]+":"+x[1],[x[0],+x[1]]])).values()];
 const poolList=shuffle(POOL,seededRand(seedCards));
 const list=qid?[[["base","arbitrum","mainnet"].includes(q.get("chain"))?q.get("chain"):"base",qid]]
  :listed.length?[...listed,...poolList.filter(x=>!listed.some(y=>y[0]===x[0]&&y[1]===x[1]))]
  :poolList;
 startGame(list,Math.min(rounds,list.length),"match "+seed,seedCards,{seed,target,targetBot});
}else if(q.get("id")&&Number.isInteger(+q.get("id"))&&+q.get("id")>0&&+q.get("id")<=1000000000){const ch=["base","arbitrum","mainnet"].includes(q.get("chain"))?q.get("chain"):"base";if(["4","6","8"].includes(q.get("diff")))$("diff").value=q.get("diff");const cards=(q.get("cards")||"").replace(/[^a-zA-Z0-9-]/g,"").slice(0,60)||("custom-"+ch+"-"+q.get("id"));startGame([[ch,+q.get("id")]],1,"live bounty",cards,{seed:cards})}

document.addEventListener("error",e=>{const t=e.target;if(!t||t.tagName!=="IMG")return;
 if(t.classList.contains("js-remove-on-error")){t.remove();return}
 if(t.classList.contains("js-gateway-img")&&t.dataset.cands){const c=t.dataset.cands.split("|"),i=c.indexOf(t.src);if(i+1<c.length)t.src=c[i+1];else{const d=document.createElement("div");d.className="meta";d.textContent="Proof image could not be loaded from any gateway.";t.replaceWith(d)}}},true);
document.querySelectorAll('[id$="Meta"],#setupMsg,#lifetime,#judgedPromptMeta,#judgedUxMeta').forEach(el=>{el.setAttribute("role","status");el.setAttribute("aria-live","polite")});
[["tribId","tribBtn"],["seqId","seqBtn"],["mangaId","mangaLoad"],["mangaAsk","mangaAskBtn"],["nftId","nftBtn"],["rpcInput","rpcSave"],["judgedInspId","judgedInspBtn"],["dareCheckId","dareCheckBtn"]].forEach(([i,b])=>{const inp=$(i),btn=$(b);if(inp&&btn)inp.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();btn.click()}})});
// Lazy-load the heavy Lab network work only when the supporting lab is
// near the viewport. This prevents NFT/Manga/sequel/board scans from
// competing with the game hero and self-rate-limiting poidh/RPCs.
(function lazyLab(){
 const support=document.querySelector(".support");
 const conn=navigator.connection;
 const saver=conn&&(conn.saveData||/2g/.test(conn.effectiveType||""));
 if(saver){
  const seq=$("seqCards");if(seq){seq.innerHTML='<p class="meta">Data saver is on, so sequel cards were not auto-loaded. Open this page without data saver to load them.</p>';seq.removeAttribute("aria-busy")}
  const pick=$("nftPick");if(pick)pick.innerHTML='<option value="">Data saver on — tap Find its claims</option>';
  const manga=$("mangaMeta");if(manga)manga.textContent="Data saver is on — tap Load defendants when ready.";
  const board=$("dareBoardMeta");if(board)board.textContent="Data saver is on — tap Refresh dare board when ready.";
  return;
 }
 let loaded=false,dareLoaded=false;
 const load=()=>{
  if(loaded)return;loaded=true;
  nftLoadFinder();
  mangaLoadDefendants();
 };
 const loadDare=()=>{
  if(dareLoaded)return;dareLoaded=true;
  loadSequelCards();
  setTimeout(()=>loadDareBoard(),1200);
 };
 if(!support||!("IntersectionObserver" in window)){setTimeout(()=>{load();loadDare()},2500);return}
 const io=new IntersectionObserver(entries=>{
  if(entries.some(e=>e.isIntersecting)){io.disconnect();load()}
 },{rootMargin:"700px 0px"});
 io.observe(support);
 const dareLab=$("dareLab");
 if(dareLab){
  const io2=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){io2.disconnect();loadDare()}
  },{rootMargin:"500px 0px"});
  io2.observe(dareLab);
 }else loadDare();
})();
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("/sw.js").catch(()=>{});
