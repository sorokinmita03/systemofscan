const $=s=>document.querySelector(s), cloud=Boolean(CONFIG.url && CONFIG.key);
ZXingWASM.prepareZXingModule({overrides:{locateFile:path=>path.endsWith('.wasm')?'zxing_reader.wasm':path}});
const url=new URL(location.href);
let room=url.searchParams.get('room');
if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(room||'')){room=crypto.randomUUID();url.searchParams.set('room',room);history.replaceState(null,'',url)}
const labels={ready:'Проход разрешён',done:'Проход завершён',review:'Требуется проверка инспектора',missing:'Запись отсутствует',repeat:'Повторное предъявление'};
const reasons={ready:'Подтвердите проход кнопкой ниже.',done:'Событие записано.',review:'Требуется личное решение по учебной записи.',missing:'В учебной базе нет такой карточки.',repeat:'По этой карточке уже зарегистрирован проход.'};
async function eventAPI(action,code=''){
 if(cloud){
  let r;
  try{
   r=await fetch(CONFIG.url.replace(/\/$/,'')+'/rest/v1/rpc/ticket_event',{method:'POST',headers:{apikey:CONFIG.key,'Content-Type':'application/json'},body:JSON.stringify({p_room:room,p_action:action,p_code:code}),signal:AbortSignal.timeout(20000)});
  }catch(e){
   if(e.name==='TimeoutError')throw Error('Сервер не ответил за 20 секунд. Проверьте интернет на телефоне и откройте страницу заново. Если ошибка повторится, проверьте доступность Supabase с телефона.');
   throw Error('Нет связи с Supabase. Проверьте интернет на телефоне и попробуйте ещё раз.');
  }
  if(!r.ok)throw Error('Supabase вернул ошибку '+r.status+'. Проверьте, выполнен ли upgrade.sql.');
  return r.json();
 }
 const key='exit-demo:'+room,events=JSON.parse(localStorage.getItem(key)||'[]');
 if(action==='list')return events.slice(0,100);
 if(action==='reset'){localStorage.removeItem(key);return 'reset'}
 const stageOf=id=>events.find(e=>e.code===id && !['repeat','rescan'].includes(e.status))?.status||'idle';
 if(action==='states')return Object.fromEntries(tickets.map(t=>[t.code,stageOf(t.code)]));
 const ticket=tickets.find(t=>t.code===code),previous=stageOf(code);
 let status='rescan';
 if(action==='manual_approve'||action==='manual_deny'){
   if(!['profile','review'].includes(previous))throw Error('Талон больше не ожидает ручной проверки.');
   status=action==='manual_approve'?'manual_ok':'manual_no';
 }else if(!ticket)status='missing';
 else if(['done','manual_ok'].includes(previous))status='repeat';
 else if(previous==='manual_no')status='manual_no';
 else if(action==='scan')status=ticket.bio==='missing'?'profile':'bio';
 else if(action==='face'&&previous==='bio'&&ticket.bio==='match')status='ready';
 else if(action==='face'&&previous==='bio'&&ticket.bio==='mismatch')status='review';
 else if(action==='pass'&&previous==='ready')status='done';
 events.unshift({at:new Date().toISOString(),code,status});localStorage.setItem(key,JSON.stringify(events));return status
}
Object.assign(labels,{manual_ok:'Ручной контроль пройден',manual_no:'Инспектор отказал в проходе',bio:'Учебная проверка лица',denied:'Доступ запрещён',profile:'Нет биометрического профиля',rescan:'Отсканируйте талон ещё раз',allow:'Инспектор разрешил доступ',deny:'Инспектор запретил доступ',review:'Неправильная биометрия'});
Object.assign(reasons,{denied:'Обратитесь к инспектору.',profile:'Требуется ручной контроль. Обратитесь к инспектору.',review:'Неправильная биометрия, обратитесь к инспектору.',rescan:'Разрешение изменилось.'});
let faceCode='';
let faceDetector;
async function startFace(code){
 faceCode=code;
 const ticket=tickets.find(t=>t.code===code);
 $('#message').textContent=ticket.name+' · '+code+' · Поместите лицо в рамку. Совпадение с учебным профилем имитируется.';
 $('#face').hidden=true;
 $('#face').disabled=true;
 $('#face').textContent=ticket.bio==='mismatch'?'Передать на ручную проверку':'Имитировать проверку лица';
 const token=session;
 let faceReported=false;
 try{
  const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'user'}},audio:false});
  if(token!==session){media.getTracks().forEach(t=>t.stop());return}
  stream=media;
  const video=$('video');
  video.srcObject=media;
  $('#camera-stage').hidden=false;
  $('#camera-stage').classList.add('face-mode');
  await video.play();
  $('#message').textContent='Загружается распознавание лица…';
  if(!faceDetector){
   faceDetector=new FaceDetection({locateFile:file=>'face_detection/'+file});
   faceDetector.setOptions({model:'short',minDetectionConfidence:0.6});
  }
  faceDetector.onResults(result=>{
   if(token!==session||faceReported)return;
   const inside=result.detections.some(d=>{
    const box=d.boundingBox;
    return box.xCenter>0.24&&box.xCenter<0.76&&box.yCenter>0.14&&box.yCenter<0.84&&box.width>0.1;
   });
   if(inside){
    faceReported=true;
    if(ticket.bio==='mismatch'){
     $('#scan-frame').classList.add('mismatch');
     $('#scanner article').classList.add('mismatch');
     $('#decision').textContent=labels.review;
     $('#message').textContent=reasons.review;
    }else{
     $('#scan-frame').classList.add('detected');
     $('#decision').textContent='Лицо обнаружено';
     $('#message').textContent='Лицо в рамке. Учебная проверка выполняется автоматически…';
    }
    setTimeout(()=>{if(token===session)check(code,'face')},ticket.bio==='mismatch'?1300:700);
   }else $('#message').textContent='Поместите лицо в рамку.';
  });
  async function detect(){
   if(token!==session||faceReported)return;
   try{await faceDetector.send({image:video})}
   catch{
    if(token===session&&!faceReported){$('#message').textContent='Распознавание лица недоступно. Можно продолжить учебную имитацию.';$('#face').hidden=false;$('#face').disabled=false}
    return;
   }
   if(token===session&&!faceReported)setTimeout(detect,220);
  }
  detect();
 }catch{
  if(token===session){$('#message').textContent='Камера недоступна. Можно продолжить учебную имитацию без видео.';$('#face').hidden=false;$('#face').disabled=false}
 }
}
$('#face').onclick=()=>check(faceCode,'face');
let pending='',busy=false,stream,session=0;
function stop(){
 session++;
 stream?.getTracks().forEach(t=>t.stop());
 stream=null;
 $('video').srcObject=null;
 $('#camera-stage').hidden=true;
 $('#camera-stage').classList.remove('face-mode');
 $('#scan-frame').classList.remove('detected');
 $('#scan-frame').classList.remove('mismatch');
 $('#camera').textContent='Включить камеру';
}
async function check(raw,action='scan'){
 if(busy)return;
 busy=true;
 stop();
 $('#face').hidden=true;
 const code=/^DEMO-[A-F]$/.test(raw)?raw:boardingCode(raw);
 $('#pass').hidden=true;
 pending='';
 try{
  const result=await eventAPI(action,code);
  $('#scanner article').classList.toggle('mismatch',result==='review');
  $('#decision').textContent=labels[result];
  $('#message').textContent=reasons[result]||'';
  if(result==='bio')startFace(code);
  if(result==='ready'){pending=code;$('#pass').hidden=false}
 }catch(e){
  $('#scanner article').classList.remove('mismatch');
  $('#decision').textContent='Проверка недоступна';
  $('#message').textContent=e.message;
 }finally{busy=false}
}
$('form').onsubmit=e=>{e.preventDefault();check($('#code').value.trim().toUpperCase())};
$('#pass').onclick=()=>check(pending,'pass');
$('#camera').onclick=async()=>{
 if(busy)return;
 if(stream){stop();return}
 const id=++session;
 try{
  const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
  if(id!==session){media.getTracks().forEach(t=>t.stop());return}
  stream=media;
  const video=$('video');
  video.srcObject=media;
  $('#camera-stage').hidden=false;
  await video.play();
  $('#camera').textContent='Остановить камеру';
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d',{willReadFrequently:true});
  async function frame(){
   if(session!==id)return;
   if(video.readyState>=2){
    canvas.width=Math.min(video.videoWidth,1280);
    canvas.height=Math.round(video.videoHeight*canvas.width/video.videoWidth);
    context.drawImage(video,0,0,canvas.width,canvas.height);
    try{
     const results=await ZXingWASM.readBarcodes(context.getImageData(0,0,canvas.width,canvas.height),{formats:['PDF417'],tryHarder:true});
     const result=results.find(item=>{
      const points=Object.values(item.position);
      const x=points.reduce((sum,point)=>sum+point.x,0)/4/canvas.width;
      const y=points.reduce((sum,point)=>sum+point.y,0)/4/canvas.height;
      return x>0.09&&x<0.91&&y>0.3&&y<0.7;
     });
     if(result&&session===id){
      $('#scan-frame').classList.add('detected');
      await new Promise(resolve=>setTimeout(resolve,450));
      if(session===id)check(result.text);
      return;
     }
    }catch{
     stop();
     $('#message').textContent='Не удалось запустить распознавание PDF417. Обновите страницу.';
     return;
    }
   }
   if(session===id)setTimeout(frame,250);
  }
  frame();
 }catch{
  stop();
  $('#message').textContent='Откройте страницу по HTTPS и разрешите доступ к камере. Можно ввести код вручную.';
 }
};
let refreshing=false;
async function refresh(){if($('#inspector').hidden||refreshing)return;refreshing=true;try{const events=await eventAPI('list');$('#log').replaceChildren();for(const e of events){const row=document.createElement('div');row.className='row';for(const val of [new Date(e.at).toLocaleTimeString('ru'),e.code,labels[e.status]]){const el=document.createElement('span');el.textContent=val;row.append(el)}$('#log').append(row)}$('#sync').textContent=events.length?'Обновлено в '+new Date().toLocaleTimeString('ru'):'Пока нет событий. Отсканируйте карточку.'}catch(e){$('#sync').textContent=e.message}finally{refreshing=false}}
function route(){stop();const manual=location.hash==='#manual';const inspect=manual||location.hash==='#inspector';if(manual){$('#manual').hidden=false;$('#review').setAttribute('aria-expanded','true')}$('#scanner').hidden=inspect||manual;$('#inspector').hidden=!inspect;refresh()}
function scannerLink(){const link=new URL(location.href);link.hash='scanner';return link.href}
const scannerQR=qrcode(0,'M');
scannerQR.addData(scannerLink());
scannerQR.make();
$('#share-qr').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(scannerQR.createSvgTag(4,4));
$('#copy').onclick=async()=>{const link=scannerLink();try{await navigator.clipboard.writeText(link);$('#copy').textContent='Ссылка скопирована'}catch{prompt('Ссылка на сканер',link)}};
$('#review').onclick=()=>{const panel=$('#manual');panel.hidden=!panel.hidden;$('#review').setAttribute('aria-expanded',String(!panel.hidden));if(!panel.hidden)reloadAccess()};
$('#fresh').onclick=async()=>{
 if(!confirm('Очистить журнал и результаты всех проверок этой сессии?'))return;
 const button=$('#fresh');button.disabled=true;
 try{
  await eventAPI('reset');stop();pending='';faceCode='';$('#code').value='';
  $('#face').hidden=true;$('#pass').hidden=true;$('#decision').textContent='Ожидание документа';
  $('#scanner article').classList.remove('mismatch');
  $('#message').textContent='';$('#manualmsg').textContent='';
  await Promise.all([reloadAccess(),refresh()]);
 }catch(e){$('#sync').textContent=e.message}finally{button.disabled=false}
};
$('#mode').textContent=cloud?'Общий журнал Supabase · учебные данные':'Локальный режим · журнал доступен только в этом браузере. Для двух устройств подключите Supabase.';
window.onhashchange=route;window.addEventListener('pagehide',stop);route();setInterval(refresh,8000);






