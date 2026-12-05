const CACHE='family-food-v0.1';
const SHELL=['./','./index.html','./style.css','./manifest.json','./icon.svg','./js/app.js','./js/core.js','./js/api.js','./js/storage.js','./data/recipes.json','./recipes/dahl.cook','./recipes/poulet.cook','./recipes/porc.cook'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('family-food-')&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;e.respondWith(fetch(e.request).catch(async()=>{const cached=await caches.match(e.request);return cached||(e.request.mode==='navigate'?await caches.match('./index.html'):Response.error());}));});
