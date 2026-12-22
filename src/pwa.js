/** Service-worker installation, update discovery and safe in-app activation. */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;

const ACTIVATE='EXPLORER_UPDATE_ACTIVATE';
const CHECK_INTERVAL=60_000;
const FOCUS_INTERVAL=30_000;

export function setupWebApp(onState,onReleaseNotes=()=>{}){
 const sw=navigator.serviceWorker;
 let registration,checking=false,applying=false,lastCheck=0,activationTimer,notesWorker;
 let controller=sw?.controller;
 const api={check,apply};
 if(!sw){onState('unavailable');return api}

 function requestNotes(){
  const waiting=registration?.waiting;
  if(waiting===notesWorker)return;
  notesWorker=waiting;
  onReleaseNotes(null);
  if(!waiting||typeof MessageChannel==='undefined')return;
  try{
   const channel=new MessageChannel();
   const timeout=setTimeout(()=>channel.port1.close(),3000);
   channel.port1.onmessage=event=>{
    clearTimeout(timeout);channel.port1.close();
    if(registration?.waiting===waiting)onReleaseNotes(event.data);
   };
   waiting.postMessage({type:'EXPLORER_RELEASE_NOTES'},[channel.port2]);
  }catch{/* Older workers may not support release notes; updates still work. */}
 }
 function report(){
  if(applying)onState('updating');
  else if(registration?.waiting&&sw.controller)onState('update');
  else if(registration?.active&&registration.installing&&registration.installing.state!=='redundant')onState('downloading');
  else if(registration?.active)onState('ready');
  else if(registration?.installing&&registration.installing.state!=='redundant')onState('installing');
  else if(registration)onState('unavailable');
  requestNotes();
 }
 const watched=new WeakSet();
 function watch(worker){
  if(!worker||watched.has(worker))return;
  watched.add(worker);worker.addEventListener('statechange',report);
 }

 async function check(){
  if(!registration||checking||applying)return false;
  checking=true;lastCheck=Date.now();
  try{await registration.update();watch(registration.installing);report();return true}
  catch{report();return false}
  finally{checking=false}
 }
 function apply(){
  const waiting=registration?.waiting;
  if(!waiting||applying)return false;
  applying=true;report();
  try{
   waiting.postMessage({type:ACTIVATE});
   // If activation cannot finish, show the available update again for retry.
   activationTimer=setTimeout(()=>{applying=false;report()},20_000);
   return true;
  }catch{applying=false;report();return false}
 }

 sw.addEventListener('controllerchange',()=>{
  const next=sw.controller;
  // First installation needs no reload. A replacement must load its complete
  // app shell before making further requests. Persistent progress is untouched.
  if(next&&controller&&next!==controller){
   clearTimeout(activationTimer);location.reload();return;
  }
  controller=next;report();
 });
 sw.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  registration=reg;
  watch(reg.installing);watch(reg.waiting);
  reg.addEventListener('updatefound',()=>{watch(reg.installing);report()});
  report();
  void check();
 }).catch(()=>onState('unavailable'));

 const checkOnReturn=()=>{
  if(document.visibilityState==='visible'&&Date.now()-lastCheck>=FOCUS_INTERVAL)void check();
 };
 document.addEventListener('visibilitychange',checkOnReturn);
 window.addEventListener('focus',checkOnReturn);
 window.addEventListener('online',()=>void check());
 setInterval(checkOnReturn,CHECK_INTERVAL);
 return api;
}
