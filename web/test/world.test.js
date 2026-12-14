import assert from 'node:assert/strict';
import test from 'node:test';
import { Scene } from 'three';
import { createWorld } from '../src/world.js';
import {TASKS} from '../src/campaign.js';
const ranges=[[-8,0],[0,11],[25,36],[11,25],[36,50],[50,61]];
test('each campaign objective is placed in its unlocked physical chapter',()=>{
 const world=createWorld(new Scene());
 for (const task of TASKS) {
   const point=world.stations.find(station=>station.id===task.StationTag);
   const [low,high]=ranges[task.Episode-1];
   assert(point&&point.x>=low&&point.x<high,`${task.Name} has no accessible ${task.StationTag}`);
 }
});
test('spawns avoid furniture and every gate clears collision after opening',()=>{
 const world=createWorld(new Scene()),doors=['GarageDoor','CityDoor','FacilityDoor','DesertDoor','HQDoor'];
 const before=world.obstacles.length;
 for(const point of world.stages)assert(!world.obstacles.some(o=>point.x>o.minX-.24&&point.x<o.maxX+.24&&point.z>o.minZ-.24&&point.z<o.maxZ+.24),point.id);
 for(let i=0;i<7;i++)world.update({openDoors:doors,completed:[]},.1,37.4);
 assert.equal(world.obstacles.length,before-5);
 world.setViewMode('tycoon');
 world.update({openDoors:[],completed:[]},.04,-4);
 assert.equal(world.obstacles.length,before);
});

test('all stations have a collision-free interaction approach from their room spawn',()=>{
  const w=createWorld(new Scene());
  for(let i=0;i<7;i++)w.update({completed:[],openDoors:['GarageDoor','CityDoor','FacilityDoor','DesertDoor','HQDoor']},.1);
  const blocked=(x,z,r)=>w.obstacles.some(o=>x>o.minX-r&&x<o.maxX+r&&z>o.minZ-r&&z<o.maxZ+r);
  // Flood each room at 20 cm spacing then validate a visible nearest point for each objective.
  for(const [idx,[lo,hi]] of ranges.entries()){
    const {x,z}=w.stages[idx], sx=Math.round(x*5),sz=Math.round(z*5);
    const q=[[sx,sz]],visited=new Set([`${sx},${sz}`]);
    for(let i=0;i<q.length;i++)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const xx=q[i][0]+a,zz=q[i][1]+b,key=`${xx},${zz}`;
      if(visited.has(key)||xx/5<lo+.1||xx/5>hi-.1||zz<-16||zz>16||blocked(xx/5,zz/5,.24))continue;
      visited.add(key);q.push([xx,zz]);
    }
    const targets=new Set(TASKS.filter(t=>t.Episode===idx+1).map(t=>t.StationTag));
    for(const id of targets){
      const t=w.stations.find(s=>s.id===id);
      assert(q.some(([X,Z])=>{
        const dx=t.x-X/5,dz=t.z-Z/5,length=Math.hypot(dx,dz);
        if(length<.1||length>2.65)return false;
        for(let a=.12;a<length-.36;a+=.12)if(blocked(X/5+dx*a/length,Z/5+dz*a/length,.025))return false;
        return true;
      }),id+' not reachable in chapter '+(idx+1));
    }
  }
});
