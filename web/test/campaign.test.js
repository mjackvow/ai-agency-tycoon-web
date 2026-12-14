import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaign, makeNetwork, networkSolved, rotate, TASKS} from '../src/campaign.js';

test('network requires reciprocal ports, both sinks and no disconnected active tiles',()=>{
  for(const row of TASKS.filter(x=>x.Kind==='Network')){
    const {mask,solved}=makeNetwork(row.Order);
    assert(!networkSolved(mask));
    assert(networkSolved(solved));
    const dangling=solved.slice();dangling[3]=rotate(dangling[3]);
    assert(!networkSolved(dangling));
    const disconnected=solved.slice();disconnected[0]=4;
    assert(!networkSolved(disconnected));
    assert(solved.every((v,i)=>[0,1,2,3].some(n=>rotate(mask[i],n)===v)));
  }
});

test('complete all 12 objectives with locked doors, checkpoint reload and one-time rewards',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  let time=10000;
  const setup=()=>createCampaign({storage,now:()=>time});
  let c=setup();
  assert(!c.interact('GarageDoor').ok);
  assert(!c.interact('FacilityDoor').ok);
  assert(!c.interact('BedroomBench').ok);
  for(const row of TASKS){
    if(row.Name==='RenewContract'){
      c=setup();
      assert.equal(c.state.remainingSeconds,60);
      assert(!c.interact(row.StationTag).ok);
      time+=60000;
      assert.equal(c.state.remainingSeconds,0);
    }
    if(row.Name==='GarageUplink'){
      assert.equal(c.state.nextStation,'GarageDoor');
      assert(!c.interact(row.StationTag).ok);
      assert(c.interact('GarageDoor').ok);
    }
    if(row.Name==='FacilityCommission'){
      assert.equal(c.state.nextStation,'FacilityDoor');
      assert(!c.interact(row.StationTag).ok);
      assert(c.interact('FacilityDoor').ok);
    }
    assert.equal(c.state.nextStation,row.StationTag);
    let attempt=c.interact(row.StationTag);
    assert(attempt.ok);
    if(row.Kind!=='Interaction'){
      assert(c.busy);
      if(row.Name==='FirstClient'){
        c.cancel();
        assert(!c.complete(attempt.token).ok);
        attempt=c.interact(row.StationTag);
      }
      assert(c.complete(attempt.token).ok);
      assert(!c.complete(attempt.token).ok);
    }
  }
  c=setup();
  assert.deepEqual(c.state.completed,TASKS.map(x=>x.Name));
  assert.deepEqual(c.state.openDoors,['GarageDoor','FacilityDoor']);
  assert.equal(c.state.cash,TASKS.reduce((p,n)=>p+n.CashReward,0));
  assert.equal(c.state.owned,true);
  assert.equal(c.state.nextStation,null);
});
