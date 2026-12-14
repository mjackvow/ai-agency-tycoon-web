import rows from '../../Content/Data/DT_CampaignTasks.json' with { type: 'json' };


const KEY='agency-tycoon:campaign:v1';
const doors={GarageDoor:'GarageLease',CityDoor:'CityLease',FacilityDoor:'FacilityDeal',DesertDoor:'DesertApproval',HQDoor:'HQApproval'};
import {buildActivity, chapterTasks} from './activities.js';
export const {tasks:TASKS, chapters:CHAPTERS}=chapterTasks(rows);
const layouts=[
 [[4,5],[5,1],[1,2],[2,3],[5,6],[6,7],[7,11],[11,10],[10,14],[14,15],[6,10]],
 [[4,0],[0,1],[1,2],[2,3],[4,8],[8,9],[9,10],[10,6],[6,7],[10,11],[11,15],[9,13]],
 [[4,8],[8,12],[12,13],[13,14],[14,15],[8,9],[9,5],[5,6],[6,2],[2,3],[5,1],[1,0]],
 [[4,5],[5,9],[9,8],[9,13],[13,14],[14,10],[10,11],[11,15],[11,7],[7,3],[7,6],[6,2]]
];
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
  for(const [a,b] of layouts[mod(seed,layouts.length)]) {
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
function buildOverlay(task,token,complete,cancel,context) {
  const panel=document.createElement('section');panel.className='campaign-dialog';panel.tabIndex=-1;
  panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',task.Title);
  const type=document.createElement('p');type.className='campaign-kicker';type.textContent=task.Kind==='Network'?'NETWORK ENGINEERING':task.Kind==='Negotiation'?'CLIENT RELATIONS':task.Kind.toUpperCase();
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
  } else {
    stop=buildActivity(panel, guide, task, payload=>complete(token,payload),context);
  }
  panel.append(button('Cancel activity',cancel,'campaign-secondary'));
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();}});
  return {panel,stop};
}
export function createCampaign({onChange=()=>{},onOverlay,storage=globalThis.localStorage,now=Date.now}={}) {
  const empty={version:2,completed:[],cash:0,gates:{},openDoors:[],promises:[],quality:70,endlessCompleted:0};
  let save=copy(empty),active=null,sequence=0;
  try{
    const raw=JSON.parse(storage?.getItem(KEY)??'null');
    if(raw?.completed&&Array.isArray(raw.completed)){
      if(raw.version===2){
        save.completed=TASKS.filter(t=>raw.completed.includes(t.Name)).map(t=>t.Name);
      }else{
        save.completed=rows.filter(t=>raw.completed.includes(t.Name)).map(t=>t.Name);
        if(save.completed.includes('FacilityDeal'))save.completed.push('CityLease');
      }
      save.endlessCompleted=Number.isSafeInteger(raw.endlessCompleted)?Math.max(0,raw.endlessCompleted):0;
      save.cash=Number.isSafeInteger(raw.cash)?Math.max(0,raw.cash):TASKS.filter(t=>save.completed.includes(t.Name)).reduce((sum,t)=>sum+t.CashReward,0);
      save.quality=Number.isFinite(raw.quality)?Math.min(100,Math.max(0,raw.quality)):70;
      if(Array.isArray(raw.promises))save.promises=raw.promises.filter(p=>p&&typeof p.task==='string'&&typeof p.label==='string').slice(-100);
      const deadline=raw.gates?.PilotDeployment;
      if(save.completed.includes('PilotPipeline'))save.gates.PilotDeployment=Number.isFinite(deadline)?Math.min(deadline,now()+60000):now();
      if(Array.isArray(raw.openDoors)){
        const open=new Set(raw.openDoors);
        if(raw.version!==2&&open.has('FacilityDoor'))open.add('CityDoor');
        save.openDoors=Object.keys(doors).filter(d=>open.has(d)&&save.completed.includes(doors[d]));
      }
    }
  }catch{}
  const endlessKinds=['Negotiation','Network','Failover','Optimization','QA'];
  const next=()=>TASKS.find(t=>!save.completed.includes(t.Name))??{
    Name:'Endless'+save.endlessCompleted,Order:145+save.endlessCompleted,Title:'Endless / '+['Retainer renewal','Route extra capacity','Regional failover drill','Tune throughput','Release audit'][save.endlessCompleted%5],
    Story:'Run a new HQ contract to earn cash and maintain delivery quality.',Episode:6,StationTag:'HQTerminal',Kind:endlessKinds[save.endlessCompleted%5],Prerequisites:[],RequiredGate:'None',StartsGate:'None',CashReward:750+Math.min(50,save.endlessCompleted)*25
  };

  const remaining=t=>t?.RequiredGate&&t.RequiredGate!=='None'? Math.max(0,Math.ceil(((save.gates[t.RequiredGate]??0)-now())/1000)):0;
  const state=()=>{
    const objective=next();
    const episode=objective.Episode;
    const route=Object.keys(doors).slice(0,episode-1).find(d=>!save.openDoors.includes(d))??objective.StationTag;
    return {...copy(save),objective:copy(objective),nextStation:route,chapter:episode,chapterCompleted:TASKS.filter(t=>t.Episode===episode&&save.completed.includes(t.Name)).length,chapterTotal:CHAPTERS[episode-1].count,chapters:CHAPTERS,remainingSeconds:remaining(objective),owned:save.completed.includes('DataCenterOwnership'),endless:save.completed.length===TASKS.length,total:TASKS.length};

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
  const finishTask=(task,payload)=>{
    if(next()?.Name!==task.Name || !task.Prerequisites.every(x=>save.completed.includes(x)) || remaining(task))return {ok:false,message:'Objective not ready.'};
    if(task.Name.startsWith('Endless'))save.endlessCompleted++;
    else save.completed.push(task.Name);
    save.cash+=task.CashReward+(Number.isSafeInteger(payload?.bonus)?Math.max(0,Math.min(300,payload.bonus)):0);
    if(typeof payload?.promise==='string'){save.promises.push({task:task.Name,label:payload.promise,status:'open'});save.promises=save.promises.slice(-100);}
    if(['QA','Training','Review','Optimization','Failover'].includes(task.Kind)){
      const promise=save.promises.find(x=>x.status==='open');if(promise)promise.status=(payload?.quality??0)<0?'broken':'fulfilled';
    }
    if(Number.isFinite(payload?.quality))save.quality=Math.min(100,Math.max(0,save.quality+Math.max(-8,Math.min(8,payload.quality))));

    if(task.StartsGate!=='None')save.gates[task.StartsGate]=now()+task.GateSeconds*1000;
    return publish(task.Name==='DataCenterOwnership'?'Data center ownership confirmed.':`Completed: ${task.Title}`,true);
  };
  const complete=(token,payload)=>{
    if(!active||active.token!==token)return {ok:false,message:'Activity is no longer active.'};
    const task=active.task;close();return finishTask(task,payload);
  };
  function interact(station){
    if(active)return {ok:false,message:'Finish or cancel the current activity first.'};
    if(doors[station]){
      if(!save.completed.includes(doors[station])){
        const condition=TASKS.find(t=>t.Name===doors[station]);
        return publish('Access locked: '+(condition?.Title??'finish the preceding chapter')+'.');
      }
      if(save.openDoors.includes(station))return {ok:true,message:'Door is already open.'};
      save.openDoors.push(station);return publish(({GarageDoor:'Workshop',CityDoor:'City office',FacilityDoor:'Data center',DesertDoor:'Desert campus',HQDoor:'Headquarters'}[station])+' unlocked.',true);
    }
    const task=next();
    if(!task)return publish('Your data center is operational. Explore the facility.');
    if(station!==task.StationTag || state().nextStation!==station)return publish('Follow the highlighted objective.');
    if(remaining(task))return publish(`Pilot still deploying: ${remaining(task)}s remaining.`);
    if(task.Kind==='Interaction')return finishTask(task);
    const token=++sequence;active={task,token};
    if(onOverlay&&typeof document!=='undefined'){
      const view=buildOverlay(task,token,complete,cancel,save);
      active.stop=view.stop;onOverlay(view.panel);view.panel.focus();
    }
    return {ok:true,message:'Activity started.',kind:task.Kind,token};
  }
  return {get state(){return state();},get busy(){return !!active;},interact,complete,cancel};
}
