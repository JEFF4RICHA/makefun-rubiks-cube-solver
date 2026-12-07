// Rubik's Cube solver — Kociemba two-phase, written from scratch in this session.
// Input: 54-letter facelet string, Kociemba order (faces U,R,F,D,L,B).
// Output: a move string (space-separated, half-turn metric) that solves it.
// Node 22 runs `node /bot/main.ts`; TypeScript source only, erasable syntax only
// (no enums / namespaces / parameter properties), no dependencies, no installs.

// ---------------------------------------------------------------------------
// Cube model (cubie representation, Kociemba conventions)
// Corners: URF=0 UFL=1 ULB=2 UBR=3 DFR=4 DLF=5 DBL=6 DRB=7
// Edges:   UR=0 UF=1 UL=2 UB=3 DR=4 DF=5 DL=6 DB=7 FR=8 FL=9 BL=10 BR=11
// A move is one of 18: face*3 + {0: clockwise, 1: double, 2: counter-clockwise}
//   faces: U=0 R=1 F=2 D=3 L=4 B=5
// ---------------------------------------------------------------------------

export const FACE_NAMES = "URFDLB";
export const MOVE_NAMES = [
  "U", "U2", "U'", "R", "R2", "R'", "F", "F2", "F'",
  "D", "D2", "D'", "L", "L2", "L'", "B", "B2", "B'",
];
// Phase-2 moves only (preserve the G1 subgroup): U U2 U' D D2 D' R2 L2 F2 B2
export const PHASE2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];

// Clockwise quarter-turn tables, one per face (index = face 0..5).
// cp[face][i] = old corner index now at position i; co = twist added (mod 3).
// ep/eo likewise for edges (eo mod 2).
const CP: number[][] = [
  [3, 0, 1, 2, 4, 5, 6, 7], // U
  [4, 1, 2, 0, 7, 5, 6, 3], // R
  [1, 5, 2, 3, 0, 4, 6, 7], // F
  [0, 1, 2, 3, 5, 6, 7, 4], // D
  [0, 2, 6, 3, 4, 1, 5, 7], // L
  [0, 1, 3, 7, 4, 5, 2, 6], // B
];
const CO: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0], // U
  [2, 0, 0, 1, 1, 0, 0, 2], // R
  [1, 2, 0, 0, 2, 1, 0, 0], // F
  [0, 0, 0, 0, 0, 0, 0, 0], // D
  [0, 1, 2, 0, 0, 2, 1, 0], // L
  [0, 0, 1, 2, 0, 0, 2, 1], // B
];
const EP: number[][] = [
  [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], // U
  [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], // R
  [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], // F
  [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], // D
  [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], // L
  [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], // B
];
const EO: number[][] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // U
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // R
  [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0], // F
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // D
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], // L
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1], // B
];

export type Cubie = { cp: number[]; co: number[]; ep: number[]; eo: number[] };

export function solvedCubie(): Cubie {
  return {
    cp: [0, 1, 2, 3, 4, 5, 6, 7],
    co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  };
}

export function cloneCubie(c: Cubie): Cubie {
  return { cp: c.cp.slice(), co: c.co.slice(), ep: c.ep.slice(), eo: c.eo.slice() };
}

