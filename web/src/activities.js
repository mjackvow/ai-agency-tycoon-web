import { mountWorkbench } from './workbench.js';
const specs=[
['Bedroom',15,
'PartsShelf/Interaction/CollectParts','BedroomBench/Assembly/AssembleServer','BedroomBench/Network/WireBedroom','GamingPC/Training/Tag the first repair records','GamingPC/Workflow/Design intake routing','BedroomLaptop/Negotiation/FirstClient','GamingPC/Review/Review the generated repair summary','BedroomLaptop/Network/PilotPipeline','GamingPC/QA/Check the pilot before delivery','BedroomBench/Heat/Stop the DIY tower overheating','BedroomLaptop/Negotiation/RenewContract','GamingPC/Optimization/Tune batch size on the gaming PC','BedroomRack/Network/RackNetwork','BedroomRack/Failover/Keep the repair shop online','BedroomLaptop/Negotiation/GarageLease'],
['Garage workshop',20,
'GarageRack/Network/GarageUplink','GarageRack/Assembly/Mount a UPS in the workshop rack','WorkshopStaff/Allocation/Assign the first technician','GarageTerminal/Workflow/Build the hand-off checklist','GarageRack/Heat/Balance the workshop cooling loop','GarageTerminal/Negotiation/Set terms for a bicycle shop','WorkshopStaff/Review/Verify the new hire’s first delivery','GarageRack/Network/Add the second rack to the uplink','GarageTerminal/Training/Train the inventory classifier','GarageTerminal/QA/Rehearse the bicycle shop launch','GarageRack/Failover/Recover from a UPS trip','WorkshopStaff/Allocation/Schedule weekend support','GarageRack/Optimization/Clear the inference queue','GarageTerminal/Negotiation/Bundle two local retainers','GarageRack/Assembly/Install removable storage trays','GarageTerminal/Review/Confirm the export contains no test records','WorkshopStaff/Workflow/Make an incident handover template','GarageRack/Network/Separate backups from client traffic','GarageTerminal/QA/Prove the workshop can run overnight','GarageTerminal/Negotiation/CityLease=Lease the city agency floor'],
['City agency',25,
'CityTerminal/Interaction/Register your city agency','CityStaff/Allocation/Staff the support and delivery desks','CityRack/Assembly/Fit the city branch uplinks','CityRack/Network/Connect both city fiber paths','CityTerminal/Training/Label appointment examples','CityTerminal/Workflow/Build the appointment intake flow','CityTerminal/Negotiation/Negotiate the clinic pilot','CityTerminal/Review/Review an ambiguous appointment request','CityRack/Heat/Cool the server closet at peak load','CityTerminal/QA/Check the clinic flow before rollout','CityStaff/Allocation/Cover the morning appointment peak','CityRack/Failover/Switch away from a failed fiber route','CityTerminal/Optimization/Make summaries fit the live latency target','CityTerminal/Negotiation/Price the venue booking project','CityTerminal/Training/Separate reservations from cancellations','CityStaff/Workflow/Hand escalations to a person','CityRack/Assembly/Swap the backup drive caddy','CityRack/Network/Join protected storage to the city rack','CityTerminal/QA/Run the venue’s acceptance checklist','CityTerminal/Review/Check recognition across two accents','CityRack/Heat/Redirect airflow after a fan fails','CityStaff/Allocation/Create an on-call rota','CityRack/Failover/Move client requests off a sick worker','CityTerminal/Optimization/Prepare a realistic takeover forecast','CityTerminal/Negotiation/FacilityDeal'],
['Data center',25,
'FacilityRack/Network/FacilityCommission','FacilityTerminal/Interaction/DataCenterOwnership','FacilityRack/Assembly/Seat the secondary power supply','FacilityRack/Heat/Balance the hot and cold aisles','FacilityTerminal/Workflow/Activate the change window','FacilityRack/Network/Connect the storage fabric','FacilityTerminal/Negotiation/Set uptime terms with a logistics client','FacilityTerminal/Training/Classify delayed shipment notices','FacilityTerminal/Review/Check alerts against delivery logs','FacilityTerminal/QA/Audit the shipping service before launch','FacilityRack/Failover/Route requests around a broken top-of-rack switch','FacilityTerminal/Allocation/Reserve compute for regional demand','FacilityRack/Optimization/Push down the queue’s 95th percentile','FacilityTerminal/Negotiation/Scope a second region for logistics','FacilityRack/Assembly/Commission the remote power shelf','FacilityRack/Heat/Cool the intake during summer load','FacilityTerminal/Workflow/Practice incident acknowledgement','FacilityTerminal/Training/Separate fraud reports from refund requests','FacilityTerminal/QA/Prove the nightly backup restores','FacilityRack/Network/Tie in the backup carrier','FacilityTerminal/Review/Read the carbon and energy estimate','FacilityRack/Failover/Run a simulated zone outage','FacilityTerminal/Allocation/Reserve capacity for year-end demand','FacilityTerminal/Optimization/Calculate an efficient desert baseline','FacilityTerminal/Negotiation/DesertApproval=Approve the desert expansion'],
['Desert campus',30,
'DesertSite/Interaction/Survey the desert construction pad','DesertCooling/Assembly/Mount the evaporative assist manifold','DesertCooling/Heat/Find a safe daytime cooling profile','DesertHall/Network/Connect the desert fiber handoff','DesertSite/Allocation/Assign construction crews around the heat','DesertHall/Workflow/Stage the remote deployment sequence','DesertSite/Negotiation/Agree on the utility load limit','DesertHall/Training/Train outage notice classification','DesertSite/Review/Verify installation against the survey','DesertCooling/QA/Inspect cooling before rack power-up','DesertHall/Failover/Move inference out of a heat-affected room','DesertHall/Optimization/Shift flexible workloads after sunset','DesertCooling/Heat/Set a safe water budget on a dusty day','DesertHall/Assembly/Fit the high-density liquid-cooled nodes','DesertHall/Network/Split replication traffic across two links','DesertSite/Negotiation/Offer a low-carbon inference window','DesertHall/Training/Teach the model to abstain under ambiguity','DesertSite/Workflow/Document the dust-storm shift change','DesertCooling/Review/Review the sensor readings after a sandstorm','DesertHall/QA/Verify failover during a major client demo','DesertHall/Failover/Use the city reserve during maintenance','DesertHall/Optimization/Find the best accelerator utilization','DesertSite/Allocation/Rotate coverage for the night shift','DesertCooling/Heat/Rebalance the loop after a pump fault','DesertHall/Assembly/Connect the backup battery modules','DesertHall/Network/Validate the final campus interconnect','DesertSite/Negotiation/Negotiate a reliable alternative carrier','DesertCooling/QA/Audit the water and power assumptions','DesertHall/Review/Sign the desert service acceptance report','DesertSite/Negotiation/HQApproval=Authorize the global headquarters'],
['AI headquarters',30,
'HQTerminal/Interaction/Open the global headquarters','HQStaff/Allocation/Assign delivery leads across time zones','HQCapacity/Assembly/Commission headquarters accelerator pods','HQCapacity/Network/Connect the route to all operating sites','HQTerminal/Training/Train a multilingual queue classifier','HQTerminal/Workflow/Design cross-region incident intake','HQTerminal/Negotiation/Win the first global support contract','HQStaff/Review/Review the night shift’s escalation report','HQCapacity/Heat/Plan cooling for synchronized peak load','HQTerminal/QA/Audit the global launch readiness','HQCapacity/Failover/Recover from a regional carrier failure','HQCapacity/Optimization/Reduce energy use at each region','HQStaff/Allocation/Share capacity without breaking local SLAs','HQTerminal/Training/Build a balanced evaluation sample','HQTerminal/Negotiation/Renew the global support agreement','HQCapacity/Assembly/Seat the isolated recovery hardware','HQCapacity/Network/Route monitoring independently from client data','HQTerminal/Workflow/Enforce a staged model rollout','HQStaff/Review/Check the rollout for underserved language groups','HQTerminal/QA/Verify the rollback checkpoint','HQCapacity/Heat/Drill cooling loss on the busiest floor','HQCapacity/Failover/Operate during an intercontinental fiber break','HQCapacity/Optimization/Optimize inference during global peaks','HQStaff/Allocation/Balance hiring and the reserve budget','HQTerminal/Negotiation/Agree on a future-proof capacity deal','HQTerminal/Training/Calibrate the final release on difficult edge cases','HQTerminal/Workflow/Define the executive review cadence','HQStaff/Review/Approve the final operating model','HQTerminal/QA/Run the final 24-hour readiness drill','HQTerminal/Interaction/FounderHandover=Accept the global founder handover']
];
export function chapterTasks(legacy){
 const map=new Map(legacy.map(x=>[x.Name,x]));
 const tasks=[],chapters=[];
 const descriptions={Interaction:'Inspect the station and confirm the milestone.',Assembly:'Fit compatible components and check their installation order.',Training:'Choose the examples that generalize to new requests.',Workflow:'Build a dependency-safe runbook with an approval step.',Review:'Audit the handover evidence and flag the unsafe option.',QA:'Choose a test that proves the service is ready to release.',Heat:'Set temperature and throughput within the facility limits.',Optimization:'Set capacity to meet load and cost targets.',Allocation:'Assign enough capacity without using up your reserve.',Failover:'Shift work to a live destination with spare capacity.',Negotiation:'Balance client requirements, effort and delivery quality before committing.',Network:'Connect the simulated network and both destinations.'};
 for(const [name,count,...entries] of specs){
  const id=chapters.length+1;
  if(entries.length!==count)throw new Error(name+' chapter count mismatch');
  chapters.push({id,title:name,count});
  for(const entry of entries){
   const [StationTag,Kind,key]=entry.split('/');
   const [custom,Title]=key.split('=');
   const old=map.get(custom),Order=tasks.length;
   tasks.push({Name:old?.Name??(Title?custom:'C'+id+'Task'+(Order+1)),Title:old?.Title??Title??key,Story:old?.Story??descriptions[Kind],Order,Episode:id,Kind,StationTag,Prerequisites:[],CashReward:old?.CashReward??Math.round((35+id*28+(Order%9)*8)/5)*5,RequiredGate:old?.RequiredGate??'None',StartsGate:old?.StartsGate??'None',GateSeconds:old?.GateSeconds??0});
  }
 }
 return {tasks,chapters};
}

