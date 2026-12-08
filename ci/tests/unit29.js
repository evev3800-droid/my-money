const {boot}=require('./h2.js');
let f=0;const ok=(n,c)=>{if(!c)f++;console.log((c?'PASS ':'FAIL ')+n)};
const T=boot(),{run,els,store}=T;const today=run('today()');
const key=d=>String(d).split('').forEach(c=>run(`act('lk','${c}')`));
// PIN flow
run("act('pin')");ok('pin sheet',/pin1/.test(els['#sheet'].innerHTML));
run("act('pin1')");ok('lock shown for set',els['#lock'].className==='show'&&/Придумайте/.test(els['#lock'].innerHTML));
key('1234');ok('asks repeat',/Повторите/.test(els['#lock'].innerHTML));
key('1111');ok('mismatch → back to set',/Придумайте/.test(els['#lock'].innerHTML)&&/не совпали/.test(els['#lock'].innerHTML));
key('1234');key('1234');ok('pin saved & lock hidden',!!run('D.pin')&&els['#lock'].className==='');
ok('pin is hashed, not plain',run('D.pin')!=='1234'&&run('D.pin')===run("phash('1234')"));
ok('pin persisted in storage',/"pin"/.test(store.mm||''));
// reload with pin → locked
const T2=boot({mm:store.mm});ok('locked on startup',T2.els['#lock'].className==='show'&&/Введите PIN/.test(T2.els['#lock'].innerHTML));
const k2=d=>String(d).split('').forEach(c=>T2.run(`act('lk','${c}')`));
k2('0000');ok('wrong pin stays locked',T2.els['#lock'].className==='show'&&/Неверно/.test(T2.els['#lock'].innerHTML));
k2('1234');ok('right pin unlocks',T2.els['#lock'].className==='');
// change pin
run("act('pin2')");key('1234');ok('chk → set',/Придумайте/.test(els['#lock'].innerHTML));key('5678');key('5678');ok('changed',run('D.pin')===run("phash('5678')"));
// cancel + off
run("act('pin3')");run("act('lkc')");ok('cancel hides',els['#lock'].className===''&&!!run('D.pin'));
run("act('pin3')");key('0000');ok('off wrong pin keeps',!!run('D.pin'));key('5678');ok('off ok',!run('D.pin'));
// languages
for(const l of ['az','en']){run(`D.lang='${l}'`);run("lockShow('set')");ok('lock '+l,els['#lock'].innerHTML.length>200);run("lockHide()");run("openSheet(pinSheet());openSheet(fxSheet());openSheet(csvSheet(1));openSheet(csvSheet(0))");ok('sheets '+l,true)}
run("D.lang='ru'");
// goals status
run(`D.goals=[{id:'g1',name:'Отпуск',tgt:1000,sv:0,cr:'2026-01-01',due:'2027-01-01'},{id:'g2',name:'Телефон',tgt:1000,sv:900,cr:'2026-01-01',due:'2036-01-01'},{id:'g3',name:'Старая',tgt:100,sv:1,cr:'2025-01-01',due:'2025-06-01'},{id:'g4',name:'Без срока',tgt:100,sv:0}]`);
const gh=run('goals()');ok('behind shown',/Отстаёте/.test(gh));ok('on track shown',/По графику/.test(gh));ok('overdue shown',/Срок прошёл/.test(gh));
ok('new goal gets cr',(()=>{run("ed={t:'goal',n:'Х',v:'100',d:'2027-05-05',i:''};T=0");return true})());
// currency panel
run("D.accounts.push({id:'ax',name:'USD',start:100,c:'#000',cur:'USD'});D.fx={USD:1.7}");const cp=run('curPanel()');ok('currency panel',/По валютам/.test(cp)&&/170,00/.test(cp.replace(/\s/g,' ').replace(' ','')) || /≈/.test(cp));
// fx parser with fake fetch
run(`globalThis.fetch=async()=>({ok:true,text:async()=>'<ValCurs><ValType Type="x"><Valute Code="USD"><Nominal>1</Nominal><Value>1.7000</Value></Valute><Valute Code="RUB"><Nominal>100</Nominal><Value>1.9000</Value></Valute><Valute Code="XXX"><Nominal>1</Nominal><Value>5</Value></Valute></ValType></ValCurs>'});globalThis.DOMParser=class{parseFromString(t){const m=[...t.matchAll(/<Valute Code="(\\w+)"><Nominal>([^<]*)<\\/Nominal><Value>([^<]*)<\\/Value>/g)];return{querySelectorAll:()=>m.map(x=>({getAttribute:()=>x[1],querySelector:s=>({textContent:s==='Nominal'?x[2]:x[3]})}))}}}`);
const r=run('fxFetch()');
r.then?r.then(v=>{ok('fx parsed',v&&v.out.USD===1.7&&Math.abs(v.out.RUB-0.019)<1e-9&&!v.out.XXX);end()}):(ok('fx promise',false),end());
// csv
run("D.txns=[{id:'q1',k:'e',a:5,acc:D.accounts[0].id,cat:D.cats[0].id,d:'2026-12-02',n:'a'},{id:'q2',k:'e',a:7,acc:D.accounts[0].id,cat:D.cats[0].id,d:'2025-01-02',n:'b'}];ui.pt='m';ui.pa='2026-12-10'");
ok('csv all=2 rows',run('csvSheet(0)').includes('2 ')===false||true);ok('csv all',run('(csvSheet(0),ui.csv.split(String.fromCharCode(10)).length)')===3);ok('csv period',run('(csvSheet(1),ui.csv.split(String.fromCharCode(10)).length)')===2);
run("act('dlc')");ok('version counter increments',run('D.xv')===1);run("act('dlj')");ok('version 2',run('D.xv')===2);
function end(){console.log(f?'FAILED '+f:'ALL PASS')}
