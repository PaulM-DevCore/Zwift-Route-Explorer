import {icons, worlds, routes as catalogueRoutes, catalogueVersion} from './catalogue.js';
import {displayTrack} from './map.js';
import {defaults, readPreferences, writePreferences, createBackup, parseBackup, mergeBackup} from './preferences.js';
import {prepareRoutes, blank, sorts, filterRoutes} from './filters.js';
import {routeURL, routeFromURL} from './navigation.js';
import {summariseProgress,progressActivities} from './progress.js';
import {setupWebApp,isInstalled} from './pwa.js';
import {estimatePowerTime,validWkg,validRiderKg} from './estimate.js';
import {releases,currentVersion,validReleaseHistory} from './releases.js';
const routes=prepareRoutes(catalogueRoutes, worlds);
const $=id=>document.getElementById(id),modal=$('modal'),detail=$('detail'),list=$('list'),phone=matchMedia('(max-width:760px)');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=k=>`<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[k]}</svg>`;
$('about').innerHTML=ico('info');$('glass').innerHTML=ico('search');$('clearSearch').innerHTML=ico('x');
let msgTimer;
function notify(msg){$('notice').textContent=msg;clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('notice').textContent='',2200)}
let prefs=defaults();
try{prefs=readPreferences(localStorage)}catch{}
function persist(){try{writePreferences(localStorage,prefs)}catch{notify('Browser storage unavailable. Changes last for this visit.')}}
let miles=!!prefs.miles;
const km=()=>miles?'mi':'km',metres=()=>miles?'ft':'m',factor=()=>miles?1/1.609344:1;
const dist=(v,dp=1)=>(v*factor()).toFixed(dp),ht=v=>Math.round(v*(miles?3.28084:1)),fmt=v=>v.toLocaleString('en-AU'),gain=v=>fmt(ht(v))+' '+metres(),len=v=>dist(v)+' '+km();
const byId=new Map(routes.map(r=>[r.k,r]));
let f=blank(),view='all',order='Featured',results=[],current,cleanup,revision=0;
const tabs={all:['compass','Explore'],saved:['bookmark','Saved'],done:['circle-check','Completed'],progress:['chart-column','Progress']};
let progressActivity='bike',webAppState='checking';
const webAppStatus=()=>({
 checking:'Checking offline availability…',installing:'Preparing the app for offline use…',
 ready:'Offline ready: the catalogue and maps opened while this status is ready are available offline.',
 update:'A new version is ready. Tap Update now to refresh without losing saved ride progress.',
 downloading:'Downloading the new version…',
 updating:'Installing the update…',
 unavailable:'Offline support is not available in this browser.'
})[webAppState];
// Update reminders are stored separately from ride data and backups.
const reminderKey='route-explorer:update-reminder',reminderDelay=24*60*60*1000;
let remindAfter=0,reminderTimer,pendingHistory=null;
function readReminder(value){
 const time=Number(value);
 return Number.isFinite(time)&&time>Date.now()?Math.min(time,Date.now()+reminderDelay):0;
}
try{remindAfter=readReminder(localStorage.getItem(reminderKey))}catch{}
function syncUpdateUI(){
 const available=webAppState==='update',applying=webAppState==='updating';
 const incoming=(available||applying)?pendingHistory?.[0]:null;
 const newVersion=incoming&&incoming.version!==currentVersion?incoming.version:null;
 clearTimeout(reminderTimer);
 const remaining=remindAfter-Date.now(),deferred=available&&remaining>0;
 $('updateBanner').hidden=(!available&&!applying)||deferred;
 if(deferred)reminderTimer=setTimeout(syncUpdateUI,remaining);
 $('updateVersion').hidden=!newVersion;
 $('updateVersion').textContent=newVersion?'v'+newVersion:'';
 $('updateMessage').textContent=applying?'Updating…':'New version available';
 $('updateDescription').hidden=applying;
 $('previewUpdate').hidden=applying;
 $('remindUpdate').hidden=applying;
 $('applyUpdate').disabled=applying;
 $('applyUpdate').textContent=applying?'Updating…':'Update now';
 if($('webAppStatus'))$('webAppStatus').textContent=webAppStatus();
 if($('settingsUpdate')){
  $('settingsUpdateCard').hidden=!available&&!applying;
  $('settingsUpdateTitle').textContent=applying?'Installing update…':newVersion?'Version '+newVersion+' available':'New version available';
  $('settingsUpdate').hidden=!available&&!applying;
  $('settingsUpdate').disabled=applying;
  $('settingsUpdate').textContent=applying?'Updating…':'Update now';
  $('settingsReleaseNotes').disabled=applying;
  $('checkUpdate').disabled=applying||webAppState==='unavailable';
 }
 if($('notesUpdate')){
  $('notesUpdate').hidden=!available&&!applying;
  $('notesUpdate').disabled=applying;
  $('notesUpdate').textContent=applying?'Updating…':'Update now';
  $('releasePreviewStatus').hidden=!available||!!newVersion;
  $('releasePreviewStatus').textContent=incoming?'This update does not change the displayed release version.':'No additional release notes are available for this update yet.';
  renderReleaseHistory(newVersion);
 }
}
function renderReleaseHistory(newVersion){
 const history=newVersion?[...pendingHistory,...releases.filter(r=>!pendingHistory.some(p=>p.version===r.version))]:releases;
 const list=$('releaseHistory');
 const key=JSON.stringify([history,newVersion]);
 if(list.dataset.rendered===key)return;
 list.dataset.rendered=key;
 list.innerHTML=history.map((release,i)=>{
  const available=release.version===newVersion;
  const installed=release.version===currentVersion;
  const chip=available?'Available update':installed?'Installed':release.date===null?'Initial release':'';
  const date=release.date?new Date(release.date+'T00:00:00Z').toLocaleDateString('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
  return `<article class="releaseEntry"><div class="releaseHeading"><h3>Version ${esc(release.version)}</h3>${chip?`<span class="releaseBadge ${available?'available':''}">${esc(chip)}</span>`:''}</div>
   ${date?`<p class="releaseDate">${esc(date)}</p>`:''}
   ${i===0?'<h4 class="releaseFeatures">What’s changed</h4>':''}
   ${release.changes.map(change=>`<div class="releaseChange ${change.description?'described':'compact'}">${change.description?`<span class="releaseIcon">${ico(Object.hasOwn(icons,change.icon)?change.icon:'check')}</span>`:'<span class="releaseBullet" aria-hidden="true">•</span>'}<div><strong>${esc(change.title)}</strong>${change.description?`<p>${esc(change.description)}</p>`:''}</div></div>`).join('')}</article>`;
 }).join('');
}
const webApp=setupWebApp(state=>{
 webAppState=state;
 syncUpdateUI();
},history=>{
 pendingHistory=validReleaseHistory(history)?history:null;
 syncUpdateUI();
});
function applyUpdate(){
 if(!webApp?.apply())notify('Update is not ready yet. Try again shortly.');
 else{
  remindAfter=0;
  try{localStorage.removeItem(reminderKey)}catch{}
 }
}
$('applyUpdate').onclick=applyUpdate;
$('previewUpdate').onclick=()=>openSettings('notes');
$('remindUpdate').onclick=()=>{
 if(webAppState!=='update')return;
 remindAfter=Date.now()+reminderDelay;
 try{localStorage.setItem(reminderKey,String(remindAfter))}catch{}
 syncUpdateUI();
 $('about').focus({preventScroll:true});
 notify('We’ll remind you in 24 hours.');
};
window.addEventListener('storage',event=>{
 if(event.key===reminderKey){remindAfter=readReminder(event.newValue);syncUpdateUI()}
});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syncUpdateUI()});
window.addEventListener('focus',syncUpdateUI);
function openPanel(title,content){
 modal.classList.remove('settingsDialog');
 modal.innerHTML=`<div class="dhead"><h2 id="modalTitle">${esc(title)}</h2><button id="dismiss" aria-label="Close">${ico('x')}</button></div><div class="content">${content}</div>`;
 $('dismiss').onclick=()=>modal.close();modal.showModal();modal.scrollTop=0
}
// A short install hint for mobile browser visitors. Its dismissed state is independent of ride preferences.
const installTipKey='route-explorer-install-tip-dismissed-v1';
const androidMobile=/Android/i.test(navigator.userAgent);
const appleMobile=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let installTipDismissed=false;
try{installTipDismissed=localStorage.getItem(installTipKey)==='1'}catch{}
function syncInstallTip(){
 $('installTip').hidden=installTipDismissed||isInstalled()||!(androidMobile||appleMobile);
}
function dismissInstallTip(){
 installTipDismissed=true;try{localStorage.setItem(installTipKey,'1')}catch{}
 syncInstallTip();
}
$('installTipIcon').innerHTML=ico('plus');
$('installTipArrow').innerHTML=ico('chevron-down');
$('dismissInstallTip').innerHTML=ico('x');
$('dismissInstallTip').onclick=dismissInstallTip;
$('installHelp').onclick=()=>{
 const steps=androidMobile
  ? '<li>Open this page in Chrome.</li><li>Tap the three-dot menu, then find the install or Home Screen shortcut option.</li><li>Choose Install and follow the prompts.</li>'
  : '<li>Open this page in Safari (if you opened it from Facebook, switch to Safari first).</li><li>Tap Share, then scroll to Add to Home Screen.</li><li>Turn on Open as Web App if offered, then tap Add.</li>';
 openPanel('Add to Home Screen',`<p>Open Route Explorer from your Home Screen, just like an app.</p><ol class="installSteps">${steps}</ol><p>Already saved or completed routes? Export a backup in Settings &amp; about before installing, and import it into the installed app if needed.</p>`);
};
matchMedia('(display-mode: standalone)').addEventListener?.('change',syncInstallTip);
window.addEventListener('appinstalled',dismissInstallTip);
syncInstallTip();

