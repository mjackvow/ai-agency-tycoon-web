import * as T from 'three';
import './founder.css';
export const defaultFounder={name:'Alex',company:'Agency AI',body:'masculine',hair:'crop',skin:'#956544',clothing:'#4d6b78',accessory:'none',voice:'natural'};
export function normalizeFounder(value={}){
  const v=value??{}, color=(key)=>/^#[0-9a-f]{6}$/i.test(v[key])?v[key]:defaultFounder[key], choice=(key,opts)=>opts.includes(v[key])?v[key]:defaultFounder[key], label=(key)=>String(v[key]??'').trim().slice(0,30)||defaultFounder[key];
  return {name:label('name'),company:label('company'),body:choice('body',['masculine','feminine']),hair:choice('hair',['crop','curls','braids','shaved']),skin:color('skin'),clothing:color('clothing'),accessory:choice('accessory',['none','glasses','headphones','cap']),voice:choice('voice',['natural','warm','bright','silent'])};
}
export function createFounder(scene,profile){
  const group=new T.Group();scene.add(group);let model,legs=[],arms=[],phase=0;
  function free(){
    if(!model)return;
    const materials=new Set(), geometries=new Set();
    model.traverse(o=>{if(o.isMesh){materials.add(o.material);geometries.add(o.geometry);}});
    for(const m of materials)m.dispose();for(const g of geometries)g.dispose();group.remove(model);
  }
  function setProfile(source){
    free();const p=normalizeFounder(source);model=new T.Group();group.add(model);legs=[];arms=[];
    const skin=new T.MeshStandardMaterial({color:p.skin,roughness:.84});
    const cloth=new T.MeshStandardMaterial({color:p.clothing,roughness:.77});
    const dark=new T.MeshStandardMaterial({color:'#202937',roughness:.84});
    const hair=new T.MeshStandardMaterial({color:'#211915',roughness:.84});
    const rubber=new T.MeshStandardMaterial({color:'#a7b3b5',roughness:.88});
    const black=new T.MeshStandardMaterial({color:'#090f16',roughness:.45});
    const accent=new T.MeshStandardMaterial({color:'#94e2be',roughness:.44});
    const sphere=new T.SphereGeometry(1,12,8),cube=new T.BoxGeometry(1,1,1),tube=new T.CylinderGeometry(.84,1,1,12);
    const mesh=(geo,mat,parent,x,y,z,w,h,d)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;parent.add(o);return o;};
    const ell=(mat,parent,x,y,z,w,h,d)=>mesh(sphere,mat,parent,x,y,z,w,h,d);
    const feminine=p.body==='feminine',width=feminine?.186:.218;
    ell(cloth,model,0,1.17,0,width,.27,.125);
    ell(dark,model,0,.96,0,.166,.12,.115);
    mesh(tube,skin,model,0,1.423,0,.061,.14,.057);
    ell(skin,model,0,1.594,0,.113,.154,.114);
    for(const side of [-1,1]){
      ell(skin,model,side*.109,1.576,0,.021,.04,.026);
      ell(black,model,side*.040,1.612,.107,.012,.009,.007);
      if(p.accessory==='glasses'){
        mesh(cube,black,model,side*.044,1.609,.111,.07,.008,.018);
        mesh(cube,black,model,side*.073,1.593,.109,.008,.042,.017);
        mesh(cube,black,model,side*.044,1.577,.113,.07,.008,.017);
      }else if(p.accessory==='headphones')ell(black,model,side*.122,1.59,0,.03,.06,.043);
      const leg=new T.Group();leg.position.set(side*.087,.92,0);model.add(leg);legs.push(leg);
      ell(dark,leg,0,-.36,0,.074,.43,.081);
      mesh(cube,black,leg,0,-.81,.044,.145,.13,.23);
      mesh(cube,rubber,leg,0,-.875,.044,.146,.034,.235);
      const arm=new T.Group();arm.position.set(side*(width+.005),1.35,0);model.add(arm);arms.push(arm);
      arm.rotation.z=side*.16;
      ell(cloth,arm,0,-.15,0,.064,.19,.075);
      ell(skin,arm,0,-.388,0,.047,.143,.048);
      ell(skin,arm,0,-.504,.012,.052,.071,.037);
    }
    ell(skin,model,0,1.579,.111,.022,.03,.034);
    ell(black,model,0,1.518,.100,.024,.006,.013);
    if(p.hair!=='shaved')ell(hair,model,0,1.701,-.018,.115,.064,.116);
    if(p.hair==='curls')for(let i=0;i<10;i++){
      const a=i*Math.PI*.2;ell(hair,model,Math.cos(a)*.085,1.706+Math.sin(i*2)*.017,Math.sin(a)*.085,.047,.049,.045);
    }
    if(p.hair==='braids')for(let i=0;i<5;i++)ell(hair,model,(i-2)*.035,1.57,-.095,.023,.148,.032);
    if(p.accessory==='cap'){
      ell(cloth,model,0,1.715,0,.126,.055,.113);
      mesh(cube,accent,model,0,1.694,.102,.162,.022,.124);
    }
    if(p.accessory==='headphones')ell(black,model,0,1.736,-.014,.115,.025,.047);
    mesh(cube,accent,model,.073,1.30,.12,.047,.030,.007);
  }
  setProfile(profile);
  function update({x=0,y=0,z=0,yaw=0,moving=false,crouched=false,sitting=false,visible=true}={},dt=0){
    group.position.set(x,y,z);group.rotation.y=yaw;group.visible=visible;
    const pace=moving?1:0;phase+=Math.min(.1,dt)*8.5*pace;
    const gait=Math.sin(phase)*(.55*pace);
    model.position.y=(sitting?-.27:crouched?-.20:0)+(moving?Math.abs(Math.sin(phase))*.025:0);
    model.rotation.x=sitting?-.06:crouched?.18:0;
    legs.forEach((l,i)=>l.rotation.x=T.MathUtils.lerp(l.rotation.x,sitting?-1.40:gait*(i===0?1:-1),.22));
    arms.forEach((a,i)=>a.rotation.x=T.MathUtils.lerp(a.rotation.x,sitting?-.25:gait*(i===0?-1:1),.22));
  }
  return {group,setProfile,update,dispose(){free();group.removeFromParent();}};
}
const node=(tag,k,t)=>{const e=document.createElement(tag);if(k)e.className=k;if(t)e.textContent=t;return e;};
const btn=(t,fn,k)=>{const e=node('button',k,t);e.type='button';e.addEventListener('click',fn);return e;};
export function mountFounderEditor(container,{profile,onSave=()=>{},onCancel=()=>{}}={}){
  const saved=normalizeFounder(profile),form=node('form','founder-panel'),art=node('div','founder-preview'),fields=node('div','founder-fields');
  form.setAttribute('aria-label','Founder customization');
  form.append(node('p','founder-eyebrow','FOUNDER PROFILE'),node('h2','','Build your founder'),art,fields);
  let preview,avatar,raf,appearance;
  const add=(key,title,type,options)=>{
    const label=node('label','founder-field',title), input=node(type==='select'?'select':'input');
    if(type==='select'){for(const [v,t] of options){const opt=node('option','',t);opt.value=v;input.append(opt);}}
    else{input.type=type;if(type==='text')input.maxLength=30;}
    input.name=key;input.value=saved[key];label.append(input);fields.append(label);
  };
  add('name','Founder name','text');add('company','Company','text');
  add('body','Presentation','select',[['masculine','Masculine'],['feminine','Feminine']]);
  add('hair','Hairstyle','select',[['crop','Cropped'],['curls','Curls'],['braids','Braids'],['shaved','Shaved']]);
  add('skin','Skin tone','color');add('clothing','Clothing color','color');
  add('accessory','Accessory','select',[['none','None'],['glasses','Glasses'],['headphones','Headphones'],['cap','Cap']]);
  add('voice','Caption narration','select',[['natural','Natural'],['warm','Warm'],['bright','Bright'],['silent','Off']]);
  const actions=node('div','founder-actions'),save=node('button','','Save founder');save.type='submit';
  actions.append(btn('Cancel',onCancel),save);form.append(actions);container.replaceChildren(form);
  const read=()=>normalizeFounder(Object.fromEntries(new FormData(form)));
  const refresh=()=>{const next=read(),a=JSON.stringify([next.body,next.hair,next.skin,next.clothing,next.accessory]);if(a!==appearance){appearance=a;avatar?.setProfile(next);}};
  try{
    const scene=new T.Scene();scene.background=new T.Color('#11242e');
    const cam=new T.PerspectiveCamera(29,2,.1,30);cam.position.set(2,1.25,3.2);cam.lookAt(0,.94,0);
    scene.add(new T.HemisphereLight(0xcfefff,0x738090,2.2));
    const main=new T.DirectionalLight(0xffdeac,3);main.position.set(2,4,3);scene.add(main);
    preview=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});preview.setSize(440,220,false);art.append(preview.domElement);
    avatar=createFounder(scene,saved);
    const frame=ms=>{avatar.update({yaw:Math.sin(ms*.001)*.40});preview.render(scene,cam);raf=requestAnimationFrame(frame);};
    raf=requestAnimationFrame(frame);
  }catch{art.append(node('p','','Your founder will appear in third person.'));}
  form.addEventListener('input',refresh);
  form.addEventListener('submit',e=>{e.preventDefault();onSave(read());});
  return ()=>{if(raf)cancelAnimationFrame(raf);avatar?.dispose();preview?.dispose();form.remove();};
}

