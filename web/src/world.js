import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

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
  const surfaceTexture=(grain=false)=>{
    const size=64, pixels=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
      const i=(x+y*size)*4;
      const noise=((x*173+y*193+x*y*17)%37)/37;
      const pattern=grain?Math.sin(y*.66+Math.sin(x*.18)*.55)*10:Math.sin(x*.8+y*1.66)*3;
      const v=Math.floor(226+noise*24+pattern);
      pixels[i]=v; pixels[i+1]=v; pixels[i+2]=v; pixels[i+3]=255;
    }
    const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat);
    texture.colorSpace=T.SRGBColorSpace;texture.magFilter=T.LinearFilter;
    texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
    return texture;
  };
  const mineral=surfaceTexture(), grain=surfaceTexture(true);
  for(const m of [paint,steel,black,pale,cloth,ceiling]) m.map=mineral;
  warm.map=grain;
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
  const plankTints = Array.from({length:8}, (_,i)=>{const m=mat(new T.Color().setHSL(.082+i*.004,.20+i*.012,.22+i*.012),.74);m.map=grain;return m;});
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
  const skyLight = new T.HemisphereLight('#cbdcff','#6a5a4c',1.65);
  scene.add(skyLight);
  const sun = new T.DirectionalLight('#ffd9a8',1.6); sun.position.set(18,14,38); scene.add(sun);
  const daySky=new T.Color('#a7c1ce'), nightSky=new T.Color('#162945');
  const viewMaterial = new T.MeshBasicMaterial({color:daySky});
  const scenery = new T.Group(); root.add(scenery);
  // Outside the panoramic windows: physical skyline, desert hills and the HQ campus.
  box(43,-.65,10,42,1,22,mat('#8b7b60'),false,scenery);
  box(43,5,24,49,25,.1,viewMaterial,false,scenery);
  const building = [mat('#48576a'),mat('#646b71'),mat('#746d65')];
  for(let i=0;i<12;i++) {
    const x=23+i*1.02, h=1.3+(i*7%13)*.32, z=9+i%3*1.7;
    box(x,h/2,z,.91,h,.95,building[i%3],false,scenery);
    for(let y=.58;y<h-.18;y+=.49) box(x,y,z-.482,.62,.1,.02,i%3?screen:idle,false,scenery);
  }
  const sand=mat('#b98755'), rock=mat('#82634d');
  for(let i=0;i<6;i++) {
    const dune = new T.Mesh(new T.IcosahedronGeometry(1,1),i%2?sand:rock);
    dune.position.set(37+i*2.55,.03,11+(i%3)*2); dune.scale.set(4,1.15+i%3*.43,3); scenery.add(dune);
  }
  for(let i=0;i<9;i++) {
    box(50+i*1.55,.36,8+i%2,1.29,.72,2.13,steel,false,scenery);
    const solar = box(50+i*1.55,.8,8+i%2,1.27,.05,2.03,screen,false,scenery);
    solar.rotation.x=.28;
  }
  for(const z of [-3.56,3.56]) box(8.5,1.55,z,33.2,3.1,.16,paint,true);
  for(const x of [-8.08,61.08]) box(x,1.55,0,.16,3.1,7,paint,true);
  box(8.5,3.13,0,33.2,.12,7.2,ceiling);
  box(43,-.09,0,36,.18,7,epoxy); box(43,3.13,0,36,.12,7.2,ceiling);
  box(43,1.55,-3.56,36,3.1,.16,paint,true);
  box(43,.42,3.56,36,.84,.16,paint,true);
  box(43,2.82,3.56,36,.56,.16,paint);
  const glass=new T.MeshStandardMaterial({color:'#9dc7dd',metalness:.05,roughness:.21,opacity:.16,transparent:true,depthWrite:false});
  for(const [a,b] of [[25,36],[36,50],[50,61]]) {
    box((a+b)/2,1.69,3.56,b-a-.28,1.72,.045,glass);
    for(let x=a+.14;x<=b+.05;x+=2.14) box(x,1.69,3.54,.078,1.85,.22,steel);
  }
  box(-4,-.09,0,8,.15,7,plank); box(5.5,-.09,0,11,.18,7,floor); box(18,-.09,0,14,.18,7,epoxy);
  for(let i=0;i<16;i++) for(let j=0;j<3;j++)
    box(-7.75+i*.5,-.007,-2.33+j*2.33,.49,.014,2.319,plankTints[(i*11+j*7)%8]);
  for(const z of [-2.57,-.79]) box(5.5,.006,z,10.6,.012,.05,amber);
  for(const z of [-.52,.52]) box(17.95,.006,z,13.4,.012,.045,cyan);
  for(const [x,id,label] of [[0,'GarageDoor','Workshop access'],[11,'FacilityDoor','Data center access'],[25,'CityDoor','City office access'],[36,'DesertDoor','Desert campus access'],[50,'HQDoor','Headquarters access']]) {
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
    keys.rotation.x=.05;
    for(let row=0;row<4;row++) for(let col=0;col<12;col++)
      box(x-.201+col*.035,.888,z-.216+row*.034,.028,.008,.026,row%3===0?pale:steel);
    box(x+.34,.872,z-.17,.078,.026,.12,pale);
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
  const ownedConsole=new T.Group(),ownedPC=new T.Group();root.add(ownedConsole,ownedPC);
  box(8.37,.922,2.14,.35,.13,.25,black,false,ownedConsole);
  box(8.37,.933,2.01,.19,.012,.015,pale,false,ownedConsole);
  box(8.50,.934,2.01,.018,.019,.015,live,false,ownedConsole);
  box(9.55,1.12,2.56,.31,.50,.49,steel,false,ownedPC);
  for(const yy of [1.03,1.23]) {
    box(9.55,yy,2.309,.18,.15,.014,black,false,ownedPC);
    box(9.55,yy,2.3,.11,.011,.02,live,false,ownedPC);
  }
  ownedConsole.visible=false;ownedPC.visible=false;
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

  const people=[], fans=[];
  function npc(x,z,id,label,color) {
    const body=new T.Group();body.position.set(x,0,z);root.add(body);
    const skin=mat('#996e58'),fabric=mat(color), arms=[],legs=[];
    box(0,1.22,0,.42,.54,.22,fabric,false,body);
    box(0,1.61,0,.215,.249,.209,skin,false,body);
    box(0,1.737,.01,.222,.067,.215,black,false,body);
    for(const side of [-1,1]) {
      const arm=new T.Group();arm.position.set(side*.247,1.436,0);body.add(arm);
      box(0,-.2,0,.113,.39,.12,fabric,false,arm);box(0,-.42,0,.092,.1,.092,skin,false,arm);arms.push(arm);
      const leg=new T.Group();leg.position.set(side*.11,.93,0);body.add(leg);
      box(0,-.43,0,.16,.84,.156,steel,false,leg);box(0,-.88,-.046,.16,.1,.24,black,false,leg);legs.push(leg);
    }
    people.push({body,arms,legs,x,z,id});if(id)objective(id,label,x,z-.12,1.92);
  }
  function chair(x,z) {
    box(x,.48,z,.53,.09,.51,cloth,true);box(x,.76,z-.24,.52,.51,.063,cloth);box(x,.23,z,.08,.45,.08,black);
    box(x,.05,z,.6,.08,.07,steel);box(x,.05,z,.08,.08,.61,steel);
  }
  function cooling(x,z) {
    box(x,1.12,z,1.24,2.24,.83,steel,true);box(x,1.21,z-.419,1.1,1.76,.045,black);
    for(const y of [.71,1.56]) {
      const fan=new T.Mesh(new T.CylinderGeometry(.27,.27,.043,18),pale);fan.rotation.x=Math.PI/2;fan.position.set(x,y,z-.457);root.add(fan);
      const blades=new T.Group();blades.position.set(x,y,z-.484);root.add(blades);
      for(let i=0;i<3;i++){const blade=box(0,0,0,.41,.057,.022,steel,false,blades);blade.rotation.z=i*Math.PI/3;}
      fans.push(blades);
      for(let i=0;i<5;i++){const grille=box(x,y,z-.51,.49,.015,.014,black);grille.rotation.z=i*Math.PI/5;}
    }
  }
  terminal(-1.87,.94,'GamingPC','Gaming PC and hardware bench');
  chair(-.94,.20);
  box(4.66,1.184,2.43,.38,.66,.48,steel);
  box(4.66,1.18,2.184,.323,.54,.019,mat('#2a5446'));
  box(4.592,1.213,2.17,.084,.084,.014,pale);
  for(let i=0;i<3;i++)box(4.682+i*.038,1.211,2.155,.023,.17,.035,i%2?screen:idle);
  box(4.64,1.052,2.148,.259,.039,.058,black);
  const pcGlass = new T.MeshStandardMaterial({color:'#84b2cf',roughness:.15,transparent:true,opacity:.19,depthWrite:false});
  box(4.66,1.18,2.10,.35,.61,.016,pcGlass);
  npc(-7.13,-1.09,null,'Parent','#654362');
  npc(8.65,1.22,'WorkshopStaff','Workshop technician','#87623b');

  terminal(27.22,2.26,'CityTerminal','City operations desk');chair(27.26,1.24);
  rack(32.75,2.25,1);rack(33.59,2.25,1);objective('CityRack','City edge cluster',32.75,1.85,2.09);
  npc(30.14,.99,'CityStaff','City office team lead','#526e86');
  desk(34.49,-2.49,1.56,steel);chair(34.5,-1.96);
  for(const x of [26.9,30.5,34.1])lamp(x,.6,'#e5f2ff',36);

  terminal(38.12,2.22,'DesertSite','Desert campus operations');cooling(42.5,2.25);cooling(43.94,2.25);
  objective('DesertCooling','Cooling manifold',42.5,1.7,2.19);
  for(const x of [45.45,46.3,47.19])rack(x,2.24,1);
  objective('DesertHall','Desert compute hall',46.3,1.79,2.09);
  for(const x of [38.1,41.9,45.1,48.6])lamp(x,0,'#ffe0ae',35);

  terminal(52.35,2.2,'HQTerminal','HQ executive console');chair(52.35,1.14);
  for(const x of [56.22,57.08,57.94,58.8])rack(x,2.23,1);
  objective('HQCapacity','Global capacity cluster',57.08,1.79,2.09);
  npc(55.2,.92,'HQStaff','Global operations director','#505d79');
  for(const x of [52.3,55.3,58.45])lamp(x,0,'#d1e4ff',34);
  box(59.7,.52,1.6,1.03,1.04,1.01,steel,true);
  const fallbackQuantum=box(59.7,1.22,1.6,.43,.36,.43,screen);
  function blenderProp(path,x,y,z,width,angle,fallback=null) {
    if(typeof document==='undefined') return;
    new GLTFLoader().load(path,({scene:model})=>{
      const bbox=new T.Box3().setFromObject(model), size=bbox.getSize(new T.Vector3());
      if(!size.x||!size.y||!size.z) return;
      const pivot=bbox.getCenter(new T.Vector3());pivot.y=bbox.min.y;
      const holder=new T.Group(); const unit=width/Math.max(size.x,size.z);
      model.position.copy(pivot).multiplyScalar(-1);holder.add(model);holder.scale.setScalar(unit);
      holder.position.set(x,y,z);holder.rotation.y=angle;root.add(holder);
      if(fallback)fallback.visible=false;
    },undefined,()=>{ /* Optional visual; never block movement or loading on an asset. */ });
  }
  // Existing original Unreal/Blender recipes, re-exported for the browser.
  blenderProp('./world/agency-laptop.glb',34.49,.853,-2.49,.43,Math.PI);
  blenderProp('./world/agency-quantum.glb',59.7,1.04,1.6,.89,0,fallbackQuantum);
  const excavator=new T.Group();excavator.position.set(44,0,7.2);scenery.add(excavator);
  for(const x of [-.59,.59])box(x,.25,0,.28,.44,1.56,black,false,excavator);
  box(0,.67,.11,1.55,.55,1.48,amber,false,excavator);
  box(-.32,1.13,.1,.67,.55,.66,amber,false,excavator);
  box(-.32,1.19,-.247,.52,.36,.024,screen,false,excavator);
  const boom=box(.30,1.25,-.30,.185,1.1,.2,amber,false,excavator);boom.rotation.x=-.82;
  const digger=box(.30,1.35,-1,.22,.92,.18,amber,false,excavator);digger.rotation.x=1.02;
  box(.30,.95,-1.45,.55,.28,.55,steel,false,excavator);
  const grains=new Float32Array(100*3);
  for(let n=0;n<100;n++){grains[n*3]=36+(n*71%140)/10;grains[n*3+1]=.1+(n*31%24)/9;grains[n*3+2]=4.3+(n*37%55)/10;}
  const sandGeo=new T.BufferGeometry();sandGeo.setAttribute('position',new T.BufferAttribute(grains,3));
  const sandParticles=new T.Points(sandGeo,new T.PointsMaterial({color:'#edd0a0',size:.046,transparent:true,opacity:.41,depthWrite:false}));
  sandParticles.visible=false;scenery.add(sandParticles);
  let clock=0;

  const lamps=Array.from({length:3},()=>{
    const l=new T.PointLight(0xffffff,0,9,2);root.add(l);return l;
  });
  let litSegment=NaN;
  function update(state,dt=0,playerX=-4) {
    clock+=Math.max(0,Math.min(.1,dt));
    const elapsed=Number(state.elapsed??state.dayTime??clock);
    const hour=Number(state.hour??(9+elapsed/48)%24);
    const brightness=.5+.5*Math.sin((hour-6)*Math.PI/12);
    skyLight.intensity=.84+brightness*.81;sun.intensity=.16+brightness*1.55;
    viewMaterial.color.copy(nightSky).lerp(daySky,brightness);
    scenery.visible=playerX>24 && !overhead;
    const windy=playerX>=36&&playerX<50&&hour>=13.5&&hour<=17.4&&!overhead;
    sandParticles.visible=windy;
    if(windy){for(let n=0;n<grains.length;n+=3)grains[n]=36+(grains[n]-36+dt*(2+(n%9)*.5))%14;sandGeo.attributes.position.needsUpdate=true;}
    boom.rotation.x=-.82+Math.sin(clock*.43)*.16;
    for(const fan of fans)fan.rotation.z+=dt*2.8;
    for(const [i,{body,arms,legs,x,z,id}] of people.entries()){
      const working=!!id&&((Math.floor(clock/5)+i)%3!==0);
      const assigned=state.staff?.[i-1]?.role;
      const swing=Math.sin(clock*1.5+i);body.position.x=x+(working?.10:swing*.37);body.position.z=z+(working?.12:.04*Math.cos(clock*1.5+i));
      body.rotation.y=working?0:Math.PI+(swing>0?.43:-.43);
      for(const a of [0,1]){arms[a].rotation.x=working?-.64+Math.sin(clock*(assigned==='Reliability'?9:12)+i+a)*.12:Math.sin(clock*7+i+a*Math.PI)*.24;legs[a].rotation.x=working?0:Math.sin(clock*7+i+(1-a)*Math.PI)*.17;}
      if(id&&markers[id])markers[id].position.x=body.position.x;
    }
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
    ownedConsole.visible=!!state.lifestyle?.includes('console');ownedPC.visible=!!state.lifestyle?.includes('pc');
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
  const movable = new Set([kit,board,assembled,fallbackQuantum,...Object.values(markers),...powered.map(p=>p.mesh)]);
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
  let overhead=false;
  function setViewMode(mode) {
    overhead=mode==='tycoon';
    for(const item of root.children) if(item.material===ceiling || item.material===glass) item.visible=!overhead;
    if(overhead) scenery.visible=false;
  }
  update({completed:[]});
  return {stations,obstacles,update,setViewMode,stages:[
    {id:'bedroom',x:-4,z:-1.7}, {id:'workshop',x:1.4,z:-1.7},
    {id:'city',x:26.4,z:-1.7},{id:'data',x:12.4,z:-1.7},
    {id:'desert',x:37.4,z:-1.7},{id:'hq',x:51.4,z:-1.7}
  ]};
}
