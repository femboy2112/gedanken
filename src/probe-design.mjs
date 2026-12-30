import { createHash } from 'node:crypto';
import { kernel } from './kernel.mjs';

const SCHEMA = 'gedanken-priced-probe-design-v1';
export const PROBE_DESIGN_LIMITS = Object.freeze({ probes: 12, price: 1024, budget: 2048 });

function contract(source, options) {
  const scenario = kernel.parse(source);
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('options required');
  const { observer, prices, budget, worldBudget = kernel.LIMITS.worlds } = options;
  if (!scenario.observers.includes(observer)) throw new TypeError('unknown observer');
  if (!Number.isSafeInteger(budget) || budget < 0 || budget > PROBE_DESIGN_LIMITS.budget ||
      !Number.isSafeInteger(worldBudget) || worldBudget < 0 || worldBudget > kernel.LIMITS.worlds) {
    throw new RangeError('invalid observation or enumeration budget');
  }
  const probes = scenario.probes.filter(p => p.observer === observer);
  if (probes.length > PROBE_DESIGN_LIMITS.probes) throw new RangeError('probe count limit exceeded');
  if (!Array.isArray(prices) || prices.length !== probes.length) throw new TypeError('one price per observer probe required');
  const paid = new Map();
  for (const entry of prices) {
    if (!Array.isArray(entry) || entry.length !== 2 || !probes.some(p => p.name === entry[0]) ||
        paid.has(entry[0]) || !Number.isSafeInteger(entry[1]) || entry[1] <= 0 ||
        entry[1] > PROBE_DESIGN_LIMITS.price) {
      throw new TypeError('invalid or duplicate probe price');
    }
    paid.set(entry[0], entry[1]);
  }
  return {
    scenario, probes, prices: probes.map(p => paid.get(p.name)), observer, budget, worldBudget,
    sourceSha256: createHash('sha256').update(source, 'utf8').digest('hex')
  };
}

function truth(t, w) {
  const [op, a, b] = t;
  switch (op) {
    case 'bool': return a;
    case 'var': return w[a];
    case 'not': return !truth(a, w);
    case '&&': return truth(a, w) && truth(b, w);
    case '||': return truth(a, w) || truth(b, w);
    case '==': return truth(a, w) === truth(b, w);
    case '=>': return !truth(a, w) || truth(b, w);
    default: throw new TypeError('unknown Boolean action');
  }
}

// Literal reference truth tables operate on postfix numerical values.
function referenceTruth(t, world) {
  const stack = [];
  const tables = { '&&': '0001', '||': '0111', '==': '1001', '=>': '1101' };
  function visit([op, a, b]) {
    if (op === 'bool' || op === 'var') {
      stack.push(Number(op === 'bool' ? a : world[a]));
    } else {
      visit(a);
      const left = stack.pop();
      if (op === 'not') stack.push(1 - left);
      else {
        visit(b);
        stack.push(Number(tables[op][2 * left + stack.pop()]));
      }
    }
  }
  visit(t);
  return stack[0] === 1;
}

function worlds(c, reference) {
  const model = c.scenario;
  const total = 2 ** model.variables.length;
  const examined = Math.min(c.worldBudget, total);
  const evaluate = reference ? referenceTruth : truth;
  const records = model.records.filter(r => r.observer === c.observer);
  const conditions = records.map(r => ({
    test: model.views.find(v => v.observer === c.observer && v.name === r.name).expr,
    value: r.value
  }));
  const rows = [];
  let admitted = 0;
  for (let i = 0; i < examined; i++) {
    const w = Object.fromEntries(model.variables.map((v, j) => [
      v, reference ? Math.floor(i / 2 ** j) % 2 === 1 : (i & (1 << j)) !== 0
    ]));
    if (!model.premises.every(p => evaluate(p.expr, w))) continue;
    admitted++;
    if (!conditions.every(r => evaluate(r.test, w) === r.value)) continue;
    rows.push({ target: evaluate(model.question.expr, w), reply: c.probes.map(p => evaluate(p.expr, w)) });
  }
  return { rows, admitted, coverage: { total, examined, complete: total === examined } };
}

function grouped(rows, probe) {
  const mass = [[0, 0], [0, 0]];
  for (const row of rows) mass[Number(row.reply[probe])][Number(row.target)]++;
  return mass;
}

function terminal(mass) {
  return mass.reduce((sum, [no, yes]) => sum + (no && yes ? 0 : no + yes), 0);
}

function constant(rows) {
  return rows.length && rows.every(r => r.target === rows[0].target) ? rows.length : 0;
}

const stop = rows => ({
  first: null, afterFalse: null, afterTrue: null, terminalMass: constant(rows), totalCost: 0, maxPathCost: 0
});
const better = (candidate, best) => candidate.terminalMass > best.terminalMass ||
  (candidate.terminalMass === best.terminalMass && candidate.totalCost < best.totalCost);

