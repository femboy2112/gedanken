# Designing hypothetical discriminating experiments

This document and the probe-design fixture are a narrow calibration of
the existing finite Boolean kernel, not a new solver or model of reality.

Let W be the complete declared candidate universe, Q a Boolean target,
and C a nonempty observer fiber. A probe p partitions C into C0 and C1.
The kernel's split count is the number of opposite-Q unordered pairs
separated by p. It is not the number of worlds in which the observation
identifies Q. For a uniform finite catalogue the one-probe terminal mass is

    sum over r in {0,1} of |Cr| if Cr is nonempty and Q is constant there.

This is a different objective (not a probability or universal ranking).
The fixture declares three independent bits a,b,c, asks for a, and
compares a==b, a&&b, and b. Each probe splits eight of sixteen
opposite-target pairs. Only a&&b identifies any worlds immediately
(two of eight); a==b and b identify none. The hypothetical calibration
of a==b by b identifies a on the indicated branch. Observer records
do not leak between fibers. This distinction is checked by an
independent small truth-table calculation, reference replay, a changed
source, a changed score, and incomplete coverage controls.

## Optional external finite-model adapters

A separate client may construct finite Boolean scenarios from its own
declared typed catalogue (e.g. a finite mathematical hypothesis bank).
It should explicitly define the world encoding, target, hypothetical
reports, source-calibration variables, completeness and provenance.
Compare independent truth-table counts and observer fibers, then
verify exact source-bound certificates. Do not equate finite agreement
with semantic equivalence of the client's whole theory; check the
translation separately. Do not include private client source/data in
this public repository. Neither project should require the other at
runtime, execute untrusted host code, or infer physical contact from
model-generated records.

## Optional priced two-step API

`src/probe-design.mjs` exposes `designProbes(source, options)` and
`verifyProbeDesign(source, receipt)` for `finite_bool_v1`. It consumes the
declared source and one observer's hypothetical evidence. The API needs
Node.js and has no runtime package dependencies. Existing source syntax
and the certificate CLI are unchanged.

```js
import { readFileSync } from 'node:fs';
import { designProbes, verifyProbeDesign } from './src/probe-design.mjs';

const source = readFileSync('examples/priced_probe_design.ged', 'utf8');
const receipt = designProbes(source, {
  observer: 'Planner',
  prices: [
    ['branchChoice', 1],
    ['lowerBranchAlarm', 2],
    ['upperBranchAlarm', 2]
  ],
  budget: 3
});
console.log(receipt.optimal, verifyProbeDesign(source, receipt));
```

Give each declared probe of the selected observer one positive integer
price. The maximum is 1,024 per probe, 2,048 budget, and twelve probes
per selected observer. Optional `worldBudget` sets an enumeration
limit between 0 and 4,096 instead of the default full kernel limit.
The exact planner can stop, buy one probe, or condition a second distinct
probe on the first Boolean report. Both attained branches must respect
the same budget. It maximizes identified worlds, then minimizes total
cost summed over those and all other live worlds. Remaining ties keep
declaration order. The report gives the worst attained path cost and
the exact total cost as separate integers.

`pairFirst` chooses the largest affordable opposite-target split, with
ties broken by lower initial price then declaration order. It uses the
same optimal continuation rule. In the existing calibration, prices
1, 2, 2 with budget 2 make pair-first buy the balancing probe and
identify 0/8 worlds. Buying the reveal probe identifies 2/8. In the
priced branch fixture, the optimal plan buys the branch choice and
selects a different confirmation per reply, identifying 4/4 worlds
at cost 3 each.

The receipt includes explicit coverage, observer identity, and exact
source-byte integrity binding. Incomplete coverage, inconsistent
setups, out-of-model records, unavailable budgets, and an empty probe
bank have separate statuses. The verifier reparses the source, uses
independent literal truth tables, and checks every affordable two-step
policy on the complete observer fiber. It shares the parser, pricing
contract, and receipt schema with the optimizer. Scope and authority
stay finite and hypothetical.

## Prospective research

1. Extend the bounded two-step design to richer outcome spaces and
   compare explicit resource objectives on fresh declared catalogues.
   Preserve the original pair-split and terminal-mass measures.
2. Add a versioned, optional finite-model interchange contract only
   after independent agreement and mutation tests. Keep source bytes,
   theory/version and observer/occurrence provenance explicit.
3. Generalize to finite enumerated sorts and typed functions under the
   existing roadmap, with honest bounds and a separate checker.
4. Distill minimal sufficient premise sets and compare competing model
   structures under explicit evidence; a minimal core is logical
   sufficiency, not physical causation.
5. Preserve the separation of hypothetical intervention, modeled
   observation, actual authenticated receipt, frame change and limit.
   Unknown models and exhausted budgets remain unresolved.

No learner, neural runtime, external integration, release, or general
theorem proving is delivered by this fixture. The bootstrap remains a
pure thought-experiment language.
