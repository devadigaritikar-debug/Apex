const cache='civic-v1'
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['/','/mark.svg']))))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||e.request.method!=='GET'||u.pathname.startsWith('/api/'))return
 if(e.request.mode==='navigate')e.respondWith(fetch(e.request).catch(()=>caches.match('/')))
 else if(u.pathname.startsWith('/_next/static/'))e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(res=>{if(res.ok){const copy=res.clone();caches.open(cache).then(c=>c.put(e.request,copy))}return res})))
})