export function isSolved(c: Cubie): boolean {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

// Apply one clockwise quarter-turn of `face` (0..5) to cubie c, in place.
export function applyFace(c: Cubie, face: number): void {
  const cp = CP[face], co = CO[face], ep = EP[face], eo = EO[face];
  const ocp = c.cp, oco = c.co, oep = c.ep, oeo = c.eo;
  const ncp = new Array(8), nco = new Array(8);
  const nep = new Array(12), neo = new Array(12);
  for (let i = 0; i < 8; i++) {
    ncp[i] = ocp[cp[i]];
    nco[i] = (oco[cp[i]] + co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    nep[i] = oep[ep[i]];
    neo[i] = (oeo[ep[i]] + eo[i]) % 2;
  }
  c.cp = ncp; c.co = nco; c.ep = nep; c.eo = neo;
}

// Apply one of the 18 moves (0..17) to cubie c, in place.
export function applyMove(c: Cubie, move: number): void {
  const face = (move / 3) | 0;
  const kind = move % 3; // 0 = 90 cw, 1 = 180, 2 = 90 ccw
  const times = kind === 0 ? 1 : kind === 1 ? 2 : 3;
  for (let t = 0; t < times; t++) applyFace(c, face);
}

export function applyMoves(c: Cubie, moves: number[]): void {
  for (const m of moves) applyMove(c, m);
}

// Parse a move string like "U R' F2" (also accepts "UR'F2") into move indices.
export function parseMoves(s: string): number[] {
  const out: number[] = [];
  const clean = s.replace(/\s+/g, "");
  for (let i = 0; i < clean.length; i++) {
    const f = FACE_NAMES.indexOf(clean[i]);
    if (f < 0) continue;
    let kind = 0;
    if (i + 1 < clean.length && (clean[i + 1] === "2" || clean[i + 1] === "'")) {
      kind = clean[i + 1] === "2" ? 1 : 2;
      i++;
    }
    out.push(f * 3 + kind);
  }
  return out;
}

export function movesToString(moves: number[]): string {
  return moves.map((m) => MOVE_NAMES[m]).join(" ");
}

// ---------------------------------------------------------------------------
// Facelet conversion (Kociemba order: U 0-8, R 9-17, F 18-26, D 27-35, L 36-44,
// B 45-53; within a face row-major, centre at index 4).
// ---------------------------------------------------------------------------
const CORNER_FACELET: number[][] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_FACELET: number[][] = [
  [5, 10], [7, 19], [3, 37], [1, 46],
  [32, 16], [28, 25], [30, 43], [34, 52],
  [23, 12], [21, 41], [50, 39], [48, 14],
];

function faceOf(faceletIndex: number): string {
  return FACE_NAMES[(faceletIndex / 9) | 0];
}

// cubie -> 54-char facelet string
export function cubieToFacelet(c: Cubie): string {
  // start with every facelet its own face's colour (centres stay fixed)
  const f = new Array(54);
  for (let i = 0; i < 54; i++) f[i] = faceOf(i);
  for (let i = 0; i < 8; i++) {
    for (let j = 0; j < 3; j++) {
      f[CORNER_FACELET[i][(j + c.co[i]) % 3]] = faceOf(CORNER_FACELET[c.cp[i]][j]);
    }
  }
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 2; j++) {
      f[EDGE_FACELET[i][(j + c.eo[i]) % 2]] = faceOf(EDGE_FACELET[c.ep[i]][j]);
    }
  }
  return f.join("");
}

// Build colour-set lookups once.
const cornerColorKey: Map<string, number> = new Map();
const edgeColorKey: Map<string, number> = new Map();
for (let c = 0; c < 8; c++) {
  const cols = [faceOf(CORNER_FACELET[c][0]), faceOf(CORNER_FACELET[c][1]), faceOf(CORNER_FACELET[c][2])].sort().join("");
  cornerColorKey.set(cols, c);
}
for (let e = 0; e < 12; e++) {
  const cols = [faceOf(EDGE_FACELET[e][0]), faceOf(EDGE_FACELET[e][1])].sort().join("");
  edgeColorKey.set(cols, e);
}

// 54-char facelet string -> cubie. Returns null if the string is not a valid cube.
export function faceletToCubie(s: string): Cubie | null {
  if (s.length !== 54) return null;
  for (const ch of s) if (FACE_NAMES.indexOf(ch) < 0) return null;
  // each colour must appear exactly 9 times
  for (const face of FACE_NAMES) {
    let n = 0;
    for (const ch of s) if (ch === face) n++;
    if (n !== 9) return null;
  }
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    const cols = [s[CORNER_FACELET[i][0]], s[CORNER_FACELET[i][1]], s[CORNER_FACELET[i][2]]].sort().join("");
    const cubie = cornerColorKey.get(cols);
    if (cubie === undefined) return null;
    cp[i] = cubie;
    // orientation = index of the U/D-coloured facelet among this corner's three
    let ori = -1;
    for (let j = 0; j < 3; j++) {
      const ch = s[CORNER_FACELET[i][j]];
      if (ch === "U" || ch === "D") { ori = j; break; }
    }
    if (ori < 0) return null;
    co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const cols = [s[EDGE_FACELET[i][0]], s[EDGE_FACELET[i][1]]].sort().join("");
    const edge = edgeColorKey.get(cols);
    if (edge === undefined) return null;
    ep[i] = edge;
    // primary colour: U/D for U/D edges, F/B for E-slice edges
    const primary = edge < 4 ? "U" : edge < 8 ? "D" : edge < 10 ? "F" : "B";
    eo[i] = s[EDGE_FACELET[i][0]] === primary ? 0 : 1;
  }
  return { cp, co, ep, eo };
}

