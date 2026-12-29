// Prima la rete (così gli aggiornamenti arrivano da soli), poi la copia salvata quando sei offline.
const CACHE='lime',SHELL=['./','manifest.webmanifest','icon-192.png','icon-512.png'];
const FONTS=['https://fonts.googleapis.com','https://fonts.gstatic.com'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
if(r.method!=='GET'||u.pathname.endsWith('version.json')||(u.origin!==location.origin&&!FONTS.includes(u.origin)))return;
e.respondWith((async()=>{const c=await caches.open(CACHE);
try{const res=await fetch(r,u.origin===location.origin?{cache:'no-cache'}:{});if(res.ok||res.type==='opaque')c.put(r,res.clone());return res}
catch(x){const hit=await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'&&await c.match('./'));if(hit)return hit;throw x}})())});
