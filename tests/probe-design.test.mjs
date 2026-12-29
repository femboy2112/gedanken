import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { kernel } from '../src/kernel.mjs';

const source = readFileSync(new URL('../examples/probe_design.ged', import.meta.url), 'utf8');
const r = kernel.analyze(source);
assert.equal(r.global.status, 'CONTINGENT');
assert.equal(r.coverage.complete, true);
assert.equal(r.authority, 'FINITE_DECLARED_MODEL_ONLY');
const o = Object.fromEntries(r.observers.map(x => [x.observer, x]));
assert.equal(o.Initial.disagreeingPairs, 16);
assert.deepEqual(o.Initial.probes.map(p => p.splitPairs), [8, 8, 8]);
// Independent truth-table oracle, no use of certificate aggregation.
const rows = Array.from({length:8}, (_, i) => [Boolean(i & 1), Boolean(i & 2)]);
const predicates = [
  ([a,b]) => a === b,
  ([a,b]) => a && b,
  ([,b]) => b
];
function terminalMass(f) {
  return rows.filter(w => rows.every(v => f(v) !== f(w) || v[0] === w[0])).length;
}
assert.deepEqual(predicates.map(terminalMass), [0, 2, 0]);
for (const [name, status, candidates] of [
  ['BalancedTrue','CONTINGENT',4], ['BalancedFalse','CONTINGENT',4],
  ['RevealedTrue','NECESSARY',2], ['RevealedFalse','CONTINGENT',6],
  ['Calibrated','NECESSARY',2]
]) {
  assert.equal(o[name].local.status, status);
  assert.equal(o[name].local.candidates, candidates);
}
assert.equal(o.BalancedTrue.probes[0].splitPairs, 4);
assert.equal(kernel.verify(source, r).valid, true);
const corrupted = structuredClone(r);
corrupted.observers[0].probes[0].splitPairs++;
assert.equal(kernel.verify(source, corrupted).valid, false);
assert.equal(kernel.analyze(source, {budget:1}).global.status, 'UNRESOLVED');
assert.equal(kernel.verify(source.replace('ask Goal: a;', 'ask Goal: b;'), r).valid, false);
console.log('Probe design: equal pair scores, different terminal mass; source, calibration and partial coverage controls passed.');