// Extract the first 54-letter facelet string (letters URFDLB) from arbitrary text.
export function extractFacelet(text: string): string | null {
  const m = text.match(/[URFDLB]{54}/);
  return m ? m[0] : null;
}

// ---------------------------------------------------------------------------
// Coordinates (for pruning tables)
// ---------------------------------------------------------------------------

function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return Math.round(r);
}

const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

// factorial-index of a permutation of 0..n-1
function permToIndex(p: number[]): number {
  let idx = 0;
  const n = p.length;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) smaller++;
    idx += smaller * FACT[n - 1 - i];
  }
  return idx;
}
function indexToPerm(idx: number, n: number): number[] {
  const avail: number[] = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const q = (idx / f) | 0;
    idx -= q * f;
    p.push(avail[q]);
    avail.splice(q, 1);
  }
  return p;
}

// --- twist: corner orientation, 3^7 = 2187 ---
const N_TWIST = 2187;
function twistToCo(t: number): number[] {
  const co = new Array(8).fill(0);
  let sum = 0;
  for (let i = 0; i < 7; i++) { co[i] = t % 3; t = (t / 3) | 0; sum += co[i]; }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}
function coToTwist(co: number[]): number {
  let t = 0;
  for (let i = 6; i >= 0; i--) t = t * 3 + co[i];
  return t;
}
export function twistOf(c: Cubie): number { return coToTwist(c.co); }

// --- flip: edge orientation, 2^11 = 2048 ---
const N_FLIP = 2048;
function flipToEo(f: number): number[] {
  const eo = new Array(12).fill(0);
  let sum = 0;
  for (let i = 0; i < 11; i++) { eo[i] = f % 2; f = (f / 2) | 0; sum += eo[i]; }
  eo[11] = (2 - (sum % 2)) % 2;
  return eo;
}
function eoToFlip(eo: number[]): number {
  let f = 0;
  for (let i = 10; i >= 0; i--) f = f * 2 + eo[i];
  return f;
}
export function flipOf(c: Cubie): number { return eoToFlip(c.eo); }

// --- slice: E-slice edge positions, C(12,4) = 495; 0 = solved ---
const N_SLICE = 495;
function sliceFromEp(ep: number[]): number {
  const pos: number[] = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  const raw = binom(pos[0], 1) + binom(pos[1], 2) + binom(pos[2], 3) + binom(pos[3], 4);
  return 494 - raw;
}
// slice coordinate -> sorted positions of the 4 E-slice edges
function sliceToPos(slice: number): number[] {
  let rem = 494 - slice;
  let p3 = 11;
  while (binom(p3, 4) > rem) p3--;
  rem -= binom(p3, 4);
  let p2 = p3 - 1;
  while (binom(p2, 3) > rem) p2--;
  rem -= binom(p2, 3);
  let p1 = p2 - 1;
  while (binom(p1, 2) > rem) p1--;
  rem -= binom(p1, 2);
  let p0 = p1 - 1;
  while (binom(p0, 1) > rem) p0--;
  return [p0, p1, p2, p3];
}
export function sliceOf(c: Cubie): number { return sliceFromEp(c.ep); }

// --- corner / edge permutations ---
const N_CPERM = 40320;
const N_EPERM = 40320;
const N_MPERM = 24;
export function cpermOf(c: Cubie): number { return permToIndex(c.cp); }
// U/D edges (values 0..7) among positions 0..7; valid only in G1 (phase 2)
export function epermOf(c: Cubie): number { return permToIndex(c.ep.slice(0, 8)); }
// E-slice edges (values 8..11) among positions 8..11; valid only in G1
export function mpermOf(c: Cubie): number {
  return permToIndex([c.ep[8] - 8, c.ep[9] - 8, c.ep[10] - 8, c.ep[11] - 8]);
}

// ---------------------------------------------------------------------------
// Move tables for coordinates (built once, lazily)
// TWIST_MOVE[t][m], FLIP_MOVE[f][m], SLICE_MOVE[s][m] — m = 0..17
// CPERM_MOVE / EPERM_MOVE / MPERM_MOVE — indexed by phase-2 move 0..9
// ---------------------------------------------------------------------------
let TWIST_MOVE: number[][] | null = null;
let FLIP_MOVE: number[][] | null = null;
let SLICE_MOVE: number[][] | null = null;
let CPERM_MOVE: number[][] | null = null;
let EPERM_MOVE: number[][] | null = null;
let MPERM_MOVE: number[][] | null = null;

