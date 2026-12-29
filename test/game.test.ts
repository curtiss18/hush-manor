import test from "node:test";
import assert from "node:assert/strict";
import { Game, type Piece } from "../src/game.ts";
import { ROBOT_COLORS, TUNE } from "../src/config.ts";
import { LEVELS } from "../src/levels.ts";
import { COLS, CORNERS, HATCH, ROWS, center, cornerAt, zoneAt, type Pt } from "../src/map.ts";
const BEDS = LEVELS.findIndex(l => l.name === "The Bedchambers"), ATTIC = LEVELS.length - 1;
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const DT = 1 / 60;
const run = (g: Game, ps: Piece[], s: number) => { for (let i = 0; i < s * 60; i++) g.update(DT, ps); };
const calm = (g: Game) => { g.noises = []; for (const m of g.monsters) { m.state = "sleep"; m.timer = 1e9; } };
function begin(n = 1, level = 0) {
  const g = new Game(seeded(7)), ps: Piece[] = Array.from({ length: n }, (_, i) => ({ glyphId: i + 1, ...CORNERS[i] }));
  g.first = level; g.restart(); g.update(DT, ps);
  for (let i = 0; i < 400 && g.phase === "gather"; i++) g.update(DT, ps);
  assert.equal(g.phase, "play"); return { g, ps, p: g.players[0] };
}
const clearFloor = (g: Game) => { calm(g); g.loot = []; };
test("on every floor, every cell can reach the hatch and the corners are fair", () => {
  for (const { floor, name, rooms } of LEVELS) {
    const steps = (p: Pt) => { let n = 0; while (Math.hypot(p.x - HATCH.x, p.y - HATCH.y) > 1 && n++ < 60) p = floor.routeStep(p, HATCH); return n; };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { assert.ok(steps(center(c, r)) < 60, `${name} ${c},${r}`); assert.ok(rooms[floor.room(c, r)], `${name} letter ${floor.room(c, r)}`); }
    const d = CORNERS.map(steps); assert.ok(Math.max(...d) - Math.min(...d) <= 4, `${name} corner distances ${d}`);
  }
});
test("doors listed for a floor really join neighbouring rooms, so none is a typo", () => {
  for (const { floor, name } of LEVELS) for (const e of (floor as unknown as { doors: Set<string>; screens: Set<string> }).doors) {
    const [[c, r], [c2, r2]] = e.split("-").map(x => x.split(",").map(Number));
    assert.equal(Math.abs(c - c2) + Math.abs(r - r2), 1, `${name} ${e}`); assert.notEqual(floor.room(c, r), floor.room(c2, r2), `${name} ${e}`);
  }
});
test("each floor up is harder: darker, more and sharper monsters", () => {
  for (let i = 1; i < LEVELS.length; i++) {
    const a = LEVELS[i - 1], b = LEVELS[i];
    assert.ok(b.fog && b.lamp < a.lamp);
    assert.ok(b.monsters >= a.monsters && b.hunt > a.hunt && b.wander > a.wander && b.reaction < a.reaction && b.temper > a.temper);
  }
  const plain = LEVELS.filter(l => !l.maze).map(l => l.floor.innerWalls); assert.deepEqual(plain, [...plain].sort((a, b) => b - a), "plain floors open up");
  assert.equal(LEVELS[0].fog, false); assert.equal(LEVELS[0].monsters, 1);
});
test("more loot: slower and louder steps, faster monster; the Cellar monster can always be outrun, the Attic's cannot", () => {
  for (let l = 1; l <= TUNE.maxLoad; l++) {
    assert.ok(Game.topSpeed(l) < Game.topSpeed(l - 1)); assert.ok(Game.loudness(l, 1) > Game.loudness(l - 1, 1));
    LEVELS.forEach((_, i) => assert.ok(Game.huntSpeed(i, l) > Game.huntSpeed(i, l - 1)));
    assert.ok(Game.huntSpeed(0, l) < Game.topSpeed(l));
  }
  assert.ok(Game.huntSpeed(LEVELS.length - 1, 0) < Game.topSpeed(0)); assert.ok(Game.huntSpeed(LEVELS.length - 1, TUNE.maxLoad) > Game.topSpeed(TUNE.maxLoad));
});
test("only pieces in a corner join, each with its own colour", () => {
  const g = new Game(seeded(1)); run(g, [{ glyphId: 5, x: 900, y: 500 }], 6);
  assert.equal(g.players.length, 0); assert.equal(g.phase, "gather");
  g.update(DT, [{ glyphId: 5, x: 900, y: 500 }, { glyphId: 3, ...CORNERS[2] }, { glyphId: 1, ...CORNERS[0] }]);
  assert.deepEqual(g.players.map(p => [p.glyphId, p.seat]), [[3, 2], [1, 0]]); assert.notEqual(g.players[0].color, g.players[1].color);
});
test("explorers never pass through walls on any floor", () => {
  LEVELS.forEach((lv, i) => {
    const { g, ps, p } = begin(1, i), r = seeded(99);
    for (let k = 0; k < 60 * 60; k++) {
      calm(g); if (k % 25 === 0) { ps[0].x = p.x + (r() - 0.5) * 480; ps[0].y = p.y + (r() - 0.5) * 480; }
      g.update(DT, ps); if (g.phase !== "play") break;
      for (const w of lv.floor.walls) assert.ok(!(p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h));
    }
  });
});
test("a teleported robot does not teleport its explorer", () => {
  const { g, ps, p } = begin(); const x = p.x; ps[0].x = 1500; run(g, ps, 1); assert.equal(p.x, x);
});
test("there is no time limit", () => {
  const { g, ps } = begin(); for (let i = 0; i < 60 * 600; i++) { if (i % 600 === 0) calm(g); g.update(DT, ps); } assert.equal(g.phase, "play");
});
test("a floor clears only when the last treasure is banked, not merely picked up", () => {
  const { g, ps, p } = begin(); clearFloor(g); p.carry = [2, 0]; run(g, ps, 1);
  assert.equal(g.phase, "play"); assert.equal(p.score, 0);
  Object.assign(p, HATCH); Object.assign(ps[0], HATCH); g.update(DT, ps);
  assert.equal(p.score, 750, "500 + 100, plus 25% for a haul of two"); assert.equal(g.phase, "clear");
});
test("the next floor waits for robots to return to their corners, and caught players come back", () => {
  const { g, ps } = begin(2); g.players[1].caught = true; ps[0].x = HATCH.x; ps[1].x = HATCH.x; clearFloor(g);
  run(g, ps, 8); assert.equal(g.level, 1); assert.equal(g.phase, "gather"); assert.equal(g.players[1].caught, false);
  Object.assign(ps[0], CORNERS[0]); run(g, ps, 6); assert.equal(g.phase, "gather", "waits for the second robot");
  Object.assign(ps[1], CORNERS[1]); run(g, ps, 4.2); assert.equal(g.phase, "play");
});
test("a robot that never returns does not hold the others up for ever", () => {
  const { g, ps } = begin(2); clearFloor(g); run(g, [ps[0]], 3.2); run(g, [ps[0]], TUNE.absentSeconds + 5); assert.equal(g.phase, "play");
});
test("clearing the top floor wins", () => {
  const { g, ps } = begin(1, ATTIC); clearFloor(g); g.update(DT, ps); assert.equal(g.phase, "over"); assert.ok(g.won);
});
const noise = (g: Game, source: number, x: number, y: number, loud = 110, load = 0) => g.noises.push({ x, y, source, loud, r: 0, load, kind: "step", color: "", heard: new Set() });
/** One monster at `at`, fed a sound every `gap` seconds. */
function listen(level: number, at: Pt, secs: number, gap: number, sound: (g: Game, i: number) => void) {
  const { g } = begin(1, level); g.monsters.length = 1; const m = Object.assign(g.monsters[0], at, { state: "search", timer: 1e9, rage: 0, prey: null, hold: 0 }); g.players[0].x = 1e5; // out of reach
  let i = 0, max = 0; for (let t = 0; t < secs; t += DT) { if (t >= i * gap) sound(g, i++); g.update(DT, []); g.players[0].x = 1e5; max = Math.max(max, m.rage); } return { m, max, g };
}
test("a single step is heard from corner to corner on every floor, and draws a slow approach", () => {
  LEVELS.forEach((lv, l) => {
    const { m } = listen(l, center(12, 6), 5, 99, g => noise(g, 1, 120, 120));
    assert.equal(m.state, "hunt", lv.name); assert.deepEqual(m.target, { x: 120, y: 120 }); assert.ok(m.speed < lv.wander * 1.4, "still calm");
  });
});
test("silence means nothing to follow", () => { const { m } = listen(5, center(12, 6), 5, 99, () => {}); assert.equal(m.state, "search"); });
test("the same player heard again and again enrages it and speeds it up", () => {
  const { m } = listen(0, center(9, 5), 30, 0.24, g => noise(g, 1, 700, 750)); assert.ok(m.rage > 0.8, `${m.rage}`); assert.ok(m.speed > LEVELS[0].wander * 2);
});
test("another player in the same direction feeds the rage; one from elsewhere breaks it", () => {
  const same = listen(2, center(12, 3), 5, 0.24, (g, i) => noise(g, 1 + (i % 2), 150, 480 + (i % 2) * 120)), split = listen(2, center(6, 3), 5, 0.24, (g, i) => noise(g, 1 + (i % 2), i % 2 ? 120 : 1800, 540));
  assert.ok(same.max > split.max * 2, `${same.max} vs ${split.max}`);
});
test("loot enrages faster; creeping empty-handed never enrages", () => {
  const rage = (loud: number, load: number, gap: number) => listen(0, center(12, 6), 6, gap, g => noise(g, 1, 120, 120, loud, load)).max;
  assert.ok(rage(Game.loudness(6, 1), 6, 0.39) > rage(110, 0, 0.24) * 1.5);
  assert.ok(listen(2, center(12, 6), 40, 0.8, g => noise(g, 1, 120, 120, Game.loudness(0, 0.3))).max < 0.2);
});
test("rage drains when it goes quiet", () => {
  const { m, max } = listen(3, center(12, 6), 20, 0.24, (g, i) => { if (i < 50) noise(g, 1, 120, 120); }); assert.ok(max > 0.4 && m.rage < 0.05, `${max} ${m.rage}`);
});
test("a siren pulls an angry monster off a player", () => {
  const { m } = listen(3, center(6, 3), 9, 0.24, (g, i) => { noise(g, 1, 120, 540); if (i >= 25 && i < 34 && i % 3 === 0) noise(g, 9, 1800, 540, TUNE.sirenLoudness, 4); });
  assert.equal(m.prey, 9);
});
test("a ship lures once, recharges for a minute, and must be lifted and set down again", () => {
  const { g, ps } = begin(); const ship = { glyphId: 5, x: 1000, y: 300 }, sirens = () => g.events.filter(e => e.type === "siren").length, quiet = (q: Piece[], s: number) => { for (let i = 0; i < s; i++) { calm(g); run(g, q, 1); } };
  quiet([...ps, ship], TUNE.sirenPulses); assert.equal(sirens(), TUNE.sirenPulses);
  quiet(ps, 1); quiet([...ps, ship], 40); assert.equal(sirens(), TUNE.sirenPulses, "still charging");
  quiet([...ps, ship], 20); assert.equal(sirens(), TUNE.sirenPulses, "charged but not lifted");
  quiet(ps, 1); quiet([...ps, ship], TUNE.sirenPulses); assert.equal(sirens(), 2 * TUNE.sirenPulses);
});
test("the game ends when everyone is caught, and not before", () => {
  const { g, ps } = begin(2); const bite = (i: number) => { const { x, y } = g.players[i]; Object.assign(g.monsters[0], { x, y, state: "search", timer: 9 }); g.update(DT, ps); };
  bite(0); assert.ok(g.players[0].caught); assert.equal(g.phase, "play"); bite(1); assert.equal(g.phase, "over"); assert.equal(g.won, false);
});
test("creeping a robot by hand really is quieter than running it", () => {
  const steps = (speed: number) => {
    const { g, ps, p } = begin(1, 2); Object.assign(p, { x: 700, y: 400 }); Object.assign(ps[0], { x: 700, y: 400 });
    for (let i = 0; i < 60 * 12 && ps[0].x > 150; i++) { calm(g); ps[0].x -= speed / 60; g.update(DT, ps); }
    const s = g.events.filter(e => e.type === "step").slice(1); return s.reduce((a, e) => a + e.amount, 0) / s.length;
  };
  const fast = steps(320), creep = steps(70); assert.ok(creep < fast * 0.65, `creep ${creep} run ${fast}`);
});

