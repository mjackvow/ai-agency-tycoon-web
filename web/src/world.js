import * as T from 'three';

export function createWorld(scene) {
  const stations = [], obstacles = [], doors = [], powered = [], markers = {};
  const root = new T.Group(); scene.add(root);
  const cube = new T.BoxGeometry(1, 1, 1);
  const mat = (color, roughness = .7, metalness = 0) => new T.MeshStandardMaterial({color, roughness, metalness});
  const glow = (color, strength = .5) => new T.MeshStandardMaterial({color, emissive:color, emissiveIntensity:strength, roughness:.35});
  const paint = mat('#3e4652'), steel = mat('#293442', .37, .65), black = mat('#111923', .5, .3);
  const pale = mat('#707d88', .44,.3), warm = mat('#a7794d'), cloth = mat('#526575'), cotton = mat('#c4c8b9');
  const screen = glow('#2e83ad', .25), idle = glow('#ae5d32', .48), live = glow('#4be5ae', .9);
  const ceiling = mat('#394049'), fixture = glow('#fff0d5', .65), amber = mat('#9d7233'), cyan = mat('#278b95');
  const bounds = (x,z,w,d) => ({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  function box(x,y,z,w,h,d,m,solid=false,parent=root) {
    const mesh = new T.Mesh(cube,m); mesh.position.set(x,y,z); mesh.scale.set(w,h,d); parent.add(mesh);
    if(solid) obstacles.push(bounds(x,z,w,d));
    return mesh;
  }
  const lampSpecs=[];
  // Authored, seeded textures. No remote asset downloads and the same world each session.
  function paintTexture(kind){
    if(typeof document==='undefined')return null;
    const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
    if(!ctx)return null;
    let seed=7213;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const image=ctx.createImageData(256,256);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=4*(y*256+x);
      const grain=kind==='wood'?Math.sin(x*.41+Math.sin(y*.015)*2.4+Math.sin(y*.05)*.3)*15:0;
      const marks=kind==='wood'?Math.sin(x*.077+y*.005)*12:Math.sin(y*.11)*2;
      const value=218+grain+marks+(random()-.5)*(kind==='wall'?22:30);
      image.data[i]=value;image.data[i+1]=value;image.data[i+2]=value;image.data[i+3]=255;
    }
    ctx.putImageData(image,0,0);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;
  }
  const woodGrain=paintTexture('wood'),wallGrain=paintTexture('wall'),metalGrain=paintTexture('metal');
  paint.map=wallGrain;warm.map=woodGrain;steel.map=metalGrain;
  const plank = mat('#554032'), floor = mat('#34383b'), epoxy = mat('#222e37', .57);
  const plankTints = Array.from({length:8}, (_,i)=>mat(new T.Color().setHSL(.082+i*.004,.20+i*.012,.22+i*.012),.74));
  for(const m of plankTints)m.map=woodGrain;
  epoxy.map=metalGrain;
  function placard(x,y,z,w,h,heading,title,detail,tint='#87e2b7') {
    if(typeof document==='undefined')return;
    const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');
    if(!ctx)return;
    ctx.fillStyle='#14232b';ctx.fillRect(0,0,512,192);
    ctx.strokeStyle=tint;ctx.lineWidth=3;ctx.strokeRect(12,12,488,168);
    ctx.fillStyle=tint;ctx.font='bold 48px monospace';ctx.fillText(title,32,82,448);
    ctx.fillStyle='#b6c7c5';ctx.font='24px monospace';ctx.fillText(detail,32,123,448);
    ctx.fillStyle=tint;
    for(let k=0;k<19;k++)ctx.fillRect(32+k*10,146,k%3?2:6,13);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
    panel.position.set(x,y,z);panel.rotation.y=heading;root.add(panel);
  }
  // Hardware uses shared primitives and materials to keep the first-person view lightweight.
  function objective(id,label,x,z,height=1.65) {
    stations.push({id,label,x,z});
    const fixture = box(x,height,z,.19,.045,.1,live);
    fixture.visible = false; markers[id] = fixture;
  }
  function lamp(x,z,color,power) {
    box(x,2.97,z,1.25,.11,.32,steel); box(x,2.9,z,1.12,.05,.25,fixture);
    lampSpecs.push({x,z,color,power});
  }
  scene.add(new T.HemisphereLight('#cbdcff','#6a5a4c',1.65));
  for(const z of [-3.56,3.56]) box(8.5,1.55,z,33.2,3.1,.16,paint,true);
  for(const x of [-8.08,25.08]) box(x,1.55,0,.16,3.1,7,paint,true);
  box(8.5,3.13,0,33.2,.12,7.2,ceiling);
  box(-4,-.09,0,8,.15,7,plank); box(5.5,-.09,0,11,.18,7,floor); box(18,-.09,0,14,.18,7,epoxy);
  for(let i=0;i<16;i++) for(let j=0;j<3;j++)
    box(-7.75+i*.5,-.007,-2.33+j*2.33,.49,.014,2.319,plankTints[(i*11+j*7)%8]);
  for(const z of [-2.57,-.79]) box(5.5,.006,z,10.6,.012,.05,amber);
  for(const z of [-.52,.52]) box(17.95,.006,z,13.4,.012,.045,cyan);
  for(const [x,id,label] of [[0,'GarageDoor','Workshop access'],[11,'FacilityDoor','Data center access']]) {
    box(x,1.55,-3.2,.32,3.1,.6,paint,true); box(x,1.55,1.5,.39,3.1,4,paint,true);
    box(x,2.775,-1.7,.37,.65,2.4,paint);
    for(const z of [-2.94,-.46]) box(x,1.22,z,.41,2.44,.08,pale);
    box(x,2.48,-1.7,.41,.08,2.48,pale);
    const panel = new T.Group(); panel.position.set(x,0,-1.7); root.add(panel);
    box(0,1.2,0,.14,2.4,2.39,steel,false,panel);
    for(const z of [-.94,.94]) box(-.082,1.2,z,.018,2.24,.025,pale,false,panel);
    box(-.14,1.02,.81,.075,.16,.15,amber,false,panel);
    const blocker = bounds(x,-1.7,.16,2.4); obstacles.push(blocker);
    objective(id,label,x-.24,-1.7,2.63);
    doors.push({id,panel,blocker,t:0});
  }
  for(const [x,length] of [[-4,7.95],[5.5,10.95],[18,13.95]]) {
    for(const z of [-3.445,3.445]) {
      box(x,.095,z,length,.19,.052,black);
      box(x,2.74,z,length,.035,.03,pale);
    }
  }
  placard(-4,2.26,3.473,1.68,.63,Math.PI,'FOUNDER / 01','BOOTSTRAP LAB');
  placard(5.63,2.29,3.473,1.85,.64,Math.PI,'WORKSHOP / 02','LINKS / REPAIR / UPLINK','#e8bd71');
  placard(20.2,2.34,3.473,2,.68,Math.PI,'DATA CORE / 03','AUTHORIZED OPERATIONS','#89d9ef');
  function desk(x,z,w,m=warm) {
    box(x,.8,z,w,.105,.78,m,true);
    for(const a of [-1,1]) for(const b of [-1,1]) box(x+a*(w/2-.085),.38,z+b*.31,.085,.76,.08,steel);
  }
  function terminal(x,z,id,label,w=1.52,laptop=false) {
    desk(x,z,w,laptop?warm:steel);
    box(x,laptop?.88:.94,z+.12,.42,.075,.3,black);
    box(x,1.08,z+.22,laptop?.56:.65,laptop?.34:.42,.072,steel);
    box(x,1.08,z+.178,laptop?.51:.6,laptop?.285:.365,.012,screen);
    for(let k=0;k<3;k++) box(x-.14+k*.095,1.025,z+.17,.067,.009,.007,k===2?live:pale);
    placard(x,1.085,z+.170,laptop?.48:.57,laptop?.246:.318,Math.PI,
      laptop?'LOCALHOST':'AGENCY OS',laptop?'SYS / READY':'OPS / SECURE');
    const keys = box(x,.872,z-.16,.46,.027,.15,black);
    keys.rotation.x=.05; box(x+.34,.872,z-.17,.078,.026,.12,pale);
    objective(id,label,x,z-.39,1.48);
  }
  function rack(x,z,heading=1,task=null) {
    box(x,.96,z,.67,1.92,.73,black,true);
    for(const a of [-1,1]) box(x+a*.31,1.04,z-heading*.38,.05,1.81,.065,pale);
    box(x,1.94,z,.71,.055,.78,steel);
    for(let k=0;k<7;k++) {
      const y=.27+k*.225;
      box(x,y,z-heading*.372,.58,.172,.054,steel);
      box(x-.045,y,z-heading*.405,.32,.038,.012,black);
      const led=box(x+.19,y,z-heading*.406,.03,.031,.013, task?idle:live);
      if(task) powered.push({mesh:led, task});
    }
  }
  terminal(-3.84,2.36,'BedroomLaptop','Bedroom laptop',1.5,true);
  desk(-6.22,2.38,1.63);
  box(-6.17,1.11,2.43,.49,.51,.43,black);
  box(-6.17,1.11,2.209,.39,.43,.02,steel);
  for(let k=0;k<7;k++)box(-6.17,1.20-k*.027,2.195,.31,.010,.012,black);
  box(-6.29,1.30,2.194,.04,.035,.02,idle);
  for(const u of [0,1,2,3])box(-6.83+u*.064,.89,2.35,.037,.08,.14,u%2?amber:pale);
  box(-5.54,.86,2.62,.19,.028,.21,mat('#e0d5ae'));
  box(-5.68,1.98,3.437,.56,.48,.035,steel);
  const board=box(-6.17,1.12,2.205,.34,.32,.021,glow('#47724d',.15));
  const assembled=box(-6.31,1.13,2.19,.07,.055,.012,live);
  objective('BedroomBench','Server workbench',-6.22,1.96,1.59);
  rack(-1.56,2.5,1,'RackNetwork'); objective('BedroomRack','Bedroom server rack',-1.56,2.11,2.06);
  box(-6.95,.48,.23,1.18,.96,.57,warm,true);
  const kit=box(-6.95,1.055,.23,.69,.19,.37,mat('#6c7955'));
  for(const y of [.24,.52,.78]) box(-6.95,y,-.061,1.07,.025,.018,steel);
  objective('PartsShelf','Salvage shelf',-6.95,-.07,1.33);
  box(-6.45,.23,-2.29,1.36,.46,1.9,black,true);
  box(-6.45,.52,-2.29,1.34,.18,1.87,cotton);
  box(-6.45,.63,-2.21,1.35,.07,1.53,cloth);
  box(-6.45,.68,-2.98,.79,.12,.34,cotton);
  box(-7.48,1.48,3.443,.81,.51,.035,pale);
  box(-2.92,.79,-3.29,1.8,.28,.31,steel);
  lamp(-3.92,0,'#ffca89',44);
  terminal(2.56,2.36,'GarageTerminal','Workshop terminal');
  rack(5.76,2.39,1,'GarageUplink'); rack(6.61,2.39,1,'GarageUplink');
  objective('GarageRack','Workshop server racks',5.76,1.99,2.05);
  desk(8.85,2.42,1.88,steel);
  box(8.85,1.25,2.72,1.75,.64,.05,black);
  for(let k=0;k<5;k++) box(8.28+k*.27,1.31,2.681,.042,.23,.03,k%2?amber:pale);
  box(8.74,.94,2.36,.49,.18,.37,amber);
  for(const x of [2.3,5.5,8.75]) lamp(x,.7,'#dedfff',32);
  for(const x of [12.5,14.1,15.7,17.3,18.9,20.5,22.1,23.7]) {
    rack(x,2.5,1,x===18.9?'FacilityCommission':null);
    if(x<21) rack(x,-2.5,-1);
  }
  objective('FacilityRack','Data center core rack',18.9,2.11,2.09);
  terminal(23.42,-2.24,'FacilityTerminal','Data center operations');
  box(24.9,1.69,1.1,.075,.94,1.57,steel);
  box(24.844,1.69,1.1,.018,.795,1.38,screen);
  for(const x of [12.9,16.1,19.6,23.1]) lamp(x,.02,'#94ceff',36);

  const lamps=Array.from({length:3},()=>{
    const l=new T.PointLight(0xffffff,0,9,2);root.add(l);return l;
  });
  let litSegment=NaN;
  function update(state,dt=0,playerX=-4) {
    const segment=Math.round(playerX);
    if(segment!==litSegment) {
      litSegment=segment;
      const closest=lampSpecs.slice().sort((a,b)=>Math.abs(a.x-playerX)-Math.abs(b.x-playerX));
      lamps.forEach((l,i)=>{
        const spec=closest[i];l.position.set(spec.x,2.7,spec.z);l.color.set(spec.color);l.intensity=spec.power*1.25;
      });
    }
    const completed = state.completed;
    const done = id => completed instanceof Set ? completed.has(id) : (completed??[]).includes(id);
    for(const [id,marker] of Object.entries(markers)) marker.visible=id===state.nextStation;
    kit.visible = !done('CollectParts')&&!done('WireBedroom');
    board.visible = done('AssembleServer')||done('WireBedroom');
    assembled.visible = done('WireBedroom');
    for(const {mesh,task} of powered) mesh.material=done(task)?live:idle;
    const open=state.openDoors;
    for(const d of doors) {
      const opening=open instanceof Set ? open.has(d.id) : (open??[]).includes(d.id);
      if(opening && d.t<1) {
        d.t=Math.min(1,d.t+2*Math.min(.1,Math.max(0,dt)));
        d.panel.position.z=-1.7+2.44*d.t*d.t*(3-2*d.t);
        if(d.t===1) { d.panel.visible=false; const i=obstacles.indexOf(d.blocker); if(i!==-1) obstacles.splice(i,1); }
      } else if(!opening && d.t>0) {
        d.t=0; d.panel.visible=true; d.panel.position.z=-1.7;
        if(!obstacles.includes(d.blocker)) obstacles.push(d.blocker);
      }
    }
  }
  // Batch permanent furnishings per material. Door children and progress props stay movable.
  const movable = new Set([kit,board,assembled,...Object.values(markers),...powered.map(p=>p.mesh)]);
  const batches = new Map();
  for(const object of [...root.children]) if(object.isMesh&&!movable.has(object)) {
    if(!batches.has(object.material)) batches.set(object.material,[]);
    batches.get(object.material).push(object);
  }
  for(const [material,objects] of batches) if(objects.length>1) {
    const instances=new T.InstancedMesh(cube,material,objects.length);
    objects.forEach((object,i)=>{object.updateMatrix();instances.setMatrixAt(i,object.matrix);root.remove(object);});
    instances.computeBoundingSphere(); root.add(instances);
  }
  update({completed:[]});
  return {stations,obstacles,update};
}