function applyFaceToCo(co: number[], face: number): number[] {
  const nco = new Array(8);
  for (let i = 0; i < 8; i++) nco[i] = (co[CP[face][i]] + CO[face][i]) % 3;
  return nco;
}
function applyFaceToEo(eo: number[], face: number): number[] {
  const neo = new Array(12);
  for (let i = 0; i < 12; i++) neo[i] = (eo[EP[face][i]] + EO[face][i]) % 2;
  return neo;
}
function applyFaceToCp(cp: number[], face: number): number[] {
  const ncp = new Array(8);
  for (let i = 0; i < 8; i++) ncp[i] = cp[CP[face][i]];
  return ncp;
}
function applyFaceToEp(ep: number[], face: number): number[] {
  const nep = new Array(12);
  for (let i = 0; i < 12; i++) nep[i] = ep[EP[face][i]];
  return nep;
}
// apply one of the 18 moves to a co array (returns new array)
function moveCo(co: number[], m: number): number[] {
  const face = (m / 3) | 0;
  const times = m % 3 === 0 ? 1 : m % 3 === 1 ? 2 : 3;
  let cur = co;
  for (let k = 0; k < times; k++) cur = applyFaceToCo(cur, face);
  return cur;
}
function moveEo(eo: number[], m: number): number[] {
  const face = (m / 3) | 0;
  const times = m % 3 === 0 ? 1 : m % 3 === 1 ? 2 : 3;
  let cur = eo;
  for (let k = 0; k < times; k++) cur = applyFaceToEo(cur, face);
  return cur;
}
function moveCp(cp: number[], m: number): number[] {
  const face = (m / 3) | 0;
  const times = m % 3 === 0 ? 1 : m % 3 === 1 ? 2 : 3;
  let cur = cp;
  for (let k = 0; k < times; k++) cur = applyFaceToCp(cur, face);
  return cur;
}
function moveEp(ep: number[], m: number): number[] {
  const face = (m / 3) | 0;
  const times = m % 3 === 0 ? 1 : m % 3 === 1 ? 2 : 3;
  let cur = ep;
  for (let k = 0; k < times; k++) cur = applyFaceToEp(cur, face);
  return cur;
}

function buildMoveTables(): void {
  if (TWIST_MOVE) return;
  const t0 = Date.now();
  TWIST_MOVE = [];
  for (let t = 0; t < N_TWIST; t++) {
    const co = twistToCo(t);
    const row = new Array(18);
    for (let m = 0; m < 18; m++) row[m] = coToTwist(moveCo(co, m));
    TWIST_MOVE.push(row);
  }
  FLIP_MOVE = [];
  for (let f = 0; f < N_FLIP; f++) {
    const eo = flipToEo(f);
    const row = new Array(18);
    for (let m = 0; m < 18; m++) row[m] = eoToFlip(moveEo(eo, m));
    FLIP_MOVE.push(row);
  }
  SLICE_MOVE = [];
  for (let s = 0; s < N_SLICE; s++) {
    const pos = sliceToPos(s);
    // mask of positions holding E-slice edges
    let mask = 0;
    for (const p of pos) mask |= 1 << p;
    const row = new Array(18);
    for (let m = 0; m < 18; m++) {
      const face = (m / 3) | 0;
      const times = m % 3 === 0 ? 1 : m % 3 === 1 ? 2 : 3;
      let cur = mask;
      for (let k = 0; k < times; k++) {
        let nm = 0;
        for (let i = 0; i < 12; i++) if (cur & (1 << EP[face][i])) nm |= 1 << i;
        cur = nm;
      }
      const npos: number[] = [];
      for (let i = 0; i < 12; i++) if (cur & (1 << i)) npos.push(i);
      const raw = binom(npos[0], 1) + binom(npos[1], 2) + binom(npos[2], 3) + binom(npos[3], 4);
      row[m] = 494 - raw;
    }
    SLICE_MOVE.push(row);
  }
  // Phase-2 move tables (10 moves only).
  CPERM_MOVE = [];
  for (let c = 0; c < N_CPERM; c++) {
    const cp = indexToPerm(c, 8);
    const row = new Array(10);
    for (let j = 0; j < 10; j++) row[j] = permToIndex(moveCp(cp, PHASE2_MOVES[j]));
    CPERM_MOVE.push(row);
  }
  EPERM_MOVE = [];
  for (let e = 0; e < N_EPERM; e++) {
    const ud = indexToPerm(e, 8);
    const ep = ud.concat([8, 9, 10, 11]);
    const row = new Array(10);
    for (let j = 0; j < 10; j++) row[j] = permToIndex(moveEp(ep, PHASE2_MOVES[j]).slice(0, 8));
    EPERM_MOVE.push(row);
  }
  MPERM_MOVE = [];
  for (let mm = 0; mm < N_MPERM; mm++) {
    const es = indexToPerm(mm, 4).map((v) => v + 8);
    const ep = [0, 1, 2, 3, 4, 5, 6, 7].concat(es);
    const row = new Array(10);
    for (let j = 0; j < 10; j++) {
      const nep = moveEp(ep, PHASE2_MOVES[j]);
      row[j] = permToIndex([nep[8] - 8, nep[9] - 8, nep[10] - 8, nep[11] - 8]);
    }
    MPERM_MOVE.push(row);
  }
  if (typeof process !== "undefined" && process.env && process.env.MAKEFUN_DEBUG) {
    console.error(`move tables built in ${Date.now() - t0}ms`);
  }
}