function firstPlan(c, rows, first) {
  const price = c.prices[first];
  const one = rows.filter(r => r.reply[first]);
  const zero = rows.filter(r => !r.reply[first]);
  function continuation(branch) {
    let best = { pick: null, identified: constant(branch), price: 0 };
    for (let p = 0; p < c.probes.length; p++) {
      if (p === first || price + c.prices[p] > c.budget || !branch.length) continue;
      const identified = terminal(grouped(branch, p));
      if (identified > best.identified || (identified === best.identified && c.prices[p] < best.price)) {
        best = { pick: c.probes[p].name, identified, price: c.prices[p] };
      }
    }
    return best;
  }
  const lo = continuation(zero), hi = continuation(one);
  return {
    first: c.probes[first].name, afterFalse: lo.pick, afterTrue: hi.pick,
    terminalMass: lo.identified + hi.identified,
    totalCost: price * rows.length + lo.price * zero.length + hi.price * one.length,
    maxPathCost: price + Math.max(lo.price, hi.price)
  };
}

// Exhaustively exercise every affordable two-branch policy against every
// literal world. This does not reuse the primary adaptive optimization.
function referenceFirst(c, rows, first) {
  const options = [-1];
  for (let p = 0; p < c.probes.length; p++) {
    if (p !== first && c.prices[first] + c.prices[p] <= c.budget) options.push(p);
  }
  let best = null;
  for (const lo of options) {
    for (const hi of options) {
      const leaves = new Map();
      let sum = 0, max = 0;
      for (const row of rows) {
        const next = row.reply[first] ? hi : lo;
        const path = `${Number(row.reply[first])}:${next < 0 ? '-' : Number(row.reply[next])}`;
        const cost = c.prices[first] + (next < 0 ? 0 : c.prices[next]);
        sum += cost;
        max = Math.max(max, cost);
        const leaf = leaves.get(path) ?? [];
        leaf.push(row.target);
        leaves.set(path, leaf);
      }
      let mass = 0;
      for (const leaf of leaves.values()) {
        if (leaf.every(x => x === leaf[0])) mass += leaf.length;
      }
      const pick = p => p < 0 ? null : c.probes[p].name;
      const plan = {
        first: c.probes[first].name, afterFalse: pick(lo), afterTrue: pick(hi),
        terminalMass: mass, totalCost: sum, maxPathCost: max
      };
      if (!best || mass > best.terminalMass || (mass === best.terminalMass && sum < best.totalCost)) best = plan;
    }
  }
  return best;
}

function design(source, options, reference) {
  const c = contract(source, options);
  const { rows, admitted, coverage } = worlds(c, reference);
  const report = {
    schema: SCHEMA, theory: c.scenario.theory, scenario: c.scenario.id,
    sourceSha256: c.sourceSha256, horizon: 2,
    options: { observer: c.observer, prices: c.probes.map((p, i) => [p.name, c.prices[i]]),
      budget: c.budget, worldBudget: c.worldBudget },
    coverage, scenariosAdmitted: admitted, candidates: rows.length, authority: 'FINITE_DECLARED_MODEL_ONLY',
    status: 'CONTINGENT', probes: [], optimal: null, pairFirst: null
  };
  if (!coverage.complete || !rows.length) {
    report.status = !coverage.complete ? 'UNRESOLVED_WORLD_BUDGET' :
      admitted ? 'OUT_OF_MODEL' : 'INCONSISTENT_SETUP';
    return report;
  }
  report.optimal = report.pairFirst = stop(rows);
  let highest = 0, pairPrice = Number.POSITIVE_INFINITY;
  for (let p = 0; p < c.probes.length; p++) {
    const price = c.prices[p], affordable = price <= c.budget;
    let split = 0, firstMass = 0;
    if (reference) {
      for (let i = 0; i < rows.length; i++) {
        if (rows.every(r => r.reply[p] !== rows[i].reply[p] || r.target === rows[i].target)) firstMass++;
        for (let j = i + 1; j < rows.length; j++) {
          if (rows[i].reply[p] !== rows[j].reply[p] && rows[i].target !== rows[j].target) split++;
        }
      }
    } else {
      const bins = grouped(rows, p);
      split = bins[0][0] * bins[1][1] + bins[0][1] * bins[1][0];
      firstMass = terminal(bins);
    }
    const plan = affordable && !constant(rows) ?
      (reference ? referenceFirst(c, rows, p) : firstPlan(c, rows, p)) : null;
    report.probes.push({ probe: c.probes[p].name, price, affordable, splitPairs: split, firstMass, plan });
    if (plan && better(plan, report.optimal)) report.optimal = plan;
    if (plan && split && (split > highest || (split === highest && price < pairPrice))) {
      highest = split;
      pairPrice = price;
      report.pairFirst = plan;
    }
  }
  if (constant(rows)) report.status = 'TARGET_IDENTIFIED';
  else if (!report.probes.length) report.status = 'NO_DECLARED_PROBE';
  else if (!report.probes.some(p => p.affordable)) report.status = 'NO_AFFORDABLE_PROBE';
  else if (!report.optimal.first) report.status = 'NO_TERMINAL_GAIN_IN_DECLARED_BANK';
  return report;
}

export function designProbes(source, options) {
  return design(source, options, false);
}

export function verifyProbeDesign(source, receipt) {
  try {
    return !!receipt && receipt.schema === SCHEMA &&
      kernel.canonical(design(source, receipt.options, true)) === kernel.canonical(receipt);
  } catch {
    return false;
  }
}
