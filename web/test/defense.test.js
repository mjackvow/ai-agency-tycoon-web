import test from 'node:test';
import assert from 'node:assert/strict';
import {createDefenseModel,findRoute} from '../src/defense.js';

test('routes cannot wrap columns and bypass blocked cells',()=>{
  assert.deepEqual(findRoute(11,12,new Set([10])),[11,23,22,21,20,19,18,17,16,15,14,13,12]);
  assert.equal(findRoute(24,35,new Set([35])),null);
});

test('placement preserves a live route, repairs are paid, entrances are reserved',()=>{
  const m=createDefenseModel();
  assert.match(m.act(24,'turret'),/reserved/);
  m.state.towers=new Map(Array.from({length:8},(_,i)=>[i*12+3,'firewall']));
  const credits=m.state.money;
  assert.match(m.act(99,'firewall'),/open route/);
  assert.equal(m.state.money,credits);
  m.state.health[0]=70;
  assert.equal(m.act(35,'repair'),'Core repaired.');
  assert.equal(m.state.health[0],100);
});

test('a defended arena can survive all three waves',()=>{
  const m=createDefenseModel();
  m.act(41,'turret');m.act(65,'turret');
  for(let wave=1;wave<=3;wave++){
    assert.equal(m.start(),true);
    for(let i=0;i<1800&&(m.state.spawnLeft||m.state.enemies.length);i++)m.tick(.04);
    if(wave===1){m.act(53,'turret');m.act(76,'turret');}
  }
  assert.equal(m.state.result,true);
  assert.equal(m.start(),false);
});
