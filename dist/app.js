'use strict';
const $=q=>document.querySelector(q), main=$('main'), dialog=$('dialog'),sheet=$('#sheet');
let state=initial(),base,db,tab='game',kind='traits',filter={},timer,offline=false,storeMode='',busy=false;
const diff={easy:'Лёгкая',medium:'Средняя',absurd:'Абсурдная',any:'Любая'};
const paths={
 game:'M12 2 21 7 21 17 12 22 3 17 3 7Z M3 7 12 12 21 7 M12 12V22 M7 5 16 10',
 book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
 settings:'M9 3H15L16 6 19 6 22 11 20 13 21 16 17 20 14 19 12 22 7 20 7 17 3 16 2 11 5 9 5 6 9 5Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 plus:'M12 5V19M5 12H19',x:'M6 6 18 18 M6 18 18 6',edit:'M4 16 16 4 20 8 8 20 3 21Z M13 7 17 11',
 roll:'M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3 M8 8h.1 M16 8h.1 M12 12h.1 M8 16h.1 M16 16h.1',
 bin:'M3 6H21M9 6V3H15V6 M6 6 7 21H17L18 6 M10 10V17 M14 10V17',
 user:'M3 21Q3 14 12 14T21 21 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 flag:'M5 22V4Q9 1 14 4Q17 6 21 3V14Q17 17 13 14Q9 12 5 15'
};
const icon=k=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='roll'?2.4:1.75)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(a,t,c='',i='',label='')=>`<button type="button" class="${c}" data-act="${a}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${i?icon(i):''}${t}</button>`;
const mini=(a,i,label)=>btn(a,'','mini',i,label);
const primary=t=>'<button class="primary wide">'+t+'</button>';
const input=(key,title,val='',n=70,hint='')=>`<label>${title}<input name="${key}" required maxlength="${n}" value="${esc(val)}" placeholder="${hint}" autocomplete="off"></label>`;
const opts=(map,val)=>Object.entries(map).map(([v,n])=>`<option value="${esc(v)}" ${val===v?'selected':''}>${esc(n)}</option>`).join('');
const toggle=(t,k,on)=>`<label class="toggle">${esc(t)}<input type="checkbox" name="${k}" ${on?'checked':''}></label>`;
const current=()=>state.players.find(v=>v.id===state.current);
const items=(k=kind)=>[...base[k],...state[k]];
const notice=t=>{clearTimeout(timer);$('#toast').textContent=t;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3500)};
function closeModal(){dialog.close();sheet.innerHTML=''}
function modal(title,body,submit){
 sheet.innerHTML=`<div class="row"><h2>${esc(title)}</h2>${mini('close','x','Закрыть')}</div><form>${body}</form>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 const inp=sheet.querySelector('input[type=text],input:not([type])');if(inp&&submit)inp.focus();
 sheet.querySelector('form').onsubmit=e=>{e.preventDefault();if(!submit)return;try{submit(new FormData(e.target))}catch(err){alert(err.message)}};
}
function ask(t,body,action,cb){modal(t,`<p>${esc(body)}</p><div class="row">${btn('close','Отмена','secondary grow')}${primary(action)}</div>`,()=>{closeModal();cb()})}
function save(){
 const json=JSON.stringify(state);
 if(storeMode==='memory')return;
 try{
  if(db){const tx=db.transaction('save','readwrite');tx.objectStore('save').put(json,'state');tx.onabort=lost}
  else localStorage.setItem('mr-state',json);
 }catch{lost()}
}
function lost(){storeMode='memory';notice('Не удалось сохранить. Сделайте резервную копию.');render()}
function commit(t=''){closeModal();save();render();if(t)notice(t)}
function newPlayer(rename=false){
 const p=current();
 modal(rename?'Имя игрока':'Добавить игрока',input('name','Имя',rename?p.name:'',40,'Например, Валентин')+primary(rename?'Сохранить':'Добавить игрока')+(rename?btn('deletePlayer','Удалить игрока','danger wide','bin'):''),f=>add(f,rename))
}
function add(f,rename=false){
 const name=f.get('name').trim();if(!name)return alert('Введите имя игрока');
 if(rename)current().name=name;else{const p=player(name);state.players.push(p);state.current=p.id}
 commit();window.scrollTo(0,0);
}
function game(){
 const p=current();
 if(!p)return `<article class="welcome"><div class="scene"></div><div class="intro"><div class="orn">✦</div><h1>Соберите отряд</h1><p>Добавьте первого игрока, чтобы выбирать расы и получать случайные черты на уровнях ${state.settings.levels.join(', ')}.</p>
 <form id="first">${input('name','Имя игрока','',40,'Например, Валентин')}${primary(icon('plus')+'Добавить игрока')}</form></div></article>`;
 const s=state.settings;
 return `<div class="row tabs"><div class="scroll">${state.players.map(x=>btn('select:'+x.id,esc(x.name),p===x?'selected':'')).join('')}</div>${mini('add','plus','Добавить игрока')}</div>
 <section class="panel profile"><div class="row"><h1>${esc(p.name)}</h1>${mini('rename','edit','Изменить игрока')}${btn('races','Расу','secondary push','plus','Добавить расу')}</div>
 ${p.races.map((r,j)=>`<div class="race"><div class="row"><b>${esc(r.name)}</b>${mini('changeRace:'+j,'edit','Сменить расу')}${s.racial?mini('variant:'+j,'roll','Другая особенность'):''}${mini('removeRace:'+j,'x','Убрать расу')}</div>${s.racial?'<p>'+esc(r.text)+'</p>':''}</div>`).join('')}
 ${p.races.length?'':'<p>Можно выбрать сразу несколько рас.</p>'}</section>
 <div class="row heading"><h2>Черты личности</h2><span class="muted push">${p.slots.filter(Boolean).length} из 3</span></div>
 ${p.slots.map((x,i)=>`<section class="panel slot ${difficulties[i]}"><div class="row"><strong class="level">${s.levels[i]} уровень</strong><small>${x?diff[x.difficulty]:s.progressive?diff[difficulties[i]]:'Любая'}</small>
 ${x?'<div class="push">'+mini('roll:'+i,'roll','Перебросить')+mini('erase:'+i,'x','Стереть')+'</div>':''}</div>
 ${x?detail(x):btn('get:'+i,'Получить черту','draw wide','roll')}</section>`).join('')}
 ${p.slots.some(Boolean)?btn('clear','Сбросить все черты','danger wide','bin'):''}
 ${btn('party','Новая партия','wide muted','flag')}`
}
function detail(x){return `<h3>${esc(x.name)}</h3><p>${esc(x.description)}</p>${x.example?'<blockquote>'+esc(x.example)+'</blockquote>':''}<small>${esc(x.category)}</small>`}
function roll(i){
 const p=current(),choices=pool(state,base.traits,p,i);
 if(!choices.length)return modal('Нет подходящих черт','<p>Включите дополнительные черты в базе или измените настройки сложности и повторений.</p>'+btn('settings','Настройки','wide primary'));
 p.slots[i]=choose(choices);commit();
 if(state.settings.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.querySelectorAll('.slot')[i].animate([{opacity:.25,transform:'scale(.96)'},{opacity:1,transform:'scale(1)'}],{duration:480})
}
function racePicker(j=-1){
 const p=current(),available=items('races').filter(r=>!p.races.some(x=>x.id===r.id));
 modal(j===-1?'Добавить расу':'Сменить расу',(available.length?btn('pick:random:'+j,'Случайная раса','wide primary','roll'):'<p>Все доступные расы уже выбраны.</p>')+btn('createRace:'+j,'Своя раса','wide secondary','plus')+'<div class="grid">'+available.map(r=>btn('pick:'+r.id+':'+j,esc(r.name),'secondary')).join('')+'</div>')
}
function pick(id,j){
 const p=current(),available=items('races').filter(r=>!p.races.some(x=>x.id===r.id)),r=id==='random'?choose(available):available.find(x=>x.id===id);
 if(!r)return;
 p.races[j<0?p.races.length:j]={id:r.id,name:r.name,text:choose(r.variants)};commit()
}
function variant(j){
 const r=current().races[j],v=items('races').find(x=>x.id===r.id)?.variants??[];
 if(!v.length)return modal('Особенность · '+r.name,'<p>Запись удалена из базы. Выберите другую расу или оставьте текущую особенность.</p>'+btn('changeRace:'+j,'Сменить расу','primary wide'));
 const other=v.filter(x=>x!==r.text);
 modal('Особенность · '+r.name,(other.length?btn('randVariant:'+j,'Случайная особенность','primary wide','roll'):'')+v.map((x,k)=>btn('setVariant:'+j+':'+k,esc(x),'wide '+(x===r.text?'selected':'secondary'))).join('')+(!other.length?'<p>У этой расы один вариант.</p>':''))
}
const categories=()=>[...new Set(items('traits').map(x=>x.category))].sort();
function library(){
 const race=kind==='races',n=base[kind].length,m=state[kind].length;
 const select=(k,obj,label)=>`<select aria-label="${label}" data-filter="${k}">${opts(obj,filter[k]||'')}</select>`;
 return `<div class="row heading"><h1>База черт</h1>${btn('create',race?'Расу':'Черту','primary push','plus')}</div>
 <div class="grid">${btn('kind:traits','Черты',race?'secondary':'selected')}${btn('kind:races','Расы',race?'selected':'secondary')}</div>
 <div class="scroll sub">${['Все','Встроенные','Авторские'].map((x,i)=>btn('src:'+i,x+' '+[n+m,n,m][i],(filter.src||0)==i?'active':'')).join('')}</div>
 <input id="search" type="search" placeholder="Поиск по названию и описанию" aria-label="Поиск" value="${esc(filter.q)}">
 ${race?'':'<div class="filters">'+select('cat',{'':'Категория',...Object.fromEntries(categories().map(x=>[x,x]))},'Категория')+select('diff',{'':'Сложность',...diff},'Сложность')+select('active',{'':'Статус',on:'Активные',off:'Отключены'},'Активность')+'</div>'}
 <div id="results"></div>`
}
function results(){
 const race=kind==='races',html=items().map(x=>{
 const own=state[kind].includes(x),on=!state.disabled.includes(x.id);
 if(filter.src==1&&own||filter.src==2&&!own||filter.cat&&filter.cat!==x.category||filter.diff&&filter.diff!==x.difficulty||filter.active&&on!==(filter.active==='on')||filter.q&&!normalize([x.name,x.description,x.example,...x.variants||[]].join(' ')).includes(normalize(filter.q)))return '';
 return `<section class="panel entry"><div class="row"><small class="${own?'purple':''}">${own?'Авторская':'Встроенная'}${race?'':' · '+diff[x.difficulty]}</small>
 ${race?'':toggle('','switch:'+x.id,on).replace('<input','<input aria-label="Включить '+esc(x.name)+'"')}
 ${btn((own?'edit:':'copy:')+x.id,own?'Изменить':'Копия','text','edit')}</div>
 ${race?'<h3>'+esc(x.name)+'</h3>'+x.variants.map(s=>'<p>'+esc(s)+'</p>').join(''):detail(x)}</section>`
 }).join('');
 $('#results').innerHTML=html||'<p>Ничего не найдено. Измените фильтры или добавьте свою запись.</p>'
}
function enable(id,on){state.disabled=state.disabled.filter(i=>i!==id);if(!on)state.disabled.push(id)}
function editor(id,copy=false,j=null){
 const race=kind==='races',x=items().find(y=>y.id===id),editing=x&&!copy;
 const title=(editing?'Изменить ':'Добавить ')+(race?'расу':'черту');
 const textArea=(k,t,v,req=true)=>`<label>${t}<textarea name="${k}" rows="3" maxlength="${k==='variants'?6000:600}" ${req?'required':''}>${esc(v)}</textarea></label>`;
 modal(title,input('name','Название',copy?'Копия · '+x.name:x?.name)+
 (race?textArea('variants','Особенности, по одной на строку',x?.variants.join('\n')):
 textArea('description','Правило отыгрыша',x?.description)+textArea('example','Пример (необязательно)',x?.example,false)+
 '<label>Категория<select name="category">'+opts(Object.fromEntries(['Свои',...categories()].map(c=>[c,c])),x?.category)+'</select></label>'+
 '<label>Сложность<select name="difficulty">'+opts(diff,x?.difficulty||'any')+'</select></label>'+
 toggle('Включить в генерацию','on',!editing||!state.disabled.includes(id))+
 '<details><summary>Несовместимые черты</summary><div class="checks">'+items().filter(y=>y.id!==id||copy).map(y=>`<label><input type="checkbox" name="exclude" value="${y.id}" ${x?.incompatibleWith.includes(y.id)?'checked':''}>${esc(y.name)}</label>`).join('')+'</div></details>')+
 '<div class="row">'+btn('close','Отмена','secondary grow')+primary('Сохранить')+'</div>'+(editing?btn('delete:'+id,'Удалить','danger wide','bin'):''),f=>{
 const name=f.get('name').trim();if(!name||items().some(y=>!(editing&&x===y)&&normalize(y.name)===normalize(name)))return alert('Введите уникальное название.');
 const val={id:editing?id:uid(),name};
 if(race){
 val.variants=[...new Set(f.get('variants').split('\n').map(s=>s.trim()).filter(Boolean))];
 if(!val.variants.length||val.variants.some(v=>v.length>600))return alert('Нужна хотя бы одна особенность. До 600 символов на строку.')
 }else{
 val.description=f.get('description').trim();if(!val.description)return alert('Опишите правило отыгрыша.');
 Object.assign(val,{example:f.get('example').trim(),category:f.get('category'),difficulty:f.get('difficulty'),tags:x?.tags||[],incompatibleWith:f.getAll('exclude')});
 enable(val.id,f.has('on'))
 }
 if(editing)state[kind][state[kind].indexOf(x)]=val;else state[kind].push(val);
 if(j!==null)return pick(val.id,j);
 filter={src:2};commit('Сохранено');window.scrollTo(0,0)
 })
}
function settings(){
 const s=state.settings;
 return `<h1>Настройки</h1><section class="panel"><h2>Правила</h2>
 ${Object.entries({progressive:'Прогрессивная сложность',duplicates:'Повторения у разных игроков',compatible:'Проверка совместимости',racial:'Расовые особенности',builtin:'Встроенные черты',custom:'Авторские черты',animate:'Анимация генерации',confirmRoll:'Подтверждать переброс'}).map(([k,t])=>toggle(t,k,s[k])).join('')}
 ${btn('levels','Уровни · '+s.levels.join(' / '),'secondary wide')}
 <label>Тема<select id="theme">${opts({dark:'Тёмная',light:'Светлая',system:'Системная'},s.theme)}</select></label>
 ${btn('defaults','Сбросить настройки','wide muted')}</section>
 <section class="panel"><h2>Данные</h2><p>Коллекция содержит авторские черты и расы. Полная копия включает также партию и настройки.</p>
 <div class="grid">${btn('export','Экспорт базы','secondary')}${btn('import','Импорт базы','secondary')}</div>
 ${btn('backup','Скачать полную копию','secondary wide')}
 ${btn('restore','Восстановить из копии','secondary wide')}
 <p id="storage">${storageInfo()}</p>
 ${btn('defaultsAll','Удалить все данные','danger wide')}</section>
 ${btn('party','Новая партия','primary wide','flag')}`
}
function storageInfo(){return (storeMode==='memory'?'Только в памяти. ':'Данные на этом устройстве. ')+(offline||window.catalog?'Можно играть без интернета.':'Офлайн-режим пока не подтверждён.')}
function render(){
 document.documentElement.dataset.theme=state.settings.theme;
 $('#top').innerHTML=state.players.length&&tab==='game'?mini('party','flag','Новая партия'):'';
 main.innerHTML=(storeMode==='memory'?'<p class="danger">Хранилище недоступно. Скачайте копию перед выходом.</p>':'')+(tab==='game'?game():tab==='book'?library():settings());
 $('nav').innerHTML=Object.entries({game:'Игра',book:'База черт',settings:'Настройки'}).map(([k,v])=>btn(k,v,tab===k?'active':'',k)).join('');
 if($('#first'))$('#first').onsubmit=e=>{e.preventDefault();add(new FormData(e.target))};
 if(tab==='book')results();
 const chosen=$('.tabs .selected');if(chosen)chosen.parentNode.scrollLeft=chosen.offsetLeft-chosen.parentNode.offsetLeft-30;
}
function download(full){
 const {traits,races,disabled}=state,data=full?state:{traits,races,disabled:disabled.filter(i=>traits.some(t=>t.id===i))};
 const a=document.createElement('a'),kind=full?'backup':'collection';
 a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,kind,data},null,2)],{type:'application/json'}));
 a.download='roleplay-'+kind+'-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('#file').onchange=async e=>{
 const file=e.target.files[0],full=e.target.dataset.full==='true';if(!file)return;
 try{
 check(file.size<20000000);
 const other=readData(JSON.parse(await file.text()),base,full);
 if(full)ask('Восстановить копию?','Текущая партия, настройки и авторская база будут заменены данными из файла.','Заменить',()=>{state=other;commit('Копия восстановлена')});
 else{const {result,added,skipped}=merge(state,other);
 ask('Импорт коллекции','Новых записей — '+added+'. Совпадений по названию — '+skipped+'. Существующие записи сохранятся.','Добавить',()=>{state=result;commit('Импорт завершён')})}
 }catch{alert('Файл не подходит. Проверьте формат JSON и тип копии. Данные не изменены.')}
};
document.addEventListener('input',e=>{if(e.target.id==='search'){filter.q=e.target.value;results()}});
document.addEventListener('change',e=>{
 const el=e.target,k=el.name,s=state.settings;
 if(el.dataset.filter){filter[el.dataset.filter]=el.value;results()}
 if(el.id==='theme'){s.theme=el.value;commit()}
 if(el.closest('main')&&el.type==='checkbox'){
 if(k.startsWith('switch:')){enable(k.split(':')[1],el.checked);save();if(filter.active)results()}
 else if(typeof s[k]==='boolean'){
 s[k]=el.checked;if(!s.builtin&&!s.custom){s[k]=true;el.checked=true;notice('Оставьте хотя бы один источник черт.')}save()
 }
 }
});
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-act]')?.dataset.act;if(!action||!base)return;
 const [a,k,l]=action.split(':'),i=Number(k),p=current(),s=state.settings;
 switch(a){
 case 'close':closeModal();break;
 case 'game':case 'book':case 'settings':closeModal();tab=a;if(a==='book'){kind='traits';filter={}}render();window.scrollTo(0,0);break;
 case 'add':newPlayer();break;
 case 'rename':newPlayer(true);break;
 case 'select':state.current=k;commit();break;
 case 'deletePlayer':ask('Удалить игрока?',p.name+' покинет партию вместе со всеми полученными чертами.','Удалить',()=>{state.players=state.players.filter(x=>x!==p);state.current=state.players[0]?.id||'';commit()});break;
 case 'races':racePicker();break;
 case 'changeRace':racePicker(i);break;
 case 'pick':pick(k,Number(l));break;
 case 'removeRace':ask('Убрать расу?',p.races[i].name+' исчезнет только из этого профиля.','Убрать',()=>{p.races.splice(i,1);commit()});break;
 case 'variant':variant(i);break;
 case 'randVariant':case 'setVariant':{
 const r=p.races[i],v=items('races').find(x=>x.id===r.id).variants;
 r.text=a==='randVariant'?choose(v.filter(t=>t!==r.text)):v[Number(l)];commit();break}
 case 'createRace':kind='races';editor(null,false,i);break;
 case 'get':modal('Уровень '+s.levels[i],'<p>'+esc(p.name)+' · '+(s.progressive?diff[difficulties[i]]:'Любая сложность')+'</p>'+btn('roll:'+i,'Получить случайную черту','wide primary','roll'));break;
 case 'roll':if(p.slots[i]&&s.confirmRoll)ask('Перебросить черту?',p.slots[i].name+' будет заменена случайной чертой.','Перебросить',()=>roll(i));else roll(i);break;
 case 'erase':ask('Стереть черту?',p.slots[i].name+' останется в общей базе.','Стереть',()=>{p.slots[i]=null;commit()});break;
 case 'clear':ask('Сбросить все черты?',p.name+' сохранит имя и расы.','Сбросить',()=>{p.slots.fill(null);commit()});break;
 case 'kind':kind=k;filter={};render();break;
 case 'src':filter.src=k;render();break;
 case 'create':editor();break;
 case 'edit':case 'copy':editor(k,a==='copy');break;
 case 'delete':ask('Удалить запись?','В профилях до конца партии останутся уже выданные варианты.','Удалить',()=>{
 state[kind]=state[kind].filter(x=>x.id!==k);enable(k,true);commit()});break;
 case 'party':modal('Новая партия','<p>Все полученные черты будут сброшены. Авторские записи останутся в базе.</p><label>Состав<select name="mode">'+opts({all:'Сохранить имена и расы',names:'Оставить только имена',none:'Собрать новую компанию'},'all')+'</select></label>'+primary('Начать новую партию'),f=>{const m=f.get('mode');clearParty(state,m!=='none',m==='all');tab='game';commit();window.scrollTo(0,0)});break;
 case 'levels':modal('Уровни получения','<p>Укажите три возрастающих числа. Уже выданные черты останутся на своих местах.</p><div class="levels">'+s.levels.map((n,j)=>'<label>Слот '+(j+1)+'<input type="number" inputmode="numeric" name="level" min="1" max="999" required value="'+n+'"></label>').join('')+'</div>'+primary('Сохранить'),f=>{
 const ar=f.getAll('level').map(Number);if(ar[0]>=ar[1]||ar[1]>=ar[2])return alert('Уровни должны идти по возрастанию.');s.levels=ar;commit()});break;
 case 'defaults':ask('Сбросить настройки?','Партия, база и отключённые записи сохранятся.','Сбросить',()=>{state.settings=defaults();commit()});break;
 case 'defaultsAll':modal('Удалить все данные?','<p>Будут удалены игроки, настройки и все авторские записи с этого устройства. Для подтверждения введите УДАЛИТЬ.</p>'+input('word','Подтверждение')+primary('Удалить всё'),f=>{if(f.get('word')!=='УДАЛИТЬ')return alert('Введите УДАЛИТЬ');state=initial();tab='game';commit()});break;
 case 'backup':case 'export':download(a==='backup');break;
 case 'import':case 'restore':$('#file').value='';$('#file').dataset.full=String(a==='restore');$('#file').click();break;
 }
});
function connect(){
 return new Promise((resolve,reject)=>{
 const req=indexedDB.open('munchkin-roleplay',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('save');
 req.onerror=req.onblocked=reject;
 req.onsuccess=()=>{const r=req.result.transaction('save').objectStore('save').get('state');
 r.onerror=reject;r.onsuccess=()=>{db=req.result;resolve(r.result)}}
 })
}
async function start(){
 let raw;
 try{
 const [traits,races]=window.catalog||await Promise.all(['traits','races'].map(k=>fetch(k+'.json').then(r=>r.json())));
 base={traits,races};
 try{raw=await connect()}catch{try{raw=localStorage.getItem('mr-state')}catch{storeMode='memory'}}
 if(raw)state=readData({kind:'backup',version:1,data:JSON.parse(raw)},base,true);
 render()
 }catch(err){console.error(err);main.textContent='Не удалось открыть данные. Обновите страницу. Используйте сервер или автономную версию.';return}
 if(!window.catalog&&'serviceWorker' in navigator){
 try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;offline=true;if($('#storage'))$('#storage').textContent=storageInfo()}catch(err){console.warn(err)}
 }
}
start();
