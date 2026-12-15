const CACHE="guess-the-winner-v20";
const SHELL=["/","/og.png","/icon-180.png","/icon-192.png","/icon-512.png","/manifest.webmanifest","/app.js","/lab.js","/enhance.js","/judged.js"];
const CORE=["/","/app.js","/lab.js","/enhance.js","/judged.js","/manifest.webmanifest"];
self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(async c=>{
    await Promise.all(CORE.map(u=>c.add(u)));
    await Promise.allSettled(SHELL.filter(u=>!CORE.includes(u)).map(u=>c.add(u)));
  }).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(k=>k.startsWith("guess-the-winner-")&&k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=="GET"||url.origin!==self.location.origin)return;
  const isNavigate=e.request.mode==="navigate";
  const isShellPath=SHELL.includes(url.pathname);
  if(!isNavigate&&!isShellPath)return;
  const cacheKey=isNavigate?"/":url.pathname+url.search;
  e.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const hit=await cache.match(cacheKey)||(isNavigate?await cache.match("/"):null);
    const network=fetch(e.request).then(async r=>{
      if(r.ok&&(isNavigate?(url.pathname==="/"||url.pathname==="/index.html"):isShellPath)){
        try{await cache.put(cacheKey,r.clone())}catch(err){}
      }
      return r;
    });
    if(!hit)return network;
    let timer;
    const timeout=new Promise((_,rej)=>{timer=setTimeout(()=>rej(new Error("network timeout")),8000)});
    try{return await Promise.race([network,timeout])}
    catch(err){return hit}
    finally{clearTimeout(timer)}
  })());
});
