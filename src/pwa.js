/** Service-worker registration and install/update status. No accounts or new permissions. */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;

export function setupWebApp(onState){
 if(!('serviceWorker' in navigator)){
  onState('unavailable');
  return;
 }
 navigator.serviceWorker.register('./sw.js').then(registration=>{
  const report=()=>{
   if(registration.waiting&&navigator.serviceWorker.controller)onState('update');
   else if(registration.active)onState('ready');
   else if(registration.installing?.state==='redundant'||(!registration.installing&&!registration.waiting))onState('unavailable');
   else onState('installing');
  };
  const watch=worker=>worker?.addEventListener('statechange',report);
  watch(registration.installing);
  registration.addEventListener('updatefound',()=>{watch(registration.installing);report()});
  navigator.serviceWorker.addEventListener('controllerchange',report);
  report();
  // An installed app may remain open for days. Check again when it returns to the foreground.
  let lastCheck=Date.now();
  document.addEventListener('visibilitychange',()=>{
   if(document.visibilityState==='visible'&&Date.now()-lastCheck>60*60*1000){
    lastCheck=Date.now(); registration.update().catch(()=>{});
   }
  });
 }).catch(()=>onState('unavailable'));
}
