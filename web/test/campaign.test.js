import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaign, makeNetwork, networkSolved, rotate, TASKS, CHAPTERS} from '../src/campaign.js';
import base from '../../Content/Data/DT_CampaignTasks.json' with {type:'json'};

test('chapter data has distinct 145 objectives and reciprocal solvable networks',()=>{
 assert.deepEqual(CHAPTERS.map(c=>c.count),[15,20,25,25,30,30]);
 assert.equal(TASKS.length,145);
 assert.equal(new Set(TASKS.map(t=>t.Name)).size,145);
 const layouts=new Set();
 for(const row of TASKS.filter(x=>x.Kind==='Network')){
    const {mask,solved}=makeNetwork(row.Order);layouts.add(solved.join());
    assert(!networkSolved(mask));assert(networkSolved(solved));
    const dangling=solved.slice();dangling[3]=rotate(dangling[3]);assert(!networkSolved(dangling));
    assert(solved.every((v,i)=>[0,1,2,3].some(n=>rotate(mask[i],n)===v)));
 }
 assert(layouts.size>=3);
});
const doors=['GarageDoor','CityDoor','FacilityDoor','DesertDoor','HQDoor'];
test('all campaign chapters, timers, quality promises and endless repeatability persist',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 let time=10000;const setup=()=>createCampaign({storage,now:()=>time});let c=setup();
 for(const door of doors)assert(!c.interact(door).ok);
 for(const row of TASKS){
    if(row.Name==='RenewContract'){c=setup();assert(c.state.remainingSeconds>0);assert(!c.interact(row.StationTag).ok);time+=60000;}
    if(c.state.nextStation!==row.StationTag){assert(doors.includes(c.state.nextStation));assert(c.interact(c.state.nextStation).ok);}
    assert.equal(c.state.nextStation,row.StationTag);
    let a=c.interact(row.StationTag);assert(a.ok,`Failed ${row.Title} via ${row.StationTag}`);
    if(row.Kind!=='Interaction'){
     if(row.Name==='FirstClient'){c.cancel();assert(!c.complete(a.token).ok);a=c.interact(row.StationTag);}
     assert(c.complete(a.token,row.Name==='FirstClient'?{promise:'QA evidence',quality:4}:undefined).ok);assert(!c.complete(a.token).ok);
    }
 }
 c=setup();assert.equal(c.state.completed.length,145);assert.equal(c.state.owned,true);
 assert.equal(c.state.promises[0].status,'fulfilled');assert.equal(c.state.quality,74);assert(c.state.endless);
 const a=c.interact('HQTerminal');assert(a.ok);assert(c.complete(a.token).ok);
 c=setup();assert.equal(c.state.endlessCompleted,1);assert.equal(c.state.objective.Name,'Endless1');
});
test('legacy completed campaigns keep all rewards, ownership and access',()=>{
 const storage={getItem:()=>JSON.stringify({completed:base.map(t=>t.Name),cash:4350,gates:{PilotDeployment:1},openDoors:['GarageDoor','FacilityDoor']})};
 const c=createCampaign({storage});
 assert.equal(c.state.cash,4350);assert.equal(c.state.owned,true);
 assert.deepEqual(c.state.openDoors,['GarageDoor','CityDoor','FacilityDoor']);
 assert(c.state.completed.includes('WireBedroom'));assert.equal(c.state.objective.StationTag,'GamingPC');
});
