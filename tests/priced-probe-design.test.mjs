import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { designProbes, verifyProbeDesign } from '../src/probe-design.mjs';

const fixture = name => readFileSync(new URL(`../examples/${name}.ged`, import.meta.url), 'utf8');

const source = fixture('probe_design');
const options = {
  observer: 'Initial',
  prices: [['balance', 1], ['reveal', 2], ['reference', 2]],
  budget: 2
};
const result = designProbes(source, options);
assert.equal(result.candidates, 8);
assert.deepEqual(result.probes.map(p => p.splitPairs), [8, 8, 8]);
assert.equal(result.pairFirst.first, 'balance');
assert.equal(result.pairFirst.terminalMass, 0);
assert.deepEqual(result.optimal, {
  first: 'reveal', afterFalse: null, afterTrue: null, terminalMass: 2, totalCost: 16, maxPathCost: 2
});
assert(verifyProbeDesign(source, result));
assert(!verifyProbeDesign(source + '\n', result));

const priced = fixture('priced_probe_design');
const parameters = {
  observer: 'Planner',
  prices: [['upperBranchAlarm', 2], ['branchChoice', 1], ['lowerBranchAlarm', 2]],
  budget: 3
};
const adaptive = designProbes(priced, parameters);
assert.deepEqual(adaptive.optimal, {
  first: 'branchChoice', afterFalse: 'lowerBranchAlarm', afterTrue: 'upperBranchAlarm',
  terminalMass: 4, totalCost: 12, maxPathCost: 3
});
assert.equal(adaptive.probes[1].plan.terminalMass, 2);
assert.deepEqual(adaptive.options.prices.map(p => p[0]), ['branchChoice', 'lowerBranchAlarm', 'upperBranchAlarm']);
assert(verifyProbeDesign(priced, adaptive));
for (const mutate of [
  a => { a.optimal.afterTrue = 'lowerBranchAlarm'; },
  a => { a.optimal.maxPathCost--; },
  a => { a.pairFirst.terminalMass--; },
  a => { a.options.prices[0][1]++; },
  a => { a.probes[1].splitPairs++; }
]) {
  const a = structuredClone(adaptive);
  mutate(a);
  assert(!verifyProbeDesign(priced, a));
}
const incomplete = designProbes(priced, { ...parameters, worldBudget: 1 });
assert.equal(incomplete.status, 'UNRESOLVED_WORLD_BUDGET');
assert.equal(incomplete.optimal, null);
assert(verifyProbeDesign(priced, incomplete));

const exhausted = designProbes(priced, { ...parameters, budget: 0 });
assert.equal(exhausted.status, 'NO_AFFORDABLE_PROBE');
assert.equal(exhausted.optimal.first, null);
assert(verifyProbeDesign(priced, exhausted));
const probeFree = priced.replace(/^ *probe .*;$/gm, '');
const noCatalogueProbes = designProbes(probeFree, { observer: 'Planner', prices: [], budget: 3 });
assert.equal(noCatalogueProbes.status, 'NO_DECLARED_PROBE');
assert(verifyProbeDesign(probeFree, noCatalogueProbes));
const identified = designProbes(source, { observer: 'RevealedTrue', prices: [], budget: 0 });
assert.equal(identified.status, 'TARGET_IDENTIFIED');
assert.equal(identified.optimal.terminalMass, 2);
assert.equal(identified.optimal.totalCost, 0);
assert(verifyProbeDesign(source, identified));
assert.throws(() => designProbes(source, { ...options, prices: [['balance', 0], ...options.prices.slice(1)] }), TypeError);
assert.throws(() => designProbes(source, { ...options, prices: [['balance', 1], ...options.prices.slice(0, 2)] }), TypeError);
assert.throws(() => designProbes(source, { ...options, observer: 'Missing' }), TypeError);
assert.throws(() => designProbes(source, { ...options, budget: -1 }), RangeError);
assert.throws(() => designProbes(source, { ...options, worldBudget: Infinity }), RangeError);

const nullModel = `experiment NullModel {
  theory finite_bool_v1;
  world a: Bool;
  observer Sealed;
  observer Missing;
  assume Off: !a;
  view Missing.lamp: a;
  record Missing.lamp = true;
  probe Sealed.noChange: false;
  ask Goal: a;
}`;
const absent = designProbes(nullModel, { observer: 'Missing', prices: [], budget: 4 });
assert.equal(absent.status, 'OUT_OF_MODEL');
assert.equal(absent.candidates, 0);
assert.equal(absent.optimal, null);
assert(verifyProbeDesign(nullModel, absent));
const contradictory = nullModel.replace('assume Off: !a;', 'assume Off: !a; assume On: a;');
const impossible = designProbes(contradictory, { observer: 'Missing', prices: [], budget: 4 });
assert.equal(impossible.status, 'INCONSISTENT_SETUP');
assert(verifyProbeDesign(contradictory, impossible));
const otherFiber = designProbes(nullModel, { observer: 'Sealed', prices: [['noChange', 3]], budget: 4 });
assert.equal(otherFiber.optimal.terminalMass, 1);
assert.equal(otherFiber.optimal.first, null);
assert(verifyProbeDesign(nullModel, otherFiber));

const literals = ['a', 'b', 'c'];
function dnf(mask) {
  const clauses = [];
  for (let n = 0; n < 8; n++) {
    if (mask & (1 << n)) {
      clauses.push('(' + literals.map((v, j) => n & (1 << j) ? v : '!' + v).join(' && ') + ')');
    }
  }
  return clauses.join(' || ') || 'false';
}
for (let i = 0; i < 64; i++) {
  const model = `experiment Synthetic {
    theory finite_bool_v1;
    world a: Bool; world b: Bool; world c: Bool;
    observer Scope;
    probe Scope.first: ${dnf((i * 13 + 17) % 256)};
    probe Scope.second: ${dnf((i * 29 + 37) % 256)};
    probe Scope.third: ${dnf((i * 31 + 41) % 256)};
    ask Goal: ${dnf((i * 47 + 53) % 256)};
  }`;
  const prices = [['first', 1 + i % 3], ['second', 1 + i % 4], ['third', 1 + i % 5]];
  const chosen = designProbes(model, { observer: 'Scope', prices, budget: i % 8 });
  assert(verifyProbeDesign(model, chosen));
  assert(chosen.optimal.maxPathCost <= i % 8);
  assert(chosen.pairFirst.maxPathCost <= i % 8);
  assert(chosen.optimal.terminalMass >= chosen.pairFirst.terminalMass);
}
console.log('Priced probe design: 64 literal policy replays, adaptive, budget, fiber, and mutation controls passed.');
