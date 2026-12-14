const flights=[
 {number:'УЧ-101',route:'Москва → Казань',departure:'15 декабря · 10:40 МСК',gate:'B12',aircraft:'Airbus A320'},
 {number:'УЧ-204',route:'Москва → Сочи',departure:'15 декабря · 14:15 МСК',gate:'B08',aircraft:'Boeing 737-800'},
 {number:'УЧ-307',route:'Москва → Пермь',departure:'15 декабря · 17:30 МСК',gate:'B04',aircraft:'Airbus A321'}
];
const cards=[
 {code:'DEMO-A',name:'Соколова Анна Павловна',passport:'УЧ-000001',seat:'12A',flight:0,bio:'match'},
 {code:'DEMO-B',name:'Орлов Максим Сергеевич',passport:'УЧ-000002',seat:'12B',flight:1,bio:'match'},
 {code:'DEMO-C',name:'Волкова Елена Игоревна',passport:'УЧ-000003',seat:'04C',flight:0,bio:'missing'},
 {code:'DEMO-D',name:'Миронов Иван Андреевич',passport:'УЧ-000004',seat:'16F',flight:2,bio:'missing'},
 {code:'DEMO-E',name:'Белова Мария Олеговна',passport:'УЧ-000005',seat:'18A',flight:2},
 {code:'DEMO-F',name:'Громов Павел Ильич',passport:'УЧ-000006',seat:'09B',flight:1}
];
const tickets=cards.filter(t=>t.bio);
function ticketInfo(t){
 const f=flights[t.flight];
 return [t.name,'Талон '+t.code+' · место '+t.seat,'Паспорт '+t.passport,f.number+' · '+f.route,f.departure+' · гейт '+f.gate,f.aircraft].join('\n')
}
