
const KEY='agency-tycoon:business:v1';
const roles=['Delivery','Sales','Reliability'];
const hubs=[
  {name:'Bedroom',cost:0,rent:45,power:35,capacity:3},
  {name:'Garage',cost:900,rent:130,power:85,capacity:7},
  {name:'City office',cost:6500,rent:500,power:190,capacity:12},
  {name:'Data center',cost:26000,rent:1300,power:900,capacity:24},
  {name:'Desert campus',cost:110000,rent:4200,power:2800,capacity:50},
  {name:'National AI HQ',cost:520000,rent:12500,power:9000,capacity:100}
];
const clients=['Repair Shop Collective','Metro Transit','Hospitality Network','Civic Archive','Frontier Research','Continental Energy','Public Health Service','National Disaster Logistics'];
const goals=[5000,100000,1000000,10000000,100000000,1000000000];
const regions=['Southern Africa','Europe','Asia-Pacific','Americas','Middle East'];
const money=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v);
const integer=(v,lo,hi,fallback=lo)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,Math.trunc(v))):fallback;
const maxMoney=1e14;
const initial=()=>({cash:0,campaignCash:0,chapter:1,endless:false,week:1,site:0,building:null,staff:[],hardware:0,cooling:0,backup:0,trust:64,offers:[],contracts:[],incident:null,recovery:null,revenue:0,expense:0,profit:0,valuation:0,lossWeeks:0,sequence:0,log:[],weekly:null,perks:0,perksType:null,regions:0,regionBuild:0,lifestyle:[],storyIncident:false});
const roleOf=x=>roles.includes(x)?x:roles[0];
const weeklyFor=(week,site)=>({week,goal:4+site,complete:false,kind:['load','efficient','clients','resilience'][(week-1)%4]});
function describeChallenge(s){
  const k=s.weekly.kind;
  if(k==='efficient')return 'turn a profit without overloading power or cooling';
  if(k==='clients')return 'deliver to at least two clients this week';
  if(k==='resilience')return 'deliver at least one order and keep two units of safe capacity free';
  return `deliver ${s.weekly.goal} workload`;
}
const magnitude=(week,site)=>Math.pow(1.09,Math.min(week-1,115))*Math.pow(3.35,site);
function freshOffers(s){
  const increase=magnitude(s.week,s.site), lead=s.staff.filter(e=>e.role==='Sales').length;
  return [0,1,2].map(i=>({id:`${s.week}-${i}`,client:clients[s.site>=4&&i===2?6+s.week%2:(s.week+s.site+i)%6],pay:Math.round((190+150*i+65*lead)*increase),work:2+i*2+Math.floor(s.site/2),duration:i===2?3:2,risk:i===2?3:1}));
}
function operating(s){
  const h=hubs[s.site], delivery=s.staff.filter(x=>x.role==='Delivery').length, reliability=s.staff.filter(x=>x.role==='Reliability').length;
  const capacity=h.capacity+3*s.hardware+4*delivery+s.regions*12+(s.lifestyle.includes('pc')?3:0);
  const safe=h.capacity+4*s.cooling+2*reliability+2*s.backup+s.regions*12+(s.lifestyle.includes('pc')?2:0);
  const payroll=s.staff.reduce((a,e)=>a+e.salary,0);
  const power=Math.ceil((h.power+s.hardware*38)*Math.max(.48,1-s.cooling*.075));
  return {capacity,safe,payroll,power:power+s.regions*1000,rent:h.rent+s.regions*1750,load:s.contracts.reduce((a,c)=>a+c.work,0)};
}
function read(storage){
  const s=initial();
  try{
    const r=JSON.parse(storage?.getItem(KEY)||'null');
    if(!r||typeof r!=='object')return s;
    for(const key of ['cash','campaignCash','revenue','expense','profit','valuation'])s[key]=integer(r[key],key==='profit'?-maxMoney:0,maxMoney);
    for(const [key,max] of Object.entries({week:100000,site:5,hardware:90,cooling:50,backup:20,trust:100,lossWeeks:100000,sequence:100000,chapter:6,perks:3,regions:10000,regionBuild:3}))s[key]=integer(r[key],key==='week'||key==='chapter'?1:0,max,s[key]);
    s.endless=r.endless===true;
    s.storyIncident=r.storyIncident===true;
    s.perksType=['capital','reputation'].includes(r.perksType)?r.perksType:null;
    s.lifestyle=['console','pc'].filter(k=>Array.isArray(r.lifestyle)&&r.lifestyle.includes(k));
    s.staff=Array.isArray(r.staff)?r.staff.slice(0,40).filter(x=>x&&typeof x==='object').map((x,i)=>({id:integer(x.id,1,100000,i+1),role:roleOf(x.role),salary:integer(x.salary,80,120000,120)})):[];
    s.contracts=Array.isArray(r.contracts)?r.contracts.slice(0,30).filter(c=>c&&clients.includes(c.client)).map((c,i)=>({id:typeof c.id==='string'?c.id.slice(0,32):`restore-${i}`,client:c.client,pay:integer(c.pay,0,maxMoney),work:integer(c.work,1,18),remaining:integer(c.remaining,1,4),risk:integer(c.risk,1,3)})):[];
    if(r.building&&integer(r.building.site,0,5)===s.site+1)s.building={site:s.site+1,remaining:integer(r.building.remaining,1,3)};
    if(r.incident&&['grid','capacity'].includes(r.incident.type))s.incident={type:r.incident.type,bonus:integer(r.incident.bonus,50,maxMoney),cost:integer(r.incident.cost,50,maxMoney)};
    if(r.recovery&&Number.isFinite(r.recovery.goal))s.recovery={goal:integer(r.recovery.goal,100,maxMoney),remaining:integer(r.recovery.remaining,1,4)};
    s.log=Array.isArray(r.log)?r.log.filter(x=>typeof x==='string').slice(-9).map(x=>x.slice(0,180)):[];
    if(r.weekly&&r.weekly.week===s.week)s.weekly={...weeklyFor(s.week,s.site),complete:r.weekly.complete===true,goal:integer(r.weekly.goal,2,12,6)};
    const accepted=new Set(Array.isArray(r.accepted)?r.accepted.filter(k=>typeof k==='string'):[]);
    s.offers=freshOffers(s).filter(o=>!accepted.has(o.id));
    return s;
  }catch{return s;}
}
export function createBusiness({storage,onChange=()=>{}}={}){
  let store=storage;
  if(store===undefined)try{store=globalThis.localStorage;}catch{}
  const s=read(store), listeners=new Set();
  const log=x=>{s.log.push(x);s.log=s.log.slice(-9);};
  const price=k=>Math.round(({hardware:320,cooling:250,backup:490}[k]??0)*(1+.36*s[k]+s.site*.43));
  const snapshot=()=>JSON.parse(JSON.stringify({...s,op:operating(s),nextSite:hubs[s.site+1]??null,siteName:hubs[s.site].name,prices:{hardware:price('hardware'),cooling:price('cooling'),backup:price('backup')},nextRegion:regions[s.regions%5],regionCost:Math.round(650000*(1+s.regions*.23)),wealthGoal:goals[s.chapter-1],incident: s.incident, salary:Math.round(125+36*s.site+8*s.staff.length), available:s.chapter>=2||s.endless}));
  function publish(ok,message){
    if(ok){
      try{store?.setItem(KEY,JSON.stringify({...s,accepted:freshOffers(s).filter(o=>!s.offers.some(x=>o.id===x.id)).map(o=>o.id)}));}catch{}
      const state=snapshot();onChange(state,message);for(const cb of listeners)cb(state,message);
    }
    return {ok,message};
  }
  if(!s.weekly)s.weekly=weeklyFor(s.week,s.site);
  if(!s.offers.length&&!s.contracts.length&&s.week===1)s.offers=freshOffers(s);
  const revenueLimit=n=>Math.min(maxMoney,Math.round(n));
  function spend(amount){
    if(s.cash<amount)return false;
    s.cash-=amount;return true;
  }
  function syncCampaign(state){
    if(!state)return;
    const cash=integer(state.cash,0,maxMoney), chapter=integer(state.chapter,1,6,1);
    const gain=Math.max(0,cash-s.campaignCash);
    const endless=state.endless===true;
    const trigger=chapter===2&&state.completed?.includes('GarageUplink')&&!s.storyIncident&&!s.incident;
    if(!gain&&!trigger&&chapter<=s.chapter&&(s.endless||!endless))return;
    s.cash=revenueLimit(s.cash+gain);s.campaignCash=Math.max(s.campaignCash,cash);s.chapter=Math.max(s.chapter,chapter);s.endless=s.endless||endless;
    if(trigger){s.storyIncident=true;s.incident={type:'grid',bonus:420,cost:240};log('Campaign incident: the workshop uplink is unstable. Dispatch Cyber Strike to protect the pilot.');}
    publish(true,'');
  }
  function accept(id){
    const c=s.offers.find(x=>x.id===id);if(!c)return publish(false,'That order is no longer available.');
    if(s.contracts.length>=Math.min(30,2+s.site+s.staff.filter(e=>e.role==='Sales').length))return publish(false,'Your account team cannot manage another order this week.');
    s.offers=s.offers.filter(x=>x!==c);
    s.contracts.push({...c,remaining:c.duration});
    log(`Signed ${c.client}: ${money(c.pay)} per delivered week for ${c.duration} weeks.`);
    return publish(true,'Contract accepted.');
  }
  function hire(role){
    if(s.staff.length>=Math.min(40,3+s.site*4))return publish(false,'Expand to make room for more staff.');
    const salary=snapshot().salary;
    if(!spend(salary*2))return publish(false,'You need two weeks of salary as recruitment and onboarding reserve.');
    s.staff.push({id:++s.sequence,role:roleOf(role),salary});
    log(`Added a ${roleOf(role).toLowerCase()} employee. Weekly salary: ${money(salary)}.`);
    return publish(true,'Employee hired.');
  }
  function assign(id,role){const e=s.staff.find(a=>a.id===id);if(!e||!roles.includes(role))return publish(false,'Invalid assignment.');e.role=role;return publish(true,'Assignment updated.');}
  function release(id){const i=s.staff.findIndex(a=>a.id===id);if(i<0)return publish(false,'Employee not found.');if(!spend(Math.ceil(s.staff[i].salary/2)))return publish(false,'Not enough cash for the transition cost.');s.staff.splice(i,1);return publish(true,'Employee released.');}
  function upgrade(kind){
    if(!['hardware','cooling','backup'].includes(kind))return publish(false,'Unknown investment.');
    if(s[kind]>=({hardware:90,cooling:50,backup:20})[kind])return publish(false,'This upgrade is at its limit.');
    if(!spend(price(kind)))return publish(false,'Insufficient cash.');
    s[kind]++;return publish(true,`${kind[0].toUpperCase()+kind.slice(1)} upgraded.`);
  }
  function expand(){
    const h=hubs[s.site+1];if(!h||s.building)return publish(false,'Expansion is already underway or fully built.');
    if(s.chapter<s.site+2&&!s.endless)return publish(false,'Reach the next campaign chapter first.');
    if(!spend(h.cost))return publish(false,`You need ${money(h.cost)} to begin construction.`);
    s.building={site:s.site+1,remaining:s.site>=3?3:2};log(`Construction started on ${h.name}.`);
    return publish(true,'Construction started.');
  }
  function buyLifestyle(kind){
    if(s.chapter<2||!['console','pc'].includes(kind)||s.lifestyle.includes(kind))return publish(false,'This purchase is unavailable.');
    if(!spend(kind==='console'?180:380))return publish(false,'Insufficient cash.');
    s.lifestyle.push(kind);log(kind==='console'?'Placed a used console in the garage.':'Upgraded the workstation with +3 compute.');
    return publish(true,'Purchase installed in the garage.');
  }
  function buildRegion(){
    if(!s.endless||s.site<5||s.regionBuild>0)return publish(false,'Finish the national headquarters and any current build first.');
    if(s.regions>=10000)return publish(false,'You manage the maximum number of regions.');
    const {nextRegion,regionCost}=snapshot();
    if(!spend(regionCost))return publish(false,'Regional build needs '+money(regionCost)+'.');
    s.regionBuild=2;log('Started a regional expansion in '+nextRegion+'.');return publish(true,'Regional construction started.');
  }
  function finishIncident(result={}){
    if(!s.incident)return publish(false,'No company incident is active.');
    const incident=s.incident;s.incident=null;
    if(result.won===true){s.cash=revenueLimit(s.cash+incident.bonus);s.trust=Math.min(100,s.trust+7);log(`Incident resolved. Protected ${money(incident.bonus)} in service bonuses.`);}
    else{const charge=Math.min(s.cash,incident.cost);s.cash-=charge;s.trust=Math.max(0,s.trust-9);s.recovery={goal:incident.cost,remaining:2};log(`Incident loss: ${money(charge)} repair bill. Recovery work is open.`);}
    return publish(true,result.won===true?'Service bonus protected.':'Service disruption. Take a recovery contract.');
  }
  function recover(){
    if(!s.recovery)return publish(false,'No recovery project is available.');
    const o=operating(s);if(o.safe<o.capacity*.67)return publish(false,'Improve cooling or assign Reliability staff before recovery.');
    const grant=Math.ceil(s.recovery.goal*.4);s.cash=revenueLimit(s.cash+grant);s.trust=Math.min(100,s.trust+10);s.recovery=null;log(`Submitted recovery audit, earned ${money(grant)}.`);
    return publish(true,'Recovery project completed.');
  }
  function nextWeek(){
    if(s.incident)return publish(false,'Resolve or absorb the live incident before closing the week.');
    const o=operating(s),loadLimit=Math.min(o.capacity,o.safe);
    let available=loadLimit, delivered=0, orders=0, revenue=0, penalties=0;
    for(const c of s.contracts){
      if(available>=c.work){available-=c.work;delivered+=c.work;orders++;revenue+=Math.round(c.pay*(.86+s.trust*.002));s.trust=Math.min(100,s.trust+1);}
      else{penalties+=Math.ceil(c.pay*.24);s.trust=Math.max(0,s.trust-4);log(`Missed the ${c.client} SLA: capacity or cooling was short.`);}
      c.remaining--;
    }
    const kinds={load:delivered>=s.weekly.goal,efficient:orders>0&&revenue>o.payroll+o.power+o.rent&&penalties===0,clients:orders>=2,resilience:orders>0&&available>=2};
    if(kinds[s.weekly.kind]&&!s.weekly.complete){
      const bonus=Math.round(120*magnitude(s.week,s.site));revenue+=bonus;log(`Weekly challenge cleared: ${money(bonus)} bonus.`);
    }
    if(s.recovery){s.recovery.remaining--;if(!s.recovery.remaining){s.recovery=null;log('The recovery window closed.');}}
    s.contracts=s.contracts.filter(c=>c.remaining>0);
    if(s.building&&!--s.building.remaining){s.site=s.building.site;s.building=null;log(`${hubs[s.site].name} is operational.`);}
    if(s.regionBuild&&!--s.regionBuild){s.regions++;log('International facility online. +12 capacity.');}
    const expenses=o.payroll+o.power+o.rent+penalties;
    s.revenue=revenueLimit(revenue);s.expense=revenueLimit(expenses);s.profit=s.revenue-s.expense;
    const before=s.cash;s.cash=revenueLimit(Math.max(0,s.cash+s.profit));s.lossWeeks=s.profit<0?s.lossWeeks+1:0;
    if(before+s.profit<0){s.trust=Math.max(0,s.trust-6);if(!s.recovery)s.recovery={goal:Math.max(100,expenses),remaining:3};log('Cash ran out. Recovery work is available; cut costs or improve delivery.');}
    if(s.week%5===0){
      if(s.backup>=Math.min(6,Math.ceil(s.site/2)+1))log('Backup capacity prevented the scheduled resilience incident.');
      else s.incident={type:o.load>o.safe?'capacity':'grid',bonus:revenueLimit(230*magnitude(s.week,s.site)),cost:revenueLimit(145*magnitude(s.week,s.site))};
    }else if(s.week%3===0)log('A new intake opened. Sales staff can improve offered contract values.');
    s.valuation=revenueLimit(Math.max(0,s.cash+s.site*1250+s.regions*650000+Math.max(0,s.profit)*12+s.trust*10));
    log(`Closed week ${s.week}: ${money(s.profit)} operating profit.`);
    s.week=Math.min(100000,s.week+1);s.offers=freshOffers(s);s.weekly=weeklyFor(s.week,s.site);
    return publish(true,'Week closed.');
  }
  function grantLegacy(level=1){if(s.perks)return;if(level==='reputation'){s.perks=1;s.perksType='reputation';s.trust=Math.min(100,s.trust+18);publish(true,'Legacy reputation carried forward.');return;}s.perks=level==='capital'?3:integer(level,1,3);s.perksType='capital';s.cash+=s.perks*500;s.backup=1;publish(true,'Legacy capital received.');}
  return {get state(){return snapshot();},subscribe(cb){listeners.add(cb);return ()=>listeners.delete(cb);},syncCampaign,accept,hire,assign,release,upgrade,expand,nextWeek,finishIncident,recover,grantLegacy,buyLifestyle,buildRegion};
}

