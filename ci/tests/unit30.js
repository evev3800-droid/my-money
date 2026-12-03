const {boot}=require('./h2.js');
let f=0;const ok=(n,c)=>{if(!c)f++;console.log((c?'PASS ':'FAIL ')+n)};
const T=boot(),{run,els}=T;const app=()=>run('document.querySelector("#app").innerHTML');
const go=(pa,pt='m')=>run(`ui.pt='${pt}';ui.pa='${pa}';render()`);
run("D.txns=[];D.cats.forEach(c=>{delete c.bud;delete c.bm})");
// set Dec limit via budget sheet
go('2026-12-10');run("act('bl','c1')");ok('sheet says December',/декабрь 2026/i.test(els['#sheet'].innerHTML));
delete els['#b-v'];T.set({'b-v':'300'});run("act('bs','c1')");
ok('Dec limit 300',run("limM(cat('c1'),'2026-12')")===300);
ok('Nov has no limit',run("limM(cat('c1'),'2026-11')")===0);
ok('Jan empty (no carry)',run("limM(cat('c1'),'2027-01')")===0);
go('2027-01-05');run("act('bl','c1')");delete els['#b-v'];T.set({'b-v':'450'});run("act('bs','c1')");
ok('Jan now 450',run("limM(cat('c1'),'2027-01')")===450);ok('Dec still 300',run("limM(cat('c1'),'2026-12')")===300);
// categories tab shows month limit
run("ui.tab=3;ui.kind='e'");go('2026-12-10');ok('cats tab Dec shows 300',/class="cb">300/.test(app()));
go('2027-01-10');ok('cats tab Jan shows 450',/class="cb">450/.test(app()));
go('2026-11-10');ok('cats tab Nov shows 0',/class="cb">0 ₼/.test(app()));
// year sum: Dec 300 only in 2026
go('2026-06-01','y');ok('year 2026 total = 300',run("blim(cat('c1'))")===300);
go('2027-06-01','y');ok('year 2027 total = 450',run("blim(cat('c1'))")===450);
// clear Feb
go('2027-02-03');run("act('bc','c1')");ok('Feb cleared',run("limM(cat('c1'),'2027-02')")===0&&run("limM(cat('c1'),'2027-01')")===450);
// legacy bud fallback
run("cat('c2').bud=100");ok('legacy only current month',run("limM(cat('c2'),today().slice(0,7))")===100&&run("limM(cat('c2'),'2025-01')")===0);
const T2=boot({mm:JSON.stringify(Object.assign(JSON.parse(T.store.mm||'{}'),{}))});
// category editor shows month label & value
go('2026-12-10');run("ui.tab=3;ui.edit=true;render();act('ce','c1')");const sh=els['#sheet'].innerHTML;ok('editor label month',/Лимит на декабрь 2026/i.test(sh));ok('editor value 300',/value="300"/.test(sh)||/>300</.test(sh));
for(const l of ['az','en']){run(`D.lang='${l}'`);let e=null;try{run("ui.tab=5;render();act('bl','c1');ui.tab=1;render();ui.tab=3;render()")}catch(x){e=x}ok('render '+l,!e)}
console.log(f?'FAILED '+f:'ALL PASS');
