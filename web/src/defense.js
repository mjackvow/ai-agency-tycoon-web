import * as THREE from 'three';

const W=12,H=9, rows=[2,4,6], starts=rows.map(y=>y*W), cores=starts.map(s=>s+W-1);
const sides=[[-1,0],[1,0],[0,-1],[0,1]];
export function findRoute(from,to,blocked) {
  if (from<0||to<0||from>=W*H||to>=W*H||blocked.has(to)) return null;
  const seen=new Map([[from,-1]]), q=[from];
  for(let i=0;i<q.length;i++){
    const at=q[i],x=at%W,y=Math.floor(at/W);
    if(at===to){const route=[];for(let p=to;p!==-1;p=seen.get(p))route.unshift(p);return route;}
    for(const [dx,dy] of sides){
      const xx=x+dx,yy=y+dy,n=yy*W+xx;
      if(xx>=0&&xx<W&&yy>=0&&yy<H&&!seen.has(n)&&!blocked.has(n)){seen.set(n,at);q.push(n);}
    }
  }
  return null;
}
export function createDefenseModel(){
  const state={money:180,wave:0,health:[100,100,100],towers:new Map(),enemies:[],result:null,spawnLeft:0,clock:0,id:0};
  const blocks=()=>new Set(state.towers.keys());
  const living=()=>cores.filter((_,i)=>state.health[i]>0);
  const route=(cell,lane,b=blocks())=>{
    const live=living(), target=cores[lane];
    if(live.includes(target)) return findRoute(cell,target,b);
    return live.map(t=>findRoute(cell,t,b)).filter(Boolean).sort((a,c)=>a.length-c.length)[0]??null;
  };
  return {state, start(){
    if(state.result!==null||state.spawnLeft||state.enemies.length||state.wave>=3)return false;
    state.wave++;state.spawnLeft=3+state.wave*3;state.clock=.1;return true;
  },act(cell,tool){
    if(!Number.isInteger(cell)||cell<0||cell>=W*H||state.result!==null) return 'Choose an open floor tile.';
    if(tool==='repair'){
      const i=cores.indexOf(cell);
      if(i<0||state.health[i]<=0||state.health[i]>=100)return 'Select a damaged active core.';
      if(state.money<35)return 'Repair needs 35 credits.';
      state.money-=35;state.health[i]=Math.min(100,state.health[i]+40);return 'Core repaired.';
    }
    const column=cell%W;
    if(column===0||column===W-1||state.towers.has(cell)||state.enemies.some(e=>e.cell===cell))return 'That tile is occupied or reserved.';
    if(tool!=='firewall'&&tool!=='turret')return 'Select a defense.';
    const price=tool==='turret'?65:30;
    if(state.money<price)return 'Not enough credits.';
    const b=blocks();b.add(cell);
    if(starts.some((s,i)=>!route(s,i,b))||state.enemies.some(e=>!route(e.cell,e.lane,b)))return 'Leave an open route to the active cores.';
    state.money-=price;state.towers.set(cell,tool);return tool==='turret'?'Turret deployed.':'Firewall deployed.';
  },tick(dt){
    if(!Number.isFinite(dt)||dt<=0||state.result!==null||!state.wave)return;
    state.clock-=dt;
    if(state.spawnLeft&&state.clock<=0){
      const lane=(state.id++)%3, health=42+state.wave*16;
      state.enemies.push({id:state.id,cell:starts[lane],lane,health,walk:0});
      state.spawnLeft--;state.clock=.62;
    }
    for(const e of state.enemies){
      for(const [tile,type] of state.towers){
        if(type==='turret'&&Math.hypot(tile%W-e.cell%W,Math.floor(tile/W)-Math.floor(e.cell/W))<=2.7)e.health-=dt*37;
      }
      if(e.health<=0){state.money+=12;e.done=true;continue;}
      const p=route(e.cell,e.lane);
      if(p?.length===1){const i=cores.indexOf(e.cell);if(i>=0)state.health[i]=Math.max(0,state.health[i]-(10+state.wave*3));e.done=true;continue;}
      e.walk+=dt*(1.55+state.wave*.22);
      if(e.walk>=1&&p?.length>1){e.cell=p[1];e.walk-=1;}
    }
    state.enemies=state.enemies.filter(e=>!e.done);
    if(!living().length)state.result=false;
    else if(!state.spawnLeft&&!state.enemies.length){
      if(state.wave===3)state.result=true;
      else if(state.clock!==Infinity){state.money+=65;state.clock=Infinity;}
    }
  }};
}