export const cinematicScenes={
  intro:[
    {title:'Before the first server',place:'TAXI DISPATCH / 06:42',speaker:'Dispatcher',line:'Car 12, take the next pickup. Car 7 is still on the airport route.',art:'dispatch',camera:[-6,2.1,-2.5,-3,1.1,2]},
    {title:'Find the pattern',place:'THE SCRAP SHOP / AFTER SCHOOL',speaker:'Founder',line:'The dispatcher is matching every job by hand. What if a computer could help? Those spare parts might be enough.',art:'scrap',camera:[-4,1.8,-2,-6.9,1.1,.2]},
    {title:'A bedroom. A beginning.',place:'HOME / 19:14',speaker:'Founder',line:'One salvaged server, one useful idea. Let’s build something people will pay for.',art:'boot',camera:[-4,1.6,-1.7,-3.84,1.1,2.36]},
  ],
  graduation:[
    {title:'The first real payday',place:'BEDROOM / CONTRACT COMPLETE',speaker:'Client',line:'The pilot works. Your first payment has cleared.',art:'receipt',camera:[-2,2,-2,-3.8,1.1,2.36]},
    {title:'Room to grow',place:'FAMILY GARAGE / MOVING DAY',speaker:'Friend',line:'I’ll carry the rack. Bring your gear and don’t forget the cables.',art:'garage',camera:[1.3,1.8,-1.7,5.7,1.4,2.3]},
    {title:'The next investment',place:'WORKSHOP / INVENTORY',speaker:'Founder',line:'A used console or a faster PC? What I buy now comes with me to the workshop.',art:'boot',camera:[3,1.8,-1.7,5.7,1.3,2.3]},
  ],
  desert:[
    {title:'Beyond the city',place:'DESERT SITE / 05:55',speaker:'Founder',line:'We’ve secured the land. Now we have to make this place work through the hottest days.',art:'desert',camera:[38,2.3,-2,43,1.3,1.7]},
    {title:'Build for the heat',place:'CAMPUS / ENGINEERING BRIEF',speaker:'Engineer',line:'Cooling, power, and backup capacity come first. Prove all three before we bring the server halls online.',art:'engineering',camera:[40,2.1,-2,45,1.3,1.4]},
    {title:'Public service, at scale',place:'DESERT SITE / HANDOVER',speaker:'Founder',line:'A reliable facility means we can bid for bigger public-sector work. Let’s get it ready.',art:'desert',camera:[45,2.3,-2,47,1.5,1.7]},
  ],
};
export function playCinematic(container,id,{profile,onClose=()=>{},onFrame=()=>{}}={}){
  const p=normalizeFounder(profile), shots=cinematicScenes[id]??cinematicScenes.intro;
  const shell=node('section','cinematic');shell.setAttribute('role','dialog');shell.setAttribute('aria-label','Story cinematic');
  const art=node('div','cinematic-art');art.setAttribute('aria-hidden','true');
  for(let i=0;i<6;i++)art.append(node('i'));
  const main=node('div','cinematic-main'), chapter=node('div','founder-eyebrow'),title=node('h2'), quote=node('p','cinematic-quote');
  quote.setAttribute('aria-live','polite');
  const actions=node('div','founder-actions'), progress=node('progress','cinematic-progress');
  const voice=btn('Narration off',()=>{spoken=!spoken;voice.textContent=spoken?'Narration on':'Narration off';if(spoken)speak();else stopVoice();});
  const next=btn('Next',()=>advance()),skip=btn('Skip scene',()=>close(true));
  actions.append(voice,skip,next);main.append(chapter,title,quote,progress,actions);shell.append(art,main);container.replaceChildren(shell);
  let idx=0,start=performance.now(),raf=0,closed=false,spoken=false,utterance;
  if(p.voice==='silent'||!globalThis.speechSynthesis)voice.hidden=true;
  const duration=()=>Math.max(5200,shots[idx].line.length*48);
  function stopVoice(){if(utterance){speechSynthesis.cancel();utterance=null;}}
  function speak(){
    if(!spoken||!globalThis.SpeechSynthesisUtterance)return;
    stopVoice();utterance=new SpeechSynthesisUtterance(shots[idx].line);
    utterance.lang='en';utterance.rate=.94;utterance.pitch=p.voice==='warm'?.83:p.voice==='bright'?1.19:1;
    speechSynthesis.speak(utterance);
  }
  function draw(){
    const shot=shots[idx];chapter.textContent=shot.place+'  /  '+p.company;title.textContent=shot.title;
    quote.textContent=(shot.speaker==='Founder'?p.name:shot.speaker)+': “'+shot.line+'”';
    art.dataset.art=shot.art;next.textContent=idx===shots.length-1?'Continue':'Next';
    start=performance.now();speak();
  }
  function close(notify){
    if(closed)return;closed=true;cancelAnimationFrame(raf);stopVoice();shell.remove();if(notify)onClose();
  }
  function advance(){if(idx===shots.length-1){close(true);return;}idx++;draw();}
  function frame(ms){
    if(closed)return;
    const fraction=Math.max(0,Math.min(1,(ms-start)/duration()));
    progress.value=(idx+fraction)/shots.length;progress.max=1;
    onFrame({id,progress:fraction,shot:idx,camera:shots[idx].camera});
    if(fraction>=1)advance();
    if(!closed)raf=requestAnimationFrame(frame);
  }
  shell.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);}});
  draw();next.focus({preventScroll:true});raf=requestAnimationFrame(frame);
  return ()=>close(false);
}
export function createAudio(){
  let ctx,master,fanGain,fanPan,fanSource,enabled=false,walkingClock=0,musicClock=0,note=0;
  const scores=[[130.81,164.81,196,293.66],[110,130.81,164.81,220],[146.83,174.61,220,293.66],[98,146.83,196,293.66],[123.47,155.56,185,246.94],[110,164.81,220,329.63]];
  function noteAt(hz,time,volume,type='sine',end=hz){
    if(!ctx||!enabled)return;
    const osc=ctx.createOscillator(), g=ctx.createGain(), at=ctx.currentTime;
    osc.type=type;osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(end,at+time);
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.016);g.gain.exponentialRampToValueAtTime(.0001,at+time);
    osc.connect(g);g.connect(master);osc.start(at);osc.stop(at+time+.005);
  }
  async function setEnabled(value){
    if(!value){enabled=false;if(master)master.gain.setTargetAtTime(0,ctx.currentTime,.03);return false;}
    try{
      if(!ctx){
        const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return false;
        ctx=new Audio();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
        fanSource=ctx.createOscillator();fanSource.type='triangle';fanSource.frequency.value=55;
        fanGain=ctx.createGain();fanGain.gain.value=0;
        fanPan=ctx.createStereoPanner?.();
        fanSource.connect(fanGain);
        if(fanPan){fanGain.connect(fanPan);fanPan.connect(master);}else fanGain.connect(master);
        fanSource.start();
      }
      await ctx.resume();enabled=true;master.gain.setTargetAtTime(.40,ctx.currentTime,.05);return true;
    }catch{return false;}
  }
  return {get enabled(){return enabled;},setEnabled,toggle:()=>setEnabled(!enabled),
    update({walking=false,chapter=1,listener,fan}={},dt=0){
      if(!enabled||!ctx)return;
      const step=Math.min(.1,Math.max(0,dt));
      if(walking){walkingClock+=step;if(walkingClock>.4){walkingClock%=.4;noteAt(94,.09,.17,'triangle',37);}}else walkingClock=.31;
      musicClock+=step;
      if(musicClock>1.8){musicClock%=1.8;const score=scores[Math.max(0,Math.min(5,chapter-1))]??scores[0];const hz=score[note++%score.length];noteAt(hz,.85,.045);noteAt(hz/2,1.25,.03);}
      if(listener&&fan){
        const dx=fan.x-listener.x,dz=fan.z-listener.z,d=Math.hypot(dx,dz),yaw=listener.yaw??0;
        fanGain.gain.setTargetAtTime(.17/(1+d*d*.6),ctx.currentTime,.14);
        fanPan?.pan.setTargetAtTime(Math.max(-1,Math.min(1,(-dx*Math.cos(yaw)+dz*Math.sin(yaw))/Math.max(1,d))),ctx.currentTime,.14);
      }else fanGain.gain.setTargetAtTime(0,ctx.currentTime,.14);
    },cue(name){if(name==='door')noteAt(90,.34,.14,'triangle',39);else if(name==='success')noteAt(440,.28,.10,'sine',620);else noteAt(510,.052,.07,'triangle',265);},
    dispose(){enabled=false;fanSource?.stop();ctx?.close().catch(()=>{});ctx=null;},
  };
}
