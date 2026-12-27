const prefix='mr-'+self.registration.scope+'-',cacheName=prefix+'1.0.0';
const assets=['./','index.html','app.js','engine.js','style.css','traits.json','races.json','mark.svg','party.webp','icon192.png','icon512.png','app.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(cacheName).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)))
})
