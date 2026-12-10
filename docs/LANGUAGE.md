# Gedanken language v0.1

The first executable module is finite_bool_v1. A file declares exactly one experiment and one Boolean question. All declarations end with semicolons except the enclosing braces. Identifiers are ASCII letters followed by letters, digits or underscores; reserved keywords and certain object-property names are rejected. Whitespace and // comments are ignored. Declaration order after theory is immaterial for name resolution.

    experiment NAME {
      theory finite_bool_v1;
      world x: Bool;
      assume Premise: x;
      observer Alice;
      view Alice.signal: x;
      record Alice.signal = true;
      probe Alice.other: !x;
      ask Goal: x;
    }

Grammar (recursive expression syntax):

    expr ::= identifier | true | false | (expr) | !expr
           | expr == expr | expr && expr | expr || expr | expr => expr

From tightest: !, ==, &&, ||, =>. Implication associates right; other binary operators left. All expressions are Bool. No eval, arbitrary host code, shell commands, external I/O or imported execution. Unknown names are rejected even in dead branches. Unsupported modules are rejected explicitly.

The world declarations define the complete finite Boolean candidate universe. Premises filter it. A view is a declared report function, not access to its value. A record selects a hypothetical value of an observer's view and narrows ONLY that observer's candidate set. A probe is a hypothetical available read-only report function; its score counts disagreeing target pairs split by that probe. No actual measurements or physical permissions are inferred. A named observer has the shared laws but not the hidden assignment or another observer's records.

Limits: 12 variables, 12 premises, 32 observers, 64 view/probe/record declarations combined, bounded source/token/expression depth. World and core budgets 0..4096. Core budget zero means not requested. Finite prefix enumeration may find witnesses but cannot certify absence. CLI exit 0 means a valid analysis was produced, NOT that the proposition is true; exit 1 for invalid certificate; exit 2 for malformed input/options/unsupported module.

Future syntax examples in the SUCC theory packet are not executable here.