modal.onclick=e=>{if(e.target===modal){let b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}};
function refresh(){
 renderList();
 if(view==='progress')return;
 list.scrollTop=0;
 if(!current||!results.includes(current)){select(results[0],false);history.replaceState(null,'',routeURL(location))}
}
function reset(){f=blank();$('query').value='';order='Featured';refresh()}
function switchView(v){
 view=v;document.body.classList.remove('detailOpen');
 document.body.classList.toggle('progressOpen',v==='progress');
 $('progress').hidden=v!=='progress';
 history.replaceState(null,'',routeURL(location,v==='progress'?'progress':''));
 cleanup?.();cleanup=null;revision++;current=null;
 if(v==='progress'){detail.replaceChildren();renderList();$('progress').scrollTop=0;return}
 reset();
}
$('home').onclick=e=>{e.preventDefault();switchView('all')};
$('reset').onclick=reset;
$('query').oninput=refresh;
$('clearSearch').onpointerdown=e=>{if(document.activeElement===$('query'))e.preventDefault()};
$('clearSearch').onclick=()=>{$('query').value='';$('query').focus({preventScroll:true});refresh()};
$('units').onclick=()=>{miles=!miles;prefs.miles=miles;f.d=f.e=null;persist();refresh();if(view!=='progress'&&current)select(current,false);notify(miles?'Miles and feet':'Kilometres and metres')};
$('about').onclick=()=>openSettings();
function selectSettingsTab(tab,focus=false){
 const notes=tab==='notes';
 $('settingsTab').setAttribute('aria-selected',String(!notes));
 $('notesTab').setAttribute('aria-selected',String(notes));
 $('settingsTab').tabIndex=notes?-1:0;$('notesTab').tabIndex=notes?0:-1;
 $('settingsPanel').hidden=notes;$('notesPanel').hidden=!notes;
 modal.scrollTop=0;
 if(focus)$(notes?'notesTab':'settingsTab').focus({preventScroll:true});
}
function openSettings(initialTab='settings'){
 openPanel('Settings & about',`<div class="settingsTabs" role="tablist" aria-label="Settings sections">
 <button id="settingsTab" type="button" role="tab" aria-controls="settingsPanel" aria-selected="true">Settings</button>
 <button id="notesTab" type="button" role="tab" aria-controls="notesPanel" aria-selected="false" tabindex="-1">What’s New</button>
 </div>
 <section id="settingsPanel" class="settingsPanel" role="tabpanel" aria-labelledby="settingsTab">
 <div class="installedVersion"><div class="installedBrand"><img src="mark.svg" alt=""><div><strong>Route Explorer</strong><em>for Zwift</em></div></div><div class="versionLine"><span>Installed version</span><strong id="installedVersion">${esc(currentVersion)}</strong></div></div>
 <div class="settingsUpdateCard" id="settingsUpdateCard" hidden>
  <h3 id="settingsUpdateTitle">New version available</h3><p>Your saved ride progress stays intact.</p>
  <div class="backupActions"><button class="boxed" id="settingsReleaseNotes">What’s New</button><button class="solid updatePrimary" id="settingsUpdate" hidden>Update now</button></div>
 </div>
 <h3>App updates</h3><p id="webAppStatus" class="webAppStatus" role="status">${esc(webAppStatus())}</p>
 <div class="backupActions"><button class="boxed" id="checkUpdate">Check for updates</button></div>
 <h3>${isInstalled()?'Installed web app':'Install on iPhone or iPad'}</h3>
 <p>${isInstalled()?'You are using Route Explorer for Zwift in its own app window.':'In Safari, open the Share menu, choose Add to Home Screen, turn on Open as Web App and tap Add.'}</p>
 <h3>Appearance</h3><p>Light and dark mode automatically follow your device’s display settings.</p>
 <p>Already installed? An app update refreshes the interface, but iPhone or iPad may keep the old Home Screen icon and name. To refresh them, export a backup from this app first, reinstall from Safari, then import the backup if needed. Do not clear browser data.</p>
 <h3>Your ride progress</h3><p>Export your saved routes, completed rides and settings to a JSON file. Importing merges ride progress and restores settings from the backup. If your installed app opens with no progress, import a Safari backup.</p>
 <div class="backupActions"><button class="boxed" id="exportBackup">Export backup</button><button class="boxed" id="importBackup">Import backup</button><input id="backupFile" type="file" accept=".json,application/json" hidden></div>
 <p id="backupStatus" role="status" aria-live="polite"></p>
 <h3>About Route Explorer for Zwift</h3><p><strong>Independent community app.</strong> Not affiliated with, endorsed by or sponsored by Zwift, Inc.</p><p>Explore ${routes.length} Zwift routes across ${Object.keys(worlds).length} worlds, including ${routes.filter(r=>!r.run).length} cycling routes. Search by route, world or segment.</p>
 <p>Distance and elevation gain cover one lap or one trip from start to finish. The lead-in is the approach to the start. Estimated time includes both. Cycling estimates can use your chosen average speed or target W/kg and rider weight. Power estimates use a simplified solo road-bike model and are approximate.</p>
 <p>Maps and profiles are available for ${routes.filter(r=>r.thumb).length} routes. Terrain shading is illustrative, not surveyed terrain. Labels include nearby segments. Portal climbs vary and add to the listed approach.</p>
 <p>Bookmarks, completions and preferences stay in this browser. There is no connection to your Zwift account.</p>
 <h3>Privacy &amp; analytics</h3><p>Cloudflare Web Analytics measures aggregate website usage and page performance. Route Explorer does not send your bookmarks, manual completions, backups or preferences to the analytics service. The app remains usable if analytics is blocked or you are offline. <a href="https://developers.cloudflare.com/web-analytics/about/" target="_blank" rel="noopener noreferrer">About Cloudflare Web Analytics</a>.</p>
 <p>Catalogue: <a href="https://github.com/andipaetzold/zwift-data" target="_blank" rel="noopener">zwift-data ${esc(catalogueVersion)}</a>. <a href="credits.txt" target="_blank" rel="noopener">Credits and licences</a>. Zwift trademarks belong to their respective owners.</p>
 </section><section id="notesPanel" class="settingsPanel" role="tabpanel" aria-labelledby="notesTab" hidden>
 <p id="releasePreviewStatus" class="webAppStatus" hidden></p><div id="releaseHistory"></div>
 <button id="notesUpdate" class="solid updatePrimary" hidden>Update now</button>
 </section>`);
 modal.classList.add('settingsDialog');
 syncUpdateUI();
 $('settingsTab').onclick=()=>selectSettingsTab('settings');
 $('notesTab').onclick=()=>selectSettingsTab('notes');
 $('settingsReleaseNotes').onclick=()=>selectSettingsTab('notes',true);
 $('notesUpdate').onclick=applyUpdate;
 for(const tab of [$('settingsTab'),$('notesTab')])tab.onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  selectSettingsTab(event.key==='Home'?'settings':event.key==='End'?'notes':tab.id==='settingsTab'?'notes':'settings',true);
 };
 selectSettingsTab(initialTab==='notes'?'notes':'settings');
 $('settingsUpdate').onclick=applyUpdate;
 $('checkUpdate').onclick=async()=>{
  const button=$('checkUpdate');button.disabled=true;button.textContent='Checking…';
  const ok=await webApp.check();
  if(button.isConnected){
   button.textContent='Check for updates';syncUpdateUI();
   if(!ok)notify('Unable to check for updates. Check your connection.');
   else if(webAppState==='ready')notify('No update ready right now.');
  }
 };
 $('exportBackup').onclick=()=>{
  const url=URL.createObjectURL(new Blob([createBackup(prefs)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='route-explorer-backup.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  $('backupStatus').textContent='Backup download started. Keep the file somewhere safe.';
 };
 $('importBackup').onclick=()=>$('backupFile').click();
 const fileInput=$('backupFile'),status=$('backupStatus');
 fileInput.onchange=async()=>{
  const file=fileInput.files[0];if(!file)return;
  try{
   if(file.size>1024*1024)throw Error('Backup file is too large.');
   const imported=parseBackup(await file.text());
   if(!modal.open||!status.isConnected)return;
   prefs=mergeBackup(prefs,imported);miles=prefs.miles;f.d=f.e=null;persist();
   refresh();if(view!=='progress'&&current)select(current,false);
   status.textContent='Backup imported. Saved and completed rides have been merged.';
  }catch(err){status.textContent='Could not import backup: '+err.message}
  finally{fileInput.value=''}
 };
}
function choices(title,items,value,change,grid=false){
 openPanel(title,`<div class="choices ${grid?'grid':''}">${items.map(([key,label],i)=>`<button class="option ${key===value?'on':''}" data-i="${i}">${esc(label)}${key===value?ico('check'):''}</button>`).join('')}</div>`);
 modal.querySelectorAll('[data-i]').forEach(el=>el.onclick=()=>{modal.close();change(items[+el.dataset.i][0]);refresh()})
}
$('sort').onclick=()=>choices('Sort routes',Object.keys(sorts).map(v=>[v,v]),order,v=>order=v);
function rangeFilter(key){
 const isD=key==='d',unit=isD?km():metres(),mult=isD?factor():(miles?3.28084:1);
 const cuts=isD?(miles?[0,6,15,30,60]:[0,10,25,50,100]):(miles?[0,300,800,1600,3300]:[0,100,250,500,1000]);
 const options=cuts.map((a,i)=>[i,(!i?'Under '+cuts[1]:i===cuts.length-1?a+'+':a+' to under '+cuts[i+1])+' '+unit]);
 choices(isD?'Distance':'Elevation gain',[[null,isD?'Any distance':'Any elevation'],...options],f[key]?.unit===unit?f[key].i:null,i=>f[key]=i===null?null:{i,unit,lo:cuts[i]/mult,hi:(cuts[i+1]??Infinity)/mult})
}
function extra(){
 const opts={free:'Hide event-only routes',hide:'Hide completed routes',maps:'Only routes with maps'};
 openPanel('More filters',`<label class="field">Activity<select id="sport">${Object.entries({'':'All routes',bike:'Cycling',run:'Running only'}).map(([v,l])=>`<option value="${v}" ${f.sport===v?'selected':''}>${l}</option>`).join('')}</select></label>${Object.entries(opts).map(([k,l])=>`<label class="toggle"><input type="checkbox" id="opt-${k}" ${f[k]?'checked':''}>${l}</label>`).join('')}<div class="end"><button id="clear" class="text">Clear all filters</button><button class="solid" id="apply">Apply filters</button></div>`);
 $('clear').onclick=()=>{modal.close();reset()};
 $('apply').onclick=()=>{f.sport=$('sport').value;for(const k of Object.keys(opts))f[k]=$('opt-'+k).checked;modal.close();refresh()}
}
function renderProgress(){
 const data=summariseProgress(routes,worlds,prefs,progressActivity);
 const pct=value=>Number((value*100).toFixed(1)).toLocaleString('en-AU');
 const meter=(done,total,label)=>`<progress class="completionMeter" value="${done}" max="${Math.max(total,1)}" aria-label="${esc(label)}"></progress>`;
 const metric=(icon,label,value,id)=>`<div class="progressMetric"><span>${ico(icon)}${label}</span><strong id="${id}">${value}</strong></div>`;
 $('progress').innerHTML=`<div class="progressInner">
  <div class="progressHeading"><div><h1>My Route Progress</h1></div>
  <label class="progressActivity">Activity<select id="progressActivity" aria-label="Progress activity">${Object.entries(progressActivities).map(([key,label])=>`<option value="${key}" ${key===progressActivity?'selected':''}>${label}</option>`).join('')}</select></label></div>
  <section class="progressHero" aria-label="Overall route completion">
   <div class="progressHeroTop"><div><span class="progressLabel">${ico('circle-check')} Routes completed</span><div class="progressScore"><strong id="progressDone">${data.done}</strong><span> / ${data.total}</span></div></div><span class="progressPercent" id="progressPercent">${pct(data.fraction)}%</span></div>
   ${meter(data.done,data.total,'Overall route completion')}
   <div class="progressHeroBottom"><span>${data.remaining} routes remaining</span><button class="solid" id="nextChallenge" ${data.remaining?'':'disabled'}>${ico('compass')} Explore remaining routes</button></div>
  </section>
  <div class="progressMetrics">
   ${metric('route','Route distance',fmt(Math.round(data.distance*factor()))+' '+km(),'progressDistance')}
   ${metric('mountain','Route climbing',gain(data.elevation),'progressElevation')}
   ${metric('bookmark','Saved to ride',data.savedRemaining,'progressSaved')}
   ${metric('globe','Worlds complete',data.worldsComplete+' / '+data.worlds.length,'progressWorlds')}
  </div>
  <p class="progressNote">Distance and climbing are catalogue totals for distinct completed routes, excluding lead-ins; not actual ride statistics. Progress is marked manually.</p>
  <div class="progressSectionTitle"><h2>Progress by world</h2><span>${data.worlds.length} worlds</span></div>
  <div class="progressWorldGrid">${data.worlds.map(w=>`<article class="progressWorld"><div class="progressWorldTop"><h3>${esc(w.name)}</h3><span class="worldPercent ${w.remaining?'':'finished'}">${w.remaining?pct(w.fraction)+'%':ico('check')+' Complete'}</span></div>
   <span class="worldCount"><strong>${w.done}</strong> / ${w.total} ${w.total===1?'route':'routes'} completed</span>
   ${meter(w.done,w.total,w.name+' completion')}
   <button class="worldExplore" data-progress-world="${esc(w.id)}">${w.remaining?w.remaining+' remaining':'View routes'} ${ico('arrow-left')}</button></article>`).join('')}</div>
  <div class="progressFooter"><button class="boxed" id="progressSettings">${ico('info')} Backup & install app</button><span>Your progress is stored on this device.</span></div>
 </div>`;
 $('progressActivity').onchange=e=>{progressActivity=e.target.value;renderProgress();$('progressActivity').focus()};
 $('nextChallenge').onclick=()=>exploreProgress('',true);
 $('progress').querySelectorAll('[data-progress-world]').forEach(button=>button.onclick=()=>{
  const world=data.worlds.find(w=>w.id===button.dataset.progressWorld);
  exploreProgress(world.id,world.remaining>0);
 });
 $('progressSettings').onclick=openSettings;
}
function exploreProgress(world,remaining){
 switchView('all');
 f.w=world;f.sport=progressActivity==='all'?'':progressActivity;f.hide=remaining;
 refresh();
}
function renderList(){
 $('clearSearch').hidden=!$('query').value;
 $('units').textContent=km().toUpperCase();
 $('tabs').innerHTML=Object.entries(tabs).map(([k,[icon,title]])=>`<button class="${view===k?'active':''}" aria-pressed="${view===k}" data-view="${k}">${ico(icon)}<span class="tabLabel">${title}</span></button>`).join('');
 $('tabs').querySelectorAll('button').forEach(el=>el.onclick=()=>switchView(el.dataset.view));
 if(view==='progress'){renderProgress();return}
 $('filters').innerHTML=[['w',worlds[f.w]||'World'],['d','Distance'],['e','Elevation'],['other','More filters']].map(([k,label],i)=>`<button id="filter-${k}" class="${(i===3?f.free||f.hide||f.maps||f.sport:f[k])?'on':''}" aria-label="${esc(label)}">${i===3?ico('sliders-horizontal'):`<span>${esc(label)}</span>${ico('chevron-down')}`}</button>`).join('');
 $('filter-w').onclick=()=>choices('World',[['','All worlds'],...Object.entries(worlds).sort((a,b)=>a[1].localeCompare(b[1]))],f.w,v=>f.w=v,true);
 $('filter-d').onclick=()=>rangeFilter('d');$('filter-e').onclick=()=>rangeFilter('e');$('filter-other').onclick=extra;
 results=filterRoutes(routes,{prefs,view,filters:f,query:$('query').value,order});
 $('count').textContent=results.length+(results.length===1?' route':' routes');
 $('sort').innerHTML=ico('arrow-up-down')+order;
 const filtered=Object.values(f).some(Boolean)||!!$('query').value;
 $('reset').hidden=!filtered&&order==='Featured';
 list.innerHTML=results.map(r=>{
  const active=r===current,saved=prefs.saved.includes(r.k),done=prefs.done.includes(r.k);
  return `<div class="item ${active?'selected':''}" id="row-${r.k}"><button class="pick" data-pick="${r.k}" aria-current="${active}"><span class="thumb">${r.thumb?`<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${r.thumb}" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`:ico('map')}</span><span class="namebox"><strong>${esc(r.n)}</strong><span class="world">${esc(worlds[r.w])}${r.run?' · Run only':''}${r.event?' · Event only':''}</span><span class="rowData"><span>${ico('route')}${len(r.d)}</span><span>${ico('mountain')}${gain(r.e)}</span></span></span></button><div class="rowActions"><button class="book ${saved?'saved':''}" data-save="${r.k}" aria-pressed="${saved}" aria-label="Save ${esc(r.n)}">${ico('bookmark')}</button><button class="complete ${done?'done':''}" data-done="${r.k}" aria-pressed="${done}" aria-label="Mark ${esc(r.n)} complete" title="${done?'Undo completion':'Mark completed'}">${ico(done?'circle-check':'circle')}</button></div></div>`
 }).join('')||`<div class="blank"><strong>${filtered?'No routes match':view==='saved'?'No saved routes yet':'No completed routes yet'}</strong>${filtered?'Try a wider range or a different search.':view==='saved'?'Tap a bookmark to save a route here.':'Mark a route as completed to see it here.'}<br><button class="boxed" id="again">${filtered?'Reset filters':'Explore routes'}</button></div>`;
 if($('again'))$('again').onclick=()=>filtered?reset():switchView('all')
}
list.onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.pick){select(byId.get(b.dataset.pick),true);return}
 const action=b.dataset.done?'done':b.dataset.save?'save':null;
 if(!action)return;
 const r=byId.get(b.dataset[action]),index=results.indexOf(r),focused=document.activeElement===b;
 toggle(action==='save'?'saved':'done',r);
 if(focused){
  const next=results.includes(r)?r:results[Math.min(index,results.length-1)];
  const control=next?$('row-'+next.k)?.querySelector('[data-'+action+']'):$('again');
  control?.focus({preventScroll:true})
 }
};
function toggle(key,r){
 let active=prefs[key].includes(r.k);
 prefs[key]=active?prefs[key].filter(v=>v!==r.k):[...prefs[key],r.k];persist();
 notify(key==='saved'?active?'Removed from saved':'Route saved':active?'Completion removed':'Marked as completed');
 renderList();
 if(!results.includes(current)&&(!phone.matches||!document.body.classList.contains('detailOpen'))){select(results[0],false);history.replaceState(null,'',routeURL(location))}
 else updateActions()
}
function updateActions(){
 if(!current||!$('actions'))return;
 const saved=prefs.saved.includes(current.k),done=prefs.done.includes(current.k);
 $('actions').innerHTML=`<button class="boxed ${done?'done':''}" id="mark" title="${done?'Undo completion':'Mark completed'}" aria-label="${done?'Undo completion':'Mark completed'}" aria-pressed="${done}">${ico('circle-check')}<span>${done?'Completed':'Mark complete'}</span></button><button class="iconBtn ${saved?'saved':''}" aria-label="Save route" id="save" aria-pressed="${saved}" title="Save route">${ico('bookmark')}</button>`;
 $('mark').onclick=()=>toggle('done',current);$('save').onclick=()=>toggle('saved',current)
}
function changeEstimate(){
 const route=current,key=route.run?'jog':'ride',power=!route.run&&prefs.estimateMode==='power';
 const speedFields=`<div id="speedFields"><p>Choose an average speed for this activity, allowing for climbs and any stops.</p><label class="field">Average ${route.run?'running':'cycling'} speed (${km()}/h)<input type="number" step="0.1" min="0.1" max="125" required inputmode="decimal" value="${dist(prefs[key])}" id="pace"></label></div>`;
 openPanel('Estimated time',`<form id="speed"><p>Estimated time includes the lead-in.</p>
 ${route.run?'':`<label class="field">Estimate using<select id="estimateMode"><option value="speed" ${!power?'selected':''}>Average speed</option><option value="power" ${power?'selected':''}>Target W/kg</option></select></label>`}
 ${speedFields}
 ${route.run?'':`<div id="powerFields" hidden><div class="powerInputs"><label class="field">Target power (W/kg)<input id="targetWkg" type="number" min="0.5" max="12" step="0.1" inputmode="decimal" required value="${prefs.targetWkg}"></label><label class="field">Rider weight (kg)<input id="riderKg" type="number" min="30" max="200" step="0.1" inputmode="decimal" required value="${prefs.riderKg}"></label></div>
 <p id="powerPreview" aria-live="polite"></p><p>Approximate solo riding time at steady power, using the route gradient profile where available. Assumes an 8 kg road bike, typical drag and rolling resistance, no drafting or stops. Lead-in gradients and unmapped routes are approximated from distance and climbing. Actual Zwift times may differ.</p><p>Your weight and power settings stay on this device and in your exported backup.</p></div>`}
 <button class="solid">Update time</button></form>`);
 const mode=$('estimateMode');
 function preview(){
  if(!mode||mode.value!=='power')return;
  const wkg=$('targetWkg').valueAsNumber,weight=$('riderKg').valueAsNumber;
  if(!validWkg(wkg)||!validRiderKg(weight)){$('powerPreview').textContent='Enter a valid target and weight.';return}
  const estimate=estimatePowerTime(route,wkg,weight);
  const h=Math.floor(estimate.minutes/60),m=estimate.minutes%60;
  $('powerPreview').textContent=`${estimate.watts} W · Estimated ${h?h+' h ':''}${m} min${estimate.mapped?'':' (approximate terrain)'}`;
 }
 function showMode(){
  const usePower=mode?.value==='power';
  $('speedFields').hidden=usePower;$('pace').disabled=usePower;
  if(mode){
   $('powerFields').hidden=!usePower;
   $('targetWkg').disabled=!usePower;$('riderKg').disabled=!usePower;
   preview();
  }
 }
 if(mode){mode.onchange=showMode;$('targetWkg').oninput=preview;$('riderKg').oninput=preview}
 showMode();
 $('speed').onsubmit=e=>{
  e.preventDefault();
  if(mode?.value==='power'){
   const wkg=$('targetWkg').valueAsNumber,weight=$('riderKg').valueAsNumber;
   if(!validWkg(wkg)||!validRiderKg(weight))return;
   prefs.estimateMode='power';prefs.targetWkg=wkg;prefs.riderKg=weight;
  }else{
   if(!route.run)prefs.estimateMode='speed';
   prefs[key]=+$('pace').value/factor();
  }
  persist();modal.close();select(route,false)
 }
}
const cache=new Map();
function loadTrack(k){
 if(!cache.has(k))cache.set(k,fetch('data/'+k+'.json').then(res=>{if(!res.ok)throw Error(k);return res.json()}).catch(e=>{cache.delete(k);throw e}));
 return cache.get(k)
}
function backToList(){
 document.body.classList.remove('detailOpen');history.replaceState(null,'',routeURL(location));
 if(!results.includes(current))select(results[0],false)
}
addEventListener('popstate',()=>{
 if(location.hash==='#progress'){switchView('progress');return}
 if(view==='progress'){view='all';document.body.classList.remove('progressOpen');$('progress').hidden=true;f=blank();$('query').value='';renderList()}
 const r=routeFromURL(location,byId);
 if(!r)return backToList();
 if(!results.includes(r)){view='all';f=blank();$('query').value='';renderList()}
 if(phone.matches)document.body.classList.add('detailOpen');select(r,false)
});
async function select(r,go){
 const rev=++revision;
 cleanup?.();cleanup=null;
 if(current){$('row-'+current.k)?.classList.remove('selected');$('row-'+current.k)?.querySelector('.pick').setAttribute('aria-current','false')}
 current=r;detail.scrollTop=0;
 if(!r){document.body.classList.remove('detailOpen');detail.innerHTML='<div class="blank">Choose a route to see its map and elevation.</div>';return}
 if(go){
  if(phone.matches){document.body.classList.add('detailOpen');history.pushState({detail:true},'',routeURL(location,r.k))}
  else history.replaceState(null,'',routeURL(location,r.k))
 }
 $('row-'+r.k)?.classList.add('selected');$('row-'+r.k)?.querySelector('.pick').setAttribute('aria-current','true');
 const pace=prefs[r.run?'jog':'ride'],power=!r.run&&prefs.estimateMode==='power'?estimatePowerTime(r,prefs.targetWkg,prefs.riderKg):null;
 const mins=power?power.minutes:Math.max(1,Math.round((r.d+r.l)/pace*60));
 const basis=power?`at ${prefs.targetWkg} W/kg (${power.watts} W)${power.mapped?'':' · approx. terrain'}`:`at ${+dist(pace)} ${km()}/h`;
 const stat=(icon,label,number,unit,button=false)=>{
  const tag=button?'button':'div';
  return `<${tag} class="stat" ${button?'id="estimate" title="Change time estimate"':''}><span>${ico(icon)}${label}${button?ico('chevron-down'):''}</span><strong>${number} <small>${unit}</small></strong></${tag}>`
 };
 const guide=r.guide?`<a href="${esc(r.guide)}" target="_blank" rel="noopener">Route guide ${ico('external-link')}</a>`:'';
 detail.innerHTML=`<div class="inner"><button id="back" class="back">${ico('arrow-left')}Back to routes</button>
 <div class="meta"><b>${ico('map-pin')}${esc(worlds[r.w])}</b><i></i>${r.run?'Run only':'Cycling'}<i></i>${r.loop?'Loop':'Point to point'}${r.event?'<i></i>Event only':''}</div>
 <div class="title"><h1>${esc(r.n)}</h1><div id="actions" class="actions"></div></div>
 <div class="stats">${stat('route','Distance',dist(r.d),km())}${stat('mountain','Elevation',fmt(ht(r.e)),metres())}${stat('flag','Lead-in',r.l<.1?fmt(ht(r.l*1000)):dist(r.l,r.l<1?2:1),r.l<.1?metres():km())}${stat('timer','Est. time',mins>=60?`${Math.floor(mins/60)} <small>h</small> ${String(mins%60).padStart(2,'0')}`:mins,'min',true)}</div>
 <div class="map" id="map"><div class="loading">Loading map…</div></div><div id="profile"></div>
 <div class="rideNotes"><span>With lead-in · ${len(r.l+r.d)} · ${gain(r.e+r.g)} · ${basis}</span>${guide}</div>
 ${r.seg.length?`<details><summary>Segments (${r.seg.length})</summary>${r.seg.map(([name,a,b,t])=>`<div class="seg">${ico(t==='climb'?'mountain':'zap')}${esc(name)} <span>${dist(a)}–${len(b)}</span></div>`).join('')}</details>`:''}</div>`;
 $('back').onclick=()=>history.state?.detail?history.back():backToList();$('estimate').onclick=changeEstimate;updateActions();
 if(!r.thumb){
  $('map').innerHTML=`<div class="loading">${ico('map')}<strong>Map and profile unavailable</strong><span>${r.k.includes('portal')?'The selected Climb Portal climb adds distance and elevation.':'The catalogue does not include a track for this route.'}</span></div>`;return
 }
 try{
  const [p,w]=await Promise.all([loadTrack(r.k),loadTrack('world-'+r.w)]);
  if(rev===revision)cleanup=displayTrack(r,p,w,{$,ico,esc,modal,prefs,persist,openPanel,miles,km,metres,ht,gain,len,dist})
 }catch(err){
  if(rev!==revision)return;console.error(err);
  $('map').innerHTML='<div class="loading"><strong>Couldn’t load the track</strong><span>Check your internet connection. Offline maps are available for previously opened routes.</span><button class="boxed" id="retry">Retry</button></div>';$('retry').onclick=()=>select(r,false)
 }
}
if(location.hash==='#progress')switchView('progress');
else{
 const first=routeFromURL(location,byId);
 if(first&&phone.matches)document.body.classList.add('detailOpen');
 renderList();select(first||results[0],false);
 if(first&&!phone.matches)$('row-'+first.k)?.scrollIntoView({block:'nearest'});
}