test("the lobby decides which corners are open, and the first floor waits for Start", () => {
  const g = new Game(seeded(3)); g.manual = true; g.seats = [3, 2]; g.restart();
  const ps = CORNERS.map((c, i) => ({ glyphId: i + 1, ...c })); run(g, ps, 8);
  assert.deepEqual(g.players.map(p => p.seat).sort(), [2, 3]); assert.equal(g.phase, "gather");
  g.go(); assert.equal(g.phase, "play");
  clearFloor(g); run(g, ps, 9); assert.equal(g.level, 1); assert.equal(g.phase, "play", "later floors count down by themselves");
});
test("only the four robots can join, in their own colours; ships in a corner and unknown numbers do nothing", () => {
  const g = new Game(seeded(3)); g.manual = true; g.update(DT, [1, 2, 3, 4].map((glyphId, i) => ({ glyphId, ...CORNERS[i] })));
  assert.deepEqual(g.players.map(p => p.color), [ROBOT_COLORS[1], ROBOT_COLORS[2], ROBOT_COLORS[3], ROBOT_COLORS[4]]); assert.equal(new Set(g.players.map(p => p.color)).size, 4);
  g.update(DT, [5, 6, 7, 40].map((glyphId, i) => ({ glyphId, ...CORNERS[i] }))); assert.equal(g.players.length, 0);
});
test("a robot is home anywhere in its quarter circle, and two seats never overlap", () => {
  CORNERS.forEach((c, i) => { assert.equal(zoneAt(c), i); assert.equal(cornerAt(c), i); }); assert.equal(zoneAt({ x: 960, y: 540 }), -1); assert.equal(zoneAt({ x: 40, y: 280 }), 0); assert.equal(zoneAt({ x: 40, y: 800 }), 3);
});
test("a ship already on the board when play begins stays quiet until it is lifted and set down", () => {
  const g = new Game(seeded(5)); g.manual = true; const robot = { glyphId: 1, ...CORNERS[0] }, ship = { glyphId: 5, x: 960, y: 700 };
  run(g, [robot, ship], 1); g.go(); run(g, [robot, ship], 1); assert.equal(g.ships.get(5)!.pulses + g.ships.get(5)!.cooldown, 0);
  run(g, [robot], 0.5); run(g, [robot, ship], 0.5); assert.ok(g.ships.get(5)!.cooldown > 50);
});
const sirens = (g: Game, ps: Piece[], s: number) => { let n = 0; for (let i = 0; i < s * 60; i++) { calm(g); g.update(DT, ps); n += g.events.splice(0).filter(e => ["siren", "torch", "nap", "turbo", "bright"].includes(e.type)).length; } return n; };
test("a caught robot never sounds, even when Board briefly misreads it as a ship", () => {
  const { g, ps } = begin(2), [a, b] = ps; g.players[0].caught = true;
  assert.equal(sirens(g, ps, 1), 0); assert.equal(sirens(g, [{ ...a, glyphId: 5 }, b], 0.2) + sirens(g, ps, 1), 0, "flicker");
  assert.equal(sirens(g, [b], 1) + sirens(g, [{ glyphId: 5, x: 960, y: 700 }, b], 4), 0, "picked up, set down elsewhere, misread");
  assert.equal(sirens(g, [b], 9) + sirens(g, [{ ...a, x: 700, y: 800 }, b], 4), 0, "put back late, read correctly");
});
test("all four ships work after a player is caught, with that robot on or off the board, even right beside it", () => {
  for (const off of [false, true]) for (const id of [5, 6, 7, 8]) { const { g, ps } = begin(2); g.players[0].caught = true; const rest = off ? [ps[1]] : ps; sirens(g, rest, 4); assert.equal(sirens(g, [...rest, { glyphId: id, x: ps[0].x + 130, y: ps[0].y }], 4), id === 5 ? TUNE.sirenPulses : 1); }
});
test("a robot that is not playing, or an unknown number, never sounds", () => {
  for (const glyphId of [2, 3, 4, 9, 77]) { const { g, ps } = begin(1); assert.equal(sirens(g, [...ps, { glyphId, x: 960, y: 700 }], 3), 0); }
});
test("play starts at once: every Gulp is already on the move", () => {
  const { g } = begin(1, ATTIC), was = g.monsters.map(m => [m.x, m.y]); run(g, [{ glyphId: 1, ...CORNERS[0] }], 0.5);
  g.monsters.forEach((m, i) => assert.ok(Math.hypot(m.x - was[i][0], m.y - was[i][1]) > 10));
});
test("walls block sight, open doors do not", () => {
  const f = LEVELS[0].floor, a = center(1, 0), below = center(2, 0);
  for (let r = 0; r < ROWS; r++) for (let c = 1; c < COLS; c++) assert.equal(f.sees(center(c - 1, r), center(c, r)), f.isOpen(c - 1, r, c, r), `${c},${r}`);
  assert.equal(f.sees(a, below), f.isOpen(1, 0, 2, 0));
});
const drop = (g: Game, ps: Piece[], id: number) => { const q = [...ps, { glyphId: id, x: 960, y: 700 }]; g.events = []; run(g, q, 0.5); return q; };
test("torch: lights a foggy floor briefly, and keeps its charge where there is no fog", () => {
  const dark = begin(1, 3); calm(dark.g); const q = drop(dark.g, dark.ps, 6); assert.ok(dark.g.torch > 3 && dark.g.ships.get(6)!.cooldown > 50); for (let i = 0; i < 260; i++) { calm(dark.g); dark.g.update(DT, q); } assert.equal(dark.g.torch, 0);
  const lit = begin(1, 0); drop(lit.g, lit.ps, 6); assert.equal(lit.g.torch, 0); assert.equal(lit.g.ships.get(6)!.cooldown, 0);
});
test("turbo: everyone runs faster for a few seconds, then it wears off", () => {
  const { g, ps, p } = begin(2, 5); calm(g); const slow = g.speedOf(p), q = drop(g, ps, 8);
  for (const o of g.players) assert.equal(g.speedOf(o), Game.topSpeed(0) * TUNE.turboBoost);
  for (let i = 0; i < 320; i++) { calm(g); g.update(DT, q); } assert.equal(g.speedOf(p), slow);
});
test("nap: every Gulp stops, catches nobody and hears nothing, then wakes calm", () => {
  const { g, ps, p } = begin(1, 5); for (const m of g.monsters) { m.rage = 1; m.mood = 2; m.state = "hunt"; } const q = drop(g, ps, 7);
  assert.ok(g.monsters.every(m => m.state === "sleep")); const at = g.monsters.map(m => [m.x, m.y]); Object.assign(g.monsters[0], { x: p.x, y: p.y }); at[0] = [p.x, p.y];
  for (let i = 0; i < 180; i++) { if (i % 10 === 0) (g as any).makeNoise(1, p, 400, 5, "step", "#fff"); g.update(DT, q); }
  assert.deepEqual(g.monsters.map(m => [m.x, m.y]), at); assert.ok(!p.caught && g.monsters.every(m => m.rage === 0));
  Object.assign(g.monsters[0], { x: 1700, y: 200 }); g.noises = []; run(g, q, 1.1); assert.ok(g.monsters.every(m => m.state !== "sleep" && m.mood === 0));
});
test("only the siren makes noise", () => { for (const id of [5, 6, 7, 8]) { const { g, ps } = begin(1, 3); calm(g); drop(g, ps, id); assert.equal(g.noises.some(n => n.kind === "siren"), id === 5); } });
test("a pack splits up: patrols keep apart, and only the nearest calm Gulp answers a sound", () => {
  const { g } = begin(1, BEDS), ps = [{ glyphId: 1, ...CORNERS[0] }]; TUNE.catchRadius = 0; let close = 0, n = 0;
  for (let i = 0; i < 3600; i++) { g.update(DT, ps); if (i % 30 === 0) for (const m of g.monsters) { n++; if (g.monsters.some(o => o !== m && Math.hypot(o.x - m.x, o.y - m.y) < 200)) close++; } }
  assert.ok(close / n < 0.1, `bunched ${close / n}`);
  Object.assign(g.monsters[0], center(3, 3)); Object.assign(g.monsters[1], center(11, 1)); Object.assign(g.monsters[2], center(11, 5)); for (const m of g.monsters) Object.assign(m, { state: "wander", rage: 0, mood: 0, prey: null, target: center(9, 3), wayTo: null });
  (g as any).makeNoise(1, CORNERS[0], 110, 0, "step", "#fff"); run(g, ps, 1.6); TUNE.catchRadius = 54;
  assert.deepEqual(g.monsters.map(m => ["hunt", "alert"].includes(m.state)), [true, false, false]);
});
test("enraged Gulps on the same trail come by different routes where the floor allows", () => {
  const { g } = begin(1, ATTIC), at = center(10, 5); g.monsters.length = 2; g.monsters.forEach(m => Object.assign(m, center(2, 1), { state: "hunt", mood: 2, rage: 1, prey: 1, heard: at, target: at, wayTo: null, way: [] }));
  const [a, b] = g.monsters; (g as any).nextStep(a); (g as any).nextStep(b); const shared = b.way.filter(k => a.way.includes(k)).length; assert.ok(shared <= 5 && b.way.length <= a.way.length + 6, `${shared} shared`);
});
const degree = (f: typeof LEVELS[0]["floor"], c: number, r: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => f.isOpen(c, r, c + a, r + b)).length;
/** Cells from each tip of a passage back to the first junction. */
const deadEnds = (name: string) => {
  const { floor, rooms } = LEVELS.find(l => l.name === name)!, out: number[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (rooms[floor.room(c, r)] === "passage" && degree(floor, c, r) === 1) {
    let n = 0, at = [c, r], from = [-1, -1];
    while (degree(floor, at[0], at[1]) < 3) { n++; const go = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [at[0] + a, at[1] + b]).find(q => floor.isOpen(at[0], at[1], q[0], q[1]) && (q[0] !== from[0] || q[1] !== from[1])); if (!go) break; from = at; at = go; }
    out.push(n);
  }
  return out.sort((a, b) => a - b);
};
test("the hallway mazes are full of long dead ends", () => {
  assert.deepEqual(deadEnds("The Servants' Halls"), [4, 4, 4, 4, 5, 5, 5, 5]);
  const twisty = deadEnds("The Secret Passages"); assert.equal(twisty.length, 12); assert.equal(twisty.filter(n => n >= 3).length, 8);
});
test("in the room mazes every room has exactly one door, never onto the hatch hall", () => {
  for (const name of ["The Guest Wing", "The Lonely Wing"]) {
    const { floor, rooms } = LEVELS.find(l => l.name === name)!, doors: Record<string, string[]> = {};
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = floor.room(c, r), o = floor.room(c + a, r + b); if (k !== o && floor.isOpen(c, r, c + a, r + b)) (doors[k] ??= []).push(rooms[o]); }
    for (const [k, kind] of Object.entries(rooms)) if (!["hall", "carpet", "passage"].includes(kind)) { assert.equal(doors[k].length, 1, `${name} ${k} ${kind}`); assert.notEqual(doors[k][0], "hall"); }
  }
});
test("a calm Gulp in the far corner turns towards a step within a second and a half on every floor", () => {
  LEVELS.forEach((lv, l) => { const { m } = listen(l, center(12, 6), 1.45, 99, g => noise(g, 1, 120, 120)); assert.equal(m.state, "hunt", lv.name); });
});
test("a Gulp never dawdles: it keeps patrolling on every floor", () => {
  LEVELS.forEach((lv, l) => { const { g, ps } = begin(1, l); TUNE.catchRadius = 0; const still = g.monsters.map(() => 0); let worst = 0;
    for (let i = 0; i < 1800; i++) { const was = g.monsters.map(m => [m.x, m.y]); g.update(DT, ps); g.monsters.forEach((m, j) => { still[j] = Math.hypot(m.x - was[j][0], m.y - was[j][1]) < 0.05 ? still[j] + DT : 0; worst = Math.max(worst, still[j]); }); }
    TUNE.catchRadius = 54; assert.ok(worst < 1.2, `${lv.name} ${worst}`); });
});
