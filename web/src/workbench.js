import * as T from 'three';

// Virtual assembly only. Labels and buttons provide the same sequence without WebGL.
const steps=[
 ['Open the transparent case','CASE'],
 ['Seat the motherboard','BOARD'],
 ['Mount the processor','CPU'],
 ['Fit the memory modules','RAM'],
 ['Connect the power harness','POWER'],
 ['Start the diagnostic','TEST']
];
export function mountWorkbench(container,{onComplete,onStatus}) {
  const root=document.createElement('section');root.className='workbench';
  const stage=document.createElement('div');stage.className='bench-stage';
  const controls=document.createElement('div');controls.className='menu-grid';root.append(stage,controls);container.append(root);
  const scene=new T.Scene();scene.background=new T.Color('#172630');
  const camera=new T.PerspectiveCamera(36,1,.05,30);
  const orbit=new T.Group();scene.add(orbit);
  const objects=[], clickable=[], geos=[], mats=[];
  let renderer=null,ro=null,step=0,yaw=.26,pitch=.54,drag=null,done=false;
  const say=(msg)=>onStatus?.(msg);
  const mesh=(x,y,z,w,h,d,color,roughness=.65)=>{
    const g=new T.BoxGeometry(w,h,d),m=new T.MeshStandardMaterial({color,roughness,metalness:.18});
    geos.push(g);mats.push(m);const o=new T.Mesh(g,m);o.position.set(x,y,z);orbit.add(o);return o;
  };
  const wire=(pts,color)=>{
    const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const g=new T.TubeGeometry(path,20,.026,5,false),m=new T.MeshStandardMaterial({color});
    geos.push(g);mats.push(m);const o=new T.Mesh(g,m);orbit.add(o);return o;
  };
  mesh(0,-.12,0,3.8,.2,2.48,0x45372c);
  mesh(-.53,.03,0,2.06,.14,1.64,0x2b3744);
  for(const z of [-.80,.80])mesh(-.53,.17,z,2.08,.18,.07,0x6f7a82);
  for(const x of [-1.55,.49])mesh(x,.17,0,.07,.18,1.64,0x6f7a82);
  const lid=mesh(-.53,.31,0,2.04,.032,1.61,0x7db6cf,.22);
  lid.material.transparent=true;lid.material.opacity=.38;lid.material.depthWrite=false;
  const board=mesh(1.12,.10,-.22,.71,.13,.81,0x2c745c);
  const cpu=mesh(1.02,.13,.49,.33,.17,.35,0xc9b997,.34);
  const ram=mesh(1.52,.12,.42,.11,.15,.55,0x93a0cf);
  const harness=mesh(.91,.15,-.88,.30,.15,.21,0xcdac58);
  const launch=mesh(1.48,.12,-.79,.21,.18,.21,0x86ecca);
  clickable.push(lid,board,cpu,ram,harness,launch);
  for(const o of clickable)o.userData.control=clickable.indexOf(o);
  const traces=[];
  for(let i=0;i<6;i++)traces.push(mesh(-1.29+i*.13,.171,-.32,.01,.011,.51,0xc3b978));
  for(let i=0;i<5;i++)traces.push(mesh(-1.14,.174,-.44+i*.15,.79,.01,.015,0xa9a27c));
  const cable=wire([[.29,.21,-.54],[.22,.35,-.29],[-.16,.31,.22],[-.39,.24,.26]],0xe3b352);cable.visible=false;
  for(const o of traces)o.visible=false;
  scene.add(new T.HemisphereLight(0xd0ddff,0x77958c,2.3));
  const k=new T.DirectionalLight(0xffeed6,2.6);k.position.set(-2.3,3,2.9);scene.add(k);
  const render=()=>{
    if(!renderer)return;
    const r=5.7;
    camera.position.set(Math.sin(yaw)*r,2.2+Math.sin(pitch)*2,Math.cos(yaw)*r);
    camera.lookAt(0,.09,0);
    renderer.render(scene,camera);
  };
  const choose=i=>{
    if(done)return;
    if(i!==step){say('This part is not ready yet. '+steps[step][0]+'.');return;}
    if(i===0){lid.rotation.z=-.49;lid.position.set(-1.19,.72,0);}
    if(i===1){board.position.set(-.63,.151,.02);board.scale.set(1.73,.30,1.44);for(const o of traces)o.visible=true;}
    if(i===2){cpu.position.set(-.88,.236,.16);cpu.scale.y=.51;}
    if(i===3){ram.position.set(-.24,.23,.01);}
    if(i===4){harness.position.set(.24,.20,-.54);cable.visible=true;}
    if(i===5){launch.material.color.setHex(0x9affca);launch.material.emissive.setHex(0x2a9c74);}
    objects[i].disabled=true;step++;render();
    if(step===steps.length){done=true;onComplete({quality:5});}else say('Next: '+steps[step][0]+'.');
  };
  steps.forEach(([label],i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>choose(i);objects.push(b);controls.append(b);
  });
  try {
    renderer=new T.WebGLRenderer({antialias:false,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(1.3,devicePixelRatio));
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-label','Interactive 3D computer parts tray');
    stage.append(renderer.domElement);
    const resize=()=>{const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);render();};
    ro=new ResizeObserver(resize);ro.observe(stage);resize();
    const c=renderer.domElement, ray=new T.Raycaster();
    c.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,d:0};c.setPointerCapture(e.pointerId);});
    c.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag={x:e.clientX,y:e.clientY,d:drag.d+Math.abs(dx)+Math.abs(dy)};yaw+=dx*.008;pitch=T.MathUtils.clamp(pitch+dy*.008,-.30,1.2);render();});
    c.addEventListener('pointercancel',()=>{drag=null;});
    c.addEventListener('pointerup',e=>{
      const moved=drag?.d;drag=null;
      if(moved==null||moved>8)return;
      const r=c.getBoundingClientRect();
      ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
      const hit=ray.intersectObjects(clickable,false).find(x=>x.object.userData.control>=step);
      if(hit)choose(hit.object.userData.control);
    });
  } catch { stage.hidden=true; }
  say('Next: '+steps[0][0]+'.');
  return ()=>{ro?.disconnect();for(const g of geos)g.dispose();for(const m of mats)m.dispose();renderer?.dispose();};
}
