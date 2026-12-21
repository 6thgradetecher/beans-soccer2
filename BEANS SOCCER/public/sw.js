const CACHE='beans-r1-1'
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE)
 const res=await fetch('/',{cache:'no-store'})
 const html=await res.clone().text()
 await cache.put('/',res)
 const files=[...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map(m=>m[1])
 for(const file of files.filter(path=>path.endsWith('.css'))){
  const css=await (await fetch(file)).text()
  files.push(...[...css.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)].map(m=>m[1]))
 }
 await cache.addAll([...new Set(files)])
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname==='/ws')return
 e.respondWith((async()=>{
 const store=await caches.open(CACHE)
 const key=e.request.mode==='navigate'?'/':e.request
 if(e.request.mode!=='navigate'){const hit=await store.match(key);if(hit)return hit}
 try{const res=await fetch(e.request);if(res.ok)await store.put(key,res.clone());return res}
 catch{ return await store.match(key)||Response.error() }
 })())
})
