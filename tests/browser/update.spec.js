import {test, expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';

// Use an isolated origin and deterministic revision changes instead of editing
// dist while the ordinary (parallel) browser tests are using it.
test.beforeEach(async({context})=>{
 await context.route('https://static.cloudflareinsights.com/beacon.min.js',route=>route.fulfill({status:200,contentType:'text/javascript',body:''}));
});

const root=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain'};

const legacyWorker=`const root=new URL(self.registration.scope);
const cacheName='route-explorer:'+self.registration.scope+':legacy-test';
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(['./','./index.html','./pwa.js']))));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(url.origin===root.origin&&url.pathname.startsWith(root.pathname)){
  event.respondWith(caches.open(cacheName).then(async c=>await c.match(event.request.mode==='navigate'?new URL('index.html',root):event.request)||fetch(event.request)));
 }
});`;
const legacyPwa=`export const isInstalled=()=>false;
export function setupWebApp(onState){
 navigator.serviceWorker.register('./sw.js').then(()=>onState('ready')).catch(()=>onState('unavailable'));
}`;

async function fixture(legacy=false){
 let revision=1,old=legacy;
 const worker=await readFile(resolve(root,'sw.js'),'utf8');
 const latest=await readFile(resolve(root,'releases.js'),'utf8');
 const history=JSON.parse(await readFile(resolve(root,'release-notes.json'),'utf8'));
 const nextRelease={version:'99.0.0',date:'2026-12-22',changes:[{icon:'zap',title:'Test release changes',description:'New release notes served by the waiting worker.'}]};
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   const prefix='/explorer/';
   if(!url.pathname.startsWith(prefix)){res.writeHead(404).end();return}
   const file=url.pathname.slice(prefix.length)||'index.html',path=resolve(root,file);
   if(!path.startsWith(root+sep)){res.writeHead(404).end();return}
   let body;
   if(file==='sw.js'){
    body=old?legacyWorker:worker.replace(/const VERSION='[^']+';/,`const VERSION='update-test-${revision}';`);
   }else if(file==='pwa.js'&&old)body=legacyPwa;
   else if(file==='release-notes.json')body=JSON.stringify(revision===1?history:[nextRelease,...history]);
   else if(file==='releases.js'&&revision!==1)body=latest.replace('export const releases = [','export const releases = ['+JSON.stringify(nextRelease)+',');
   else if(file==='index.html')body=(await readFile(path,'utf8')).replace('<body>',`<body data-test-release="${revision}">`);
   else body=await readFile(path);
   res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'}).end(body);
  }catch{res.writeHead(404).end()}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 return {
  url:`http://127.0.0.1:${server.address().port}/explorer/`,
  publish(){revision++;old=false},
  close:()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
 };
}
async function controlled(page){
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:25_000}).toBe(true);
}

test('an offered release updates both open tabs and preserves completion progress',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium','Real service-worker lifecycle is verified in Chromium; the standard mobile suite checks the settings UI.');
 test.setTimeout(90_000);
 const site=await fixture();
 const another=await context.newPage();
 try{
  await page.clock.install();
  await page.goto(site.url);
  await controlled(page);
  const complete=page.locator('#row-watopias-waistband [data-done]');
  await complete.click();
  await expect(complete).toHaveAttribute('aria-pressed','true');
  await another.goto(site.url);
  await controlled(another);
  await expect(another.locator('body')).toHaveAttribute('data-test-release','1');
  site.publish();
  await page.locator('#about').click();
  await page.getByRole('button',{name:'Check for updates',exact:true}).click();
  await expect(page.locator('#settingsUpdate')).toBeVisible({timeout:30_000});
  await expect(page.locator('#settingsUpdateTitle')).toHaveText('Version 99.0.0 available',{timeout:15_000});
  await page.locator('#settingsReleaseNotes').click();
  await expect(page.getByRole('tab',{name:'What’s New'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByText('Test release changes',{exact:true})).toBeVisible();
  await expect(page.locator('#notesUpdate')).toBeVisible();
  // The old shell is retained until the rider chooses to activate the update.
  await expect(page.locator('body')).toHaveAttribute('data-test-release','1');
  await page.locator('#dismiss').click();
  await expect(page.locator('#updateBanner')).toBeVisible();
  await page.locator('#previewUpdate').click();
  await expect(page.getByRole('tab',{name:'What’s New'})).toHaveAttribute('aria-selected','true');
  await expect(page.getByText('Test release changes',{exact:true})).toBeVisible();
  await page.locator('#dismiss').click();
  // Snooze persists through reload; manual Settings updates remain available.
  await page.locator('#remindUpdate').click();
  await expect(page.locator('#updateBanner')).toBeHidden();
  await page.reload();
  await expect(page.locator('#updateBanner')).toBeHidden();
  await page.locator('#about').click();
  await expect(page.locator('#settingsUpdate')).toBeVisible({timeout:30_000});
  await expect(page.locator('#settingsUpdateTitle')).toHaveText('Version 99.0.0 available',{timeout:15_000});
  await page.locator('#dismiss').click();
  await page.clock.fastForward(23*60*60*1000);
  await expect(page.locator('#updateBanner')).toBeHidden();
  await page.clock.fastForward(60*60*1000+1000);
  await expect(page.locator('#updateBanner')).toBeVisible({timeout:30_000});
  await page.setViewportSize({width:320,height:700});
  for(const id of ['previewUpdate','remindUpdate','applyUpdate'])await expect(page.locator('#'+id)).toBeInViewport();
  await page.locator('#applyUpdate').click();
  await page.setViewportSize({width:1280,height:720});
  await expect(page.locator('body')).toHaveAttribute('data-test-release','2',{timeout:30_000});
  await expect(another.locator('body')).toHaveAttribute('data-test-release','2',{timeout:30_000});
  await expect(complete).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#updateBanner')).toBeHidden();
  await page.locator('#about').click();
  await expect(page.locator('#installedVersion')).toHaveText('99.0.0');
  await page.locator('#notesTab').click();
  await expect(page.getByText('Test release changes',{exact:true})).toBeVisible();
  await expect(page.locator('#notesUpdate')).toBeHidden();
  await page.locator('#dismiss').click();
  await page.getByRole('button',{name:'Progress',exact:true}).click();
  await expect(page.locator('#progressDone')).toHaveText('1');
 }finally{await another.close();await page.close();await site.close()}
});

test('legacy waiting-cache users can migrate without closing the app',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Migration is verified with a real service worker in Chromium.');
 test.setTimeout(90_000);
 const site=await fixture(true);
 try{
  await page.goto(site.url);
  await controlled(page);
  const complete=page.locator('#row-watopias-waistband [data-done]');
  await complete.click();
  await expect(complete).toHaveAttribute('aria-pressed','true');
  site.publish();
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update()});
  // The migration worker activates even while the old page is still open.
  await expect.poll(()=>page.evaluate(async()=>{
   const keys=await caches.keys();
   return Boolean(navigator.serviceWorker.controller)&&keys.some(k=>k.endsWith(':update-test-2'))&&!keys.some(k=>k.endsWith(':legacy-test'));
  }),{timeout:30_000}).toBe(true);
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-test-release','2');
  await expect(complete).toHaveAttribute('aria-pressed','true');
 }finally{await page.close();await site.close()}
});
