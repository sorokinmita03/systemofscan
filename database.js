const normalizeName=s=>s.trim().toLocaleLowerCase('ru').replaceAll('ё','е');
let access={};
function stageLabel(stage){
 if(['ready','done'].includes(stage))return 'Контроль пройден';
 if(stage==='manual_ok')return 'Пройден вручную';
 if(stage==='idle')return 'Ожидает проверки';
 return labels[stage]||'Загрузка статуса';
}
function renderManual(){
 const root=$('#queue');const opened=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.code));root.replaceChildren();
 for(const t of tickets){
  const stage=access[t.code];
  if(!['profile','review'].includes(stage))continue;
  const item=element('details','');item.dataset.code=t.code;item.open=opened.has(t.code);item.append(element('summary',t.name+' · '+stageLabel(stage)),element('pre',ticketInfo(t)));
  for(const [action,title] of [['manual_approve','Разрешить проход'],['manual_deny','Отказать']]){
   const btn=element('button',title);btn.onclick=async()=>{btn.disabled=true;try{await eventAPI(action,t.code);await reloadAccess();$('#manualmsg').textContent=t.code+' · '+(action==='manual_approve'?'Проход разрешён инспектором':'Отказ зарегистрирован')}catch(e){$('#manualmsg').textContent=e.message;btn.disabled=false}};item.append(btn);
  }
  root.append(item)
 }
 if(!root.childElementCount)root.textContent=Object.keys(access).length?'Нет талонов для ручной проверки.':'Загрузка статусов…';
}
function element(tag,text){const el=document.createElement(tag);el.textContent=text;return el}
function catalog(){
 const root=$('#flights'), open=new Set([...root.querySelectorAll('details[open]')].map(e=>e.dataset.id));
 root.replaceChildren();
 const query=normalizeName($('#find').value);
 for(const [i,f] of flights.entries()){
  const found=tickets.filter(t=>t.flight===i && query.split(/\s+/).every(word=>normalizeName(t.name).includes(word)));
  if(!found.length)continue;
  const group=document.createElement('details');group.dataset.id=f.number;group.open=!!query||open.has(f.number);
  group.append(element('summary',f.number+' · '+f.route+' · '+f.departure+' · гейт '+f.gate),element('p',f.aircraft));
  for(const t of found){
   const item=document.createElement('details');item.dataset.id=t.code;item.open=!!query||open.has(t.code);
   item.append(element('summary',t.name+' · '+t.code),element('pre',ticketInfo(t)));
   item.querySelector('summary').append(element('strong',' · '+stageLabel(access[t.code])));group.append(item)
  }
  root.append(group)
 }
 if(!root.childElementCount)root.textContent='По этому ФИО талонов не найдено.'
}
let reloadingAccess=false;
async function reloadAccess(){if(reloadingAccess)return;reloadingAccess=true;try{const next=await eventAPI('states');if(JSON.stringify(next)!==JSON.stringify(access)){access=next;catalog();renderManual()}$('#dbmsg').textContent=''}catch(e){$('#dbmsg').textContent=e.message}finally{reloadingAccess=false}}
$('#find').oninput=catalog;catalog();reloadAccess();setInterval(()=>{if(["#manual","#inspector"].includes(location.hash))reloadAccess()},8000);