// ---------------------------------------------------------------------------
// Pruning tables (BFS from the solved state; -1 = unvisited, else depth)
// ---------------------------------------------------------------------------
let TWIST_PRUN: Int8Array | null = null;
let FLIP_PRUN: Int8Array | null = null;
let SLICE_PRUN: Int8Array | null = null;
let SLICE_TWIST_PRUN: Int8Array | null = null;
let SLICE_FLIP_PRUN: Int8Array | null = null;
let CPERM_PRUN: Int8Array | null = null;
let EPERM_PRUN: Int8Array | null = null;
let MPERM_PRUN: Int8Array | null = null;
let M_CPERM_PRUN: Int8Array | null = null;
let M_EPERM_PRUN: Int8Array | null = null;

function bfs(size: number, start: number, nMoves: number, trans: (s: number, m: number) => number): Int8Array {
  const prun = new Int8Array(size);
  prun.fill(-1);
  const q = new Int32Array(size);
  let qh = 0, qt = 0;
  prun[start] = 0;
  q[qt++] = start;
  while (qh < qt) {
    const s = q[qh++];
    const d = prun[s] + 1;
    for (let m = 0; m < nMoves; m++) {
      const ns = trans(s, m);
      if (prun[ns] < 0) { prun[ns] = d; q[qt++] = ns; }
    }
  }
  return prun;
}

function buildPruningTables(): void {
  if (TWIST_PRUN) return;
  buildMoveTables();
  const t0 = Date.now();
  const TM = TWIST_MOVE as number[][], FM = FLIP_MOVE as number[][], SM = SLICE_MOVE as number[][];
  const CM = CPERM_MOVE as number[][], EM = EPERM_MOVE as number[][], MM = MPERM_MOVE as number[][];
  TWIST_PRUN = bfs(N_TWIST, 0, 18, (s, m) => TM[s][m]);
  FLIP_PRUN = bfs(N_FLIP, 0, 18, (s, m) => FM[s][m]);
  SLICE_PRUN = bfs(N_SLICE, 0, 18, (s, m) => SM[s][m]);
  // combined phase-1 tables: state = slice * N_TWIST + twist (and slice * N_FLIP + flip)
  SLICE_TWIST_PRUN = bfs(N_SLICE * N_TWIST, 0, 18, (s, m) => {
    const slice = (s / N_TWIST) | 0;
    const twist = s % N_TWIST;
    return SM[slice][m] * N_TWIST + TM[twist][m];
  });
  SLICE_FLIP_PRUN = bfs(N_SLICE * N_FLIP, 0, 18, (s, m) => {
    const slice = (s / N_FLIP) | 0;
    const flip = s % N_FLIP;
    return SM[slice][m] * N_FLIP + FM[flip][m];
  });
  CPERM_PRUN = bfs(N_CPERM, 0, 10, (s, m) => CM[s][m]);
  EPERM_PRUN = bfs(N_EPERM, 0, 10, (s, m) => EM[s][m]);
  MPERM_PRUN = bfs(N_MPERM, 0, 10, (s, m) => MM[s][m]);
  // combined phase-2 tables: state = mperm * N_CPERM + cperm (and mperm * N_EPERM + eperm)
  M_CPERM_PRUN = bfs(N_MPERM * N_CPERM, 0, 10, (s, m) => {
    const mp = (s / N_CPERM) | 0;
    const cp = s % N_CPERM;
    return MM[mp][m] * N_CPERM + CM[cp][m];
  });
  M_EPERM_PRUN = bfs(N_MPERM * N_EPERM, 0, 10, (s, m) => {
    const mp = (s / N_EPERM) | 0;
    const ep = s % N_EPERM;
    return MM[mp][m] * N_EPERM + EM[ep][m];
  });
  if (typeof process !== "undefined" && process.env && process.env.MAKEFUN_DEBUG) {
    console.error(`pruning tables built in ${Date.now() - t0}ms`);
  }
}

