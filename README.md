# Gedanken

A typed language for thought experiments.

**Imagine freely. Construct lawfully. Observe causally. Infer rigorously. Distill invariantly.**

Research bootstrap v0.1.0. The purpose is to formalize hypothetical situations, not to pretend every possible world is physically real. Start with a small finite Boolean language, a deterministic solver and checkable certificates. No universal theorem prover, simulation platform, AI agent, or domain-specific compiler is embedded.

Origin: [Principia Cogitationis](https://github.com/femboy2112/SUCC/pull/847), with the source-preserving diagrammatic semantics of [Principia Diagrammatica](https://github.com/femboy2112/SUCC/pull/843).

## Quick start (Node.js 20+)

From a checkout, no runtime packages or network required:

    npm test
    node bin/gedanken.mjs distill examples/minimal.ged
    node bin/gedanken.mjs check examples/genie.ged
    node bin/gedanken.mjs distill examples/minimal.ged --json > /tmp/gedanken.json
    node bin/gedanken.mjs verify examples/minimal.ged /tmp/gedanken.json

The CLI's JSON output is a scoped certificate, not a real-world observation. Unsupported theories, malformed expressions and budget exhaustion remain distinct. See docs/LANGUAGE.md, docs/SEMANTICS.md and docs/ROADMAP.md.

No license has been selected by the maintainer. No private dependency or runtime integration is assumed.

For a calibration of probe design, see [Experiment design](docs/EXPERIMENT_DESIGN.md) and run `node bin/gedanken.mjs check examples/probe_design.ged`.
