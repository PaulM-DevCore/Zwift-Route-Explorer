import fs from 'node:fs';
import assert from 'node:assert/strict';
import {routes as upstream, worlds as upstreamWorlds} from 'zwift-data';
import {routes as streams} from 'zwift-data/streams';
import {routes,worlds,catalogueVersion} from './dist/catalogue.js';
import {releases,validReleaseHistory} from './dist/releases.js';

const read=f=>fs.readFileSync('dist/'+f,'utf8');
const source = new Map(upstream.map(r => [r.slug,r]));
assert.equal(catalogueVersion,JSON.parse(fs.readFileSync('node_modules/zwift-data/package.json','utf8')).version);
assert.equal(routes.length, upstream.length, 'Every upstream route must be included');
assert.equal(Object.keys(worlds).length, upstreamWorlds.length);
assert.equal(new Set(routes.map(r=>r.k)).size,routes.length);
assert.equal(routes.filter(r=>!r.run).length,upstream.filter(r=>r.sports.includes('cycling')).length);
assert.equal(routes.filter(r=>!!r.thumb).length,upstream.filter(r=>streams[r.slug]).length);
// Regression floors: intentional removals in a future data release need review.
assert(routes.length>=380,'Catalogue coverage fell below the reviewed snapshot');
assert(routes.filter(r=>!r.run).length>=317,'Cycling route coverage fell');
assert(routes.filter(r=>!!r.thumb).length>=365,'Track coverage fell');
for(const w of upstreamWorlds){
 assert.equal(worlds[w.slug],w.name);
 const world=JSON.parse(read('data/world-'+w.slug+'.json'));
 assert(world.roadPath.length>0 && world.terrain.length>0 && world.span>0,w.slug);
}
for(const r of routes){
 assert(worlds[r.w] && r.d>0 && [r.d,r.e,r.l,r.g].every(Number.isFinite),r.k);
 assert(/^[a-z0-9-]+$/.test(r.k),r.k);
 assert(source.has(r.k),r.k);
 const original=source.get(r.k);
 assert.equal(r.d,original.distance,r.k);
 assert.equal(r.e,original.elevation,r.k);
 assert.equal(r.w,original.world,r.k);
 assert.equal(r.loop,original.lap,r.k);
 assert.equal(Boolean(r.thumb),Boolean(streams[r.k]),r.k);
 if(r.guide)assert.equal(new URL(r.guide).protocol,'https:');
 if(!r.run&&r.thumb){
  assert(Array.isArray(r.grades)&&r.grades.length>0,r.k+' grade profile');
  assert(r.grades.every(([g,m])=>Number.isFinite(g)&&Number.isFinite(m)&&m>0),r.k);
  assert(Math.abs(r.grades.reduce((sum,[,m])=>sum+m,0)-r.d*1000)<2,r.k+' grade distance');
 }
 if(!r.thumb)continue;
 const p=JSON.parse(read('data/'+r.k+'.json'));
 assert(p.length>=2 && p[0][2]===0 && Math.abs(p.at(-1)[2]-r.d*1000)<1,r.k);
 assert(p.every((q,i)=>q.length===4 && q.every(Number.isFinite) && (!i||q[2]>=p[i-1][2])),r.k);
}
console.log('All catalogue, world, distance and track checks passed.');
console.log(`zwift-data ${catalogueVersion}: ${routes.length} routes, ${routes.filter(r=>!r.run).length} cycling, ${routes.filter(r=>r.thumb).length} maps.`);

// Verify installable app metadata and the versioned service-worker output.
const manifest=JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.id,'./');
assert.equal(manifest.start_url,'./');
assert.equal(manifest.scope,'./');
assert.equal(manifest.display,'standalone');
assert.equal(manifest.name,'Route Explorer for Zwift');
assert.equal(manifest.short_name,'Route Explorer');
assert(read('index.html').includes('<meta name="apple-mobile-web-app-title" content="Route Explorer">'));
for(const [file,width] of [['icon-192.png',192],['icon-512.png',512],['icon-maskable-512.png',512],['apple-touch-icon.png',180]]){
 const png=fs.readFileSync('dist/'+file);
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a',file);
 assert.equal(png.readUInt32BE(16),width,file);
 assert.equal(png.readUInt32BE(20),width,file);
}
assert(manifest.icons.every(icon=>fs.existsSync('dist/'+icon.src)));
const sw=read('sw.js');
assert(/const VERSION='[a-f0-9]{20}'/.test(sw));
assert(validReleaseHistory(releases));
assert.deepEqual(JSON.parse(read('release-notes.json')),releases);
for(const file of ['index.html','app.js','estimate.js','progress.js','pwa.js','releases.js','release-notes.json','catalogue.js','style.css','mark.svg','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png']){
 assert(sw.includes("'./"+file+"'")&&fs.existsSync('dist/'+file),file);
}
console.log('Installable app manifest, icons and worker checks passed.');