export function ensureTables(): void {
  buildMoveTables();
  buildPruningTables();
}

// ---------------------------------------------------------------------------
// Search: IDA* two-phase. Phase 1 reaches G1 (twist=flip=slice=0); phase 2
// solves within G1. We enumerate several phase-1 candidates and keep the
// shortest total, which is what beats the house two-phase baseline.
// ---------------------------------------------------------------------------

function phase1Heuristic(twist: number, flip: number, slice: number): number {
  const a = (SLICE_TWIST_PRUN as Int8Array)[slice * N_TWIST + twist];
  const b = (SLICE_FLIP_PRUN as Int8Array)[slice * N_FLIP + flip];
  return a > b ? a : b;
}
function phase2Heuristic(cperm: number, eperm: number, mperm: number): number {
  const a = (M_CPERM_PRUN as Int8Array)[mperm * N_CPERM + cperm];
  const b = (M_EPERM_PRUN as Int8Array)[mperm * N_EPERM + eperm];
  return a > b ? a : b;
}

// DFS for phase 1. Enumerates solutions of exactly `depth` moves, calling
// onSolution for each (up to maxSolutions). Returns "done" when the depth was
// fully explored, "stop" when cut short by deadline/limit.
function phase1DFS(
  twist: number, flip: number, slice: number,
  depth: number, prevFace: number, path: number[],
  maxSolutions: number, found: { n: number }, deadline: number,
  nodes: { n: number },
  onSolution: (moves: number[]) => void,
): boolean {
  // returns true = stop everything
  if ((nodes.n++ & 1023) === 0 && Date.now() > deadline) return true;
  if (found.n >= maxSolutions) return true;
  const h = phase1Heuristic(twist, flip, slice);
  if (h > depth) return false;
  if (depth === 0) {
    if (twist === 0 && flip === 0 && slice === 0) {
      found.n++;
      onSolution(path.slice());
      return found.n >= maxSolutions;
    }
    return false;
  }
  const TM = TWIST_MOVE as number[][], FM = FLIP_MOVE as number[][], SM = SLICE_MOVE as number[][];
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === prevFace) continue;
    path.push(m);
    if (phase1DFS(TM[twist][m], FM[flip][m], SM[slice][m], depth - 1, face, path, maxSolutions, found, deadline, nodes, onSolution)) {
      path.pop();
      return true;
    }
    path.pop();
  }
  return false;
}

// Find phase-1 solutions at the minimal depth, then (if asked) deeper ones.
// Collects up to maxSolutions per depth. Returns the minimal depth found,
// or -1 if none within maxDepth/deadline.
function collectPhase1(
  twist: number, flip: number, slice: number,
  maxDepth: number, maxSolutions: number, deadline: number,
  onSolution: (moves: number[], depth: number) => void,
): number {
  const h0 = phase1Heuristic(twist, flip, slice);
  for (let depth = h0; depth <= maxDepth; depth++) {
    const found = { n: 0 };
    const nodes = { n: 0 };
    const path: number[] = [];
    phase1DFS(twist, flip, slice, depth, -1, path, maxSolutions, found, deadline, nodes, (mv) => onSolution(mv, depth));
    if (found.n > 0) return depth;
    if (Date.now() > deadline) return -1;
  }
  return -1;
}

