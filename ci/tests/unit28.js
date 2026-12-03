const {boot}=require('./h2.js');
let f=0;const ok=(n,c)=>{if(!c)f++;console.log((c?'PASS ':'FAIL ')+n)};
const T=boot(),{run,els,set}=T;const today=run('today()');
run("ui.tab=0;render()");ok('no tpl row when empty',!/data-a="tpu"/.test(els['#app']?.innerHTML||run('document.querySelector("#app").innerHTML')));
const app=()=>run('document.querySelector("#app").innerHTML')||'';
const cid=run("D.cats.find(c=>c.k==='e'&&!c.p).id"),aid=run("D.accounts[0].id");
run(`newTxn();f.k='e';f.a='12';f.cat='${cid}';f.acc='${aid}';f.n='обед';f.d=today`);
delete els['#f-a'];delete els['#f-n'];T.set({'f-a':'12','f-n':'обед'});
run("act('tpl')");ok('template saved',run('D.tpl.length')===1&&run('D.tpl[0].a')===12&&run('D.tpl[0].n')==='обед');
run("act('tpl')");ok('duplicate blocked',run('D.tpl.length')===1);
run("closeSheet();ui.tab=0;render()");ok('chip rendered',/data-a="tpu"/.test(app()));
const n0=run('D.txns.length');run("act('tpu',D.tpl[0].id)");
ok('template adds txn today',run('D.txns.length')===n0+1&&run('D.txns[D.txns.length-1].d')===today&&run('D.txns[D.txns.length-1].a')===12&&run('D.txns[D.txns.length-1].n')==='обед');
run("act('undo')");ok('undo removes it',run('D.txns.length')===n0);
for(const l of ['az','en','ru']){run(`D.lang='${l}'`);let e=null;try{run("ui.tab=0;render();openSheet(tplSheet())")}catch(x){e=x}ok('render tpl '+l,!e)}
run("act('tpd',D.tpl[0].id)");ok('deleted',run('D.tpl.length')===0);
// transfer template
const a2=run("D.accounts[1].id");run(`newTxn();f.k='t';f.a='50';f.acc='${aid}';f.to='${a2}';f.d=today`);delete els['#f-a'];delete els['#f-n'];T.set({'f-a':'50','f-n':''});run("act('tpl')");
run("act('tpu',D.tpl[0].id)");ok('transfer template',run('D.txns[D.txns.length-1].k')==='t'&&run('D.txns[D.txns.length-1].to')===a2);
console.log(f?'FAILED '+f:'ALL PASS');
