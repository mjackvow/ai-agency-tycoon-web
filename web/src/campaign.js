import rows from '../../Content/Data/DT_CampaignTasks.json' with { type: 'json' };

export const TASKS = rows.slice().sort((a,b)=>a.Order-b.Order);
const KEY='agency-tycoon:campaign:v1';
const doors={GarageDoor:'GarageLease', FacilityDoor:'FacilityDeal'};
const edges=[[4,5],[5,1],[1,2],[2,3],[5,6],[6,7],[7,11],[11,10],[10,14],[14,15],[6,10]];
const directions=[[-4,1,4],[1,2,8],[4,4,1],[-1,8,2]];
const glyph=['','↑','→','└','↓','│','┌','├','←','┘','─','┴','┐','┤','┬','┼'];
const lookup=(i,d)=>d===1&&i%4===3 || d===-1&&i%4===0 ? -1 : i+d;
const mod=(n,m)=>(n%m+m)%m;
export const rotate=(mask,n=1)=>{
  for(let i=0;i<mod(n,4);i++)mask=((mask<<1)|(mask>>>3))&15;
  return mask;
};
export function makeNetwork(seed) {
  const solved=Array(16).fill(0);
  for(const [a,b] of edges) {
    const [,from,to]=directions.find(([d])=>d===b-a);
    solved[a]|=from;solved[b]|=to;
  }
  const mask=solved.map((v,i)=>rotate(v,(i*7+seed+1)%4));
  return {mask,solved};
}
export function networkSolved(mask) {
  if(!Array.isArray(mask)||mask.length!==16)return false;
  const seen=new Set([4]),todo=[4];
  while(todo.length) {
    const from=todo.pop();
    for(const [delta,port,back] of directions)if(mask[from]&port) {
      const to=lookup(from,delta);
      if(to<0||to>=16||!(mask[to]&back))return false;
      if(!seen.has(to)){seen.add(to);todo.push(to);}
    }
  }
  return seen.has(3)&&seen.has(15)&&mask.every((v,i)=>!v||seen.has(i));
}
const copy = value => JSON.parse(JSON.stringify(value));
const button=(label,action,cls='')=>{
  const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.addEventListener('click',action);return b;
};
function buildOverlay(task,token,complete,cancel) {
  const panel=document.createElement('section');panel.className='campaign-dialog';panel.tabIndex=-1;
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',task.Title);
  const type=document.createElement('p');type.className='campaign-kicker';type.textContent=task.Kind==='Network'?'NETWORK ENGINEERING':'CLIENT RELATIONS';
  const h=document.createElement('h2');h.textContent=task.Title;
  const p=document.createElement('p');p.textContent=task.Story;
  const guide=document.createElement('small');guide.className='campaign-guide';
  panel.append(type,h,p,guide);
  let stop=()=>{};
  if(task.Kind==='Network'){
    guide.textContent='Tap to rotate. Connect IN to both OUT ports, without loose ends. Arrow keys select; Enter rotates.';
    const {mask}=makeNetwork(task.Order);
    const grid=document.createElement('div');grid.className='network-grid';
    grid.setAttribute('aria-label','4 by 4 network board');
    const buttons=[];
    const update=i=>{
      const el=buttons[i];el.textContent=glyph[mask[i]] || '·';
      const role=i===4?'IN':i===3||i===15?'OUT':'';
      if(role){const label=document.createElement('small');label.textContent=role;el.append(label);el.dataset.port=role;}
      el.setAttribute('aria-label',`Tile ${i+1} ${role} ${mask[i]?glyph[mask[i]]:'empty'}`);
    };
    for(let i=0;i<16;i++){
      const el=button('',()=>{
        if(!mask[i])return;
        mask[i]=rotate(mask[i]);update(i);
        if(networkSolved(mask))complete(token);
      },'network-tile');
      buttons.push(el);grid.append(el);update(i);
    }
    grid.addEventListener('keydown',e=>{
      const d={ArrowUp:-4,ArrowDown:4,ArrowLeft:-1,ArrowRight:1}[e.key];
      if(!d)return;
      e.preventDefault();buttons[mod(buttons.indexOf(e.target)+d,16)]?.focus();
    });
    panel.append(grid,button('Reset board',()=>{
      mask.splice(0,16,...makeNetwork(task.Order).mask);buttons.forEach((_,i)=>update(i));
    },'campaign-secondary'));
  }else{
    guide.textContent='Hold either direction to balance the marker. Keep it inside the moving green band to close the deal. A / D or ← / → also work.';
    const bar=document.createElement('div');bar.className='negotiation-track';
    const target=document.createElement('i');target.className='negotiation-target';
    const marker=document.createElement('i');marker.className='negotiation-marker';
    bar.append(target,marker);
    const meter=document.createElement('progress');meter.max=2.7;meter.value=0;meter.setAttribute('aria-label','Agreement progress');
    const actions=document.createElement('div');actions.className='negotiation-buttons';
    let input=0,x=.5,v=0,held=0,t=0,last=0,raf=0;
    const press=(name,dir)=>{
      const b=button(name,()=>{});b.addEventListener('pointerdown',e=>{input=dir;b.setPointerCapture(e.pointerId);});
      for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])b.addEventListener(event,()=>{if(input===dir)input=0;});
      return b;
    };
    actions.append(press('◀ Ease terms',-1),press('Raise offer ▶',1));
    panel.addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1,a:-1,d:1}[e.key];if(d){e.preventDefault();input=d;}});
    panel.addEventListener('keyup',e=>{if(['ArrowLeft','ArrowRight','a','d'].includes(e.key))input=0;});
    const frame=ms=>{
      const dt=last ? Math.min(.05,(ms-last)/1000) : 0;last=ms;t+=dt;
      v=(v+input*.85*dt)*Math.exp(-5*dt);
      x=Math.min(.97,Math.max(.03,x+v*dt));
      const y=.50+Math.sin(t*.65+task.Order*.6)*.13;
      held=Math.max(0,held+dt*(Math.abs(x-y)<.115&&Math.abs(v)<.14?1:-.30));
      target.style.left=`${(y-.115)*100}%`;target.style.width='23%';marker.style.left=`${x*100}%`;meter.value=held;
      if(held>=meter.max){complete(token);return;}
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
    stop=()=>cancelAnimationFrame(raf);
    panel.append(bar,meter,actions);
  }
  panel.append(button('Cancel activity',cancel,'campaign-secondary'));
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}});
  return {panel,stop};
}
export function createCampaign({onChange=()=>{},onOverlay,storage=globalThis.localStorage,now=Date.now}={}) {
  const empty={completed:[],cash:0,gates:{},openDoors:[]};
  let save=copy(empty),active=null,sequence=0;
  try{
    const raw=JSON.parse(storage?.getItem(KEY)??'null');
    if(raw?.completed&&Array.isArray(raw.completed)){
      for(const t of TASKS){if(!raw.completed.includes(t.Name))break;save.completed.push(t.Name);save.cash+=t.CashReward;}
      const deadline=raw.gates?.PilotDeployment;
      if(save.completed.includes('PilotPipeline'))save.gates.PilotDeployment=Number.isFinite(deadline)?Math.min(deadline,now()+60000):now();
      if(Array.isArray(raw.openDoors))save.openDoors=Object.keys(doors).filter(d=>raw.openDoors.includes(d)&&save.completed.includes(doors[d]));
    }
  }catch{}
  const next=()=>TASKS.find(t=>!save.completed.includes(t.Name));
  const remaining=t=>t?.RequiredGate&&t.RequiredGate!=='None'? Math.max(0,Math.ceil(((save.gates[t.RequiredGate]??0)-now())/1000)):0;
  const state=()=>{
    const objective=next();
    const episode=objective?.Episode;
    const route=episode>1&&!save.openDoors.includes('GarageDoor')?'GarageDoor':episode>2&&!save.openDoors.includes('FacilityDoor')?'FacilityDoor':objective?.StationTag??null;
    return {...copy(save),objective:objective?copy(objective):null,nextStation:route,remainingSeconds:remaining(objective),owned:save.completed.includes('DataCenterOwnership'),total:TASKS.length};
  };
  const publish=(message,persist=false)=>{
    if(persist)try{storage?.setItem(KEY,JSON.stringify(save));}catch{}
    onChange(state(),message);
    return {ok:persist,message};
  };
  const close=()=>{
    if(!active)return;
    active.stop?.();active=null;onOverlay?.(null);
  };
  const cancel=()=>{close();publish('Activity canceled. Your progress is safe.');};
  const finishTask=(task)=>{
    if(next()?.Name!==task.Name || !task.Prerequisites.every(x=>save.completed.includes(x)) || remaining(task))return {ok:false,message:'Objective not ready.'};
    save.completed.push(task.Name);save.cash+=task.CashReward;
    if(task.StartsGate!=='None')save.gates[task.StartsGate]=now()+task.GateSeconds*1000;
    return publish(task.Name==='DataCenterOwnership'?'Data center ownership confirmed.':`Completed: ${task.Title}`,true);
  };
  const complete=token=>{
    if(!active||active.token!==token)return {ok:false,message:'Activity is no longer active.'};
    const task=active.task;close();return finishTask(task);
  };
  function interact(station){
    if(active)return {ok:false,message:'Finish or cancel the current activity first.'};
    if(doors[station]){
      if(!save.completed.includes(doors[station]))return publish(station==='GarageDoor'?'Sign the garage lease first.':'Negotiate the data center takeover first.');
      if(save.openDoors.includes(station))return {ok:true,message:'Door is already open.'};
      save.openDoors.push(station);return publish(station==='GarageDoor'?'Workshop unlocked.':'Data center unlocked.',true);
    }
    const task=next();
    if(!task)return publish('Your data center is operational. Explore the facility.');
    if(station!==task.StationTag || state().nextStation!==station)return publish('Follow the highlighted objective.');
    if(remaining(task))return publish(`Pilot still deploying: ${remaining(task)}s remaining.`);
    if(task.Kind==='Interaction')return finishTask(task);
    const token=++sequence;active={task,token};
    if(onOverlay&&typeof document!=='undefined'){
      const view=buildOverlay(task,token,complete,cancel);
      active.stop=view.stop;onOverlay(view.panel);view.panel.focus();
    }
    return {ok:true,message:'Activity started.',kind:task.Kind,token};
  }
  return {get state(){return state();},get busy(){return !!active;},interact,complete,cancel};
}
