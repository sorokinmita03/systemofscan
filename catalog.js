const flights=[
 {number:'УЧ-101',route:'Москва, Шереметьево, терминал B (SVO) → Казань (KZN)',departure:'15 декабря · 10:40 МСК',gate:'B12',aircraft:'Airbus A320'},
 {number:'УЧ-204',route:'Москва, Шереметьево, терминал B (SVO) → Сочи (AER)',departure:'15 декабря · 14:15 МСК',gate:'B08',aircraft:'Boeing 737-800'},
 {number:'УЧ-307',route:'Москва, Шереметьево, терминал B (SVO) → Пермь (PEE)',departure:'15 декабря · 17:30 МСК',gate:'B04',aircraft:'Airbus A321'}
];
const cards=[
 {code:'DEMO-A',name:'Соколова Анна Павловна',passport:'УЧ-000001',seat:'12A',flight:0,bio:'match'},
 {code:'DEMO-B',name:'Орлов Максим Сергеевич',passport:'УЧ-000002',seat:'12B',flight:1,bio:'match'},
 {code:'DEMO-C',name:'Волкова Елена Игоревна',passport:'УЧ-000003',seat:'04C',flight:0,bio:'missing'},
 {code:'DEMO-D',name:'Миронов Иван Андреевич',passport:'УЧ-000004',seat:'16F',flight:2,bio:'mismatch'},
 {code:'DEMO-E',name:'Белова Мария Олеговна',passport:'УЧ-000005',seat:'18A',flight:2,bio:'mismatch'},
 {code:'DEMO-F',name:'Громов Павел Ильич',passport:'УЧ-000006',seat:'09B',flight:1,bio:'missing'}
];
const tickets=cards.filter(t=>t.bio);
const bcbpNames=['SOKOLOVA/ANNA','ORLOV/MAKSIM','VOLKOVA/ELENA','MIRONOV/IVAN','BELOVA/MARIA','GROMOV/PAVEL'];
const airports=[['SVO','KZN'],['SVO','AER'],['SVO','PEE']];
function boardingData(t){
 const index=cards.indexOf(t),flight=t.flight,route=airports[flight];
 return 'M1'+bcbpNames[index].padEnd(20,' ')+'E'+('DEMO'+t.code.slice(-1)+'01')+
  route[0]+route[1]+'ZZ '+String([101,204,307][flight]).padStart(5,'0')+
  '349'+'Y'+t.seat.padStart(4,'0')+String(index+1).padStart(5,'0')+'1'+'00';
}
function boardingCode(raw){
 if(!/^M1.{20}E.{7}[A-Z]{3}[A-Z]{3}[A-Z0-9 ]{3}[0-9 ]{5}[0-9]{3}[A-Z][A-Z0-9 ]{4}[0-9 ]{5}[0-9 ]00$/.test(raw))return 'UNKNOWN';
 return cards.find(t=>boardingData(t)===raw)?.code||'UNKNOWN';
}
function ticketInfo(t){
 const f=flights[t.flight];
 return [t.name,'Талон '+t.code+' · место '+t.seat,'Паспорт '+t.passport,f.number+' · '+f.route,f.departure+' · гейт '+f.gate,f.aircraft].join('\n')
}
