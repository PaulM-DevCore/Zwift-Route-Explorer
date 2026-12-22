import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {routes,worlds,segments} from 'zwift-data';
import {routes as tracks, segments as hills} from 'zwift-data/streams';
import {contours} from 'd3-contour';
import {buildGradeProfile} from './src/estimate.js';
import {releases,validReleaseHistory} from './src/releases.js';

// Rebuild from a clean output directory so removed routes never linger.
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist/data',{recursive:true});
fs.cpSync('src','dist',{recursive:true});
const save=(f,d)=>fs.writeFileSync('dist/'+f,typeof d==='string'?d:JSON.stringify(d));
if(!validReleaseHistory(releases))throw Error('Invalid release history');
save('release-notes.json',releases);
fs.copyFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','dist/inter.woff2');
save('credits.txt',['zwift-data','lucide-static','@fontsource-variable/inter','d3-contour','d3-array','internmap'].map(name=>name+'\n'+fs.readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n\n'));
const icons={};
for(const k of 'bike bookmark check circle circle-check search globe chevron-down sliders-horizontal arrow-up-down mountain route timer flag maximize minimize plus minus locate layers external-link x arrow-left info map map-pin footprints compass zap chart-column'.split(' ')){
 icons[k]=fs.readFileSync('node_modules/lucide-static/icons/'+k+'.svg','utf8').split(/<svg[^>]*>/)[1].split('</svg>')[0].trim();
}
const cat=[],ww={};
function bounds(points){
 let x=Infinity,y=x,u=-x,v=u;
 for(const [a,b] of points){x=Math.min(a,x);y=Math.min(b,y);u=Math.max(a,u);v=Math.max(b,v)}
 return [x,y,u-x,v-y]
}
function proj(p,ref){return [Math.round((p[1]-ref[1])*111200*Math.cos(ref[0]*Math.PI/180)),Math.round((ref[0]-p[0])*111200)]}
function simplify(points,tol){
 const use=new Set([0,points.length-1]),stack=[[0,points.length-1]];
 while(stack.length){
  let [a,b]=stack.pop(),[x,y]=points[a],dx=points[b][0]-x,dy=points[b][1]-y,len=dx*dx+dy*dy||1,best=tol*tol,k;
  for(let i=a+1;i<b;i++){
   const sx=points[i][0]-x,sy=points[i][1]-y,t=Math.max(0,Math.min(1,(sx*dx+sy*dy)/len));
   let d=(sx-dx*t)**2+(sy-dy*t)**2;if(d>best){best=d;k=i}
  }
  if(k!==undefined){use.add(k);stack.push([a,k],[k,b])}
 }
 return points.filter((_,i)=>use.has(i))
}
function blur(src,n,rad,passes){
 let u=src.slice(),v=new Float64Array(n*n);
 for(let k=0;k<passes*2;k++){
  for(let y=0;y<n;y++){
   let t=0;for(let x=-rad;x<n;x++){
    if(x+rad<n)t+=u[y*n+x+rad];
    if(x-rad-1>=0)t-=u[y*n+x-rad-1];
    if(x>=0)v[x*n+y]=t/(2*rad+1)
   }
  }
  [u,v]=[v,u]
 }
 return u
}
// Illustrative terrain. Only track samples are used for the elevation profile.
function relief(pts,seed){
 const [a,b,c,d]=bounds(pts),span=Math.max(c,d,1)*1.7,left=a+c/2-span/2,top=b+d/2-span/2;
 const n=360,scale=span/n;
 let height=new Float64Array(n*n),cnt=new Float64Array(n*n);
 for(const [x,y,z] of pts){
   let i=Math.floor((x-left)/scale)+n*Math.floor((y-top)/scale);
   height[i]+=z; cnt[i]++;
 }
 for(let i=0;i<n*n;i++){if(cnt[i])height[i]/=cnt[i];cnt[i]=+!!cnt[i]}
 const near=blur(height,n,5,4),nn=blur(cnt,n,5,4),far=blur(height,n,20,4),fn=blur(cnt,n,20,4);
 const noise=r=>blur(Float64Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5),n,r,3).map(v=>v*r*11);
 const large=noise(18),small=noise(6),tiny=noise(2);
 const field=near.map((h,i)=>Math.log(1+Math.max(0,(h+far[i]*.06)/(nn[i]+fn[i]*.06+.00015)/22))*14+large[i]*4.4+small[i]*1.25+tiny[i]*.36+Math.min(1,nn[i]*7+fn[i]*5)*6-4);
 const terrain=contours().size([n,n]).thresholds(Array.from({length:37},(_,i)=>i*2.6-10.4))(blur(field,n,1,1)).filter(f=>f.coordinates.length).map(f=>[Math.round((f.value+10.4)/2.6),f.coordinates.flat().map(poly=>simplify(poly,.19)).filter(poly=>poly.length>3).map(poly=>'M'+poly.map(([x,y])=>Math.round(x*10)+' '+Math.round(y*10)).join('L')+'Z').join('')]);
 return {terrain,left,top,span,grid:n*10}
}
for(const world of worlds){
 const w=world.slug, group=routes.filter(r=>r.world===w);
 let ref=tracks[group.find(r=>tracks[r.slug]).slug].latlng[0],roads=[],labels=[],pts=[];
 for(const r of group){
  const s=tracks[r.slug],run=!r.sports.includes('cycling');
  const lead=r.eventOnly?r.leadInDistance:r.leadInDistanceFreeRide??r.leadInDistance;
  const gain=r.eventOnly?r.leadInElevation:r.leadInElevationFreeRide??r.leadInElevation;
  let obj={k:r.slug,n:r.name,w,d:r.distance,e:r.elevation,l:lead,g:gain,event:r.eventOnly,loop:r.lap,run,xp:r.experience,guide:r.zwiftInsiderUrl||r.whatsOnZwiftUrl,seg:r.segmentsOnRoute.map(m=>{let t=segments.find(s=>s.slug===m.segment);return [t?.name||m.segment,m.from,m.to,t?.type]}),thumb:''};
  if(s){
   let dl=s.distance.at(-1),offset=0;
   // Trim an identifiable approach, then normalise the sampled horizontal axis to the catalogue distance.
   if(dl-r.distance*1000>120 && r.leadInDistance>0 && Math.abs(dl-(r.distance+r.leadInDistance)*1000)<Math.max(r.leadInDistance*100,45))offset=dl-r.distance*1000;
   const start=s.distance.findIndex(v=>v>=offset);
   const p=[];let prev=-Infinity;
   for(let i=start;i<s.distance.length;i++){
    if(s.distance[i]-prev<Math.max(4,(dl-offset)/1950)&&i!==s.distance.length-1)continue;
    prev=s.distance[i];const [x,y]=proj(s.latlng[i],ref);const z=Math.round(s.altitude[i]*10)/10;
    p.push([x,y,Math.round((prev-s.distance[start])/(dl-s.distance[start])*r.distance*1000),z]);pts.push([x,y,z])
   }
   const [a,b,c,d]=bounds(p),sc=52/Math.max(c,d,1),r2=x=>Math.round(x*100)/100;
   obj.thumb='M'+simplify(p,0.65/sc).map(([x,y])=>r2((x-a-c/2)*sc+30)+' '+r2((y-b-d/2)*sc+30)).join('L');
   if(!run)obj.grades=buildGradeProfile(p);
   save('data/'+r.slug+'.json',p);
   roads.push(simplify(p,3).map(([x,y])=>[x,y]));
  }
  cat.push(obj)
 }
 for(const s of segments.filter(s=>s.world===w&&hills[s.slug]&&!/rev\.|reverse/i.test(s.name))){
  labels.push([s.name,...proj(hills[s.slug].latlng.at(-1),ref)])
 }
 let seen=new Set(),roadPath='';
 for(const road of roads.sort((a,b)=>b.length-a.length)){
   let prev=null,drawing=false;
   for(const [x,y] of road){
    let key=Math.round(x/16)+'_'+Math.round(y/16),seenBefore=seen.has(key);
    if(prev&&(!seenBefore||!prev[2])){roadPath+=(!drawing?'M'+prev[0]+' '+prev[1]:'')+'L'+x+' '+y;drawing=true}else drawing=false;
    seen.add(key);prev=[x,y,seenBefore]
   }
 }
 save('data/world-'+w+'.json',{labels,roadPath,...relief(pts,1287+w.length)});
 ww[w]=world.name
}
const catalogueVersion=JSON.parse(fs.readFileSync('node_modules/zwift-data/package.json','utf8')).version;
save('catalogue.js','export const {icons,worlds,routes,catalogueVersion}='+JSON.stringify({icons,worlds:ww,routes:cat,catalogueVersion})+';');
console.log(cat.length,'routes',cat.filter(r=>r.thumb).length,'maps',cat.filter(r=>!r.run).length,'cycling routes');


// A deterministic fingerprint makes a new service worker on every site/data change.
const hash=createHash('sha256');
function fingerprint(dir){
 for(const item of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
  const full=path.join(dir,item.name);
  if(item.isDirectory())fingerprint(full);
  else{hash.update(full);hash.update(fs.readFileSync(full))}
 }
}
fingerprint('dist');
const version=hash.digest('hex').slice(0,20);
save('sw.js',fs.readFileSync('dist/sw.js','utf8').replaceAll('__BUILD_VERSION__',version));