export function mountDefense(container,{onExit=()=>{},onFinish=()=>{}}={}){
  const model=createDefenseModel(),s=model.state;
  const ui=document.createElement('section');
  ui.innerHTML=`<style>
  .strike{width:min(760px,100%);margin:auto;color:#e1fcff;font:500 14px system-ui;background:#091722;border:1px solid #2a5058;border-radius:15px;padding:12px;box-sizing:border-box}
  .strike h2{margin:0 0 4px;font-size:1.3rem}.strike p{margin:5px 0}.strike .str-controls{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
  .strike button,.strike select{background:#203e4c;color:#eefcff;padding:8px;border:1px solid #62a0af;border-radius:6px;font:inherit;cursor:pointer}.strike button[aria-pressed=true]{background:#def7ed;color:#0d3b44}
  .strike button:disabled{opacity:.42}.strike .str-view{height:clamp(175px,34vh,325px);background:#07121b;touch-action:manipulation}.strike canvas{display:block;width:100%;height:100%}
  .strike .str-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:2px;max-width:400px;margin:auto}.strike .str-grid button{height:25px;min-width:0;padding:0;font-size:10px}.strike .str-grid [data-kind=core]{background:#187570}.strike .str-grid [data-kind=entry]{background:#814c25}
  </style><div class="strike"><h2>Cyber Strike · Core Defense</h2><p>Survive three waves. Pick a module, then tap a floor tile. Repair damaged cyan cores.</p><p data-stats></p><div class="str-controls"><button data-tool="turret">Turret · 65</button><button data-tool="firewall">Firewall · 30</button><button data-tool="repair">Repair · 35</button><button data-start>Launch wave 1</button><button data-exit>Exit</button></div><div class="str-view"></div><details><summary>Keyboard / text controls</summary><div class="str-grid"></div></details><p role="status" data-status>Set defenses before launching.</p></div>`;
  container.append(ui);
  const view=ui.querySelector('.str-view'),grid=ui.querySelector('.str-grid'),stats=ui.querySelector('[data-stats]'),status=ui.querySelector('[data-status]'),start=ui.querySelector('[data-start]');
  let tool='turret',frame=0,reported=false,renderer,observer,scene,camera,last=performance.now(),tiles=[],extras=new Map(),enemyMeshes=new Map(),geometry=[],materials=[];
  const pick=(n)=>{status.textContent=model.act(n,tool);refresh();};
  const keyboardCells=Array.from({length:W*H},(_,n)=>{
    const b=document.createElement('button'),i=cores.indexOf(n);b.type='button'; b.title=`Row ${Math.floor(n/W)+1}, column ${n%W+1}`;
    b.dataset.kind=i>=0?'core':starts.includes(n)?'entry':'floor'; b.textContent=i>=0?'C':starts.includes(n)?'+':'·';
    b.setAttribute('aria-label',b.title+(i>=0?', core':starts.includes(n)?', entry':''));b.onclick=()=>pick(n);grid.append(b);return b;
  });
  const controls=[...ui.querySelectorAll('[data-tool]')];
  const select=t=>{tool=t;for(const b of controls)b.setAttribute('aria-pressed',String(b.dataset.tool===tool));};
  for(const b of controls)b.onclick=()=>select(b.dataset.tool);select(tool);
  ui.querySelector('[data-exit]').onclick=()=>onExit();
  start.onclick=()=>{if(model.start())status.textContent='Incoming wave. Keep a core online.';refresh();};
  const mat=(color,roughness=.43,metalness=.33)=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m;};
  const geo=(...args)=>{const g=new THREE.BoxGeometry(...args);geometry.push(g);return g;};
  const xy=n=>[n%W-(W-1)/2,Math.floor(n/W)-(H-1)/2];
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));view.append(renderer.domElement);
    scene=new THREE.Scene();scene.background=new THREE.Color(0x07121b);
    camera=new THREE.PerspectiveCamera(42,1,.1,65);camera.position.set(0,14,9);camera.lookAt(0,0,0);
    scene.add(new THREE.HemisphereLight(0xc2f4ff,0x26304f,2.2));
    const light=new THREE.DirectionalLight(0xffeccf,2.4);light.position.set(-4,10,-2);scene.add(light);
    const floor=mat(0x223a49),edge=mat(0x172b39),stripe=mat(0x986036),coreTile=mat(0x27757c),base=geo(.94,.22,.94);
    const add=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);scene.add(o);return o;};
    add(geo(12.35,.65,9.35),edge,0,-.52,0);
    for(let n=0;n<W*H;n++){const [x,z]=xy(n);const m=add(base,starts.includes(n)?stripe:cores.includes(n)?coreTile:floor,x,-.1,z);m.userData.cell=n;tiles.push(m);}
    const coreGeo=geo(.58,.77,.62), turretGeo=geo(.48,.58,.48), wallGeo=geo(.77,.43,.77);
    const coreM=mat(0x52eecf), turretM=mat(0x93cfff), wallM=mat(0xdea459), deadM=mat(0x422e39), foeM=mat(0xf45b4c);
    const foeGeo=new THREE.IcosahedronGeometry(.24,0); geometry.push(foeGeo);
    for(const n of cores){const [x,z]=xy(n);extras.set(n,add(coreGeo,coreM,x,.4,z));}
    const resize=()=>{const w=view.clientWidth,h=view.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.fov=w/h<1.6?56:42;camera.updateProjectionMatrix();renderer.setSize(w,h,false);};
    observer=new ResizeObserver(resize);observer.observe(view);resize();
    const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
    renderer.domElement.addEventListener('click',event=>{
      const r=renderer.domElement.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);
      ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(tiles,false)[0];if(hit)pick(hit.object.userData.cell);
    });
    renderer.sync=()=>{
      for(const [n,t] of s.towers)if(!extras.has(n)){const [x,z]=xy(n);extras.set(n,add(t==='turret'?turretGeo:wallGeo,t==='turret'?turretM:wallM,x,t==='turret'?.3:.23,z));}
      cores.forEach((n,i)=>{const core=extras.get(n);core.material=s.health[i]>0?coreM:deadM;core.scale.y=.3+s.health[i]/143;core.position.y=.38*core.scale.y;});
      const ids=new Set(s.enemies.map(e=>e.id));for(const [id,m] of enemyMeshes)if(!ids.has(id)){scene.remove(m);enemyMeshes.delete(id);}
      for(const e of s.enemies){const [x,z]=xy(e.cell);if(!enemyMeshes.has(e.id))enemyMeshes.set(e.id,add(foeGeo,foeM,x,.34,z));const mesh=enemyMeshes.get(e.id);mesh.position.x+=(x-mesh.position.x)*.29;mesh.position.z+=(z-mesh.position.z)*.29;mesh.rotation.y+=.04;}
      renderer.render(scene,camera);
    };
  }catch{
    observer?.disconnect();renderer?.dispose();renderer=undefined;
    view.style.display='none';ui.querySelector('details').open=true;status.textContent='3D view unavailable. Use the tactical grid.';
  }
  let prior='';
  function refresh(){
    const active=s.spawnLeft>0||s.enemies.length>0;
    const summary=`Wave ${s.wave}/3 · ${s.money} credits · Cores ${s.health.map(h=>Math.ceil(h)).join(' / ')}`;
    if(summary!==prior){stats.textContent=summary;prior=summary;}
    start.disabled=active||s.result!==null;start.textContent=active?'Wave in progress':s.wave<3?`Launch wave ${s.wave+1}`:'Mission complete';
    for(const [n,t] of s.towers){const b=keyboardCells[n];const c=t==='turret'?'T':'F';if(b.textContent!==c){b.textContent=c;b.setAttribute('aria-label',b.title+', '+t);}}
    if(s.result!==null&&!reported){reported=true;status.textContent=s.result?'Mission complete. At least one core survived.':'All cores lost. Exit and retry.';onFinish({won:s.result,wave:s.wave,health:[...s.health]});}
  }
  function tick(now){frame=requestAnimationFrame(tick);model.tick(Math.min(.06,(now-last)/1000));last=now;refresh();renderer?.sync();}
  frame=requestAnimationFrame(tick);refresh();
  return ()=>{cancelAnimationFrame(frame);observer?.disconnect();geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());if(renderer){renderer.dispose();renderer.forceContextLoss();}ui.remove();};
}
