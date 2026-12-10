import {kernel} from '../src/kernel.mjs';
function runTests(K){
 const counts={};
 function ok(name,b){if(!b)throw Error("FAIL "+name);counts[name]=(counts[name]||0)+1}
 function fault(name,kind,f){try{f();ok(name,false)}catch(e){ok(name,e.kind===kind)}}
 function sc(body,id="Fixture"){return `experiment ${id} { theory finite_bool_v1; ${body} }`}
 const base=sc("world a: Bool; world b: Bool; world c: Bool; assume A: a; assume B: b; assume C: c; ask Goal: (a || b) && c;");
 let r=K.analyze(base,{coreBudget:4096});
 ok("necessary",r.global.status==="NECESSARY");ok("minimal_cores",JSON.stringify(r.cores.items.map(x=>x.premises))==='[["A","C"],["B","C"]]');
 ok("deletion_witnesses",r.cores.items.every(x=>x.deletions.every(d=>!(d.witness.a||d.witness.b)||!d.witness.c)));
 ok("verify_receipt",K.verify(base,r).valid);
 let mutated=JSON.parse(JSON.stringify(r));mutated.global.status="REFUTED";ok("reject_changed_verdict",!K.verify(base,mutated).valid);
 mutated=JSON.parse(JSON.stringify(r));mutated.cores.items.pop();ok("reject_omitted_core",!K.verify(base,mutated).valid);
 mutated=JSON.parse(JSON.stringify(r));mutated.coverage.total=1;ok("reject_forged_coverage",!K.verify(base,mutated).valid);
 ok("reject_changed_source_semantics",!K.verify(base.replace("ask Goal: (a || b) && c;","ask Goal: a;"),r).valid);
 ok("partial_cores",K.analyze(base,{coreBudget:2}).cores.status==="PARTIAL");
 ok("inconsistent",K.analyze(sc("world a: Bool; assume A: a; assume B: !a; ask Q: a;")).global.status==="INCONSISTENT_SETUP");
 ok("refuted",K.analyze(sc("world a: Bool; assume A: a; ask Q: !a;")).global.status==="REFUTED");
 ok("contingent",K.analyze(sc("world a: Bool; ask Q: a;")).global.status==="CONTINGENT");
 ok("no_vacuity",K.analyze(sc("world a: Bool; assume A: a && !a; ask Q: true;")).global.status==="INCONSISTENT_SETUP");
 ok("empty_core",K.analyze(sc("ask Q: true;"),{coreBudget:1}).cores.items[0].premises.length===0);
 ok("incomplete_not_necessary",K.analyze(sc("world a: Bool; ask Q: !a;"),{budget:1}).global.status==="UNRESOLVED");
 ok("incomplete_not_absence",K.analyze(sc("world a: Bool; assume A: a; ask Q: a;"),{budget:1}).global.status==="UNRESOLVED");
 ok("zero_budget",K.analyze(base,{budget:0,coreBudget:1}).cores.status==="UNRESOLVED_WORLD_BUDGET");
 ok("partial_contingency_witness",K.analyze(sc("world a: Bool; world b: Bool; ask Q: a;"),{budget:2}).global.status==="CONTINGENT");
 const observer=sc("world x: Bool; world d: Bool; observer Self; observer Other; view Self.signal: x == d; view Other.truth: x; record Self.signal = true; record Other.truth = true; probe Self.calibrate: d; ask Q: x;");
 r=K.analyze(observer);
 ok("observer_isolation",r.observers[0].local.status==="CONTINGENT"&&r.observers[1].local.status==="NECESSARY");
 ok("probe_split",r.observers[0].disagreeingPairs===1&&r.observers[0].probes[0].splitPairs===1);
 ok("record_is_hypothetical",r.observers[0].records[0].status==="hypothetical");
 ok("unrecorded_view_not_access",K.analyze(sc("world a: Bool; observer O; view O.x: a; ask Q: a;")).observers[0].local.status==="CONTINGENT");
 ok("out_of_model",K.analyze(sc("observer O; view O.x: false; record O.x = true; ask Q: true;")).observers[0].local.status==="OUT_OF_MODEL");
 ok("partial_record_not_out_of_model",K.analyze(sc("world a: Bool; observer O; view O.x: a; record O.x = true; ask Q: a;"),{budget:1}).observers[0].local.status==="UNRESOLVED");
 ok("global_record_separate",r.global.candidates===4&&r.observers[0].local.candidates===2);
 ok("no_probe_gap",K.analyze(sc("world a: Bool; observer O; probe O.same: true; ask Q: a;")).observers[0].probeStatus==="NO_SPLIT_IN_DECLARED_BANK");
 fault("unknown_var_even_dead_branch","TYPE",()=>K.analyze(sc("ask Q: true || missing;")));
 fault("unknown_observer","TYPE",()=>K.analyze(sc("view O.x: true; ask Q: true;")));
 fault("record_without_view","TYPE",()=>K.analyze(sc("observer O; record O.x = true; ask Q: true;")));
 fault("duplicate_var","TYPE",()=>K.analyze(sc("world a: Bool; world a: Bool; ask Q: true;")));
 fault("duplicate_port","TYPE",()=>K.analyze(sc("observer O; view O.x: true; probe O.x: false; ask Q: true;")));
 fault("duplicate_record","TYPE",()=>K.analyze(sc("observer O; view O.x: true; record O.x = true; record O.x = false; ask Q: true;")));
 fault("bad_type","SYNTAX",()=>K.analyze(sc("world a: Real; ask Q: true;")));
 fault("invalid_record_type","TYPE",()=>K.analyze(sc("observer O; view O.x: true; record O.x = missing; ask Q: true;")));
 fault("unknown_module","UNSUPPORTED_MODULE",()=>K.analyze("experiment E { theory relativity; ask Q: true; }"));
 fault("syntax","SYNTAX",()=>K.analyze(sc("ask Q: true")));
 fault("trailing","SYNTAX",()=>K.analyze(sc("ask Q: true;")+" garbage"));
 fault("missing_ask","TYPE",()=>K.analyze(sc("world a: Bool;")));
 fault("two_queries","TYPE",()=>K.analyze(sc("ask Q: true; ask R: false;")));
 fault("budget","BUDGET",()=>K.analyze(base,{budget:-1}));
 fault("depth","BUDGET",()=>K.analyze(sc("ask Q: "+"!".repeat(70)+"true;")));
 ok("right_assoc_implication",K.analyze(sc("ask Q: false => true => false;")).global.status==="NECESSARY");
 ok("precedence",K.analyze(sc("ask Q: true || false && false;")).global.status==="NECESSARY");
 ok("comment",K.analyze(sc("// comment\nask Q: true;")).global.status==="NECESSARY");
 // Every Boolean function on three bits expressed as DNF, each of eight observer masks.
 // Independent enumeration oracle computes expected candidate counts and target signs from integer table.
 const names=["a","b","c"];
 for(let table=0;table<256;table++){
  let terms=[];for(let w=0;w<8;w++)if((table>>w)&1)terms.push("("+names.map((n,j)=>(w>>j)&1?n:"!"+n).join(" && ")+")");
  const q=terms.join(" || ")||"false";
  for(let mask=0;mask<8;mask++){
   const recs=names.map((n,j)=>(mask>>j)&1?`view O.v${j}: ${n}; record O.v${j} = false;`:"").join(" ");
   let src=sc(`world a: Bool; world b: Bool; world c: Bool; observer O; ${recs} probe O.a0: a; probe O.b0: b; probe O.c0: c; ask Q: ${q};`);
   const cert=K.analyze(src),obs=cert.observers[0],xs=Array.from({length:8},(_,w)=>w).filter(w=>(w&mask)===0);
   let yes=xs.filter(w=>(table>>w)&1).length,no=xs.length-yes;
   ok("exhaustive_target_oracle",obs.local.candidates===xs.length&&obs.local.status===(yes&&no?"CONTINGENT":yes?"NECESSARY":"REFUTED")&&obs.disagreeingPairs===yes*no);
   for(let j=0;j<3;j++){let split=0;for(let u of xs)for(let v of xs)if(u<v&&((table>>u)&1)!==((table>>v)&1)&&((u>>j)&1)!==((v>>j)&1))split++;ok("probe_score_oracle",obs.probes[j].splitPairs===split)}
   ok("reference_replay",K.verify(src,cert).valid);
  }
 }
 return {scope:"Executed kernel and test function in V8; not an end-to-end Node CLI, package install or CI run.",counts,total:Object.values(counts).reduce((a,b)=>a+b,0)};
}
console.log(JSON.stringify(runTests(kernel),null,2));
