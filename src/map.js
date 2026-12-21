'use strict';
export function displayTrack(r,p,w,{$,ico,esc,modal,prefs,persist,openPanel,miles,km,metres,ht,gain,len,dist}){
 const map=$('map'),profile=$('profile');
 const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]),zs=p.map(q=>q[3]),minX=Math.min(...xs),dx=Math.max(...xs)-minX,minY=Math.min(...ys),dy=Math.max(...ys)-minY,low=Math.min(...zs),high=Math.max(...zs),total=p.at(-1)[2];
 const btn=(id,i,name)=>`<button id="${id}" title="${name}" aria-label="${name}">${ico(i)}</button>`;
 map.innerHTML=`<canvas tabindex="0" aria-label="Map of ${esc(r.n)}. Use plus, minus or arrow keys to explore." id="track"></canvas>
 <button id="layers" aria-label="Map layers">${ico('layers')}Map${ico('chevron-down')}</button>
 ${btn('expand','maximize','Expand map')}<div id="zoom">${btn('zoomIn','plus','Zoom in')}${btn('zoomOut','minus','Zoom out')}${btn('fit','locate','Fit route')}</div><div id="scale"></div><span class="mapTerrain" id="terrainNote">Illustrative terrain</span>`;
 profile.innerHTML=`<div class="plotHead"><h2>Elevation profile</h2><div class="graphNumbers"><span>Low <b>${gain(low)}</b></span><span>High <b>${gain(high)}</b></span></div></div><div class="graph"><canvas tabindex="0" role="slider" aria-label="Position on route" aria-valuemin="0" aria-valuemax="${total}" id="plot"></canvas><div id="tip" hidden></div></div>`;
 const track=$('track'),plot=$('plot'),tip=$('tip'),path=new Path2D('M'+p.map(q=>q.slice(0,2).join(' ')).join('L'));
 if(!w.paths){w.paths=w.terrain.map(([v,d])=>[v,new Path2D(d)]);w.roads=new Path2D(w.roadPath)}
 let z=1,tx=0,ty=0,scale=1,idx=null,ow=0,oh=0,lastDraw=0,profileBounds=null;
 const layer={terrain:true,roads:true,labels:true,...prefs.layer};
 const pointers=new Map();
 // Canvas pixels are not recoloured by CSS. Repaint when the OS appearance changes.
 const appearance=matchMedia('(prefers-color-scheme: dark)');
 function canvas(el){
  let dpr=Math.min(2,window.devicePixelRatio||1),a=el.clientWidth,b=el.clientHeight;
  if(el.width!==Math.round(a*dpr)||el.height!==Math.round(b*dpr)){el.width=Math.round(a*dpr);el.height=Math.round(b*dpr)}
  const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,a,b);ctx.lineJoin='round';ctx.lineCap='round';return [ctx,a,b]
 }
 const center=[minX+dx/2,minY+dy/2];
 function loc(q){return [(q[0]-center[0])*scale+ow/2+tx,(q[1]-center[1])*scale+oh/2+ty]}
 function stroke(ctx,pa,col,line){ctx.strokeStyle=col;ctx.lineWidth=line;ctx.stroke(pa)}
 function dot(c,x,y,rad,col,border,line=2){
  c.beginPath();c.arc(x,y,rad,0,7);c.fillStyle=col;c.fill();
  if(border){c.lineWidth=line;c.strokeStyle=border;c.stroke()}
 }
 function paintMap(){
  const [c,W,H]=canvas(track);if(!W||!H)return;
  if(W!==ow||H!==oh){ow=W;oh=H;tx=ty=0;z=1}
  scale=Math.max(.00001,Math.min((W-(W<540?94:142))/(dx||1),(H-(W<540?92:77))/(dy||1))*z);
  const dark=appearance.matches;
  c.fillStyle=layer.terrain?(dark?'#26332c':'#eef1e8'):(dark?'#272e34':'#f1f4f6');c.fillRect(0,0,W,H);
  c.save();c.translate(W/2+tx,H/2+ty);c.scale(scale,scale);c.translate(-center[0],-center[1]);
  if(layer.terrain){
   c.save();c.translate(w.left,w.top);let f=w.span/w.grid;
   c.scale(f,f);
   const hue=dark?['#26342d','#28382f','#2a3b31','#2c3e32','#2d4133','#304535','#324937','#364c38','#394f3a','#3c533b','#40563c','#445a3f','#485e42','#4c6044','#506246','#546449','#59674c','#5e6a50','#636c54','#686e58','#6d705d','#727362','#777668','#7b7a6e','#808075']:['#ebf0e6','#e7eee1','#e6eedf','#e2ecda','#dce9d3','#d7e6cf','#d0e3c8','#cbe0c4','#c4dbbc','#bed9ba','#b5d4b1','#adcea7','#a5c99e','#a4c69b','#a9c69c','#afca9f','#b9cca0','#c4d3aa','#cfdbb4','#d9e1bf','#e3e7ca','#eaead4','#f0eddc','#f4f1e5','#f9f6eb'];
   for(const [v,pa] of w.paths){
    c.fillStyle=hue[Math.min(hue.length-1,v)];c.fill(pa,'evenodd');
    stroke(c,pa,dark?'rgba(180,207,166,.12)':'rgba(77,116,70,.12)',.65/(scale*f))
   }c.restore()
  }
  if(layer.roads){
   let lw=Math.min(9,2+1.3*Math.sqrt(z));
   stroke(c,w.roads,dark?'#202823':'rgba(104,120,110,.32)',(lw+1.6)/scale);stroke(c,w.roads,dark?'#87958e':'#fffefa',lw/scale)
  }
  let lw=W<480?4.2:5.2;
  c.shadowColor=dark?'#0007':'#8c44182e';c.shadowBlur=4;c.shadowOffsetY=1;
  stroke(c,path,dark?'#1a2420':'#fff',(lw+3)/scale);c.shadowColor='transparent';stroke(c,path,dark?'#ff7138':'#fb5316',lw/scale);
  c.restore();
  let [x0,y0]=loc(p[0]),[xe,ye]=loc(p.at(-1));
  // Only identify a shared start/finish when the route is a loop and endpoints are geographically close.
  // Screen zoom must not change the meaning of either marker.
  const startFinish=r.loop && Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<=30;
  function pin(x,y,isFinish){
   c.save();c.translate(x,y);c.shadowColor='#24332358';c.shadowBlur=4;c.shadowOffsetY=1;
   dot(c,0,0,10.5,'#152930','#fff',2.5);c.shadowColor='transparent';
   c.fillStyle='white';
   if(isFinish){for(let row=0;row<4;row++)for(let col=0;col<4;col++)if((row+col)%2===0)c.fillRect(col*3-6,row*3-6,3,3)}
   else{c.beginPath();c.moveTo(-3,-5);c.lineTo(5,0);c.lineTo(-3,5);c.closePath();c.fill()}
   c.restore()
  }
  const marks=[[x0-24,y0-24,48,48],[xe-24,ye-24,48,48],[0,0,124,65],[W-70,0,70,70],[W-76,H-148,76,148],[0,H-50,120,50]];
  let since=0;for(let i=1;i<p.length-1;i++){
   let [x,y]=loc(p[i]),[x1,y1]=loc(p[i-1]);since+=Math.hypot(x-x1,y-y1);if(since<Math.max(W*.2,108))continue;
   since=0;if(x<6||y<6||x>W-6||y>H-6||Math.hypot(x-x0,y-y0)<25)continue;
   c.save();c.translate(x,y);c.rotate(Math.atan2(y-y1,x-x1));c.lineWidth=1.8;c.strokeStyle='#fff';c.beginPath();c.moveTo(-2.5,-3);c.lineTo(1.4,0);c.lineTo(-2.5,3);c.stroke();c.restore()
  }
  if(startFinish)pin(xe,ye,true);
   else if(Math.hypot(x0-xe,y0-ye)<30){
    // Separate overlapping markers, with leader lines pointing to the true endpoints.
    for(const [x,y,offset,finish] of [[x0,y0,-16,false],[xe,ye,16,true]]){
     c.beginPath();c.moveTo(x,y);c.lineTo(x+offset,y-13);c.strokeStyle='#152930';c.lineWidth=1.6;c.stroke();
     pin(x+offset,y-13,finish);
    }
   }else{pin(x0,y0,false);pin(xe,ye,true)}
   $('terrainNote').hidden=!layer.terrain;
  if(layer.labels){
   c.font='610 '+(W<500?11:12.5)+'px Inter, sans-serif';c.textAlign='center';c.textBaseline='middle';
   const ok=(x,y,m)=>x-m>5&&x+m<W-5&&y>14&&y<H-14&&!marks.some(([a,b,d,e])=>x+m+8>a&&x-m-8<a+d&&y+11>b&&y-11<b+e);
   const names=new Set();let placed=0;
   for(let [name,x,y] of w.labels){
    if(names.has(name)||placed>Math.floor(W/105)+1)continue;
    const [hx,hy]=loc([x,y]);if(hx<0||hy<0||hx>W||hy>H)continue;
    let m=c.measureText(name).width/2;
    let options=[[0,-21],[0,22],[m+15,0],[-m-15,0],[m+8,21],[-m-8,-21]];
    let spot=options.map(([x,y])=>[hx+x,hy+y]).find(([x,y])=>ok(x,y,m)&&!p.some(q=>{const [a,b]=loc(q);return Math.abs(a-x)<m+6&&Math.abs(b-y)<10}));
    if(!spot)continue;
    let [ax,ay]=spot;names.add(name);marks.push([ax-m-20,ay-17,m*2+40,34]);placed++;
    c.strokeStyle=dark?'#1c2822':'rgba(255,255,255,.90)';c.lineWidth=3.4;c.strokeText(name,ax,ay);c.fillStyle=dark?'#e5ece4':'#435847';c.fillText(name,ax,ay);
   }
  }
  let u=miles?1609.344:1000,step=[.001,.002,.005,.01,.02,.05,.1,.2,.5,1,2,5,10,20,50].filter(n=>n*u*scale<=W*.16&&n*u*scale<=106).at(-1)||.001;
  $('scale').textContent=!miles&&step<1?(step*1000)+' m':step+' '+km();$('scale').style.width=step*u*scale+'px';
  if(idx!==null){let [x,y]=loc(p[idx]);dot(c,x,y,12,dark?'#91d5fd55':'#14364e40');dot(c,x,y,6,dark?'#4faee4':'#153852','#fff',2.5)}
 }
 function paintChart(){
  let [c,W,H]=canvas(plot);if(!W||!H)return;
  const dark=appearance.matches,axis=dark?'#b6c3cc':'#677581';
  let left=ht(high)>999?56:44,right=12,bot=H-26,top=10;
  let min=low*(miles?3.28084:1),max=high*(miles?3.28084:1);
  const diff=Math.max(3,max-min),raw=diff/3,pow=10**Math.floor(Math.log10(raw)),step=[1,1.5,2,2.5,3,4,5,7.5,10].find(x=>x*pow>=raw)*pow;
  min=Math.floor(min/step)*step;max=Math.ceil(max/step)*step;if(max<=min)max=min+step;
  let X=d=>left+d/total*(W-left-right),Y=h=>bot-(h-min)/(max-min)*(bot-top);
  profileBounds=[left,W-right];
  c.font='500 11px Inter, sans-serif';c.textAlign='right';c.textBaseline='middle';
  for(let v=min;v<=max+1e-5;v+=step){
   c.fillStyle=axis;c.fillText(+v.toFixed(1)+' '+metres(),left-8,Y(v));c.beginPath();c.moveTo(left,Y(v));c.lineTo(W-right,Y(v));c.strokeStyle=dark?'#3d474e':'#e4e8e9';c.lineWidth=1;c.stroke()
  }
  const line=new Path2D();
  for(let i=0;i<p.length;i++)line[i?'lineTo':'moveTo'](X(p[i][2]),Y(p[i][3]*(miles?3.28084:1)));
  let fill=new Path2D(line);fill.lineTo(W-right,bot);fill.lineTo(left,bot);fill.closePath();
  let g=c.createLinearGradient(0,top,0,bot);g.addColorStop(0,dark?'#ff823d99':'#ff874ccc');g.addColorStop(1,dark?'#e7662318':'#ffe3ce9c');c.fillStyle=g;c.fill(fill);
  stroke(c,line,dark?'#ff996c':'#f65817',2.35);
  let n=W<520?3:5;
  c.fillStyle=axis;for(let i=0;i<=n;i++){c.textAlign=!i?'left':i===n?'right':'center';c.fillText(+dist(i*r.d/n)+' '+km(),X(i*total/n),H-9)}
  plot.setAttribute('aria-valuenow',idx===null?0:p[idx][2]);tip.hidden=idx===null;
  if(idx!==null){
   let q=p[idx],x=X(q[2]),y=Y(q[3]*(miles?3.28084:1));
   c.strokeStyle=dark?'#a8d4eb':'#1b394e';c.lineWidth=1.3;c.setLineDash([3,4]);c.beginPath();c.moveTo(x,top);c.lineTo(x,bot);c.stroke();c.setLineDash([]);
   dot(c,x,y,5,dark?'#4faee4':'#16384b','#fff');
   tip.textContent=len(q[2]/1000)+'  ·  '+gain(q[3]);
   tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,x-tip.offsetWidth/2))+'px';tip.style.top=(y<58?bot-34:0)+'px';
   plot.setAttribute('aria-valuetext',tip.textContent)
  }
 }
 function redraw(){paintMap();paintChart()}
 function moveProfile(e){
  if(!profileBounds)return;
  let [x0,x1]=profileBounds,d=total*(e.clientX-plot.getBoundingClientRect().left-x0)/(x1-x0);
  let i=p.findIndex(q=>q[2]>=d);idx=i<0?p.length-1:i;redraw()
 }
 plot.onpointermove=moveProfile;plot.onpointerdown=moveProfile;
 plot.onpointerleave=e=>{if(e.pointerType==='mouse'){idx=null;redraw()}};
 plot.onblur=()=>{idx=null;redraw()};
 plot.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();idx=Math.min(p.length-1,Math.max(0,(idx||0)+(e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1)*Math.max(1,Math.round(p.length/100))));redraw()}};
 function constrain(){const mx=(ow+dx*scale)/2-50,my=(oh+dy*scale)/2-50;tx=Math.min(mx,Math.max(-mx,tx));ty=Math.min(my,Math.max(-my,ty))}
 function zoomBy(t,x=ow/2,y=oh/2){
  let target=Math.max(.55,Math.min(z*t,22)),factor=target/z;
  tx=tx*factor+(x-ow/2)*(1-factor);ty=ty*factor+(y-oh/2)*(1-factor);z=target;scale*=factor;constrain();paintMap()
 }
 $('zoomIn').onclick=()=>zoomBy(1.4);$('zoomOut').onclick=()=>zoomBy(1/1.4);
 $('fit').onclick=()=>{z=1;tx=ty=0;paintMap()};
 track.ondblclick=e=>zoomBy(1.6,e.offsetX,e.offsetY);
 track.onwheel=e=>{if(!map.classList.contains('big')&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomBy(Math.exp(-e.deltaY*.003),e.offsetX,e.offsetY)};
 track.onkeydown=e=>{if(!['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;e.preventDefault();if(e.key==='Home')$('fit').click();else if(e.key.startsWith('Arrow')){tx+=e.key==='ArrowRight'?-32:e.key==='ArrowLeft'?32:0;ty+=e.key==='ArrowDown'?-32:e.key==='ArrowUp'?32:0;constrain();paintMap()}else zoomBy(e.key==='-'?.75:1.33)};
 track.onpointerdown=e=>{if(e.button!==0)return;track.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
 track.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  let prev=pointers.get(e.pointerId),q=[e.clientX,e.clientY],other=[...pointers.values()].find(v=>v!==prev);pointers.set(e.pointerId,q);
  if(other){
   const b=track.getBoundingClientRect();
   zoomBy(Math.hypot(q[0]-other[0],q[1]-other[1])/Math.max(1,Math.hypot(prev[0]-other[0],prev[1]-other[1])),(q[0]+other[0])/2-b.left,(q[1]+other[1])/2-b.top)
  }else{tx+=q[0]-prev[0];ty+=q[1]-prev[1];constrain();cancelAnimationFrame(lastDraw);lastDraw=requestAnimationFrame(paintMap)}
 };
 track.onpointerup=track.onlostpointercapture=track.onpointercancel=e=>pointers.delete(e.pointerId);
 $('layers').onclick=()=>{
  openPanel('Map layers',`${Object.entries({terrain:'Illustrative terrain',roads:'Other routes',labels:'Segment names'}).map(([k,n])=>`<label class="toggle"><input type="checkbox" data-layer="${k}" ${layer[k]?'checked':''}>${n}</label>`).join('')}<p>The orange line follows the route track. Terrain is stylised. A chequered marker shows the finish. On loops with nearby endpoints it also marks the start. Separate markers are connected to their positions if they overlap.</p><button class="solid" id="ok">Done</button>`);
  modal.querySelectorAll('[data-layer]').forEach(el=>el.onchange=()=>{layer[el.dataset.layer]=el.checked;prefs.layer=layer;persist();paintMap()});$('ok').onclick=()=>modal.close()
 };
 $('expand').onclick=()=>{
  let big=map.classList.toggle('big');$('expand').innerHTML=ico(big?'minimize':'maximize');$('expand').title=big?'Exit expanded map':'Expand map';$('expand').setAttribute('aria-label',$('expand').title);
  document.querySelector('header').inert=big;document.querySelector('aside').inert=big;
 };
 const onKey=e=>{if(e.key==='Escape'&&!modal.open&&map.classList.contains('big'))$('expand').click()};
 addEventListener('keydown',onKey);
 appearance.addEventListener('change',redraw);
 const observer=new ResizeObserver(redraw);observer.observe(map);observer.observe(plot.parentElement);redraw();
 return ()=>{appearance.removeEventListener('change',redraw);observer.disconnect();cancelAnimationFrame(lastDraw);removeEventListener('keydown',onKey);document.querySelector('header').inert=false;document.querySelector('aside').inert=false}
}
