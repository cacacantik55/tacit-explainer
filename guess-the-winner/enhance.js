// Top-rival gap features, original implementations.
(function(){
const $id=id=>document.getElementById(id);
const esc=s=>escapeHtml(String(s??""));
// Manga roster, presets, story progress, requirement map, ask, verdict card.
let mangaTranscript=[];
function identicon(addr){let h=0;for(const c of String(addr||"guest"))h=(h*31+c.charCodeAt(0))>>>0;const cols=["#e9c46a","#8fe3ae","#d64545","#7cc7ff"];let cells="";for(let i=0;i<25;i++){if((h>>i)&1)cells+=`<rect x="${i%5*10}" y="${Math.floor(i/5)*10}" width="10" height="10" fill="${cols[h%4]}"/>`}return `<svg width="42" height="42" viewBox="0 0 50 50" aria-hidden="true"><rect width="50" height="50" fill="#10241a"/>${cells}</svg>`}
function renderMangaRoster(){
 const box=$id("mangaRoster");if(!box||!mangaData){if(box)box.innerHTML="";return}
 const {d}=mangaData,sel=Number($id("mangaClaim").value||0);
 const trunc=(t,n)=>{t=String(t||"").trim();if(t.length<=n)return t;const cut=t.slice(0,n);const sp=cut.lastIndexOf(" ");return (sp>20?cut.slice(0,sp):cut).replace(/[\s,;:—-]+$/,"")+"…"};
 const who=c=>{const h=c.farcasterHandle||c.twitterHandle;if(h)return h;const a=String(c.issuerAddress||"");return a.length>14?a.slice(0,6)+"…"+a.slice(-4):a};
 box.innerHTML=d.claims.map((c,i)=>`<button type="button" data-i="${i}" aria-pressed="${i===sel}" title="${esc(displayTitle(c))}">${identicon(c.issuerAddress)}<span class="r-title"><b>#${esc(c.claimId)} ${esc(trunc(displayTitle(c),80))}</b></span><span class="meta r-who">${esc(who(c))}${d.winningClaim&&d.winningClaim.claimId===c.claimId?" · 🏆 winner":" · on trial"}</span><span class="meta r-desc">${esc(trunc(cleanText(c.description),140))}${extractUrls((c.title||"")+" "+(c.description||"")).length?" · 🔗 "+extractUrls((c.title||"")+" "+(c.description||"")).length+" evidence link(s) in panel":""}</span></button>`).join("");
 box.querySelectorAll("button").forEach(b=>b.onclick=()=>{const i=b.dataset.i;$id("mangaClaim").value=i;renderMangaRoster();document.querySelector(`#mangaRoster button[data-i="${i}"]`)?.focus();$id("mangaTry").click()});
}
const oldMangaLoad=mangaLoadDefendants;
mangaLoadDefendants=async function(){const r=await oldMangaLoad();renderMangaRoster();return r};
$id("mangaLoad").onclick=mangaLoadDefendants;
$id("mangaClaim").addEventListener("change",renderMangaRoster);
document.querySelectorAll(".mangaPreset").forEach(b=>b.onclick=()=>{$id("mangaChain").value="base";$id("mangaId").value=b.dataset.preset;mangaInvalidate();mangaLoadDefendants()});
function requirementRows(){
 if(!mangaData)return[];
 const desc=String(mangaData.d.description||"");
 const sec=(desc.match(/requirements?[:\n]([\s\S]*?)(?:\n\s*(?:judging|deadline|prize)\b|$)/i)||[])[1]||desc;
 return sec.split(/\n|•|;/).map(x=>plainText(x).replace(/^[#>*\-\s]+/,"").trim()).filter(x=>x.length>8).slice(0,10);
}
const mangaObserver=new MutationObserver(()=>{
 const out=$id("mangaOut");if(!out)return;
 if(!out.children.length){delete out.dataset.enhanced;return}
 if(out.dataset.enhanced)return;out.dataset.enhanced="1";
 const req=requirementRows();
 const story=document.createElement("div");
 story.innerHTML=`<div class="storybar" aria-label="Courtroom story progress"><i class="on"></i><i class="on"></i><i class="on"></i><i class="on"></i></div><p class="meta"><b>Courtroom story:</b> roster → unseal → TV evidence → ruling. Requirement map from the official brief:</p>${req.length?`<ul class="meta">${req.map(r=>`<li>${esc(r.slice(0,180))} — <b>${/github|repo/i.test(r)?"mapped to evidence panel":/og|image|photo|video/i.test(r)?"mapped to proof media":/chatevm|poidh|credit|link|website|app/i.test(r)?"mapped to links/credits":"manual/subjective, not auto-scored"}</b></li>`).join("")}</ul>`:'<p class="meta">No explicit requirement list parsed; evidence panel remains the audit.</p>'}`;
 out.prepend(story);
});
mangaObserver.observe($id("mangaOut"),{childList:true});
$id("mangaAskBtn").onclick=async()=>{
 const q=$id("mangaAsk").value.trim()||"what is missing";$id("mangaAskBtn").disabled=true;
 try{const v=await askModel(q,"guess-the-winner-court-ask:"+Date.now());mangaTranscript.push({q,prompt:v.prompt,reply:v.reply,block:v.block,seed:v.seed});mangaTranscript=mangaTranscript.slice(-20);
  $id("mangaTranscript").innerHTML=mangaTranscript.map(x=>`<div class="verdict">You: ${esc(x.q)}\nCourt read: “${esc(x.prompt)}”\nChatEVM: “${esc(x.reply)}” · L1 block ${esc(x.block)} · seed 0x${esc(String(x.seed).slice(0,12))}…</div>`).join("");
 }catch(e){$id("mangaTranscript").innerHTML=`<div class="verdict">⚠️ ${esc(e.message)}</div>`}
 $id("mangaAskBtn").disabled=false;
};
$id("mangaPrintBtn").onclick=()=>{document.body.classList.add("printing-manga");window.print();setTimeout(()=>document.body.classList.remove("printing-manga"),500)};window.addEventListener("afterprint",()=>document.body.classList.remove("printing-manga"));
$id("mangaCardBtn").onclick=()=>{
 const c=mangaData?.d.claims[Number($id("mangaClaim").value||0)];
 const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=630;const x=canvas.getContext("2d");
 x.fillStyle="#07120d";x.fillRect(0,0,1200,630);x.fillStyle="#e9c46a";x.font="bold 48px system-ui";x.fillText("MANGA COURT VERDICT",70,100);
 x.fillStyle="#fff8e7";x.font="bold 54px system-ui";{let _t=cleanText(c?.title||"Claim on trial");while(_t.length>10&&x.measureText(_t).width>1060)_t=_t.slice(0,-2);x.fillText(_t,70,210)}
 x.font="34px system-ui";x.fillStyle="#c3d4bf";x.fillText(`poidh ${mangaData?.chain||"base"} #${mangaData?.id||1601} · claim #${c?.claimId||"—"}`,70,300);
 x.fillText("Evidence fetched live · ChatEVM testimony on L1",70,380);x.fillText("Winner selection follows the bounty type.",70,450);
 x.fillText("guess-the-winner-red.vercel.app",70,560);
 canvas.toBlob(async blob=>{const f=new File([blob],"manga-court-verdict.png",{type:"image/png"});try{if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f],title:"Manga Court verdict"});else{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=f.name;a.click()}}catch(e){}},"image/png");
};
// Deep link #court=chain/bounty/claim
async function courtFromLink(){const m=location.hash.match(/^#court=(base|arbitrum|mainnet)\/(\d+)\/(\d+)$/);if(!m)return;
 $id("mangaChain").value=m[1];$id("mangaId").value=m[2];await mangaLoadDefendants();
 const i=mangaData?.d.claims.findIndex(c=>String(c.claimId)===m[3]);if(i>=0){$id("mangaClaim").value=i;renderMangaRoster();revealEl(document.getElementById("mangaLab"));document.getElementById("mangaLab").scrollIntoView();$id("mangaMeta").textContent="Deep link loaded the defendant. Tap Unseal / try claim to verify evidence links."}
}
courtFromLink();window.addEventListener("hashchange",courtFromLink);
// Dare board filter
window.applyDareBoardFilter=()=>{
 const filter=$id("dareBoardFilter");if(!filter)return;
 const cards=[...document.querySelectorAll(".dare-board-card")];
 cards.forEach(c=>{c.hidden=filter.value==="genuine"&&c.dataset.genuine!=="1"});
 if(filter.value==="open")cards.sort((a,b)=>(a.dataset.state==="open"?0:1)-(b.dataset.state==="open"?0:1)).forEach(c=>c.parentNode.appendChild(c));
};
$id("dareBoardFilter")?.addEventListener("change",window.applyDareBoardFilter);
// Forge multi-chain + replay seed. Existing dry-run remains the safety gate.
let returnedForgeSeed="";
function forgeChain(){return $id("forgeLabChain")?.value||"base"}
async function forgeReplay(seed){
 const prompt=$id("forgeLabPrompt").value.trim()||"dragon photo";
 const a=await replayFrontDoor(prompt,seed);returnedForgeSeed=a.seed;$id("forgeUseSeed").hidden=false;
 $id("forgeLabReply").textContent=`Replay: “${a.reply}” · seed ${a.seed}`;
 if(!$id("forgeLabTitle").value)$id("forgeLabTitle").value=`Forged by ChatEVM: “${a.reply.slice(0,60)}” — photo proof`;
 if(!$id("forgeLabDesc").value)$id("forgeLabDesc").value=`ChatEVM said: "${a.reply}". Stage an original photo inspired by that line.`;
 updateForgePreview();
}
$id("forgeReplay").onclick=async()=>{const seed=$id("forgeSeed").value.trim();if(!/^0x[0-9a-f]{64}$/i.test(seed)){$id("forgeLabReply").textContent="⚠️ Enter a 32-byte replay seed.";return}try{await forgeReplay(seed)}catch(e){$id("forgeLabReply").textContent="⚠️ "+e.message}};
$id("forgeUseSeed").onclick=()=>{$id("forgeSeed").value=returnedForgeSeed;$id("forgeLabReply").textContent="Returned seed saved in the replay field."};
$id("forgeLabChain")?.addEventListener("change",updateForgePreview);
// NFT custom lens + media note, appended after standard critic.
const customBtn=document.createElement("button");customBtn.type="button";customBtn.className="ghost";customBtn.textContent="Run custom lens";
$id("nftPrompt").parentNode.appendChild(customBtn);
customBtn.onclick=async()=>{
 const prompt=$id("nftPrompt").value.trim();if(!prompt){$id("nftMeta").textContent="Type a custom lens prompt first.";return}
 customBtn.disabled=true;
 try{const seed=/^0x[0-9a-f]{64}$/i.test($id("nftSeed").value.trim())?$id("nftSeed").value.trim().slice(2):await sha256hex("guess-custom-lens:"+prompt+":"+$id("nftId").value);
  const distilled=distillPrompt(prompt);if(!distilled)throw new Error("Custom lens needs at least one short English word.");const v=await chatCall(seed,distilled);
  $id("nftOut").insertAdjacentHTML("beforeend",`<div class="lens"><div class="who">🧪 Custom lens</div><div class="say">“${esc(v.reply)}”</div><div class="meta">asked “${esc(v.prompt)}” · L1 block ${esc(v.block)} · seed 0x${esc(v.seed.slice(0,12))}… · receipt ${esc(v.receipt)}</div></div>`);
 }catch(e){$id("nftMeta").textContent="⚠️ "+e.message}
 customBtn.disabled=false;
};
// Séance total minted + specific lookup.
const seanceBox=document.createElement("div");seanceBox.className="row";seanceBox.style.marginTop="10px";
seanceBox.innerHTML='<input id="seanceId" type="number" min="0" placeholder="exchange ID" aria-label="ChatEVM exchange ID" style="width:150px"><button type="button" class="ghost" id="seanceLookup">Read exchange</button><span class="meta" id="seanceTotal"></span>';
$id("seance").parentNode.appendChild(seanceBox);
async function readExchange(id){
 const data="0x53556559"+BigInt(id).toString(16).padStart(64,"0");
 const out=await rpcCall(MINTER,data),hex=String(out.result||"").slice(2);
 const off=n=>parseInt(hex.slice(n*64,(n+1)*64),16)*2;
 const strAt=o=>{const len=parseInt(hex.slice(o,o+64),16);return Number.isFinite(len)&&o+64+len*2<=hex.length?hexToText(hex.slice(o+64,o+64+len*2)):""};
 return{read:strAt(off(0)),reply:strAt(off(1)),rpc:out.rpc};
}
$id("seanceLookup").onclick=async()=>{const id=Number($id("seanceId").value);if(!Number.isInteger(id)||id<0||id>1000000){$id("seanceMeta").textContent="Enter an exchange ID from 0 to 1,000,000.";return}
 const btn=$id("seanceLookup");btn.disabled=true;
 try{const x=await readExchange(id);$id("seanceOut").hidden=false;$id("seanceOut").textContent=`🕯️ ChatEVM #${id}\nHuman: “${x.read}”\nChatEVM: “${x.reply}”`;$id("seanceMeta").textContent="via "+redactRpc(x.rpc)}catch(e){$id("seanceMeta").textContent="⚠️ "+e.message}
 btn.disabled=false};
(async()=>{try{const out=await rpcCall(MINTER,"0x18160ddd");$id("seanceTotal").textContent="total minted live: "+Number(BigInt(out.result)).toLocaleString()}catch(e){}})();
})();
