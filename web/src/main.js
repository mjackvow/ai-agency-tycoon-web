import * as THREE from 'three';
import { createWorld } from './world.js';
import { createCampaign } from './campaign.js';
import './style.css';

const el = id => document.getElementById(id);
const view=el('view'), hud=document.querySelector('.hud');
const puzzle=el('puzzle'), strike=el('strike'), guide=el('guide');
const money=new Intl.NumberFormat('en',{style:'currency',currency:'USD',maximumFractionDigits:0});
const mobile=matchMedia('(pointer:coarse)').matches;
const low=mobile || (navigator.hardwareConcurrency ?? 8) <= 4;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x1a2631);
scene.fog=new THREE.FogExp2(0x1a2631,.024);
let renderer;
try {
  renderer=new THREE.WebGLRenderer({antialias:!low,powerPreference:'default'});
} catch {
  document.querySelector('.launch-actions').hidden=true;
  el('availability').textContent='3D needs WebGL 2. Try a current browser with hardware graphics enabled.';
}
const camera=new THREE.PerspectiveCamera(68,1,.055,56);
camera.rotation.order='YXZ';
const pos=new THREE.Vector3(-4,1.66,-1.7);
let yaw=0, pitch=0, focus=null, active=false, cleanupDefense=null, statusUntil=0, lastHud=0;
const pressed=new Set(), pointerMoves=new Map();
let liveStick=null, stickX=0, stickY=0;
const world=renderer?createWorld(scene):null;
const campaign=createCampaign({
  onChange(_,message) { if(message) say(message); },
  onOverlay(node) {
    puzzle.replaceChildren(); puzzle.hidden=!node;
    if(node) {
      document.exitPointerLock?.();
      clearInputs();
      puzzle.append(node);
      (node.querySelector('button:not(:disabled)') ?? node).focus?.();
    } else view.focus({preventScroll:true});
  }
});
function say(message) {
  if(typeof message!=='string' || !message) return;
  el('status').textContent=message; statusUntil=performance.now()+4800;
}
function clearInputs() {
  pressed.clear();
  pointerMoves.clear();
  resetStick();
}
function resetStick() {
  liveStick=null; stickX=0; stickY=0;
  el('stick').style.setProperty('--jx','0px'); el('stick').style.setProperty('--jy','0px');
}
function paused() { return !active||!puzzle.hidden||!strike.hidden||guide.open||document.hidden; }
function interact() {
  if(paused()||!focus) return;
  const result=campaign.interact(focus.id);
  if(result?.message) say(result.message);
}
function openGuide() { clearInputs(); document.exitPointerLock?.(); if(!guide.open) guide.showModal(); }
async function enterDefense() {
  if(paused()) return;
  clearInputs(); document.exitPointerLock?.();
  strike.hidden=false;
  strike.textContent='Loading Cyber Strike…';
  const mod=await import('./defense.js').catch(()=>null);
  strike.replaceChildren();
  if(!mod) { strike.hidden=true; say('Cyber Strike could not load. Try again.'); return; }
  cleanupDefense=mod.mountDefense(strike,{
    onExit() {
      cleanupDefense?.(); cleanupDefense=null; strike.replaceChildren(); strike.hidden=true; view.focus();
    },
    onFinish(result) { if(result?.won) say('Cyber Strike cleared. Your campaign progress is unchanged.'); }
  });
}
el('help').onclick=openGuide; el('intro-controls').onclick=openGuide;
el('defense').onclick=enterDefense; el('use').onclick=interact;
el('start').onclick=()=>{
  if(!renderer) return;
  active=true; el('intro').hidden=true; hud.hidden=false;
  view.focus({preventScroll:true});
};
view.tabIndex=0;
const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft']);
window.addEventListener('keydown', e=>{
  if(paused() || (e.target instanceof HTMLButtonElement && ['Space','Enter'].includes(e.code))) return;
  if(movement.has(e.code)) { e.preventDefault(); pressed.add(e.code); }
  else if(!e.repeat && e.code==='KeyE') interact();
  else if(!e.repeat && e.code==='KeyC') enterDefense();
});
window.addEventListener('keyup', e=>pressed.delete(e.code));
window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',clearInputs);
function rotate(dx,dy) {
  yaw+=dx*.0032; pitch=THREE.MathUtils.clamp(pitch-dy*.003,-1.12,1.12);
}
document.addEventListener('mousemove',e=>{
  if(!paused()&&document.pointerLockElement===view) rotate(e.movementX,e.movementY);
});
view.addEventListener('pointerdown',e=>{
  if(paused()||e.button!==0 || document.pointerLockElement) return;
  pointerMoves.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0});
  view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove',e=>{
  const p=pointerMoves.get(e.pointerId); if(!p||paused()) return;
  const dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;p.travel+=Math.abs(dx)+Math.abs(dy);rotate(dx,dy);
});
view.addEventListener('pointerup',e=>{
  const p=pointerMoves.get(e.pointerId);pointerMoves.delete(e.pointerId);
  if(!paused()&&p&&p.travel<5&&e.pointerType==='mouse'&&view.requestPointerLock) {
    try { view.requestPointerLock()?.catch?.(()=>{}); } catch { /* drag still works */ }
  } else if(!paused()&&p&&p.travel<6&&e.pointerType!=='mouse'&&focus) interact();
});
view.addEventListener('pointercancel',e=>pointerMoves.delete(e.pointerId));
const stick=el('stick');
function handleStick(e) {
  const rect=stick.getBoundingClientRect(), range=rect.width*.34;
  const dx=e.clientX-rect.left-rect.width/2, dy=e.clientY-rect.top-rect.height/2;
  const bound=Math.max(Math.hypot(dx,dy),range);
  stickX=dx/bound; stickY=-dy/bound;
  stick.style.setProperty('--jx',stickX*range+'px'); stick.style.setProperty('--jy',-stickY*range+'px');
}
stick.addEventListener('pointerdown',e=>{ if(!paused()&&liveStick===null){liveStick=e.pointerId;stick.setPointerCapture(e.pointerId);handleStick(e);} });
stick.addEventListener('pointermove',e=>{if(e.pointerId===liveStick)handleStick(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{if(e.pointerId===liveStick)resetStick();});
for(const key of document.querySelectorAll('[data-key]')) {
  key.addEventListener('pointerdown',e=>{ e.preventDefault(); key.setPointerCapture(e.pointerId); pressed.add(key.dataset.key); });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])key.addEventListener(type,()=>pressed.delete(key.dataset.key));
}
const wallParts=[0,11], radius=.24;
const pointBlocked=(x,z,state,r=radius)=>{
  if(x<-7.87+r||x>24.87-r||z<-3.45+r||z>3.45-r) return true;
  for(const w of wallParts)if(Math.abs(x-w)<r+.1) {
    const door=w===0?'GarageDoor':'FacilityDoor';
    if(!(state.openDoors??[]).includes(door)||z<-2.9+r||z>-.5-r) return true;
  }
  return (world.obstacles??[]).some(o => x>o.minX-r && x<o.maxX+r && z>o.minZ-r && z<o.maxZ+r);
};
const rayClear=(x,z,state)=>{
  const dx=x-pos.x,dz=z-pos.z, dist=Math.hypot(dx,dz);
  for(let t=.12;t<dist-.36;t+=.12) if(pointBlocked(pos.x+dx*t/dist,pos.z+dz*t/dist,state,.025))return false;
  return true;
};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
function updateHud(state,ms) {
  const forwards=new THREE.Vector2(Math.sin(yaw),Math.cos(yaw));
  focus=null;
  let best=Infinity;
  for(const s of world.stations??[]) {
    if((state.openDoors??[]).includes(s.id)) continue;
    const dx=s.x-pos.x,dz=s.z-pos.z,len=Math.hypot(dx,dz);
    const isDoor=s.id.endsWith('Door');
    if(len>(isDoor?2:2.65)||len<.1)continue;
    const dot=(dx*forwards.x+dz*forwards.y)/len;
    if(dot<.68||(!isDoor&&!rayClear(s.x,s.z,state)))continue;
    const score=len+2*(1-dot);
    if(score<best){best=score;focus=s;}
  }
  el('use').hidden=!focus;
  if(focus) el('use').textContent=(mobile?'Use ':'[E] ')+focus.label;
  if(ms-lastHud<95)return;lastHud=ms;
  const rooms=['01 / THE BEDROOM','02 / GARAGE WORKSHOP','03 / DATA CENTER'];
  el('zone').textContent=rooms[pos.x<0?0:pos.x<11?1:2];
  const objective=state.objective;
  el('objective').textContent=state.owned?'Data center acquired':typeof objective==='string'?objective:(objective?.Title ?? objective?.title ?? objective?.name ?? 'Build your AI agency');
  el('description').textContent=state.remainingSeconds>0?`Pilot deploying · ${state.remainingSeconds}s remaining`:objective?.Story ?? objective?.description ?? '';
  el('progress').textContent=`${state.completed?.length??0}/12 OBJECTIVES`;
  el('cash').textContent=money.format(state.cash??0);
  if(ms>statusUntil)el('status').textContent='';
  let next=world.stations.find(s=>s.id===state.nextStation);
  if(next) {
    if(pos.x<0&&next.x>0&&!(state.openDoors??[]).includes('GarageDoor'))next=world.stations.find(s=>s.id==='GarageDoor');
    else if(pos.x<11&&next.x>11&&!(state.openDoors??[]).includes('FacilityDoor'))next=world.stations.find(s=>s.id==='FacilityDoor');
  }
  el('radar').hidden=!next;
  if(next) {
    const dx=next.x-pos.x,dz=next.z-pos.z;
    el('arrow').style.transform=`rotate(${wrap(Math.atan2(dx,dz)-yaw)}rad)`;
    el('distance').textContent=`${next.label} · ${Math.hypot(dx,dz).toFixed(1)} m`;
  }
}

