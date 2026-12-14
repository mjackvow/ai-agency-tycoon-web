import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSaves} from '../src/saves.js';
function storage(){const s=new Map();return {getItem:k=>s.get(k)??null,setItem:(k,v)=>s.set(k,v)};}
test('original campaign is only inherited by first slot',()=>{
 const s=storage();s.setItem('agency-tycoon:campaign:v1','{"completed":["CollectParts"]}');
 const saves=createSaves(s);assert.match(saves.namespace().getItem('agency-tycoon:campaign:v1'),/CollectParts/);
 const first=saves.current;
 const next=saves.create({company:'Second'});assert.equal(next.ok,true);
 assert.equal(saves.namespace().getItem('agency-tycoon:campaign:v1'),null);
 const restarted=createSaves(s);assert.equal(restarted.current,next.id);assert.equal(restarted.profile().company,'Second');
 assert(restarted.select(first));assert.match(restarted.namespace().getItem('agency-tycoon:campaign:v1'),/CollectParts/);
});
test('legacy must be earned; new company preserves original record',()=>{
 const saves=createSaves(storage());const parent=saves.current;saves.updateProfile({company:'Empire'});
 assert.equal(saves.create({parent,benefit:'capital'}).ok,false);
 saves.saveMeta({legacyReady:true});assert.equal(saves.create({parent,benefit:'reputation'}).ok,true);
 assert.equal(saves.record.benefit,'reputation');
 assert(saves.select(parent));assert.equal(saves.profile().company,'Empire');assert.equal(saves.meta().legacyReady,true);
});
