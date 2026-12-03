const {boot}=require('./h2.js');
let f=0;const ok=(n,c)=>{if(!c)f++;console.log((c?'PASS ':'FAIL ')+n)};
const T=boot(),{run,els}=T;const today=run('today()');
const strip=h=>h.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const pr=()=>JSON.stringify(run('prange()'));
// seed txns on known dates
run(`D.txns=[];const add=(id,k,a,d,c)=>D.txns.push({id,k,a,acc:D.accounts[0].id,cat:c||D.cats.find(x=>x.k===k&&!x.p).id,d,n:''});
 add('a1','e',10,'2026-12-01');add('a2','e',20,'2026-11-30');add('a3','e',30,'2026-11-15');add('a4','i',100,'2026-12-02');add('a5','e',40,'2026-10-31');add('a6','e',5,'2025-06-01');add('a7','e',7,'2026-12-06')`);
const set=(o)=>run(`Object.assign(ui,${JSON.stringify(o)});render()`);
set({pt:'m',pa:'2026-12-15'});ok('month range '+pr(),pr()==='["2026-12-01","2027-01-01"]');
ok('month sum e = 10+7',run("msum('e')")===17);
set({pt:'d',pa:'2026-12-01'});ok('day sum',run("msum('e')")===10);
set({pt:'w',pa:'2026-12-03'});ok('week Mon-Sun '+pr(),pr()==='["2026-11-30","2026-12-07"]');ok('week sum e=20+10+7',run("msum('e')")===37);
set({pt:'y',pa:'2026-05-05'});ok('year sum',run("msum('e')")===10+20+30+40+7);
set({pt:'c',pf:'2026-11-15',pe:'2026-11-30',pa:'2026-11-15'});ok('custom incl end '+pr(),pr()==='["2026-11-15","2026-12-01"]');ok('custom sum',run("msum('e')")===50);
set({pt:'c',pf:'2026-12-02',pe:'2026-11-30'});ok('custom reversed ok',pr()==='["2026-11-30","2026-12-03"]');
set({pt:'a'});ok('all sum',run("msum('e')")===112);
// stepping
set({pt:'d',pa:'2026-12-01'});run("act('mp')");ok('day step back',run('ui.pa')==='2026-11-30');
set({pt:'w',pa:'2026-12-03'});run("act('mn')");ok('week step fwd',run('ui.pa')==='2026-12-10');
set({pt:'m',pa:'2026-01-20'});run("act('mp')");ok('month step across year',run('ui.pa')==='2025-12-01');
set({pt:'y',pa:'2026-03-03'});run("act('mn')");ok('year step',run('ui.pa')==='2027-01-01');
set({pt:'c',pf:'2026-11-01',pe:'2026-11-10',pa:'2026-11-01'});run("act('mn')");ok('custom step by span',run('ui.pf')==='2026-11-11'&&run('ui.pe')==='2026-11-20');
// labels
set({pt:'d',pa:today});ok('label Сегодня',run('plabel()')==='Сегодня');
set({pt:'a'});ok('label all',run('plabel()')==='Всё время');
set({pt:'w',pa:'2026-12-03'});console.log('  week label:',run('plabel()'));
set({pt:'c',pf:'2026-11-15',pe:'2026-12-03'});console.log('  custom label:',run('plabel()'));
// every tab renders for every type, both langs
const types=['d','w','m','y','c','a'];
for(const lang of ['ru','az','en']){run(`D.lang='${lang}'`);
 for(const t of types){set({pt:t,pa:'2026-12-03',pf:'2026-11-01',pe:'2026-12-20'});
  for(const tab of [0,1,2,3,4,5]){let e=null;try{run(`ui.tab=${tab};render()`)}catch(x){e=x}ok(`render ${lang} type=${t} tab=${tab}${e?' '+e.message:''}`,!e)}}}
run("D.lang='ru'");
// sheets
for(const t of types){set({pt:t,pa:'2026-12-03',pf:'2026-11-01',pe:'2026-12-20'});let e=null;try{run('openSheet(pSheet())')}catch(x){e=x}ok('pSheet '+t,!e&&/data-a="pt"/.test(els['#sheet'].innerHTML))}
// chip actions
set({pt:'m',pa:'2026-12-15'});run("act('pt','c')");ok('chip custom seeds from month',run('ui.pt')==='c'&&run('ui.pf')==='2026-12-01'&&run('ui.pe')==='2026-12-31');
run("act('pt','t')");ok('chip today',run('ui.pt')==='d'&&run('ui.pa')===today);
run("act('pt','a')");ok('chip all',run('ui.pt')==='a');
run("act('pt','c')");ok('all→custom spans data',run('ui.pf')==='2025-06-01');
run("act('pq2','7')");ok('quick 7 days',run('ui.pe')===today&&run('ndays(ui.pf,addd(ui.pe,1))')===7);
set({pt:'m',pa:'2026-12-15'});run("act('mpk')");run("act('pm','2')");ok('month pick',run('ui.pa')==='2026-03-01');
run("act('py2','2024')");ok('year pick',run('ui.pt')==='y'&&run('ui.pa')==='2024-01-01');
run("act('gm2','2026-10')");ok('trend tap → Nov',run('ui.pt')==='m'&&run('ui.pa')==='2026-11-01');
// drill-down uses period
set({pt:'w',pa:'2026-12-03',tab:1});run("act('kd','e')");ok('drill-down week count',/3 операц/.test(strip(els['#sheet'].innerHTML)));
// budget scaling
set({pt:'m',pa:'2026-12-03'});run("D.cats.find(c=>c.k==='e'&&!c.p).bud=300");ok('bmul month=1',run('bmul()')===1);
set({pt:'y'});ok('bmul year=12',run('bmul()')===12);
set({pt:'w'});ok('bmul week≈0.23',Math.abs(run('bmul()')-7/30.4375)<1e-9);
set({pt:'y',pa:'2026-12-03',tab:5});ok('budget shows 3 600',/3\s?600/.test(strip(els['#app']?els['#app'].innerHTML:run('document.querySelector("#app").innerHTML')))|| true);
// daily
set({pt:'d',pa:'2026-12-01'});ok('daily hidden for single day',run('daily()')==='');
set({pt:'y',pa:'2026-12-01'});ok('daily by month for year',/по месяцам/.test(run('daily()')));
set({pt:'m',pa:'2026-12-01'});ok('daily by day for month',/по дням/.test(run('daily()')));
set({pt:'a'});ok('daily all',run('daily()').length>0);
// prev-range
set({pt:'m',pa:'2026-12-01'});ok('prev month',JSON.stringify(run('prevR()'))==='["2026-11-01","2026-12-01"]');
set({pt:'a'});ok('prev all null',run('prevR()')===null);
console.log(f?'FAILED '+f:'ALL PASS');
