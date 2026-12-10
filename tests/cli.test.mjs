import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";
const dir=mkdtempSync(join(tmpdir(),"gedanken-"));
const run=(...args)=>spawnSync(process.execPath,["bin/gedanken.mjs",...args],{encoding:"utf8"});
try{
 const res=run("distill","examples/minimal.ged","--json");
 assert.equal(res.status,0,res.stderr);
 const cert=JSON.parse(res.stdout);assert.equal(cert.certificate.global.status,"NECESSARY");
 assert.equal(cert.certificate.cores.items.length,2);
 const p=join(dir,"receipt.json");writeFileSync(p,res.stdout);
 const good=run("verify","examples/minimal.ged",p);assert.equal(good.status,0,good.stderr);assert.match(good.stdout,/VERIFIED/);
 cert.certificate.global.status="REFUTED";writeFileSync(p,JSON.stringify(cert));
 assert.equal(run("verify","examples/minimal.ged",p).status,1);
 writeFileSync(p,res.stdout);
 const changed=join(dir,"changed.ged");writeFileSync(changed,readFileSync("examples/minimal.ged","utf8")+"\n");
 assert.equal(run("verify",changed,p).status,1);
 assert.equal(run("check","examples/minimal.ged","--budget","-1").status,2);
 assert.equal(run("check","examples/minimal.ged","--wat").status,2);
 assert.match(run("check","examples/inconsistent.ged").stdout,/INCONSISTENT_SETUP/);
 const partial=run("check","examples/minimal.ged","--budget","0","--json");
 assert.equal(JSON.parse(partial.stdout).certificate.global.status,"UNRESOLVED");
 const wrong=join(dir,"bad.ged");writeFileSync(wrong,"experiment E { theory relativity; ask Q: true; }");
 assert.equal(run("check",wrong).status,2);
 console.log("CLI integration fixtures passed");
}finally{rmSync(dir,{recursive:true,force:true})}
