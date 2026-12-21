/* Build replaces __BUILD_VERSION__ with a hash of the generated site.
   Cache keys include the scope, so other Pages projects on the origin are untouched. */
const VERSION='__BUILD_VERSION__';
const PREFIX='route-explorer:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const root=new URL(self.registration.scope);
const shell=['./','./index.html','./app.js','./map.js','./preferences.js','./filters.js',
 './navigation.js','./progress.js','./pwa.js','./catalogue.js','./style.css','./inter.woff2',
 './mark.svg','./manifest.webmanifest','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./credits.txt'];
const shellURLs=new Set(shell.map(path=>new URL(path,root).href));
self.addEventListener('install',event=>{
 // Do not skip waiting: existing app windows keep their matching cached version.
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(shell.map(path=>
  new Request(new URL(path,root),{cache:'reload'})
 ))));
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
