const vm=require('vm'),fs=require('fs');
const mk=()=>({style:{},className:'',innerHTML:'',textContent:'',value:'',dataset:{},focus(){},scrollIntoView(){}});
function boot(preset){
 const els={},vals={},root={dataset:{},style:{setProperty(){}},lang:'ru'},store=preset||{};
 const ctx={console,setTimeout,clearTimeout,Math,Date,JSON,String,parseFloat,Object,Function,isFinite,Set,Array,Map,RegExp,
  matchMedia:()=>({matches:false,addEventListener(){}}),localStorage:{getItem(k){return store[k]||null},setItem(k,v){store[k]=v}},
  document:{title:'',documentElement:root,querySelector(s){return els[s]||(els[s]=mk())},getElementById(i){if(('#'+i) in els)return els['#'+i];return i in vals?{value:vals[i]}:null},addEventListener(){}}};
 ctx.window=ctx;for(const k of ['top','self','parent','frames'])Object.defineProperty(ctx,k,{value:ctx,configurable:false,writable:false});
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(process.env.MM_JS||'/tmp/t.js','utf8'),ctx);
 return {run:s=>vm.runInContext(s,ctx),els,vals,store,root,set:o=>{for(const k in vals)delete vals[k];Object.assign(vals,o)}};
}
module.exports={boot};
