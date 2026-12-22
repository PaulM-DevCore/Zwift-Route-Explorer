/** Independent, approximate solo road-bike time model. Not the Zwift physics engine.
 * Distances are metres inside profiles; gradients are percentages. */
export const DEFAULT_WKG=2.5, DEFAULT_RIDER_KG=75;
export const validWkg=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0.5&&v<=12;
export const validRiderKg=v=>typeof v==='number'&&Number.isFinite(v)&&v>=30&&v<=200;

// Smooth the sampled route into approximately 100 m sections. Aggregate
// distance by half-percent gradient so the estimate is small and offline-ready.
export function buildGradeProfile(points){
 if(!Array.isArray(points)||points.length<2)return [];
 const first=points[0][2],total=points.at(-1)[2]-first;
 if(!(total>0))return [];
 let index=0;
 function elevationAt(distance){
  const x=first+distance;
  while(index<points.length-2&&points[index+1][2]<=x)index++;
  const a=points[index],b=points[index+1],span=b[2]-a[2];
  return span>0?a[3]+(b[3]-a[3])*(x-a[2])/span:b[3];
 }
 const count=Math.ceil(total/100),step=total/count,bins=new Map();
 let last=elevationAt(0);
 for(let i=1;i<=count;i++){
  const z=elevationAt(i===count?total:step*i);
  const grade=Math.round((z-last)/step*200)/2;
  if(!Number.isFinite(grade))return [];
  bins.set(grade,(bins.get(grade)||0)+step);last=z;
 }
 return [...bins].sort(([a],[b])=>a-b).map(([grade,metres])=>[grade,Math.round(metres*100)/100]);
}

// For an unmapped approach/route, assume 5% climbs (or steeper when necessary)
// and otherwise flat; a loop also includes an equal amount of descending.
export function summaryProfile(km,gain,loop=false){
 const distance=Math.max(0,km*1000);
 if(!distance)return [];
 const rise=Math.max(0,gain);
 if(!rise)return [[0,distance]];
 const up=Math.min(distance/(loop?2:1),rise/.05);
 const grade=rise/up*100;
 const result=[[grade,up]];
 if(loop)result.push([-grade,up]);
 const rest=distance-up*(loop?2:1);
 if(rest>0)result.push([0,rest]);
 return result;
}

// Constant crank power, 8 kg road bike, 0.32 m² CdA, 0.004 Crr,
// 1.225 kg/m³ air density, 97% drivetrain efficiency, no drafting/wind.
// Solve the steady-state power balance; no acceleration or stops are modelled.
export function speedAtPower(wkg,riderKg,gradePercent){
 const weight=riderKg+8,angle=Math.atan(gradePercent/100);
 const resistance=weight*9.81*(Math.sin(angle)+.004*Math.cos(angle));
 const drag=.5*1.225*.32,power=wkg*riderKg*.97;
 let lo=0,hi=30;
 for(let i=0;i<36;i++){
  const v=(lo+hi)/2;
  if((resistance+drag*v*v)*v<power)lo=v;else hi=v;
 }
 return (lo+hi)/2;
}
export function estimatePowerTime(route,wkg,riderKg){
 if(!validWkg(wkg)||!validRiderKg(riderKg))throw Error('Invalid target power or rider weight');
 const mapped=Array.isArray(route.grades)&&route.grades.length>0;
 const profile=mapped?route.grades:summaryProfile(route.d,route.e,route.loop);
 const lead=summaryProfile(route.l,route.g);
 const seconds=[...profile,...lead].reduce((total,[grade,metres])=>
  total+metres/speedAtPower(wkg,riderKg,grade),0);
 return {minutes:Math.max(1,Math.round(seconds/60)),seconds,mapped,watts:Math.round(wkg*riderKg)};
}
