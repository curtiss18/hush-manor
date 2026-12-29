import { LOOT, ROBOT_COLORS, POWERS, SHIP_COLORS, TUNE, isRobot, isShip } from "./config.ts";
import { LEVELS } from "./levels.ts";
import { CELL, COLS, CORNERS, HATCH, ROWS, cellOf, center, cornerAt, inHouse, zoneAt, type Pt } from "./map.ts";

/** A physical piece resting on the Board right now. */
export interface Piece extends Pt { glyphId: number }
export interface Loot extends Pt { type: number; bob: number }
export interface Player extends Pt {
  glyphId: number; color: string; seat: number; carry: number[]; score: number; caught: boolean;
  piece: Pt | null; sinceStep: number; apart: boolean; heading: number; flash: number; pace: number; ready: boolean;
}
export interface Noise extends Pt { /** Who or what made it: a piece's glyph number. */
  source: number; loud: number; r: number; load: number; kind: "step" | "siren"; color: string; heard: Set<Monster> }
export interface Monster extends Pt {
  state: "sleep" | "wander" | "alert" | "hunt" | "search" | "feed"; target: Pt; speed: number; timer: number;
  /** 0 calm, 1 enraged. */
  rage: number; mood: 0 | 1 | 2;
  /** The sound it is following, and how strongly that still holds its attention. */
  prey: number | null; bearing: number; hold: number; quiet: number;
  heading: number; stride: number; gait: number;
  /** Cells it means to walk through, and the target that was planned for. */
  way: number[]; wayTo: Pt | null;
  /** Where the sound it is hunting really came from. */
  heard: Pt;
}
export interface Ship extends Pt { glyphId: number; cooldown: number; pulses: number; next: number; down: boolean }
export type GameEvent = { type: "join" | "start" | "step" | "pickup" | "full" | "bank" | "alert" | "rage" | "caught" | "siren" | "torch" | "nap" | "turbo" | "bright" | "clear" | "end"; x: number; y: number; amount: number };
/** gather: everyone returns to their corner. clear: a floor was just emptied. */
export type Phase = "gather" | "play" | "clear" | "over";
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export class Game {
  phase: Phase = "gather";
  /** Index into LEVELS. */
  level = 0;
  /** Where a new game begins. Players may join on this floor only. */
  first = 0;
  won = false;
  /** Corners in use. */
  seats = [0, 1, 2, 3];
  /** The first floor waits for go() instead of counting down. */
  manual = false;
  countdown = TUNE.countdownSeconds;
  overFor = 0;
  players: Player[] = [];
  loot: Loot[] = [];
  monsters: Monster[] = [];
  noises: Noise[] = [];
  ships = new Map<number, Ship>();
  /** Seconds left of each ship's effect. */
  torch = 0; turbo = 0;
  events: GameEvent[] = [];
  rnd: () => number;
  private waited = 0;
  constructor(rnd: () => number = Math.random) { this.rnd = rnd; }
  get lv() { return LEVELS[this.level]; }
  get floor() { return this.lv.floor; }
  /** Treasure not yet banked, lying around or being carried. */
  get lootLeft() { return this.loot.length + this.players.reduce((s, p) => s + p.carry.length, 0); }

  static load(p: Player) { return p.carry.reduce((s, t) => s + LOOT[t].weight, 0); }
  static haul(carry: number[]) { return Math.round(carry.reduce((s, t) => s + LOOT[t].value, 0) * (1 + TUNE.haulBonus * Math.max(0, carry.length - 1)) / 10) * 10; }
  static topSpeed(load: number) { return TUNE.walkSpeed / (1 + TUNE.loadDrag * load); }
  /** pace: 0 (creeping) to 1 (as fast as this load allows) */
  static loudness(load: number, pace: number) { return (TUNE.stepLoudness + TUNE.loudnessPerLoad * load) * (TUNE.sneakFactor + (1 - TUNE.sneakFactor) * pace); }
  static huntSpeed(level: number, load: number) { return LEVELS[level].hunt + LEVELS[level].huntPerLoad * load; }
  get total() { return this.players.reduce((s, p) => s + p.score, 0); }

  private emit(type: GameEvent["type"], at: Pt, amount = 0) { this.events.push({ type, x: at.x, y: at.y, amount }); }
  private pick<T>(a: T[]): T { return a[Math.floor(this.rnd() * a.length)]; }

  /** Back to the bottom of the house with nobody in it. */
  restart() { this.players = []; this.won = false; this.enter(this.first); }

  private enter(level: number) {
    this.level = level; this.phase = "gather"; this.countdown = TUNE.countdownSeconds; this.waited = 0;
    this.loot = []; this.monsters = []; this.noises = []; this.torch = 0; this.turbo = 0;
    for (const s of this.ships.values()) { s.cooldown = 0; s.pulses = 0; }
    for (const p of this.players) Object.assign(p, CORNERS[p.seat], { caught: false, carry: [], ready: false, apart: false, sinceStep: 0, pace: 0 });
  }

  /** `pieces` is everything on the glass this frame. */
  update(dt: number, pieces: Piece[]) {
    dt = Math.min(dt, 0.05);
    if (this.phase === "gather") this.gather(dt, pieces);
    else if (this.phase === "play") this.play(dt, pieces);
    else if (this.phase === "clear") { if ((this.countdown -= dt) <= 0) this.enter(this.level + 1); }
    else this.overFor += dt;
    if (this.phase !== "play") this.wasDown = new Set(pieces.map(p => p.glyphId)); // a ship must be set down during play to sound
  }

  private gather(dt: number, pieces: Piece[]) {
    let changed = false;
    if (this.level === this.first) {
      // A robot standing in a corner joins
      const n = this.players.length;
      this.players = this.players.filter(p => pieces.some(q => q.glyphId === p.glyphId && zoneAt(q) === p.seat));
      changed = this.players.length !== n;
      for (const q of pieces) {
        const seat = zoneAt(q); if (!isRobot(q.glyphId) || !this.seats.includes(seat) || this.players.some(p => p.seat === seat || p.glyphId === q.glyphId)) continue;
        this.players.push({ glyphId: q.glyphId, ...CORNERS[seat], color: ROBOT_COLORS[q.glyphId], seat, carry: [], score: 0, caught: false, piece: q, sinceStep: 0, apart: false, heading: 0, flash: 0, pace: 0, ready: false });
      }
    }
    for (const p of this.players) {
      p.piece = pieces.find(q => q.glyphId === p.glyphId) ?? null;
      const ready = !!p.piece && zoneAt(p.piece) === p.seat;
      if (ready && !p.ready) this.emit("join", p);
      changed ||= ready !== p.ready; p.ready = ready;
    }
    const here = this.players.filter(p => p.ready).length;
    if (here) this.waited += dt; else this.waited = 0;
    if (changed || !here || (this.manual && this.level === this.first) || (here < this.players.length && this.waited < TUNE.absentSeconds)) this.countdown = TUNE.countdownSeconds;
    else if ((this.countdown -= dt) <= 0) this.start();
  }

  /** Everyone standing in a corner is in; begin. */
  go() { if (this.phase === "gather" && this.players.some(p => p.ready)) { this.players = this.players.filter(p => p.ready); this.start(); } }

  private start() {
    this.phase = "play"; this.overFor = 0; this.seen.clear(); this.misread.clear(); this.settled.clear();
    const lv = this.lv, n = lv.loot + lv.lootPerPlayer * this.players.length;
    for (let i = 0; i < n; i++) this.spawnLoot();
    for (let i = 0; i < lv.monsters; i++) {
      // Far from every player first, then spread out
      let best = HATCH, far = -1;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const at = center(c, r); if (this.floor.room(c, r) === "h") continue;
        const d = Math.min(...this.players.map(p => dist(p, at))) + Math.min(420, ...this.monsters.map(m => dist(m, at))) * 1.5 + this.rnd() * 120;
        if (d > far) { far = d; best = at; }
      }
      this.monsters.push({ ...best, state: "wander", target: best, way: [], wayTo: null, heard: best, speed: 0, rage: 0, mood: 0, prey: null, bearing: 0, hold: 0, quiet: 0, timer: 0, heading: this.rnd() * 6, stride: 0, gait: 1 - i * 0.07 });
    }
    this.visited.fill(0); this.clock = 0; for (const m of this.monsters) m.target = this.wanderTarget(m);
    this.emit("start", HATCH);
  }

  private spawnLoot() {
    const free: Pt[] = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = center(c, r);
      if (!["hall", "carpet"].includes(this.lv.rooms[this.floor.room(c, r)]) && cornerAt(p) < 0 && !this.loot.some(l => dist(l, p) < 100) && !this.players.some(q => dist(q, p) < 260)) free.push(p);
    }
    if (!free.length) return;
    const p = this.pick(free), roll = this.rnd();
    this.loot.push({ x: p.x + (this.rnd() - 0.5) * 50, y: p.y + (this.rnd() - 0.5) * 50, type: roll < 0.45 ? 0 : roll < 0.8 ? 1 : 2, bob: this.rnd() * 6 });
  }

  private makeNoise(source: number, at: Pt, loud: number, load: number, kind: Noise["kind"], color: string) {
    this.noises.push({ x: at.x, y: at.y, source, loud, r: 0, load, kind, color, heard: new Set() });
  }

  /** Top speed right now, counting the load and any turbo. */
  speedOf(p: Player) { return Game.topSpeed(Game.load(p)) * (this.turbo > 0 ? TUNE.turboBoost : 1); }

  private play(dt: number, pieces: Piece[]) {
    this.torch = Math.max(0, this.torch - dt); this.turbo = Math.max(0, this.turbo - dt);
    for (const p of this.players) this.movePlayer(p, dt, pieces);
    this.moveShips(dt, pieces);
    for (const n of this.noises) n.r += TUNE.soundSpeed * dt;
    this.clock += dt; for (const m of this.monsters) this.moveMonster(m, dt);
    this.noises = this.noises.filter(n => n.r < TUNE.soundRange);
    if (this.players.every(p => p.caught)) this.end(false);
    else if (!this.lootLeft) {
      if (this.level === LEVELS.length - 1) this.end(true);
      else { this.phase = "clear"; this.countdown = TUNE.clearSeconds; this.noises = []; this.emit("clear", HATCH); }
    }
  }
  private end(won: boolean) { this.phase = "over"; this.won = won; this.overFor = 0; this.noises = []; this.emit("end", HATCH, won ? 1 : 0); }

  private movePlayer(p: Player, dt: number, pieces: Piece[]) {
    p.piece = pieces.find(q => q.glyphId === p.glyphId) ?? null;
    p.flash = Math.max(0, p.flash - dt);
    if (p.caught) return;
    const load = Game.load(p), top = this.speedOf(p);
    p.apart = false;
    let moved = 0;
    if (p.piece) {
      const dx = p.piece.x - p.x, dy = p.piece.y - p.y, d = Math.hypot(dx, dy);
      p.apart = d > 95;
      if (d > 4 && d <= TUNE.leash) {
        const ox = p.x, oy = p.y, step = Math.min(d, top * dt);
        p.x += (dx / d) * step; p.y += (dy / d) * step;
        this.floor.collide(p, TUNE.explorerRadius);
        moved = Math.hypot(p.x - ox, p.y - oy);
        if (moved > 0.2) p.heading = Math.atan2(dy, dx);
      }
    }
    // Pace is smoothed: a hand creeping a robot moves in tiny bursts that would otherwise read as running.
    p.pace += (moved / (top * dt) - p.pace) * Math.min(1, dt * 7);
    if ((p.sinceStep += moved) >= TUNE.stride) {
      p.sinceStep = 0;
      const loud = Game.loudness(load, Math.min(1, p.pace));
      this.makeNoise(p.glyphId, p, loud, load, "step", p.color); this.emit("step", p, loud);
    }
    for (const l of [...this.loot]) if (dist(l, p) < TUNE.pickupRadius) {
      if (Game.load(p) + LOOT[l.type].weight > TUNE.maxLoad) { if (!p.flash) { p.flash = 1; this.emit("full", p); } continue; }
      p.carry.push(l.type); this.loot.splice(this.loot.indexOf(l), 1); this.emit("pickup", l, LOOT[l.type].value);
    }
    if (p.carry.length && dist(p, HATCH) < 75) {
      const v = Game.haul(p.carry);
      p.score += v; p.carry = []; this.emit("bank", HATCH, v);
    }
  }

  /** Where each player's robot was last seen, and how long it has been off the board. */
  private seen = new Map<number, Pt & { gone: number }>();
  /** Ships that sounded while every robot was accounted for: certainly ships. */
  private sure = new Set<number>();
  /** Numbers judged to be a misread robot. They stay silent until lifted. */
  private misread = new Set<number>();
  /** How long each possible ship has been standing there. */
  private settled = new Map<number, number>();
  private looksLikeRobot(q: Piece) {
    return !this.sure.has(q.glyphId) && this.players.some(p => {
      const s = this.seen.get(p.glyphId); return !!s && s.gone > 0 && s.gone < TUNE.misreadSeconds && (p.caught || dist(s, q) < TUNE.misreadReach);
    });
  }

  /** Setting a ship down sets off its power. */
  private moveShips(dt: number, pieces: Piece[]) {
    for (const p of this.players) { const q = pieces.find(o => o.glyphId === p.glyphId), s = this.seen.get(p.glyphId); if (q) this.seen.set(p.glyphId, { x: q.x, y: q.y, gone: 0 }); else if (s) s.gone += dt; }
    for (const id of [...this.misread, ...this.settled.keys()]) if (!pieces.some(q => q.glyphId === id)) { this.misread.delete(id); this.settled.delete(id); }
    for (const s of this.ships.values()) { s.down = false; s.cooldown = Math.max(0, s.cooldown - dt); }
    for (const q of pieces) {
      if (!isShip(q.glyphId) || !inHouse(q)) continue;
      if (!this.wasDown.has(q.glyphId)) {
        if (!this.settled.has(q.glyphId) && this.looksLikeRobot(q)) this.misread.add(q.glyphId);
        const t = (this.settled.get(q.glyphId) ?? 0) + dt; this.settled.set(q.glyphId, t);
        if (this.misread.has(q.glyphId) || t < TUNE.shipSettle) continue;
        if (this.players.every(p => pieces.some(o => o.glyphId === p.glyphId))) this.sure.add(q.glyphId);
      }
      let s = this.ships.get(q.glyphId);
      if (!s) { s = { glyphId: q.glyphId, x: q.x, y: q.y, cooldown: 0, pulses: 0, next: 0, down: true }; this.ships.set(q.glyphId, s); }
      const placed = !this.wasDown.has(q.glyphId); // one already standing there when play began stays quiet
      s.x = q.x; s.y = q.y; s.down = true;
      if (placed && s.cooldown <= 0) this.fire(s);
      if (s.pulses > 0 && (s.next -= dt) <= 0) { s.pulses--; s.next = 0.7; this.makeNoise(s.glyphId, s, TUNE.sirenLoudness, TUNE.sirenLoad, "siren", SHIP_COLORS[s.glyphId]); this.emit("siren", s); }
    }
    this.wasDown = new Set([...this.ships.values()].filter(s => s.down).map(s => s.glyphId));
  }
  private wasDown = new Set<number>();
  private fire(s: Ship) {
    const power = POWERS[s.glyphId];
    if (power === "torch" && !this.lv.fog) { this.emit("bright", s); return; } // nothing to light up, so it keeps its charge
    s.cooldown = TUNE.sirenCooldown;
    if (power === "siren") { s.pulses = TUNE.sirenPulses; s.next = 0; return; }
    if (power === "torch") this.torch = TUNE.torchSeconds; else if (power === "turbo") this.turbo = TUNE.turboSeconds;
    else for (const m of this.monsters) { m.state = "sleep"; m.timer = TUNE.napSeconds; m.rage = 0; m.mood = 0; m.hold = 0; m.prey = null; }
    this.emit(power, s);
  }

  /** Every monster hears every sound once the wave reaches it. Being heard again and again is what makes it dangerous. */
  private hear(m: Monster, n: Noise) {
    const d = dist(n, m), bearing = Math.atan2(n.y - m.y, n.x - m.x);
    const anger = this.lv.temper * (n.loud / TUNE.stepLoudness) * (1 - TUNE.distanceFade * Math.min(1, d / TUNE.soundRange));
    const turn = Math.abs(Math.atan2(Math.sin(bearing - m.bearing), Math.cos(bearing - m.bearing))) * 180 / Math.PI;
    const same = m.prey === n.source || (m.prey !== null && turn < TUNE.sameDirection);
    if (!same) {
      if (anger < m.hold) return; // still fixed on something louder
      m.rage *= 0.5; // a new direction throws it off
    }
    m.prey = n.source; m.bearing = bearing; m.hold = Math.max(m.hold, anger); m.quiet = 0;
    m.rage = Math.min(1, m.rage + anger); const target = this.huntTarget(m, n);
    if (!target) { if (m.state === "hunt" || m.state === "alert") { m.state = "wander"; m.target = this.wanderTarget(m); } return; } // someone closer has it: keep to its own patch
    m.target = target;
    m.speed = this.lv.wander + (Game.huntSpeed(this.level, n.load) - this.lv.wander) * m.rage;
    if (m.state === "hunt" || m.state === "alert") return;
    if (m.rage > 0.2) m.state = "hunt"; else { m.state = "alert"; m.timer = this.lv.reaction; }
  }

  private moveMonster(m: Monster, dt: number) {
    const lv = this.lv;
    m.quiet += dt; m.hold *= 0.5 ** (dt / 3);
    m.rage = Math.max(0, m.rage - (m.quiet > TUNE.silence ? TUNE.silentFade : TUNE.rageFade) * dt);
    const deaf = m.state === "feed" || m.state === "sleep"; // what passes while it naps is missed for good
    for (const n of this.noises) if (!n.heard.has(m) && n.r >= dist(n, m)) { n.heard.add(m); if (!deaf) this.hear(m, n); }
    if (m.mood < 2 && m.rage > 0.8) { m.mood = 2; this.emit("rage", m); }
    else if (m.mood < 1 && m.rage > 0.35) { m.mood = 1; this.emit("alert", m); }
    else if (m.mood === 2 && m.rage < 0.6) m.mood = 1;
    else if (m.mood === 1 && m.rage < 0.2) m.mood = 0;
    if (m.state === "alert") {
      m.heading = Math.atan2(m.target.y - m.y, m.target.x - m.x);
      if ((m.timer -= dt) <= 0) m.state = "hunt";
    } else if (m.state === "sleep" || m.state === "search" || m.state === "feed") {
      if ((m.timer -= dt) <= 0) { m.state = "wander"; m.prey = null; m.target = this.wanderTarget(m); }
    } else {
      const { c, r } = cellOf(m); this.visited[r * COLS + c] = this.clock;
      const goal = this.nextStep(m), d = dist(goal, m), step = (m.state === "hunt" ? m.speed * (dist(m.target, m.heard) > CELL ? TUNE.cutOffPace : 1) : lv.wander * m.gait) * this.crowding(m) * dt;
      if (d > 0.5) m.heading = Math.atan2(goal.y - m.y, goal.x - m.x);
      if (d <= step) { m.x = goal.x; m.y = goal.y; } else { m.x += ((goal.x - m.x) / d) * step; m.y += ((goal.y - m.y) / d) * step; }
      m.stride += step;
      if (dist(m, m.target) < 6) { m.state = "search"; m.timer = TUNE.searchSeconds; }
    }
    if (m.state !== "sleep" && m.state !== "feed") for (const p of this.players) if (!p.caught && dist(p, m) < TUNE.catchRadius) {
      p.caught = true; this.emit("caught", p);
      const { c, r } = cellOf(p), o = center(c, r);
      p.carry.forEach((type, i) => this.loot.push({ x: o.x + Math.cos(i * 2.4) * 38, y: o.y + Math.sin(i * 2.4) * 38, type, bob: i }));
      p.carry = []; m.state = "feed"; m.timer = 3; m.rage = 0; m.prey = null; m.hold = 0;
      break;
    }
  }

  /* ---------- The pack: they share the floor instead of trailing after each other ---------- */
  /** When each cell was last walked through by a monster. */
  private visited = new Float32Array(COLS * ROWS); private clock = 0;
  private others(m: Monster) { return this.monsters.filter(o => o !== m && o.state !== "sleep" && o.state !== "feed"); }
  /** Those with first call on a route: whoever is nearer the sound when hunting together, otherwise a fixed order. */
  private ahead(m: Monster) {
    const f = this.floor, i = this.monsters.indexOf(m);
    return this.others(m).filter(o => {
      if (m.state !== "hunt" || o.state !== "hunt" || o.prey !== m.prey) return o.state === "hunt" && m.state !== "hunt" ? true : this.monsters.indexOf(o) < i;
      const a = f.steps(o, m.heard), b = f.steps(m, m.heard); return a < b || (a === b && this.monsters.indexOf(o) < i);
    });
  }
  /** Patrol: somewhere the others are not, and that nobody has checked for a while. */
  private wanderTarget(m: Monster): Pt {
    const f = this.floor, rest = this.monsters.filter(o => o !== m); let best: Pt = m, top = -Infinity;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const at = center(c, r); if (f.room(c, r) === "h" || f.steps(m, at) < 2) continue; // always somewhere else
      const stale = Math.min(40, this.clock - this.visited[r * COLS + c]) / 10, apart = Math.min(6, ...rest.flatMap(o => [f.steps(o, at), f.steps(o.target, at)]));
      const score = stale + apart * 1.2 - f.steps(m, at) * 0.3 + this.rnd() * 2.5; if (score > top) { top = score; best = at; }
    }
    return best;
  }
  /** The nearest monster goes straight for the sound. A calm one leaves it to them; an annoyed one moves to cut the maker off, until rage or closeness sends them in too. */
  private huntTarget(m: Monster, n: Noise): Pt | null {
    const f = this.floor, at = { x: n.x, y: n.y }; m.heard = at;
    const lead = this.others(m).filter(o => o.prey === n.source && (f.steps(o, at) < f.steps(m, at) || (f.steps(o, at) === f.steps(m, at) && this.monsters.indexOf(o) < this.monsters.indexOf(m))));
    if (!lead.length || m.mood === 2 || f.steps(m, at) <= 2) return at;
    if (m.mood === 0) return null;
    const held = f.steps(m.target, at); if (m.state === "hunt" && held >= 2 && held <= 4 && lead.every(o => f.steps(o.target, m.target) >= 2)) return m.target; // already heading somewhere useful
    let best: Pt = at, top = -Infinity;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const spot = center(c, r), away = f.steps(spot, at); if (away < 2 || away > 3) continue;
      const score = Math.min(6, ...lead.flatMap(o => [f.steps(o, spot), f.steps(o.target, spot)])) - f.steps(spot, HATCH) * 0.25 - f.steps(m, spot) * 0.35; // favours the way home
      if (score > top) { top = score; best = spot; }
    }
    return best;
  }
  /** Follows a planned route, replanned when the target moves to another cell or the monster enters a new one. */
  private nextStep(m: Monster): Pt {
    const f = this.floor, cell = (p: Pt) => { const { c, r } = cellOf(p); return r * COLS + c; }, here = cell(m), end = cell(m.target);
    if (here === end) return m.target;
    if (!m.wayTo || cell(m.wayTo) !== end || m.way[0] !== here) {
      const extra = new Float32Array(COLS * ROWS);
      for (const o of this.ahead(m)) { extra[cell(o)] += TUNE.sharedRoute * 2; for (const k of o.way) extra[k] += TUNE.sharedRoute; }
      m.way = f.route(m, m.target, extra); m.wayTo = { ...m.target };
    }
    const n = m.way[1] ?? here; return n === end ? m.target : center(n % COLS, (n / COLS) | 0);
  }
  /** Hanging back opens a gap when two end up in the same corridor. */
  private crowding(m: Monster) { return this.ahead(m).some(o => dist(o, m) < TUNE.elbowRoom && dist(o, m.target) < dist(m, m.target)) ? TUNE.hangBack : 1; }
}