if(renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1.15:1.65));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.22;
  renderer.shadowMap.enabled=!low;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  view.append(renderer.domElement);
  const resize=()=>{
    const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);
    camera.aspect=w/h;camera.fov=w<h?74:64;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  };
  new ResizeObserver(resize).observe(view);resize();
  renderer.domElement.addEventListener('webglcontextlost',e=>{ e.preventDefault(); say('Graphics paused. Reload this page if the view does not return.'); });
  if(mobile)document.body.classList.add('touch');
  if(mobile)el('hint').textContent='Move on the left · Drag the scene to look';
  let previous=performance.now(),lastRender=0, bob=0;
  window.requestAnimationFrame(function frame(ms) {
    window.requestAnimationFrame(frame);
    if(document.hidden || !strike.hidden) { previous=ms; return; }
    if(low&&ms-lastRender<1000/33) return;
    lastRender=ms;
    const dt=Math.min(.045,(ms-previous)/1000);previous=ms;
    const state=campaign.state;
    if(!paused()) {
      const has=(...codes)=>codes.some(c=>pressed.has(c))?1:0;
      let fw=has('KeyW','ArrowUp')-has('KeyS','ArrowDown')+stickY;
      let right=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')+stickX;
      const pad=navigator.getGamepads?.()?.[0];
      if(pad){
        const dead=v=>Math.abs(v)>.16?v:0;
        fw-=dead(pad.axes[1]??0);right+=dead(pad.axes[0]??0);
        yaw+=dead(pad.axes[2]??0)*dt*2.1; pitch=THREE.MathUtils.clamp(pitch-dead(pad.axes[3]??0)*dt*2,-1.12,1.12);
      }
      const mag=Math.hypot(fw,right), speed=has('ShiftLeft')?3.6:2.5;
      const scale=dt*speed/Math.max(1,mag);
      const dx=(fw*Math.sin(yaw)-right*Math.cos(yaw))*scale;
      const dz=(fw*Math.cos(yaw)+right*Math.sin(yaw))*scale;
      if(!pointBlocked(pos.x+dx,pos.z,state))pos.x+=dx;
      if(!pointBlocked(pos.x,pos.z+dz,state))pos.z+=dz;
      if(mag>.05) bob+=dt*12;
      const b=mag>.05&&!matchMedia('(prefers-reduced-motion: reduce)').matches?Math.sin(bob)*.024:0;
      pos.y=THREE.MathUtils.lerp(pos.y,1.66+b,.19);
      updateHud(state,ms);
    }
    camera.position.copy(pos);
    camera.rotation.set(pitch,Math.PI+yaw,0);
    world.update?.(state,dt,pos.x);
    renderer.render(scene,camera);
  });
}