const node=(tag,cls,text)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el;
};
const action=(label,fn,cls)=>{
 const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;
};
const mix=(a,seed)=>a.map((x,i)=>[x,Math.sin((i+1)*(seed+3)*12.9898)]).sort((a,b)=>a[1]-b[1]).map(v=>v[0]);
const pick=(a,n)=>a[n%a.length];
const kinds={
 Training:[
 ['Which collection becomes your training set?', 'Balanced, consented records with a held-out sample', 'All records including your evaluation set', 'Only the fastest examples'],
 ['What do you do with uncertain labels?', 'Split uncertain cases out for a second reviewer', 'Guess the label and hide the uncertainty', 'Duplicate the label so the model learns it'],
 ['How do you sample the next training batch?', 'Include difficult cases and rare categories', 'Only select the most common category', 'Re-use the high-scoring examples from evaluation']
 ],
 Review:[
 ['Which finding must block handover?', 'The output exposes personal information', 'The test report uses a shorter filename', 'The mock data is labeled as a simulation'],
 ['What belongs in handover evidence?', 'Reproducible test inputs, limits, and owner sign-off', 'A screenshot of one success with no inputs', 'A promised result without measured evidence'],
 ['Which output should you send back for review?', 'A confident result unsupported by the source', 'A cautious result linked to verified records', 'An ambiguous case escalated to a reviewer']
 ],
 QA:[
 ['Which check gives release evidence?', 'Re-run a real acceptance case with known expected results', 'Look only for a green homepage', 'Increase the threshold until warnings disappear'],
 ['Which path do you test before the change window ends?', 'Stop service, restore a known checkpoint, and verify recovery', 'Confirm the login screen still has the company logo', 'Delete the old version before testing recovery'],
 ['How do you verify quality at peak?', 'Repeat load with representative traffic and compare the agreed thresholds', 'Test only the idle case', 'Discard slow results from the measurement']
 ]
};
export function buildActivity(panel,guide,task,complete,context={}) {
 const wrap=node('div','campaign-activity');const status=node('p','campaign-guide');
 status.setAttribute('role','status');panel.append(wrap,status);
 const seed=task.Order;
 if(task.Kind==='Negotiation'){
   const target=2+seed%3,budget=5+seed%4,basePrice=240+seed*35;
   let speed=2, assurance=2, priceTier=1, term=1;
   const last=context.promises?.find(p=>p.status==='broken');
   guide.textContent=(last?'Client review flagged an earlier promise. '+last.label+'. ':'')+
     `Client needs at least ${target} delivery points. Spend at most ${budget} effort and give them a proposal they can afford.`;
   const recap=node('p','campaign-guide'),options=node('div','menu-grid');
   const form=[['Delivery','Deadline pressure / delivery',1,6,()=>speed,x=>speed=x],['Assurance','Service quality',1,5,()=>assurance,x=>assurance=x],
    ['Fee','Proposal price',1,3,()=>priceTier,x=>priceTier=x],['Term','Contract term in weeks',1,3,()=>term,x=>term=x]];
   const update=()=>{recap.textContent=`Delivery ${speed} · Assurance ${assurance} · Effort ${speed+assurance}/${budget} · $${basePrice*priceTier} · ${term} week(s)`;};
   for(const [id,label,min,max,get,set] of form){
      const holder=node('label','campaign-guide',label+' ');
      const input=node('select','');input.setAttribute('aria-label',id);
      for(let i=min;i<=max;i++){const option=node('option','',id==='Fee'?'$'+basePrice*i:String(i));option.value=String(i);input.append(option);}
      input.value=String(get());input.onchange=()=>{set(Number(input.value));update();};holder.append(input);options.append(holder);
   }
   let proposals=0;
   wrap.append(recap,options,action('Propose offer',()=>{
     proposals++;
     const floor=last&&proposals<2?3:1;
     const maxFee=assurance>=3&&term>=2?3:(assurance>=2||term>=2?2:1);
     if(speed<target||speed+assurance>budget||priceTier>maxFee||assurance<floor){
       status.textContent=speed<target?'Counteroffer: shorten the delivery window.':
        speed+assurance>budget?'Counteroffer: the scope costs too much effort.':
        assurance<floor?'Counteroffer: repair trust with a stronger service guarantee.':'Counteroffer: lower the price or add more assurance.';
       return;
     }
     complete({quality:assurance>=3?5:1,bonus:priceTier*35+term*15,promise:assurance>=3?'Maintain the premium service guarantee':'Deliver within the agreed budget'});
   }));update();
 }else if(task.Kind==='Assembly'){
   guide.textContent='Rotate the 3D case, then select the next component. You can also use the clearly labeled controls.';
   wrap.classList.add('campaign-workbench');
   return mountWorkbench(wrap,{onComplete:complete,onStatus:message=>{status.textContent=message;}});
 }else if(task.Kind==='Workflow'){
   const plans=task.Kind==='Assembly'?
       [['Ground the chassis','Seat the controller','Attach power safely','Run the health check'],['Mount the rails','Slide in the unit','Secure the retainers','Inspect the load'],['Disconnect the load','Seat the spare module','Reconnect power','Verify the status lights']]:
       [['Confirm the request','Validate the inputs','Get owner approval','Release and monitor'],['Open an incident','Contain affected work','Recover the service','Record the cause'],['Take a recovery snapshot','Stage the change','Run acceptance tests','Promote the release']];
   const plan=pick(plans,seed),order=[];
   guide.textContent='Tap the cards in the order you would do the work.';
   const tray=node('div','negotiation-buttons');
   for(const label of mix(plan,seed)){
    const b=action(label,()=>{
     if(plan[order.length]!==label){status.textContent='That step depends on an earlier one. Read the remaining procedure.';return;}
     b.disabled=true;order.push(label);
     status.textContent=`${order.length}/${plan.length}: ${label}`;
     if(order.length===plan.length)complete({quality:3});
    });tray.append(b);
   }
   wrap.append(tray);
 }else if(kinds[task.Kind]){
   const [question,answer,...others]=pick(kinds[task.Kind],seed);
   guide.textContent=question;
   const deck=node('div','negotiation-buttons');
   for(const v of mix([answer,...others],seed))deck.append(action(v,()=>{
    if(v===answer)complete({quality:task.Kind==='QA'?6:4});
    else status.textContent='This choice would weaken the evidence. Review the alternatives.';
   }));
   if(task.Kind==='QA')deck.append(action('Skip QA and ship at risk',()=>complete({quality:-8}),'campaign-secondary'));
   wrap.append(deck);
 }else if(task.Kind==='Failover'){
   const load=4+seed%4;let staged=null;
   guide.textContent='The primary worker is offline. Stage the interrupted load on a healthy target, then verify the handoff.';
   const nodes=[['Primary',0,false],['Satellite',load-1,true],['Warm backup',load+2,true]];
   const deck=node('div','menu-grid');
   nodes.forEach(([name,cap,healthy])=>deck.append(action(`${name} · ${healthy?cap+' capacity':'offline'}`,()=>{
     staged=healthy&&cap>=load?name:null;
     status.textContent=staged?`Staged ${load} jobs on ${name}. Verify the switch.`:'That target is unhealthy or short on capacity.';
   })));
   wrap.append(deck,action('Verify recovery',()=>{if(staged)complete({quality:5,bonus:65});else status.textContent='Choose a healthy destination first.';}));
 }else{
   const target=4+seed%4;
   const tolerance=task.Kind==='Heat'?2:1;
   const maxSpend=target+tolerance+3;
   const definitions={
     Heat:['Cooling level','Power reserve','Prevent overheating without exhausting the reserve.'],
     Allocation:['Workload units','Reserve units','Assign capacity without draining the standby reserve.'],
     Failover:['Live destination capacity','Standby units','Avoid the failed route. Move the affected load to the live destination.'],
     Optimization:['Throughput units','Budget reserve','Meet demand without spending for unused capacity.']
   };
   const [label,backup,description]=definitions[task.Kind]??definitions.Allocation;
   guide.textContent=`${description} Load: ${target}. Supply limit: ${maxSpend}. Keep at least 2 ${backup.toLowerCase()}.`;
   const refs=[];
   for(const [name,value] of [[label,3],[backup,1]]){
     const holder=node('label','campaign-guide',name+' ');
     const count=node('output','',String(value)),slide=node('input','');slide.type='range';slide.min='0';slide.max=String(maxSpend);slide.value=String(value);
     slide.addEventListener('input',()=>{count.textContent=slide.value;});refs.push(slide);
     holder.append(count,slide);wrap.append(holder);
   }
   wrap.append(action('Validate configuration',()=>{
      const [used,reserve]=refs.map(x=>Number(x.value));
      if(used<target||used>target+tolerance||reserve<2||used+reserve>maxSpend){status.textContent='Check the load, reserve minimum and supply limit.';return;}
      complete({quality:used===target?5:2,bonus:used===target?80:0});
   }));
 }
 return ()=>{};
}
