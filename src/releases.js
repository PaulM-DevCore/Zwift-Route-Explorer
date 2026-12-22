// Public-facing release history, newest first. Add worthwhile rider-facing
// changes here, bump the version and keep the previous entries.
export const releases = [
 {version:'1.1.0',date:'2026-12-22',changes:[
  {icon:'zap',title:'Power-based ride estimates',description:'Estimate cycling time using your target W/kg and rider weight.'},
  {icon:'plus',title:'Home Screen quick tip',description:'Install Route Explorer more easily from your phone’s browser.'},
  {icon:'compass',title:'Improved mobile navigation',description:'Clearer menus and labels that fit smaller screens.'},
  {icon:'info',title:'Version history and update reminders',description:'Review what has changed before updating, or remind yourself tomorrow.'}
 ]},
 {version:'1.0.0',date:null,changes:[
  {title:'Explore routes, maps and elevation profiles'},
  {title:'Save routes and mark rides as completed'},
  {title:'Track progress by world'},
  {title:'Offline access and progress backups'},
  {title:'Independent Route Explorer branding'}
 ]}
];
export const currentVersion=releases[0].version;

// A waiting worker sends the metadata from its own cached release, not a
// possibly newer deployment on the network.
export function validReleaseHistory(history){
 if(!Array.isArray(history)||history.length===0||history.length>200)return false;
 const seen=new Set();
 return history.every(entry=>{
  if(!entry||typeof entry.version!=='string'||!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(entry.version)||seen.has(entry.version))return false;
  seen.add(entry.version);
  if(entry.date!==null&&(typeof entry.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)||!Number.isFinite(Date.parse(entry.date))))return false;
  return Array.isArray(entry.changes)&&entry.changes.length>0&&entry.changes.length<=40&&entry.changes.every(change=>
   change&&typeof change.title==='string'&&change.title.length>0&&change.title.length<=180&&
   (change.description===undefined||typeof change.description==='string'&&change.description.length<=1000)&&
   (change.icon===undefined||typeof change.icon==='string'&&change.icon.length<=50));
 });
}
