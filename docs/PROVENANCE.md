# Origins and design discipline

The public theoretical source is SUCC [Principia Cogitationis #847](https://github.com/femboy2112/SUCC/pull/847), commit 0f0edcab63a5ae2124fba38ed313525efa28be96. Its finite model, observation-fiber and minimal-premise results define the initial target. [Diagrammatica #843](https://github.com/femboy2112/SUCC/pull/843) motivates a common semantic representation with separately typed readers. This project implements a fresh narrow language, not a copy of SUCC or its dependencies.

Design patterns adopted: semantics before lowering; small trusted verifier and separate candidate producers; explicit completeness/budget markers; immutable evidence and source marks; calibration and mutation testing; small offline end-to-end fixtures; separation of stable features from research proposals. These are architectural practices, not imports of other projects' implementation or features. Private project content, source snapshots and internal research data are not published here.

Future YEAN collaboration is intentionally only a proposed categorical export boundary. No private source copied; no integration or theorem claimed. Classical ingredients include finite Boolean model checking, possible-world semantics, factorization on observation fibers and minimal sufficient assumption sets. No priority claim.
