const CACHE="guess-the-winner-v16";
const SHELL=["/","/og.png","/icon-180.png","/icon-192.png","/icon-512.png","/manifest.webmanifest","/app.js","/lab.js","/enhance.js","/judged.js"];
self.addEventListener("install",e=>{
  e.waitUntil(caches.open(CACHE).then(async c=>{
    // Cache each shell file independently: one missing asset must not
    // make the whole service worker install fail.
    await Promise.allSettled(SHELL.map(u=>c.add(u)));
  }).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=="GET"||url.origin!==self.location.origin)return;
  const isNavigate=e.request.mode==="navigate";
  const cacheKey=isNavigate?"/":url.pathname;
  const network=fetch(e.request).then(r=>{
    if(r.ok&&(isNavigate||SHELL.includes(url.pathname))){
      const copy=r.clone();
      e.waitUntil(caches.open(CACHE).then(c=>c.put(cacheKey,copy)));
    }
    return r;
  });
  const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error("network timeout")),8000));
  e.respondWith(Promise.race([network,timeout]).catch(async err=>{
    const hit=await caches.match(cacheKey);
    if(hit)return hit;
    if(isNavigate){
      const shell=await caches.match("/");
      if(shell)return shell;
    }
    // Never serve HTML for a failed script/style/image request.
    throw err;
  }));
});
