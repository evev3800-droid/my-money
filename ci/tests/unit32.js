const {boot}=require('./h2.js');let f=0;const ok=(n,c)=>{if(!c)f++;console.log((c?'PASS ':'FAIL ')+n)};
let T=boot();let run=T.run;const td=run('today()'),tm=run('addd(today(),1)'),y=run('addd(today(),-3)');
run(`D.debts.push({id:'L1',who:'Yelo',owe:true,amt:1000,paid:0,int:0,rate:12,term:10,st:'${run("am(today(),-1)")}',h:[],k:0})`); // first payment = today
run(`D.debts.push({id:'d2',who:'Али',owe:false,amt:50,paid:0,due:'${y}',h:[]})`);
run(`D.rec.push({id:'r1',k:'e',a:30,acc:'a1',cat:'c2',fr:'m',next:'${tm}',on:true})`);
run(`setLim(cat('c1'),today().slice(0,7),100);D.txns.push({id:'x',k:'e',a:120,acc:'a1',cat:'c1',d:today(),n:''});setLim(cat('c3'),today().slice(0,7),50);D.txns.push({id:'y',k:'e',a:46,acc:'a1',cat:'c3',d:today(),n:''});save()`);
const L=JSON.parse(run('JSON.stringify(reminders())'));L.forEach(x=>console.log('  ',x.lv,x.ic,x.t));
ok('loan today',L.some(x=>x.ic==='🏦'&&/сегодня/.test(x.t)));ok('overdue debt first',L[0].lv===2&&/просрочен/.test(L[0].t));ok('recurring tomorrow',L.some(x=>x.ic==='🔁'));ok('over limit',L.some(x=>/сверх лимита/.test(x.t)));ok('almost limit',L.some(x=>/почти/.test(x.t)));
ok('bell in header',/class="bell"/.test(T.els['#hd'].innerHTML));
// startup popup once a day
const T2=boot({mm:T.store.mm});ok('popup on start',/Напоминания/.test(T2.els['#sheet'].innerHTML));const T3=boot({mm:T2.store.mm});ok('not again same day',!/Напоминания/.test((T3.els['#sheet']||{}).innerHTML||''));
run("act('rmg','tab|5')");ok('tap limit → budget tab',run('ui.tab')===5);
for(const l of ['az','en']){run(`D.lang='${l}'`);let e=null;try{run("render();openSheet(rmdSheet())")}catch(x){e=x}ok('render '+l,!e)}
console.log(f?'FAILED '+f:'ALL PASS');
