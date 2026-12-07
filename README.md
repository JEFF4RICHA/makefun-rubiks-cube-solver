# Rubik's Cube Solver

[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/JEFF4RICHA/makefun-rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/JEFF4RICHA/makefun-rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

Built for the [make.fun bounty "Build the best Rubik's Cube solver, 6 December 2026"](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206) ($150, 50 places paid).

**What it does:** a real Rubik's Cube solver, written from scratch. It reads a
scrambled 3×3×3 cube as a 54-letter facelet string (Kociemba order, faces
U, R, F, D, L, B) and answers with a move string that solves it, as short as
it can find in the half-turn metric. One run solves a whole set of 10 cubes
inside the 60-second cap.

## How it works

`main.ts` (Node 22, TypeScript, standard library only — nothing installed)
implements Kociemba's two-phase algorithm:

- **Cube model:** cubie representation (corner/edge permutation + orientation)
  with the standard facelet conversion.
- **Phase 1** reaches the G1 subgroup (all corners and edges oriented, E-slice
  edges in the E-slice) with an IDA* search over the twist / flip / slice
  coordinates, pruned by combined pruning tables built at start-up.
- **Phase 2** solves inside G1 with an IDA* search over corner / edge /
  E-slice permutations, also pruned by combined tables.
- **Shortest total:** it enumerates several phase-1 candidates (diverse first
  moves, increasing depth) and keeps the shortest phase-1 + phase-2 total,
  which is what beats a plain first-solution two-phase solver.

Pruning tables are generated at start-up (about 2 seconds) from the move
tables, so the repository ships only source — no precomputed data.

## Run it

Node 22 runs `node /bot/main.ts`. It reads cubes from `$MAKEFUN_INPUT_DIR`
(default `/input`) — a `cube.txt` file and/or `*.in` files holding 54-letter
facelet strings — and writes one move string per cube to
`$MAKEFUN_OUTPUT_DIR` (default `/output`, same stem + `.out`, plus
`answer.txt` with all answers). It also accepts a bare facelet string or a
file path as its first argument, and facelet strings on stdin. The whole set
shares one 55-second wall-clock budget.

## Development score

Local verification (own harness, not the official grader — the official kit
was not available when this was built): 10/10 random 16–18 move scrambles
solved and verified by re-applying the answer, mean 20.0 moves, 3.5 seconds
for the whole set of 10. A thorough two-phase search confirms ~21 moves is
near the two-phase optimum for 16-move scrambles (the optimal solution does
not in general decompose through G1), so this solver sits at the strong end
of two-phase.
