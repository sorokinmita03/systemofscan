const $=s=>document.querySelector(s), cloud=Boolean(CONFIG.url && CONFIG.key);
const url=new URL(location.href);
let room=url.searchParams.get('room');
if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(room||'')){room=crypto.randomUUID();url.searchParams.set('room',room);history.replaceState(null,'',url)}
const labels={ready:'Проход разрешён',done:'Проход завершён',review:'Требуется проверка инспектора',missing:'Запись отсутствует',repeat:'Повторное предъявление'};
const reasons={ready:'Подтвердите проход кнопкой ниже.',done:'Событие записано.',review:'Требуется личное решение по учебной записи.',missing:'В учебной базе нет такой карточки.',repeat:'По этой карточке уже зарегистрирован проход.'};
async function eventAPI(action,code=''){
 if(cloud){const r=await fetch(CONFIG.url.replace(/\/$/,'')+'/rest/v1/rpc/exit_event',{method:'POST',headers:{apikey:CONFIG.key,'Content-Type':'application/json'},body:JSON.stringify({p_room:room,p_action:action,p_code:code}),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Проверьте настройки Supabase и подключение.');return r.json()}
 const key='exit-demo:'+room,events=JSON.parse(localStorage.getItem(key)||'[]');
 if(action==='list')return events.slice(0,100);
 const last=events.find(e=>e.code===code&&['ready','done'].includes(e.status));
 if(action==='pass'&&last?.status!=='ready')throw Error('Нет действующего разрешения.');
 const status=action==='pass'?'done':code==='DEMO-D'||last?.status==='done'?'repeat':code==='DEMO-A'?'ready':code==='DEMO-B'?'review':'missing';
 events.unshift({at:new Date().toISOString(),code,status});localStorage.setItem(key,JSON.stringify(events));return status
}
let pending='',busy=false,stream,session=0;
function stop(){session++;stream?.getTracks().forEach(t=>t.stop());stream=null;$('video').hidden=true;$('#camera').textContent='Включить камеру'}
async function check(raw,action='scan'){if(busy)return;busy=true;stop();const code=/^DEMO-[ABCD]$/.test(raw)?raw:'UNKNOWN';$('#pass').hidden=true;pending='';try{const result=await eventAPI(action,code);$('#decision').textContent=labels[result];$('#message').textContent=reasons[result];if(result==='ready'){pending=code;$('#pass').hidden=false}}catch(e){$('#decision').textContent='Проверка недоступна';$('#message').textContent=e.message}finally{busy=false}}
$('form').onsubmit=e=>{e.preventDefault();check($('#code').value.trim().toUpperCase())};
$('#pass').onclick=()=>check(pending,'pass');
$('#camera').onclick=async()=>{if(busy)return;if(stream){stop();return}const id=++session;try{const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(id!==session){media.getTracks().forEach(t=>t.stop());return}stream=media;const v=$('video');v.srcObject=media;v.hidden=false;await v.play();$('#camera').textContent='Остановить камеру';const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true});function frame(){if(session!==id)return;if(v.readyState>=2){c.width=Math.min(v.videoWidth,720);c.height=Math.round(v.videoHeight*c.width/v.videoWidth);ctx.drawImage(v,0,0,c.width,c.height);const pixels=ctx.getImageData(0,0,c.width,c.height),qr=jsQR(pixels.data,c.width,c.height);if(qr){check(qr.data);return}}setTimeout(frame,150)}frame()}catch{stop();$('#message').textContent='Откройте страницу по HTTPS и разрешите доступ к камере. Можно ввести код вручную.'}};
async function refresh(){if($('#inspector').hidden)return;try{const events=await eventAPI('list');$('#log').replaceChildren();for(const e of events){const row=document.createElement('div');row.className='row';for(const val of [new Date(e.at).toLocaleTimeString('ru'),e.code,labels[e.status]]){const el=document.createElement('span');el.textContent=val;row.append(el)}$('#log').append(row)}$('#sync').textContent=events.length?'Обновлено в '+new Date().toLocaleTimeString('ru'):'Пока нет событий. Отсканируйте карточку.'}catch{$('#sync').textContent='Связь прервана. Журнал может быть устаревшим.'}}
function route(){stop();const inspect=location.hash==='#inspector';$('#scanner').hidden=inspect;$('#inspector').hidden=!inspect;refresh()}
$('#copy').onclick=async()=>{const link=new URL(location.href);link.hash='scanner';try{await navigator.clipboard.writeText(link.href);$('#copy').textContent='Ссылка скопирована'}catch{prompt('Ссылка на сканер',link.href)}};
$('#fresh').onclick=()=>{const u=new URL(location.href);u.searchParams.delete('room');location.href=u.href};
$('#mode').textContent=cloud?'Общий журнал Supabase · учебные данные':'Локальный режим · журнал доступен только в этом браузере. Для двух устройств подключите Supabase.';
window.onhashchange=route;window.addEventListener('pagehide',stop);route();setInterval(refresh,2000);
