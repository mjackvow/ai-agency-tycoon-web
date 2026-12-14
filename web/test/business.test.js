import test from 'node:test';
import assert from 'node:assert/strict';
import {createBusiness} from '../src/business.js';
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};
test('campaign earnings arrive once; legacy carries only the selected benefit',()=>{
 const storage=memory();let m=createBusiness({storage});
 m.syncCampaign({cash:4000,chapter:2});m.syncCampaign({cash:4000,chapter:2});
 assert.equal(m.state.cash,4000);assert.ok(m.state.available);
 m.grantLegacy(2);m.grantLegacy(3);assert.equal(m.state.cash,5000);assert.equal(m.state.backup,1);
 m=createBusiness({storage});m.syncCampaign({cash:4300,chapter:3});assert.equal(m.state.cash,5300);
});
test('weekly billing, capacity, challenge, construction and revenue persist',()=>{
 const storage=memory();let m=createBusiness({storage});
 m.syncCampaign({cash:6000,chapter:2});
 assert.ok(m.hire('Delivery').ok);assert.ok(m.upgrade('cooling').ok);assert.ok(m.expand().ok);
 const [easy,medium]=m.state.offers;assert.ok(m.accept(easy.id).ok);assert.ok(m.accept(medium.id).ok);assert.equal(m.accept(easy.id).ok,false);
 m.nextWeek();assert.equal(m.state.week,2);assert.ok(m.state.revenue>0&&m.state.expense>0);assert.equal(m.state.profit,m.state.revenue-m.state.expense);
 m=createBusiness({storage});assert.equal(m.state.contracts.length,2);assert.equal(m.state.building.remaining,1);
 m.nextWeek();assert.equal(m.state.site,1);assert.equal(m.state.building,null);
});
test('business incidents gate a week and impact cash, but practice cannot cause a loss',()=>{
 let m=createBusiness({storage:memory()});m.syncCampaign({cash:6000,chapter:2});
 for(let i=0;i<5;i++)assert.ok(m.nextWeek().ok);
 assert.ok(m.state.incident); assert.equal(m.nextWeek().ok,false);
 const after=m.state.cash,fee=m.state.incident.cost;
 assert.ok(m.finishIncident({won:false}).ok);assert.equal(m.state.cash,after-fee);assert.ok(m.state.recovery);
 assert.equal(m.finishIncident({won:false}).ok,false);
 assert.ok(m.recover().ok);assert.equal(m.state.recovery,null);
 for(let i=0;i<5;i++)m.nextWeek();
 const old=m.state.cash,bonus=m.state.incident.bonus;
 assert.ok(m.finishIncident({won:true}).ok);assert.equal(m.state.cash,old+bonus);
});
test('corrupt state falls back without throwing and hardens all future actions',()=>{
 const storage=memory();storage.setItem('agency-tycoon:business:v1',JSON.stringify({site:500,week:-900,cash:'oops',staff:[null,{role:'fake'}],contracts:[{}]}));
 const m=createBusiness({storage});assert.equal(m.state.site,5);assert.equal(m.state.week,1);assert.equal(m.state.cash,0);
 assert.equal(m.upgrade('made_up').ok,false);assert.equal(m.hire('Sales').ok,false);
});

test('the garage story incident is one-time and not retroactive on older endgame saves',()=>{
 const a=createBusiness();
 a.syncCampaign({chapter:2,cash:2100,completed:['GarageUplink']});
 assert.equal(a.state.incident.type,'grid');
 assert(a.finishIncident({won:true}).ok);
 a.syncCampaign({chapter:2,cash:2200,completed:['GarageUplink']});
 assert.equal(a.state.incident,null);
 const b=createBusiness();
 b.syncCampaign({chapter:6,endless:true,cash:15000,completed:['GarageUplink']});
 assert.equal(b.state.incident,null);
 assert(b.buyLifestyle('pc').ok);
 assert.equal(b.state.lifestyle[0],'pc');
 assert.equal(b.buyLifestyle('pc').ok,false);
});
