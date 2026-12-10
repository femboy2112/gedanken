#!/usr/bin/env node
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {TextDecoder} from "node:util";
import {kernel} from "../src/kernel.mjs";
const usage="Usage: gedanken (check|distill) FILE [--budget N] [--core-budget N] [--json]\n       gedanken verify FILE CERTIFICATE.json\n";
const read=(path,max)=>{
 const data=readFileSync(path);
 if(data.length>max)throw new Error("input byte limit exceeded");
 return {bytes:data,text:new TextDecoder("utf-8",{fatal:true}).decode(data)};
};
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
function number(s){if(!/^(0|[1-9][0-9]*)$/.test(s??""))throw new Error("budget must be a nonnegative integer");return Number(s)}
function summary(cert){
 const c=cert.coverage,g=cert.global;
 console.log(cert.scenario.id+" / "+cert.question+": "+g.status);
 console.log("Model scope: finite_bool_v1; "+c.examined+"/"+c.total+" assignments examined; "+g.candidates+" admitted in examined scope.");
 if(g.positive!==null)console.log("Positive witness: "+JSON.stringify(g.positive));
 if(g.negative!==null)console.log("Negative witness: "+JSON.stringify(g.negative));
 for(const o of cert.observers){
  console.log(o.observer+": "+o.local.status+" ("+o.local.candidates+" candidates; "+o.probeStatus+")");
  for(const p of o.probes)console.log("  probe "+p.name+": "+p.splitPairs+" split pairs ("+p.scope+")");
 }
 if(cert.cores.status!=="NOT_REQUESTED"){
  console.log("Assumption cores: "+cert.cores.status);
  for(const c of cert.cores.items)console.log("  {"+c.premises.join(", ")+"}");
 }
 console.log("Authority: model-relative, hypothetical records only. Use --json for full certificate.");
}
try{
 const [cmd,file,...rest]=process.argv.slice(2);
 if(cmd==="--help"||cmd==="help"||cmd===undefined){console.log(usage);process.exitCode=cmd===undefined?2:0}
 else if(cmd==="verify"){
  if(!file||rest.length!==1)throw new Error(usage);
  const source=read(file,262144),obj=JSON.parse(read(rest[0],4000000).text);
  if(!obj||obj.format!=="gedanken-file-certificate-v1"||obj.source_sha256!==digest(source.bytes)){console.error("INVALID: source binding or format");process.exitCode=1}
  else{const v=kernel.verify(source.text,obj.certificate);console.log(v.valid?"VERIFIED: "+v.scope:"INVALID: "+v.reason);if(!v.valid)process.exitCode=1}
 }else if(cmd==="check"||cmd==="distill"){
  if(!file)throw new Error(usage);
  let opts={coreBudget:cmd==="distill"?kernel.LIMITS.cores:0},json=false;
  const seen=new Set();
  for(let i=0;i<rest.length;i++){
   const arg=rest[i];if(seen.has(arg))throw new Error("duplicate option "+arg);seen.add(arg);
   if(arg==="--json")json=true;else if(arg==="--budget")opts.budget=number(rest[++i]);else if(arg==="--core-budget")opts.coreBudget=number(rest[++i]);else throw new Error("unknown option "+arg)
  }
  const source=read(file,262144),cert=kernel.analyze(source.text,opts);
  if(json)console.log(JSON.stringify({format:"gedanken-file-certificate-v1",source_sha256:digest(source.bytes),certificate:cert},null,2));else summary(cert);
 }else throw new Error(usage);
}catch(e){console.error((e.kind??"ERROR")+": "+e.message+(e.offset===null||e.offset===undefined?"":" (offset "+e.offset+")"));process.exitCode=2}