// DFS for phase 2 (10 moves). Finds the shortest solution via iterative deepening.
function phase2DFS(
  cperm: number, eperm: number, mperm: number,
  depth: number, prevFace: number, path: number[],
  deadline: number, nodes: { n: number },
): number[] | null {
  if ((nodes.n++ & 1023) === 0 && Date.now() > deadline) return null;
  const h = phase2Heuristic(cperm, eperm, mperm);
  if (h > depth) return null;
  if (depth === 0) {
    return cperm === 0 && eperm === 0 && mperm === 0 ? path.slice() : null;
  }
  const CM = CPERM_MOVE as number[][], EM = EPERM_MOVE as number[][], MM = MPERM_MOVE as number[][];
  for (let j = 0; j < 10; j++) {
    const m = PHASE2_MOVES[j];
    const face = (m / 3) | 0;
    if (face === prevFace) continue;
    path.push(m);
    const r = phase2DFS(CM[cperm][j], EM[eperm][j], MM[mperm][j], depth - 1, face, path, deadline, nodes);
    if (r) return r;
    path.pop();
    if (Date.now() > deadline) return null;
  }
  return null;
}

export function solvePhase2(c: Cubie, maxDepth: number, deadline: number): number[] | null {
  const cp = cpermOf(c), ep = epermOf(c), mp = mpermOf(c);
  const h0 = phase2Heuristic(cp, ep, mp);
  const nodes = { n: 0 };
  for (let depth = h0; depth <= maxDepth; depth++) {
    const path: number[] = [];
    const r = phase2DFS(cp, ep, mp, depth, -1, path, deadline, nodes);
    if (r) return r;
    if (Date.now() > deadline) return null;
  }
  return null;
}

export type SolveResult = { moves: number[]; phase1: number; phase2: number; nodes: number };

// Collect phase-1 solutions of exactly `depth` moves, up to `perFirst` per
// first move (diversity: plain DFS order clusters on one first move).
export function collectPhase1Diverse(
  twist: number, flip: number, slice: number,
  depth: number, perFirst: number, deadline: number,
  onSolution: (moves: number[]) => void,
): number {
  const TM = TWIST_MOVE as number[][], FM = FLIP_MOVE as number[][], SM = SLICE_MOVE as number[][];
  let total = 0;
  for (let first = 0; first < 18; first++) {
    if (Date.now() > deadline) break;
    const found = { n: 0 };
    const nodes = { n: 0 };
    const path: number[] = [first];
    phase1DFS(
      TM[twist][first], FM[flip][first], SM[slice][first],
      depth - 1, (first / 3) | 0, path, perFirst, found, deadline, nodes, onSolution,
    );
    total += found.n;
  }
  return total;
}

// Solve one cube. deadlineMs is an absolute Date.now() deadline.
// Tries several phase-1 candidates (diverse first moves, increasing depth)
// and keeps the shortest total.
export function solveCube(cube: Cubie, deadlineMs: number): SolveResult | null {
  ensureTables();
  if (isSolved(cube)) return { moves: [], phase1: 0, phase2: 0, nodes: 0 };
  const twist0 = twistOf(cube), flip0 = flipOf(cube), slice0 = sliceOf(cube);
  let best: number[] | null = null;
  let bestP1 = 0, bestP2 = 0;
  let totalNodes = 0;

  const h0 = phase1Heuristic(twist0, flip0, slice0);
  for (let d1 = h0; d1 <= 24; d1++) {
    if (best && d1 >= best.length) break; // a longer phase 1 cannot beat best
    if (Date.now() > deadlineMs) break;
    const candidates: number[][] = [];
    collectPhase1Diverse(twist0, flip0, slice0, d1, 3, deadlineMs, (mv) => candidates.push(mv));
    if (candidates.length === 0) {
      if (Date.now() > deadlineMs) break;
      continue;
    }
    for (const cand of candidates) {
      if (Date.now() > deadlineMs) break;
      if (best && cand.length >= best.length) continue;
      const c1 = cloneCubie(cube);
      applyMoves(c1, cand);
      const cap = best ? best.length - cand.length : 24;
      if (cap < 0) continue;
      const p2 = solvePhase2(c1, cap, deadlineMs);
      if (p2) {
        const total = cand.concat(p2);
        if (!best || total.length < best.length) {
          best = total;
          bestP1 = cand.length;
          bestP2 = p2.length;
        }
      }
    }
    if (best && Date.now() > deadlineMs) break;
  }
  if (!best) return null;
  return { moves: best, phase1: bestP1, phase2: bestP2, nodes: totalNodes };
}

