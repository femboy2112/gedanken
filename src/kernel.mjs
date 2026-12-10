function kernelFactory(){
"use strict";
const LIMITS=Object.freeze({source:65536,tokens:8192,variables:12,premises:12,observers:32,ports:64,depth:64,worlds:4096,cores:4096});
class Fault extends Error{constructor(kind,message,offset=null){super(message);this.name="GedankenFault";this.kind=kind;this.offset=offset}}
const fail=(kind,msg,offset=null)=>{throw new Fault(kind,msg,offset)};
const reserved=new Set(["experiment","theory","finite_bool_v1","world","Bool","observer","assume","view","record","probe","ask","true","false","constructor","prototype","__proto__"]);
function lex(src){
 if(typeof src!=="string"||src.length>LIMITS.source)fail("BUDGET","source limit exceeded");
 let tokens=[],i=0;
 while(i<src.length){
  if(/\s/.test(src[i])){i++;continue}
  if(src.startsWith("//",i)){while(i<src.length&&src[i]!=="\n")i++;continue}
  const start=i,m=/^[A-Za-z][A-Za-z0-9_]*/.exec(src.slice(i));
  if(m){tokens.push({v:m[0],at:i});i+=m[0].length}
  else{const two=src.slice(i,i+2);if(["&&","||","==","=>"].includes(two)){tokens.push({v:two,at:i});i+=2}
  else if("{}():;.=!".includes(src[i])){tokens.push({v:src[i],at:i});i++}
  else fail("SYNTAX",`unexpected character ${JSON.stringify(src[i])}`,start)}
  if(tokens.length>LIMITS.tokens)fail("BUDGET","token limit exceeded",start)
 }
 tokens.push({v:null,at:src.length});return tokens;
}
function parse(src){
 const ts=lex(src);let k=0;
 const peek=()=>ts[k].v;
 function eat(v){if(peek()!==v)fail("SYNTAX",`expected ${v}, got ${peek()??"end of input"}`,ts[k].at);return ts[k++]}
 function name(){const t=ts[k];if(typeof t.v!=="string"||!/^[A-Za-z][A-Za-z0-9_]*$/.test(t.v)||reserved.has(t.v))fail("SYNTAX","expected non-reserved identifier",t.at);k++;return t.v}
 function ref(){const o=name();eat(".");return {observer:o,name:name()}}
 const prec={"=>":1,"||":2,"&&":3,"==":4};
 function expression(min=1,d=0){
  if(d>LIMITS.depth)fail("BUDGET","expression nesting limit",ts[k].at);
  let e;
  if(peek()==="!"){eat("!");e=["not",expression(5,d+1)]}
  else if(peek()==="("){eat("(");e=expression(1,d+1);eat(")")}
  else if(peek()==="true"||peek()==="false"){e=["bool",eat(peek()).v==="true"]}
  else e=["var",name()];
  while(Object.hasOwn(prec,peek())&&prec[peek()]>=min){
   const op=peek(),p=prec[op];eat(op);const rhs=expression(op==="=>"?p:p+1,d+1);e=[op,e,rhs]
  }
  return e;
 }
 eat("experiment");const id=name();eat("{");eat("theory");
 if(peek()!=="finite_bool_v1")fail("UNSUPPORTED_MODULE",`unsupported theory ${peek()??"end of input"}`,ts[k].at);
 eat("finite_bool_v1");eat(";");
 const s={id,theory:"finite_bool_v1",variables:[],premises:[],observers:[],views:[],records:[],probes:[],question:null};
 while(peek()!=="}"){
  const op=peek();
  if(op==="world"){eat(op);const n=name();eat(":");eat("Bool");s.variables.push(n)}
  else if(op==="observer"){eat(op);s.observers.push(name())}
  else if(op==="assume"||op==="ask"){eat(op);const n=name();eat(":");const expr=expression();if(op==="assume")s.premises.push({name:n,expr});else{if(s.question)fail("TYPE","exactly one ask supported");s.question={name:n,expr}}}
  else if(op==="view"||op==="probe"){eat(op);const p=ref();eat(":");const expr=expression();s[op==="view"?"views":"probes"].push({...p,expr})}
  else if(op==="record"){eat(op);const p=ref();eat("=");if(peek()!=="true"&&peek()!=="false")fail("TYPE","record must be Bool literal",ts[k].at);s.records.push({...p,value:eat(peek()).v==="true",status:"hypothetical"})}
  else fail("SYNTAX",`unexpected declaration ${op??"end of input"}`,ts[k].at);
  eat(";");
 }
 eat("}");eat(null);
 validate(s);return s;
}
const key=x=>`${x.observer}.${x.name}`;
function unique(xs,label){if(new Set(xs).size!==xs.length)fail("TYPE",`duplicate ${label}`)}
function validate(s){
 if(s.variables.length>LIMITS.variables||s.premises.length>LIMITS.premises||s.observers.length>LIMITS.observers||s.views.length+s.probes.length+s.records.length>LIMITS.ports)fail("BUDGET","declaration limit exceeded");
 unique(s.variables,"world variable");unique(s.premises.map(x=>x.name),"premise");unique(s.observers,"observer");
 unique([...s.views,...s.probes].map(key),"observer port");unique(s.records.map(key),"record");
 if(!s.question)fail("TYPE","missing ask");
 const vs=new Set(s.variables),os=new Set(s.observers),ports=new Set(s.views.map(key));
 for(const p of [...s.views,...s.probes,...s.records])if(!os.has(p.observer))fail("TYPE",`unknown observer ${p.observer}`);
 for(const r of s.records)if(!ports.has(key(r)))fail("TYPE",`record lacks declared view ${key(r)}`);
 function expr(t,d=0){
  if(d>LIMITS.depth)fail("BUDGET","expression depth limit");
  if(t[0]==="var"){if(!vs.has(t[1]))fail("TYPE",`unknown world variable ${t[1]}`);return}
  if(t[0]==="bool")return;
  expr(t[1],d+1);if(t.length===3)expr(t[2],d+1);
 }
 for(const x of [...s.premises,...s.views,...s.probes,s.question])expr(x.expr);
}
function evalExpr(t,w){
 const [op,a,b]=t;
 switch(op){case"bool":return a;case"var":return w[a];case"not":return !evalExpr(a,w);
 case"&&":return evalExpr(a,w)&&evalExpr(b,w);case"||":return evalExpr(a,w)||evalExpr(b,w);
 case"==":return evalExpr(a,w)===evalExpr(b,w);case"=>":return !evalExpr(a,w)||evalExpr(b,w);
 default:fail("INTERNAL","unknown expression");}
}
// Separate reference evaluator: postfix stack, both branches evaluated, literal truth tables.
function refEval(t,w){
 const ops=[];function visit(x){if(x[0]==="var"||x[0]==="bool"){ops.push(x);return}visit(x[1]);if(x.length===3)visit(x[2]);ops.push([x[0]])}visit(t);
 const stack=[],tables={"&&":[0,0,0,1],"||":[0,1,1,1],"==":[1,0,0,1],"=>":[1,1,0,1]};
 for(const [op,a] of ops){if(op==="var")stack.push(Number(w[a]));else if(op==="bool")stack.push(Number(a));else if(op==="not")stack.push(1-stack.pop());else{const r=stack.pop(),l=stack.pop();stack.push(tables[op][2*l+r])}}
 if(stack.length!==1)fail("INTERNAL","reference stack");return stack[0]===1;
}
function bounded(n,max,label){if(!Number.isSafeInteger(n)||n<0||n>max)fail("BUDGET",`${label} must be integer 0..${max}`);return n}
function canonical(x){
 if(x===null||typeof x==="boolean"||typeof x==="number"||typeof x==="string")return JSON.stringify(x);
 if(Array.isArray(x))return "["+x.map(canonical).join(",")+"]";
 if(typeof x==="object")return "{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
 fail("TYPE","non-JSON certificate value");
}
function verdict(rows,complete,emptyLabel){
 const yes=rows.find(x=>x.target),no=rows.find(x=>!x.target);
 const status=yes&&no?"CONTINGENT":!complete?"UNRESOLVED":!rows.length?emptyLabel:yes?"NECESSARY":"REFUTED";
 return {status,complete,candidates:rows.length,positive:yes?.world??null,negative:no?.world??null,
  possible:yes?"WITNESSED":complete?"EXCLUDED":"UNKNOWN",negationPossible:no?"WITNESSED":complete?"EXCLUDED":"UNKNOWN"};
}
function cores(s,rows,global,complete,budget){
 if(budget===0)return {status:"NOT_REQUESTED",examined:0,items:[]};
 if(!complete)return {status:"UNRESOLVED_WORLD_BUDGET",examined:0,items:[]};
 if(global.status!=="NECESSARY")return {status:"NOT_APPLICABLE",examined:0,items:[]};
 const bad=rows.filter(r=>!r.target),total=2**s.premises.length,examined=Math.min(budget,total),items=[];
 function counter(mask){return bad.find(r=>(r.mask&mask)===mask)}
 for(let mask=0;mask<examined;mask++){
  if(counter(mask))continue;
  const indices=s.premises.map((_,i)=>i).filter(i=>mask&(1<<i));
  const deletions=indices.map(i=>({removed:s.premises[i].name,witness:counter(mask&~(1<<i))?.world??null}));
  if(deletions.every(d=>d.witness!==null))items.push({premises:indices.map(i=>s.premises[i].name),deletions});
 }
 return {status:examined===total?"COMPLETE":"PARTIAL",examined,total,items};
}
function analyze(source,options={},reference=false){
 const s=parse(source);
 const budget=bounded(options.budget??LIMITS.worlds,LIMITS.worlds,"world budget");
 const coreBudget=bounded(options.coreBudget??0,LIMITS.cores,"core budget");
 const total=2**s.variables.length,examined=Math.min(total,budget),complete=examined===total;
 const evaluate=reference?refEval:evalExpr,all=[];
 for(let i=0;i<examined;i++){
  const w=Object.fromEntries(s.variables.map((n,j)=>[n,reference?Math.floor(i/2**j)%2===1:((i>>j)&1)===1]));
  let mask=0;for(let j=0;j<s.premises.length;j++)if(evaluate(s.premises[j].expr,w))mask|=1<<j;
  all.push({world:w,mask,target:evaluate(s.question.expr,w)});
 }
 const worlds=all.filter(x=>x.mask===(1<<s.premises.length)-1),global=verdict(worlds,complete,"INCONSISTENT_SETUP");
 const views=new Map(s.views.map(v=>[key(v),v]));
 const observers=s.observers.map(id=>{
  const records=s.records.filter(r=>r.observer===id);
  const rows=worlds.filter(r=>records.every(o=>evaluate(views.get(key(o)).expr,r.world)===o.value));
  const local=verdict(rows,complete,global.status==="INCONSISTENT_SETUP"?"INCONSISTENT_SETUP":"OUT_OF_MODEL");
  const yes=rows.filter(r=>r.target).length,no=rows.length-yes,disagreeingPairs=yes*no;
  const probes=s.probes.filter(p=>p.observer===id).map(p=>{
   let y0=0,y1=0,n0=0,n1=0;
   for(const r of rows){let bit=evaluate(p.expr,r.world);if(r.target){if(bit)y1++;else y0++}else{if(bit)n1++;else n0++}}
   return {name:p.name,splitPairs:y0*n1+y1*n0,outcomes:{false:y0+n0,true:y1+n1},scope:complete?"EXACT_CATALOGUE":"EXAMINED_PREFIX"};
  });
  let probeStatus=!complete?"UNRESOLVED_WORLD_BUDGET":!rows.length?"NO_REACHABLE_RECORD":!disagreeingPairs?"TARGET_IDENTIFIED":probes.some(p=>p.splitPairs>0)?"SEPARATOR_IN_DECLARED_BANK":probes.length?"NO_SPLIT_IN_DECLARED_BANK":"NO_DECLARED_PROBE";
  return {observer:id,records,local,disagreeingPairs,probeStatus,probes};
 });
 return {schema:"gedanken-certificate-v1",scenario:s,options:{budget,coreBudget},coverage:{examined,total,complete},
  question:s.question.name,global,observers,cores:cores(s,all,global,complete,coreBudget),
  authority:"FINITE_DECLARED_MODEL_ONLY"};
}
function verify(source,certificate){
 try{
  if(!certificate||certificate.schema!=="gedanken-certificate-v1"||!certificate.options)return {valid:false,reason:"schema"};
  const expected=analyze(source,certificate.options,true);
  return canonical(expected)===canonical(certificate)?{valid:true,scope:"finite_bool_v1; replayed with reference evaluator"}:{valid:false,reason:"certificate differs from reference replay"};
 }catch(e){return {valid:false,reason:e instanceof Fault?`${e.kind}: ${e.message}`:"malformed certificate"}}
}
return {LIMITS,Fault,parse,analyze,verify,canonical};
}
export const kernel = kernelFactory();