export function mountBusiness(container,model,{onClose=()=>{},onIncident=()=>{},onTravel}={}){
  const panel=document.createElement('section');panel.className='business-panel';
  panel.setAttribute('aria-label','Company management');
  container.replaceChildren(panel);
  let lastMessage='';
  const make=(name,cls,text)=>{const n=document.createElement(name);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const button=(title,fn,disabled=false)=>{const b=make('button','',title);b.type='button';b.disabled=disabled;b.onclick=fn;return b;};
  const action=fn=>()=>{const result=fn();lastMessage=result?.message??'';render();};
  const section=(title)=>{const box=make('article','business-card');box.append(make('h3','',title));return box;};
  function render(){
    const s=model.state, y=panel.scrollTop;
    const head=make('header','business-head');const heading=make('div');heading.append(make('p','eyebrow',`OPERATIONS / WEEK ${s.week}`),make('h2','',`Company HQ · ${s.siteName}`));head.append(heading,button('Return to world',onClose));
    const stats=make('div','business-stats');
    for(const [label,value] of [['Cash',money(s.cash)],['Revenue',money(s.revenue)],['Costs',money(s.expense)],['Profit',money(s.profit)],['Valuation',money(s.valuation)],['Trust',`${s.trust}%`]]){
      const tile=make('div');tile.append(make('span','',label),make('strong','',value));stats.append(tile);
    }
    const controls=make('div','business-actions');
    head.firstChild.append(make('p','business-active','Chapter valuation target: '+money(s.wealthGoal)));
    controls.append(button(`Close week ${s.week}`,action(model.nextWeek),!!s.incident));
    if(onTravel)controls.append(button('Return to this site',()=>onTravel(s.site+1)));
    const msg=make('p','business-status',lastMessage||((s.endless?'Endless mode unlocked. ':'')+`Weekly challenge: ${describeChallenge(s)}. No time passes until you close the week.`));msg.setAttribute('role','status');
    const grid=make('div','business-grid');
    const contracts=section('Contracts');
    for(const o of s.offers){const row=make('div','business-row');const label=make('span','',`${o.client} · ${money(o.pay)}/wk · ${o.work} load · ${o.duration} wk · ${o.risk>1?'strict':'standard'} SLA`);row.append(label,button('Sign',action(()=>model.accept(o.id))));contracts.append(row);}
    if(!s.offers.length)contracts.append(make('p','','All current offers accepted. Close the week for a new intake.'));
    for(const c of s.contracts)contracts.append(make('p','business-active',`● ${c.client} · ${c.remaining} wk remaining · ${c.work} load`));
    const staff=section('People & payroll');
    staff.append(make('p','',`Payroll ${money(s.op.payroll)}/week. Delivery adds capacity, Sales raises bids, Reliability improves safe output.`));
    const hires=make('div','business-actions');for(const role of roles)hires.append(button(`Hire ${role} · ${money(s.salary*2)}`,action(()=>model.hire(role))));staff.append(hires);
    for(const e of s.staff){const row=make('div','business-row');row.append(make('span','',`Employee #${e.id} · ${money(e.salary)}/wk`));const select=make('select');select.setAttribute('aria-label',`Assignment for employee ${e.id}`);for(const r of roles){const o=make('option','',r);o.value=r;select.append(o);}select.value=e.role;select.onchange=action(()=>model.assign(e.id,select.value));row.append(select,button('Release',action(()=>model.release(e.id))));staff.append(row);}
    const infrastructure=section('Infrastructure');
    infrastructure.append(make('p','',`Committed load ${s.op.load} / ${s.op.capacity} compute / ${s.op.safe} safe · Power ${money(s.op.power)}/wk · Rent ${money(s.op.rent)}/wk.`));
    for(const [k,label] of [['hardware','Compute hardware'],['cooling','Cooling efficiency'],['backup','Backup resilience']]){const row=make('div','business-row');row.append(make('span','',`${label} · Level ${s[k]}`),button(money(s.prices[k]),action(()=>model.upgrade(k))));infrastructure.append(row);}
    if(s.building)infrastructure.append(make('p','','Construction in progress: '+s.building.remaining+' weeks left.'));
    else if(s.nextSite)infrastructure.append(button(`Build ${s.nextSite.name} · ${money(s.nextSite.cost)}`,action(model.expand),!s.endless&&s.chapter<s.site+2));
    if(s.endless&&s.site===5){
      infrastructure.append(make('p','',`${s.regions} international facilities · ${s.regionBuild?`construction: ${s.regionBuild} weeks left`:`next region: ${s.nextRegion}`}`));
      infrastructure.append(button('Start international construction · '+money(s.regionCost),action(model.buildRegion),s.regionBuild>0));
    }
    const inventory=section('Garage inventory');
    for(const [key,label] of [['console','Used Xbox · $180'],['pc','Gaming PC upgrade · $380']]){
      inventory.append(button(s.lifestyle.includes(key)?label.split(' ·')[0]+' installed':label,action(()=>model.buyLifestyle(key)),s.lifestyle.includes(key)||!s.available));
    }
    infrastructure.append(inventory);
    const incident=section('Incidents & recovery');
    if(s.incident){incident.append(make('p','',`Service incident: protect a ${money(s.incident.bonus)} bonus in Cyber Strike or absorb the repair cost.`),button('Defend the business',onIncident),button('Absorb repairs',action(()=>model.finishIncident({won:false}))));}
    else incident.append(make('p','','No active incident. Backup upgrades can prevent future disruptions.'));
    if(s.recovery)incident.append(button('Complete resilience audit',action(model.recover)));
    const ledger=section('Company journal');for(const line of [...s.log].reverse())ledger.append(make('p','',line));grid.append(contracts,staff,infrastructure,incident,ledger);
    panel.replaceChildren(head,stats,controls,msg,grid);panel.scrollTop=y;
  }
  const unsub=model.subscribe(render);render();
  return ()=>{unsub();panel.remove();};
}