// ---------------------------------------------------------------------------
// Driver: read cubes, solve them within one shared wall-clock budget,
// write one answer per cube.
// Input layouts handled (the kit's exact layout is not available here, so
// every plausible one is covered):
//   - $MAKEFUN_INPUT_DIR (default /input) holding cube.txt and/or *.in files
//   - a single file passed as argv[2] (one cube per line, or one cube)
//   - a bare 54-letter facelet string as argv[2]
//   - stdin (a facelet string, or several, one per line)
// Output: for every input cube, a move string (space-separated) written to
//   $MAKEFUN_OUTPUT_DIR (default /output) under the input's stem + ".out",
//   plus answer.txt holding all answers, plus the same on stdout.
// Total budget: 55s from process start (the set cap is 60s).
// ---------------------------------------------------------------------------
import * as fs from "node:fs";
import * as path from "node:path";

const TOTAL_BUDGET_MS = 55000;
const START_MS = Date.now();

function inputDir(): string {
  return process.env.MAKEFUN_INPUT_DIR || "/input";
}
function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR || "/output";
}

function readStdin(): string {
  try {
    return fs.readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

// Collect (name, facelet) pairs from every plausible input source.
function collectCubes(): Array<{ name: string; facelet: string }> {
  const found: Array<{ name: string; facelet: string }> = [];
  const seen = new Set<string>();
  const addText = (name: string, text: string) => {
    // every 54-letter run is one cube
    const re = /[URFDLB]{54}/g;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = re.exec(text)) !== null) {
      const key = name + "#" + k++;
      if (seen.has(key)) continue;
      seen.add(key);
      const cube = faceletToCubie(m[0]);
      if (cube) found.push({ name: key, facelet: m[0] });
    }
  };
  // 1. argv[2]: a file, a directory, or a bare facelet string
  const arg = process.argv[2];
  if (arg) {
    if (/^[URFDLB]{54}$/.test(arg)) {
      addText("cube", arg);
    } else if (fs.existsSync(arg) && fs.statSync(arg).isDirectory()) {
      for (const f of fs.readdirSync(arg)) {
        const p = path.join(arg, f);
        if (fs.statSync(p).isFile()) addText(f, fs.readFileSync(p, "utf8"));
      }
    } else if (fs.existsSync(arg)) {
      addText(path.basename(arg), fs.readFileSync(arg, "utf8"));
    }
  }
  // 2. input directory
  const dir = inputDir();
  if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isFile()) {
        try { addText(f, fs.readFileSync(p, "utf8")); } catch { /* ignore */ }
      }
    }
  }
  // 3. stdin (only if nothing found yet, to avoid blocking when run with a tty)
  if (found.length === 0 && !process.stdin.isTTY) {
    addText("stdin", readStdin());
  }
  return found;
}

function main(): void {
  const cubes = collectCubes();
  if (cubes.length === 0) {
    console.log("");
    return;
  }
  ensureTables();
  const n = cubes.length;
  const answers: string[] = [];
  for (let i = 0; i < n; i++) {
    const cube = faceletToCubie(cubes[i].facelet);
    if (!cube) { answers.push(""); continue; }
    // equal share of the remaining budget for this and later cubes
    const remain = TOTAL_BUDGET_MS - (Date.now() - START_MS);
    const share = Math.max(500, Math.floor(remain / (n - i)));
    const deadline = Date.now() + share;
    const res = solveCube(cube, deadline);
    const moves = res ? res.moves : [];
    answers.push(movesToString(moves));
    if (typeof process !== "undefined" && process.env && process.env.MAKEFUN_DEBUG) {
      console.error(`cube ${i}: ${moves.length} moves (p1 ${res ? res.phase1 : -1} + p2 ${res ? res.phase2 : -1})`);
    }
  }
  // write outputs
  const outDir = outputDir();
  try { fs.mkdirSync(outDir, { recursive: true }); } catch { /* ignore */ }
  const outNames: string[] = [];
  for (let i = 0; i < n; i++) {
    const stem = cubes[i].name.replace(/#\d+$/, "").replace(/\.[^.]+$/, "") || `cube${i}`;
    const outFile = path.join(outDir, `${stem}.out`);
    try { fs.writeFileSync(outFile, answers[i] + "\n", "utf8"); outNames.push(outFile); } catch { /* ignore */ }
  }
  try { fs.writeFileSync(path.join(outDir, "answer.txt"), answers.join("\n") + "\n", "utf8"); } catch { /* ignore */ }
  // also write beside the input when a single cube was given on the command line
  for (const line of answers) console.log(line);
}

const isMain = typeof process !== "undefined" && process.argv[1] ? /main\.ts$/.test(process.argv[1]) : false;
if (isMain) main();
