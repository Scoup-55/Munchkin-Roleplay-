'use strict';
const difficulties=['easy','medium','absurd','any'];
const defaults=()=>({levels:[3,6,9],progressive:true,duplicates:false,compatible:true,racial:true,builtin:true,custom:true,animate:true,confirmRoll:true,theme:'dark'});
const initial=()=>({players:[],current:'',traits:[],races:[],disabled:[],settings:defaults()});
const normalize=s=>s.trim().replace(/\s+/g,' ').toLowerCase().replaceAll('ё','е');
const uid=()=> 'u'+Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('');
const player=name=>({id:uid(),name,slots:[null,null,null],races:[]});
function clearParty(state,keep,keepRaces){
 if(!keep){state.players=[];state.current=''}
 for(const p of state.players){p.slots.fill(null);if(!keepRaces)p.races=[]}
}
function conflict(a,b){
 return a.incompatibleWith.includes(b.id)||b.incompatibleWith.includes(a.id)||a.tags.some(t=>b.tags.includes(t));
}
function pool(state,base,p,i){
 const s=state.settings,own=p.slots.filter(Boolean),used=s.duplicates?own:state.players.flatMap(q=>q.slots.filter(Boolean));
 const ids=new Set([...state.disabled,...used.map(x=>x.id)]),names=new Set(used.map(x=>normalize(x.name)));
 return [...(s.builtin?base:[]),...(s.custom?state.traits:[])].filter(x=>
 !ids.has(x.id)&&!names.has(normalize(x.name))&&
 (!s.progressive||x.difficulty==='any'||x.difficulty===difficulties[i])&&
 (!s.compatible||own.every(y=>y===p.slots[i]||!conflict(x,y))));
}
function choose(list){return list[Math.floor(Math.random()*list.length)]}
function check(ok){if(!ok)throw Error('Проверьте формат и содержимое файла.')}
function str(x,n=600,empty=false){check(typeof x==='string'&&x.length<=n&&(empty||x.trim().length>0));return x}
function id(x){check(typeof x==='string'&&/^[a-zA-Z0-9_-]{1,70}$/.test(x));return x}
function list(x,fn){check(Array.isArray(x)&&x.length<10000);return x.map(v=>fn(v))}
function item(x,race=false){
 const v={id:id(x.id),name:str(x.name,70)};
 if(race){v.variants=list(x.variants,y=>str(y));check(v.variants.length>0);return v}
 check(difficulties.includes(x.difficulty));
 return {...v,description:str(x.description),category:str(x.category,80),example:str(x.example??'',600,true),difficulty:x.difficulty,tags:list(x.tags??[],id),incompatibleWith:list(x.incompatibleWith??[],id)};
}
function readData(data,base,full){
 check(data?.version===1&&data.kind===(full?'backup':'collection'));
 const d=data.data,out=initial(),all=new Set([...base.traits,...base.races].map(x=>x.id));
 for(const k of ['traits','races']){
  const names=new Set(base[k].map(x=>normalize(x.name)));
  out[k]=list(d[k],x=>{const v=item(x,k==='races');check(!all.has(v.id)&&!names.has(normalize(v.name)));names.add(normalize(v.name));all.add(v.id);return v});
 }
 out.disabled=list(d.disabled,id);
 if(!full)return out;
 const s=d.settings;
 for(const [k,v] of Object.entries(defaults())){
  if(k==='levels')check(Array.isArray(s.levels)&&s.levels.length===3&&s.levels.every((n,i)=>Number.isInteger(n)&&n>0&&n<=999&&(!i||s.levels[i-1]<n)));
  else if(k==='theme')check(['dark','light','system'].includes(s.theme));
  else check(typeof s[k]==='boolean');
  out.settings[k]=s[k];
 }
 check(s.builtin||s.custom);
 out.players=list(d.players,p=>{
  check(p.slots.length===3&&!all.has(p.id));all.add(p.id);
  const races=list(p.races,r=>({id:id(r.id),name:str(r.name,70),text:str(r.text)}));
  check(new Set(races.map(r=>r.id)).size===races.length);
  return {id:id(p.id),name:str(p.name,40),slots:list(p.slots,x=>x===null?null:item(x)),races}
 });
 check(out.players.length?out.players.some(p=>p.id===d.current):d.current==='');out.current=d.current;
 return out
}
function merge(state,other){
 const result=structuredClone(state),aliases=new Map(),skip=new Set(),taken=new Set([...state.traits,...state.races].map(x=>x.id));
 for(const k of ['traits','races'])for(const x of other[k]){
  const y=state[k].find(v=>normalize(x.name)===normalize(v.name));
  if(y){skip.add(x.id);aliases.set(x.id,y.id)}
  else if(taken.has(x.id))aliases.set(x.id,uid());
 }
 const resolve=i=>aliases.get(i)??i;
 for(const k of ['traits','races'])for(const x of other[k])if(!skip.has(x.id)){
  const copy={...x,id:resolve(x.id)};
  if(k==='traits')copy.incompatibleWith=x.incompatibleWith.map(resolve);
  result[k].push(copy);if(other.disabled.includes(x.id))result.disabled.push(copy.id);
 }
 return {result,skipped:skip.size,added:other.traits.length+other.races.length-skip.size}
}
