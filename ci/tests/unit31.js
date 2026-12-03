const {boot}=require('./h2.js');let f=0;const ok=(n,c)=>{if(!c)f++;console.log((c?'PASS ':'FAIL ')+n)};
const T=boot(),{run,els}=T;
// annuity loan 25000, 14.9%, 36m, generated schedule; 22 paid
run("D.debts.push({id:'L',who:'Test',owe:true,amt:25000,paid:0,int:0,rate:14.9,term:36,st:'2025-01-10',h:[],k:0})");
run("const d=D.debts[0],S=schOf(d);for(let i=0;i<22;i++){d.paid=r2(d.paid+S[i].pr);d.int=r2(d.int+S[i].it)}d.k=22");
const L=JSON.parse(run("JSON.stringify(loanLeft(D.debts[0]))"));console.log('left',L);
const z=JSON.parse(run("JSON.stringify(prepay(D.debts[0],0,'term'))"));ok('zero prepay saves 0',Math.abs(z.save)<0.6&&z.months===0);
const t=JSON.parse(run("JSON.stringify(prepay(D.debts[0],3000,'term'))"));console.log('term',t);ok('term: saves >0 and shorter',t.save>100&&t.months>=3);
const p=JSON.parse(run("JSON.stringify(prepay(D.debts[0],3000,'pay'))"));console.log('pay',p);ok('pay: lower payment',p.P2<866&&p.P2>500&&p.save>0&&p.save<t.save);
const full=JSON.parse(run("JSON.stringify(prepay(D.debts[0],999999,'term'))"));ok('full payoff saves all interest',Math.abs(full.save-L.it)<0.01);
run("act('pp','L')");delete els['#pp-v'];T.set({'pp-v':'3000'});run("act('ppc')");ok('sheet shows result',/Сэкономите/.test(els['#sheet'].innerHTML));
run("act('ppm','pay')");ok('mode pay shows new payment',/Новый ежемесячный платёж/.test(els['#sheet'].innerHTML));
for(const l of ['az','en']){run(`D.lang='${l}'`);let e=null;try{run("openSheet(ppSheet(D.debts[0]));openSheet(schSheet(D.debts[0]));openSheet(xMenu('d','L'))")}catch(x){e=x}ok('render '+l,!e)}
console.log(f?'FAILED '+f:'ALL PASS');
