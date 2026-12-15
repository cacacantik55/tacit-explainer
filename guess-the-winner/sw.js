const CACHE="guess-the-winner-v10";
const SHELL=["/","/index.html","/og.png","/icon-192.png","/icon-512.png","/manifest.webmanifest","/app.js","/lab.js"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const url=new URL(e.request.url);
  if(e.request.method!=="GET"||url.origin!==self.location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok&&SHELL.includes(url.pathname)){const copy=r.clone();caches.open(CACHE).then(c=>c.put(url.pathname,copy));}
    return r;
  }).catch(()=>caches.match(url.pathname).then(hit=>hit||caches.match("/index.html"))));
});
