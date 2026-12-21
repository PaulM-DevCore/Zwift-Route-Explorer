/** Progress is based on unique, manually completed route IDs, not ride telemetry. */
export const progressActivities = {bike:'Cycling',run:'Running only',all:'All routes'};
export function summariseProgress(routes,worlds,prefs,activity='bike'){
 const selected=routes.filter(r=>activity==='all'||r.run===(activity==='run'));
 const completed=new Set(prefs.done),saved=new Set(prefs.saved);
 const rows=Object.entries(worlds).map(([id,name])=>{
  const group=selected.filter(r=>r.w===id),done=group.filter(r=>completed.has(r.k));
  return {id,name,total:group.length,done:done.length,remaining:group.length-done.length,
   fraction:group.length?done.length/group.length:0};
 }).filter(w=>w.total>0).sort((a,b)=>a.name.localeCompare(b.name,'en'));
 const done=selected.filter(r=>completed.has(r.k));
 return {total:selected.length,done:done.length,remaining:selected.length-done.length,
  fraction:selected.length?done.length/selected.length:0,
  distance:done.reduce((n,r)=>n+r.d,0),elevation:done.reduce((n,r)=>n+r.e,0),
  savedRemaining:selected.filter(r=>saved.has(r.k)&&!completed.has(r.k)).length,
  worldsComplete:rows.filter(w=>w.done===w.total).length,worlds:rows};
}
