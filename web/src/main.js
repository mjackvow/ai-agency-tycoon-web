import * as THREE from 'three';
import { createWorld } from './world.js';
import { createCampaign } from './campaign.js';
import { createBusiness, mountBusiness } from './business.js';
import { createFounder, mountFounderEditor, playCinematic, createAudio } from './founder.js';
import { createSaves } from './saves.js';
import './style.css';
import './business.css';

const el = id => document.getElementById(id);
const view=el('view'), hud=document.querySelector('.hud');
const puzzle=el('puzzle'), strike=el('strike'), guide=el('guide');
const companyMenu=el('company-menu'), travelMenu=el('travel-menu'), saveMenu=el('save-menu');
const story=el('sequence'), editor=el('founder-editor'), businessPanel=el('business');
const saves=createSaves(), audio=createAudio();
let profile=saves.profile(), role=0, crouched=false, sitting=false, sceneShot=null, cinematicCancel=null;
let velocityX=0, velocityZ=0, sessionClock=0, settings=saves.meta().settings??{};
let sensitivity=Math.max(.45,Math.min(2.1,Number(settings.sensitivity)||1));
const modes=['first','third','tycoon'], modeLabels=['First person','Third person','Tycoon view'];
const locations=[
  {chapter:1, label:'01 / Bedroom', x:-4,range:[-8,0]},
  {chapter:2, label:'02 / Garage workshop', x:1.4,range:[0,11],door:'GarageDoor',approach:-1.35},
  {chapter:3, label:'03 / City office', x:26.4,range:[25,36],door:'CityDoor',approach:23.65},
  {chapter:4, label:'04 / Data center', x:12.4,range:[11,25],door:'FacilityDoor',approach:9.65},
  {chapter:5, label:'05 / Desert campus', x:37.4,range:[36,50],door:'DesertDoor',approach:34.65},
  {chapter:6, label:'06 / National AI headquarters', x:51.4,range:[50,61],door:'HQDoor',approach:48.65},
];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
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
const camera=new THREE.PerspectiveCamera(68,1,.055,69);
camera.rotation.order='YXZ';
scene.add(camera);
const hands=new THREE.Group();camera.add(hands);
const palmColor=new THREE.MeshStandardMaterial({color:0x9f6850,roughness:.7});
const sleeveColor=new THREE.MeshStandardMaterial({color:0x43576e,roughness:.8});
const hand=new THREE.Group();hands.add(hand);
const sleeve=new THREE.Mesh(new THREE.CapsuleGeometry(.045,.32,4,8),sleeveColor);
sleeve.rotation.x=Math.PI/2;sleeve.position.z=.15;hand.add(sleeve);
const palm=new THREE.Mesh(new THREE.CapsuleGeometry(.037,.045,3,7),palmColor);
palm.rotation.x=Math.PI/2;hand.add(palm);
for(let n=0;n<4;n++){
  const digit=new THREE.Mesh(new THREE.CapsuleGeometry(.009,.039,2,5),palmColor);
  digit.rotation.x=Math.PI/2;digit.position.set(n*.016-.025,-.008,-.052);hand.add(digit);
}
let reachTime=0;hands.visible=false;
const pos=new THREE.Vector3(-4,1.66,-1.7);
let yaw=0, pitch=0, focus=null, active=false, cleanupDefense=null, statusUntil=0, lastHud=0;
const pressed=new Set(), pointerMoves=new Map();
let liveStick=null, stickX=0, stickY=0;
const world=renderer?createWorld(scene):null;
const founder=renderer?createFounder(scene,profile):null;
let businessSnapshot;
const business=createBusiness({storage:saves.namespace(),onChange:state=>{ businessSnapshot=state;lastHud=0; }});
businessSnapshot=business.state;
let changeSeen=0;
const campaign=createCampaign({
  storage:saves.namespace(),
  onChange(state,message) {
    if(message) say(message);
    const hadIncident=!!businessSnapshot.incident;business.syncCampaign(state);
    if(!hadIncident&&businessSnapshot.incident)say('Workshop service incident. Open Company → Business dashboard to respond.');
    saveProgress(state);
    if(changeSeen>0&&state.chapter!==changeSeen) {
      if(state.chapter===2) showStory('graduation');
      if(state.chapter===5) showStory('desert');
    }
    changeSeen=state.chapter;
  },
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
changeSeen=campaign.state.chapter;
business.syncCampaign(campaign.state);
if(saves.record.parent)business.grantLegacy(saves.record.benefit??'capital');
function saveProgress(state){
  saves.saveMeta({done:state.completed.length,chapter:state.chapter,legacyReady:state.endless});
}
saveProgress(campaign.state);
function say(message) {
  if(typeof message!=='string' || !message) return;
  el('status').textContent=message; statusUntil=performance.now()+4800;
}
function clearInputs() {
  velocityX=velocityZ=0;
  pressed.clear();
  pointerMoves.clear();
  resetStick();
}
function resetStick() {
  liveStick=null; stickX=0; stickY=0;
  el('stick').style.setProperty('--jx','0px'); el('stick').style.setProperty('--jy','0px');
}
function paused() {
  return !active||!puzzle.hidden||!strike.hidden||!story.hidden||!editor.hidden||!businessPanel.hidden||
    guide.open||companyMenu.open||travelMenu.open||saveMenu.open||document.hidden;
}
function releaseControls(){clearInputs();document.exitPointerLock?.();}
function cycleView(){
  role=(role+1)%modes.length;
  document.body.dataset.camera=modes[role];
  el('view-mode').textContent=modeLabels[role];
  el('view-mode').setAttribute('aria-label','Change view: '+modeLabels[role]);
  world?.setViewMode?.(modes[role]);
  releaseControls(); view.focus({preventScroll:true});
}
function displayCompany(){
  palmColor.color.set(/^[#][0-9a-f]{6}$/i.test(profile.skin)?profile.skin:'#9f6850');
  sleeveColor.color.set(/^[#][0-9a-f]{6}$/i.test(profile.clothing)?profile.clothing:'#43576e');
  el('hud-company').textContent=profile.company.toUpperCase();
  founder?.setProfile(profile);
}
function editFounder() {
  companyMenu.close();releaseControls();editor.hidden=false;
  let reset=()=>{};
  const close=()=>{reset?.();editor.replaceChildren();editor.hidden=true;};
  reset=mountFounderEditor(editor,{profile,onSave(next){profile=saves.updateProfile(next);displayCompany();close();},onCancel:close});
}
function showStory(id,{force=false}={}) {
  const cutscenes=saves.meta().cutscenes??{};
  if(!renderer||!story.hidden||(!force&&cutscenes[id]))return;
  releaseControls();
  saves.saveMeta({cutscenes:{...cutscenes,[id]:true}});
  story.hidden=false;
  cinematicCancel=playCinematic(story,id,{profile,
    onFrame(shot){sceneShot=shot;},
    onClose(){cinematicCancel=null;sceneShot=null;story.hidden=true;story.replaceChildren();view.focus({preventScroll:true});},
  });
}
function openSlots() {
  companyMenu.close();releaseControls();
  const list=el('slot-list');list.replaceChildren();
  for(const item of saves.slots) {
    const button=document.createElement('button'), title=document.createElement('strong'), detail=document.createElement('span');
    title.textContent=item.profile.company;detail.textContent=item.id===saves.current?'CURRENT SAVE':(item.meta.done??0)+' / 145';
    button.type='button';button.append(title,detail);button.disabled=item.id===saves.current;
    button.onclick=()=>{if(saves.select(item.id))location.reload();};list.append(button);
  }
  el('legacy-actions').hidden=!campaign.state.endless;
  el('save-status').textContent='';
  if(!saveMenu.open)saveMenu.showModal();
}
function currentLocation(){return locations.find(c=>pos.x>=c.range[0]&&pos.x<c.range[1])??locations[0];}
function travelTo(chapter) {
  const state=campaign.state,dest=locations.find(c=>c.chapter===Number(chapter));
  if(!dest||dest.chapter>state.chapter)return;
  travelMenu.close(); releaseControls(); sitting=false;crouched=false;
  const entering=dest.door&&!state.openDoors.includes(dest.door);
  pos.set(entering?dest.approach:dest.x,1.66,-1.7);
  yaw=entering?Math.PI/2:0;pitch=0;lastHud=0;
  say(entering?'At the service entrance. Use the door to enter.':'Arrived: '+dest.label.split('/ ')[1]);
}
function openTravel() {
  companyMenu.close();releaseControls();
  const list=el('destinations');list.replaceChildren();
  for(const dest of locations) {
    const b=document.createElement('button');
    b.type='button';b.disabled=dest.chapter>campaign.state.chapter;
    b.textContent=dest.label+(b.disabled?' · locked':'');b.onclick=()=>travelTo(dest.chapter);list.append(b);
  }
  travelMenu.showModal();
}
let closeBusiness;
function openBusiness() {
  companyMenu.close();releaseControls();business.syncCampaign(campaign.state);
  businessPanel.hidden=false;
  const close=()=>{closeBusiness?.();closeBusiness=null;businessPanel.replaceChildren();businessPanel.hidden=true;};
  closeBusiness=mountBusiness(businessPanel,business,{onClose:close,onIncident(){close();enterDefense(true);},onTravel(chapter){close();travelTo(chapter);}});
}
function toggleSit() {
  companyMenu.close();
  if(!sitting&&!focus?.id.match(/Laptop|Bench|GamingPC|Terminal|Staff/)){say('Move near a desk or chair to sit.');return;}
  sitting=!sitting;releaseControls();
  say(sitting?'Seated at the workstation.':'Standing.');
}
function toggleCrouch() {companyMenu.close();sitting=false;crouched=!crouched;say(crouched?'Crouched.':'Standing.');}
async function toggleAudio() {await audio.toggle();el('audio-toggle').textContent=audio.enabled?'Audio: on':'Audio: off';}
displayCompany();
function interact() {
  if(paused()||!focus) return;
  const result=campaign.interact(focus.id);
  reachTime=.42;
  audio.cue(focus.id.endsWith('Door')?'door':'use');
  if(result?.message) say(result.message);
}
function openGuide() { clearInputs(); document.exitPointerLock?.(); if(!guide.open) guide.showModal(); }
async function enterDefense(incident=false) {
  if(paused()||(incident&&!business.state.incident)) return;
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
    onFinish(result) {
      if(incident) {
        business.finishIncident(result);
        say(result.won?'Service protected. Business bonus recorded.':'Incident costs recorded. Recovery work is available.');
      } else if(result?.won) say('Practice cleared. Your company isn’t affected.');
    }
  });
}
el('help').onclick=openGuide; el('intro-controls').onclick=openGuide;
el('use').onclick=interact;
el('view-mode').onclick=cycleView;
el('office').onclick=()=>{releaseControls();companyMenu.showModal();};
el('practice').onclick=()=>{companyMenu.close();enterDefense();};
el('manage').onclick=openBusiness;
el('travel').onclick=openTravel;
el('customize').onclick=editFounder;el('company-founder').onclick=editFounder;
el('open-saves').onclick=openSlots;el('save-slots').onclick=openSlots;
el('replay').onclick=()=>{companyMenu.close();showStory('intro',{force:true});};
el('sit').onclick=toggleSit;el('stance').onclick=toggleCrouch;
el('audio-toggle').onclick=toggleAudio;
el('sensitivity').value=String(sensitivity);
el('sensitivity').oninput=e=>{sensitivity=Number(e.target.value);saves.saveMeta({settings:{...settings,sensitivity}});};
el('new-company').onsubmit=e=>{
  e.preventDefault();
  const legacy=e.submitter?.id==='legacy-submit';
  const result=saves.create({company:el('new-company-name').value,parent:legacy?saves.current:null,benefit:legacy?el('legacy-benefit').value:null});
  if(result.ok)location.reload();else el('save-status').textContent=result.message;
};
el('route-action').onclick=()=>travelTo(campaign.state.chapter);
el('start').onclick=()=>{
  if(!renderer) return;
  active=true; el('intro').hidden=true; hud.hidden=false;
  showStory('intro');
  view.focus({preventScroll:true});
};
view.tabIndex=0;
const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
window.addEventListener('keydown', e=>{
  if(paused() || (e.target instanceof HTMLButtonElement && ['Space','Enter'].includes(e.code))) return;
  if(movement.has(e.code)) { e.preventDefault(); pressed.add(e.code); }
  else if(!e.repeat && e.code==='KeyE') interact();
  else if(!e.repeat && e.code==='KeyC') enterDefense();
  else if(!e.repeat && e.code==='KeyV') cycleView();
  else if(!e.repeat && e.code==='KeyX') toggleCrouch();
  else if(!e.repeat && e.code==='KeyF') toggleSit();
  else if(!e.repeat && e.code==='KeyM') openBusiness();
});
window.addEventListener('keyup', e=>pressed.delete(e.code));
window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',clearInputs);
function rotate(dx,dy) {
  yaw-=dx*.0032*sensitivity; pitch=THREE.MathUtils.clamp(pitch-dy*.003*sensitivity,-1.12,1.12);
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
  if(role===0&&!paused()&&p&&p.travel<5&&e.pointerType==='mouse'&&view.requestPointerLock) {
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
const wallParts=[[0,'GarageDoor'],[11,'FacilityDoor'],[25,'CityDoor'],[36,'DesertDoor'],[50,'HQDoor']], radius=.24;
const pointBlocked=(x,z,state,r=radius)=>{
  if(x<-7.87+r||x>60.87-r||z<-3.45+r||z>3.45-r) return true;
  for(const [w,door] of wallParts)if(Math.abs(x-w)<r+.1) {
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
    if((role!==2&&dot<.63)||(!isDoor&&!rayClear(s.x,s.z,state)))continue;
    const score=len+(role===2?0:2*(1-dot));
    if(score<best){best=score;focus=s;}
  }
  el('use').hidden=!focus;
  if(focus) el('use').textContent=(mobile?'Use ':'[E] ')+focus.label;
  if(ms-lastHud<95)return;lastHud=ms;
  const current=currentLocation();
  el('zone').textContent=current.label.toUpperCase();
  const objective=state.objective;
  el('objective').textContent=typeof objective==='string'?objective:(objective?.Title ?? objective?.title ?? objective?.name ?? 'Build your AI agency');
  el('description').textContent=state.remainingSeconds>0?`Pilot deploying · ${state.remainingSeconds}s remaining`:objective?.Story ?? objective?.description ?? '';
  el('progress').textContent=state.endless?`EMPIRE · ${state.endlessCompleted??0} CONTRACTS`:`${state.completed?.length??0}/${state.total??145} OBJECTIVES`;
  el('cash').textContent=money.format(businessSnapshot.available?businessSnapshot.cash:(state.cash??0));
  if(ms>statusUntil)el('status').textContent='';
  let next=world.stations.find(s=>s.id===state.nextStation);
  const target=locations.find(l=>l.chapter===state.chapter);
  const routeAction=el('route-action');
  const nearAccess=next?.id.endsWith('Door')&&Math.abs(next.x-pos.x)<4&&Math.abs(next.z-pos.z)<3;
  const chapterMismatch=target&&target.chapter!==current.chapter;
  routeAction.hidden=!chapterMismatch||nearAccess;
  routeAction.textContent=target?'Travel: '+target.label.split('/ ')[1]:'Travel';
  el('radar').hidden=!next;
  if(next) {
    const dx=next.x-pos.x,dz=next.z-pos.z;
    el('arrow').style.transform=`rotate(${wrap(yaw-Math.atan2(dx,dz))}rad)`;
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
  let previous=performance.now(),lastRender=0,bob=0,frameState,stateReadAt=0;
  window.requestAnimationFrame(function frame(ms) {
    window.requestAnimationFrame(frame);
    if(document.hidden || !strike.hidden || (!puzzle.hidden&&puzzle.querySelector('.bench-stage canvas'))) { previous=ms; return; }
    if(low&&ms-lastRender<1000/33) return;
    lastRender=ms;
    const dt=Math.min(.045,(ms-previous)/1000);previous=ms;
    if(!frameState || ms-stateReadAt>110){frameState=campaign.state;stateReadAt=ms;}
    const state=frameState;
    sessionClock+=dt;
    if(!paused()) {
      const has=(...codes)=>codes.some(c=>pressed.has(c))?1:0;
      let fw=has('KeyW','ArrowUp')-has('KeyS','ArrowDown')+stickY;
      let right=has('KeyD','ArrowRight')-has('KeyA','ArrowLeft')+stickX;
      const pad=navigator.getGamepads?.()?.[0];
      if(pad){
        const dead=v=>Math.abs(v)>.16?v:0;
        fw-=dead(pad.axes[1]??0);right+=dead(pad.axes[0]??0);
        yaw-=dead(pad.axes[2]??0)*dt*2.1; pitch=THREE.MathUtils.clamp(pitch-dead(pad.axes[3]??0)*dt*2,-1.12,1.12);
      }
      const mag=Math.hypot(fw,right);
      if(sitting&&mag>.12)sitting=false;
      const speed=crouched?1.25:has('ShiftLeft','ShiftRight')?4.3:2.65;
      const scale=speed/Math.max(1,mag);
      const blend=1-Math.exp(-dt*(mag>.03?13:24));
      velocityX=THREE.MathUtils.lerp(velocityX,(fw*Math.sin(yaw)-right*Math.cos(yaw))*scale,blend);
      velocityZ=THREE.MathUtils.lerp(velocityZ,(fw*Math.cos(yaw)+right*Math.sin(yaw))*scale,blend);
      const dx=velocityX*dt,dz=velocityZ*dt;
      if(!pointBlocked(pos.x+dx,pos.z,state))pos.x+=dx;else velocityX=0;
      if(!pointBlocked(pos.x,pos.z+dz,state))pos.z+=dz;else velocityZ=0;
      const walking=Math.hypot(velocityX,velocityZ)>.14;
      if(walking)bob+=dt*(crouched?8:Math.min(17,speed*4.1));
      const bobOffset=walking&&!reduced.matches&&role===0?Math.sin(bob)*.021:0;
      pos.y=THREE.MathUtils.lerp(pos.y,(sitting?1.1:crouched?1.18:1.66)+bobOffset,1-Math.exp(-dt*10));
      audio.update({walking,chapter:currentLocation().chapter,listener:{x:pos.x,z:pos.z,yaw},fan:{x:Math.round(pos.x/1.6)*1.6,z:2.45}},dt);
      updateHud(state,ms);
    }
    founder?.update({x:pos.x,z:pos.z,yaw,moving:Math.hypot(velocityX,velocityZ)>.14,crouched,sitting,visible:role!==0||!!sceneShot},dt);
    if(sceneShot){
      const t=Number(sceneShot.progress)||0;
      const chapter=sceneShot.id==='desert'?5:sceneShot.id==='graduation'?2:1;
      const a=locations[chapter-1].x;
      const [ex,ey,ez,tx,ty,tz]=sceneShot.camera??[a-2.4,1.8,-2.6,a+.6,1.33,1.95];
      camera.position.set(ex+.55*t,ey+.10*Math.sin(t*Math.PI),ez+.22*t);
      camera.lookAt(tx,ty,tz);
      founder?.update({x:tx*.66+ex*.34,z:tz*.60+ez*.40,yaw:Math.atan2(tx-ex,tz-ez),moving:false,visible:true},dt);
    } else if(role===2) {
      camera.position.set(pos.x-1.2,10.3,pos.z-5.5);
      camera.lookAt(pos.x,0,pos.z+.7);
    } else if(role===1) {
      let dist=2.9;
      for(let d=.25;d<2.9;d+=.15) {
        if(pointBlocked(pos.x-Math.sin(yaw)*d,pos.z-Math.cos(yaw)*d,state,.1)){dist=Math.max(.18,d-.17);break;}
      }
      camera.position.set(pos.x-Math.sin(yaw)*dist,2.3+Math.max(0,dist-1.8)*.13,pos.z-Math.cos(yaw)*dist);
      camera.lookAt(pos.x+Math.sin(yaw)*3.4,1.62+pitch*.85,pos.z+Math.cos(yaw)*3.4);
    } else {
      camera.position.copy(pos);
      camera.rotation.set(pitch,Math.PI+yaw,0);
    }
    reachTime=Math.max(0,reachTime-dt);hands.visible=reachTime>0&&role===0&&!sceneShot&&!reduced.matches;
    if(hands.visible){const amount=Math.sin(reachTime/.42*Math.PI);hand.position.set(.24-.10*amount,-.27+.15*amount,-.47-.21*amount);hand.rotation.z=.10+amount*.1;}
    world.update?.({...state,lifestyle:businessSnapshot.lifestyle,staff:businessSnapshot.staff,valuation:businessSnapshot.valuation,hour:(8+sessionClock/18)%24},dt,sceneShot?(locations[sceneShot.id==='desert'?4:sceneShot.id==='graduation'?1:0].x):pos.x);
    renderer.render(scene,camera);
  });
}
