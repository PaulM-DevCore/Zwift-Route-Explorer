/* Build replaces __BUILD_VERSION__ with a hash of the generated site.
   Cache keys include the scope, so other Pages projects on the origin are untouched. */
const VERSION='__BUILD_VERSION__';
const PREFIX='route-explorer:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const ACTIVATE='EXPLORER_UPDATE_ACTIVATE';
const root=new URL(self.registration.scope);
const shell=['./','./index.html','./app.js','./map.js','./preferences.js','./filters.js',
 './navigation.js','./estimate.js','./progress.js','./pwa.js','./releases.js','./release-notes.json','./catalogue.js','./style.css','./inter.woff2',
 './mark.svg','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png','./credits.txt'];
const shellURLs=new Set(shell.map(path=>new URL(path,root).href));
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  // Precache the entire release before activation; a failed download leaves the
  // existing version usable. Inspect old, scoped caches for the update protocol.
  const previous=(await caches.keys()).filter(key=>key.startsWith(PREFIX)&&key!==CACHE);
  const cache=await caches.open(CACHE);
  await cache.addAll(shell.map(path=>new Request(new URL(path,root),{cache:'reload'})));
  if(self.registration.active){
   const supportsPrompt=await Promise.all(previous.map(async key=>{
    const old=await (await caches.open(key)).match(new URL('./pwa.js',root));
    return old? (await old.text()).includes(ACTIVATE):false;
   }));
   // One-time migration from releases that cannot send an activation message.
   // A normal refresh then loads the new shell, even with legacy tabs open.
   if(!supportsPrompt.some(Boolean))await self.skipWaiting();
  }
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type===ACTIVATE)event.waitUntil(self.skipWaiting());
 if(event.data?.type==='EXPLORER_RELEASE_NOTES'&&event.ports[0]){
  const port=event.ports[0];
  event.waitUntil((async()=>{
   try{
    const response=await (await caches.open(CACHE)).match(new URL('./release-notes.json',root));
    port.postMessage(response?await response.json():null);
   }catch{port.postMessage(null)}
   finally{port.close()}
  })());
 }
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
 const relative=url.pathname.slice(root.pathname.length);
 if(req.mode==='navigate'){
  // The app shell handles route hashes; do not serve it for unrelated pages.
  if(relative!==''&&relative!=='index.html')return;
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE);
   return await cache.match(new URL('./index.html',root))||fetch(req);
  })());
  return;
 }
 const isData=/^data\/[a-z0-9-]+\.json$/.test(relative)&&!url.search;
 if(!shellURLs.has(url.href)&&!isData)return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE),hit=await cache.match(req);
  if(hit)return hit;
  const response=await fetch(req);
  if(response.ok)try{await cache.put(req,response.clone())}catch{/* storage may be full */}
  return response;
 })());
});
