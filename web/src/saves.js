const INDEX='agency-tycoon:companies:v2';
const SLOT_PREFIX='agency-tycoon:company:';
const LEGACY='agency-tycoon:campaign:v1';
const LIMIT=8;
const defaultProfile={name:'Alex',company:'New Agency',gender:'masculine',hair:'short',skin:'#9f6850',clothing:'#43576e',accessory:'none',voice:'low'};
const text=(s,fallback)=>typeof s==='string'&&s.trim()?s.trim().slice(0,36):fallback;
const read=(storage,key)=>{try{return JSON.parse(storage?.getItem(key)??'null')}catch{return null}};
const write=(storage,key,value)=>{try{storage?.setItem(key,JSON.stringify(value));return true}catch{return false}};
export function createSaves(storage=globalThis.localStorage) {
  const raw=read(storage,INDEX);
  const picks=Array.isArray(raw?.picks)?raw.picks.filter(p=>p&&typeof p.id==='string'&&/^[\w-]{1,100}$/.test(p.id)).slice(0,LIMIT):[];
  const picksById=new Map(picks.map(p=>[p.id,{id:p.id,created:Number(p.created)||0,parent:p.parent??null,benefit:p.benefit??null}]));
  if(!picksById.size) picksById.set('founder',{id:'founder',created:Date.now(),parent:null,benefit:null});
  let current=picksById.has(raw?.current)?raw.current:picksById.keys().next().value;
  function persist(){return write(storage,INDEX,{current,picks:[...picksById.values()]});}
  const key=(id,k)=>SLOT_PREFIX+id+':'+k;
  function namespace(id=current) {
    return {
      getItem(k) {
        try {
          const found=storage?.getItem(key(id,k));
          if(found!=null)return found;
          // One original game was saved before company slots; only the first slot inherits it.
          if(id==='founder'&&k===LEGACY)return storage?.getItem(LEGACY)??null;
          return null;
        }catch{return null;}
      },
      setItem(k,v){try{storage?.setItem(key(id,k),String(v));}catch{}},
    };
  }
  function profile(id=current) {
    const p=read(storage,key(id,'profile'))??{};
    return {...defaultProfile,...p,name:text(p.name,defaultProfile.name),company:text(p.company,defaultProfile.company)};
  }
  function updateProfile(value) {
    const p={...profile(),...value};p.name=text(p.name,defaultProfile.name);p.company=text(p.company,defaultProfile.company);
    write(storage,key(current,'profile'),p);return p;
  }
  function meta(id=current){ return read(storage,key(id,'meta'))??{}; }
  function saveMeta(value){return write(storage,key(current,'meta'),{...meta(),...value});}
  function create({company,parent=null,benefit=null}={}) {
    if(picksById.size>=LIMIT)return {ok:false,message:'All eight company slots are in use.'};
    if(parent&&(!picksById.has(parent)||!meta(parent).legacyReady))return {ok:false,message:'Complete the story before founding a legacy company.'};
    const id='co-'+(globalThis.crypto?.randomUUID?.()??String(Date.now())+'-'+Math.random().toString(36).slice(2));
    if(!['capital','reputation',null].includes(benefit))benefit=null;
    picksById.set(id,{id,created:Date.now(),parent,benefit});current=id;persist();
    updateProfile({company:text(company,'Company '+picksById.size)});return {ok:true,id};
  }
  function select(id){if(!picksById.has(id))return false;current=id;persist();return true;}
  return {get current(){return current;},get slots(){return [...picksById.values()].map(x=>({...x,profile:profile(x.id),meta:meta(x.id)}));},
    get record(){return picksById.get(current);},namespace,profile,updateProfile,meta,saveMeta,create,select};
}
