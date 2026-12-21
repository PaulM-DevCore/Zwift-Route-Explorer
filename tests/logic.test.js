import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults, normalisePreferences, createBackup, parseBackup, mergeBackup, readPreferences, writePreferences, STORAGE_KEY} from '../src/preferences.js';
import {prepareRoutes, blank, filterRoutes} from '../src/filters.js';
import {routeURL, routeFromURL} from '../src/navigation.js';

test('preserve old settings and discard malformed fields',()=>{
 const old={saved:['route-a','route-a'],done:null,ride:0,jog:11,miles:true,layer:{terrain:false},unexpected:'no'};
 assert.deepEqual(normalisePreferences(old),{...defaults(),saved:['route-a'],jog:11,miles:true,layer:{terrain:false,roads:true,labels:true}});
 assert.deepEqual(readPreferences({getItem:()=>'{bad json'}),defaults());
});
test('browser storage uses existing key and portable backups round-trip',()=>{
 let value;
 const store={getItem:k=>{assert.equal(k,STORAGE_KEY);return value},setItem:(k,v)=>{assert.equal(k,STORAGE_KEY);value=v}};
 const prefs={...defaults(),done:['route-a'],saved:['route-b'],miles:true};
 writePreferences(store,prefs);
 assert.deepEqual(readPreferences(store),prefs);
 assert.deepEqual(parseBackup(createBackup(prefs)),prefs);
 assert.equal(STORAGE_KEY,'atlas-v1');
 const originalBackup={app:'zwift-route-explorer',version:1,preferences:prefs};
 assert.deepEqual(parseBackup(JSON.stringify(originalBackup)),prefs);
});
test('backup merges progress and rejects malformed imports',()=>{
 const current={...defaults(),done:['route-a'],saved:['route-b']};
 const imported={...defaults(),done:['route-a','route-c'],saved:['route-d'],ride:32};
 assert.deepEqual(mergeBackup(current,imported),{...imported,done:['route-a','route-c'],saved:['route-b','route-d']});
 for(const text of ['{}','invalid',JSON.stringify({app:'zwift-route-explorer',version:1,preferences:{done:[]}})]) {
  assert.throws(()=>parseBackup(text));
 }
});
test('searches names, segments and worlds, combines filters and sorts',()=>{
 const routes=prepareRoutes([
  {k:'a',n:'Café Loop',w:'world',d:12,e:100,run:false,event:false,thumb:'M0 0',seg:[['Climb']]},
  {k:'b',n:'Run',w:'world',d:8,e:40,run:true,event:false,thumb:'',seg:[]},
  {k:'c',n:'Event',w:'other',d:30,e:300,run:false,event:true,thumb:'M0 0',seg:[]}
 ],{world:'Watopia',other:'London'});
 const options={prefs:{...defaults(),done:['a'],saved:['c']},view:'all',filters:blank(),query:'',order:'Shortest'};
 assert.deepEqual(filterRoutes(routes,options).map(r=>r.k),['b','a','c']);
 assert.deepEqual(filterRoutes(routes,{...options,query:'cafe climb watopia'}).map(r=>r.k),['a']);
 assert.deepEqual(filterRoutes(routes,{...options,filters:{...blank(),sport:'bike',hide:true,free:true}}),[]);
 assert.deepEqual(filterRoutes(routes,{...options,view:'saved'}).map(r=>r.k),['c']);
});
test('route links preserve hosting subdirectories and query string',()=>{
 const location={pathname:'/Zwift-Route-Explorer/',search:'?x=1',hash:'#route-a'};
 const route={k:'route-a'};
 assert.equal(routeURL(location,'route-b'),'/Zwift-Route-Explorer/?x=1#route-b');
 assert.equal(routeURL(location),'/Zwift-Route-Explorer/?x=1');
 assert.equal(routeFromURL(location,new Map([['route-a',route]])),route);
});

import {summariseProgress} from '../src/progress.js';

test('progress counts each completed route once, filters activity and ignores unknown IDs',()=>{
 const routes=[
  {k:'a',w:'watopia',run:false,d:12.5,e:100},
  {k:'b',w:'watopia',run:false,d:8,e:50},
  {k:'c',w:'london',run:false,d:20,e:220},
  {k:'d',w:'london',run:true,d:5,e:20}
 ];
 const worlds={watopia:'Watopia',london:'London',empty:'Empty'};
 const prefs={done:['a','a','c','d','unknown'],saved:['a','b','unknown']};
 const bike=summariseProgress(routes,worlds,prefs,'bike');
 assert.equal(bike.total,3);
 assert.equal(bike.done,2);
 assert.equal(bike.remaining,1);
 assert.equal(bike.distance,32.5);
 assert.equal(bike.elevation,320);
 assert.equal(bike.savedRemaining,1);
 assert.equal(bike.worldsComplete,1);
 assert.equal(bike.worlds.length,2);
 assert.equal(bike.worlds.find(w=>w.id==='watopia').fraction,.5);
 const run=summariseProgress(routes,worlds,prefs,'run');
 assert.equal(run.total,1);
 assert.equal(run.done,1);
 assert.equal(run.distance,5);
 assert.equal(summariseProgress(routes,worlds,prefs,'all').done,3);
 assert.equal(summariseProgress([],worlds,prefs).fraction,0);
});
