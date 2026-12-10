# Bootstrap validation

evidence/bootstrap-v8.json records the actual execution of the kernel factory and kernel test function in a V8 isolate before commit. The committed kernel/test sources are generated from those exact function bodies. Counts are finite regression/calibration checks, not universal proof. The test checks all 256 Boolean target functions over three variables and eight observer masks, with an independent explicit truth-table oracle and independent unordered-pair score oracle; the certificate reference evaluator is a postfix stack with truth tables.

The Node CLI, filesystem/hash integration and packaging are covered by tests/cli.test.mjs, which must be run in a checkout. The GitHub connector environment does not provide a local checkout of this repository; network DNS is unavailable in the separate local container. Do not claim end-to-end Node CLI or hosted CI completion from the V8 receipt. Run npm test; compare bootstrap counts for the kernel. Verify the committed source and evidence on the exact head.

No formal verification, independent referee, arbitrary model solver, physical validation or general language completeness is claimed. Further gates: independent verifier in a second implementation, source/schema mutation and malformed input review, fuzzing, and domain-specific mathematical certificates.

A separate connector readback replay executed the exact committed kernel and test function text at ea71749a6eb2db941444e7a7bd4608c8dacb32df; all 10,284 assertions reproduced. The GENIE fixture's flip convention was corrected and the corrected text was checked against the kernel: uncalibrated CONTINGENT, calibrated NECESSARY. See evidence/readback-v8.json. This remains a V8 kernel run, not a Node CLI or CI run.
