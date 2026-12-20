import fs from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync('dist/'+f,'utf8');
const {routes,worlds}=runInNewContext(read('catalogue.js')+'({routes,worlds})');
assert.equal(routes.length,380);
assert.equal(Object.keys(worlds).length,12);
assert.equal(new Set(routes.map(r=>r.k)).size,routes.length);
assert.equal(routes.filter(r=>!r.run).length,317);
assert.equal(routes.filter(r=>!!r.thumb).length,365);
for(const w of Object.keys(worlds)){
 const world=JSON.parse(read('data/world-'+w+'.json'));
 assert(world.roadPath.length>0 && world.terrain.length>0 && world.span>0,w);
}
for(const r of routes){
 assert(worlds[r.w] && r.d>0 && [r.d,r.e,r.l,r.g].every(Number.isFinite),r.k);
 assert(/^[a-z0-9-]+$/.test(r.k),r.k);
 if(r.guide)assert.equal(new URL(r.guide).protocol,'https:');
 if(!r.thumb)continue;
 const p=JSON.parse(read('data/'+r.k+'.json'));
 assert(p.length>=2 && p[0][2]===0 && Math.abs(p.at(-1)[2]-r.d*1000)<1,r.k);
 assert(p.every((q,i)=>q.length===4 && q.every(Number.isFinite) && (!i||q[2]>=p[i-1][2])),r.k);
}
console.log('All catalogue, world, distance and track checks passed.');

