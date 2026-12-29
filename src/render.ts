import { BODY, CREAM, DISPLAY, GOLD, INK, RAGE, TAU, animateHole, box, circle, drawHole, drawLoot, drawRobot, drawShip, inked, newHole, type Ctx, type Hole, type HoleLook } from "./art.ts";
import { COLORS, ROBOT_COLORS, SHIP_COLORS, TUNE, VERSION, isShip } from "./config.ts";
import { Game, type GameEvent, type Monster, type Piece, type Player } from "./game.ts";
import { NIGHT, paintHouse } from "./house.ts";
import { LEVELS } from "./levels.ts";
import { SEAT_ORDER, type Button, type Lobby } from "./lobby.ts";
import { CORNERS, H, HATCH, W, WALL, ZONE, corner, zoneStart, type Floor, type Pt } from "./map.ts";

const layer = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const GREY = "#a99fb5", DUSK = "#271c50";

interface Light { at: Pt; r: number; /** Distance to the first wall in each direction. */ rays: number[] }
const RAYS = 200;
/** What a light can see. `spill` lets it show the walls it lands on; without it the edge stays strictly on this side of them. */
function sightline(path: Path2D, { at, rays }: Light, spill: boolean) {
  for (let i = 0; i < RAYS; i++) { const a = (i / RAYS) * TAU, t = spill ? rays[i] + WALL * 2 : Math.min(rays[i], rays[(i + 1) % RAYS], rays[(i + RAYS - 1) % RAYS]), x = at.x + Math.cos(a) * t, y = at.y + Math.sin(a) * t; if (i) path.lineTo(x, y); else path.moveTo(x, y); }
  path.closePath(); return path;
}

export class View {
  private g: Ctx; private house = paintHouse(0); private painted = 0; private dark; private dg; private glow; private t = 0; private jolt = 0;
  private bursts: { x: number; y: number; age: number; life: number; color: string; size: number; text: string; under: boolean }[] = [];
  private grumbles: { x: number; y: number; age: number }[] = []; private nextGrumble = new WeakMap<Monster, number>();
  /** Little maps for the floor picker. */
  private maps: HTMLCanvasElement[] = [];
  private holes = new WeakMap<object, Hole>(); private steps = new WeakMap<Player, { x: number; y: number; walk: number; moving: number; gone: number }>();
  private star: HoleLook = { x: 0, y: 640, heading: 0, rage: 1, state: "hunt", mood: 2 }; private calmStar: HoleLook = { x: 0, y: 0, heading: 0, rage: 0, state: "wander", mood: 0 };
  debug = false; private calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  constructor(canvas: HTMLCanvasElement, private simulated: boolean) {
    canvas.width = W; canvas.height = H; this.g = canvas.getContext("2d")!;
    [this.dark, this.dg] = layer(W / 2, H / 2);
    const [gl, gg] = layer(256, 256), f = gg.createRadialGradient(128, 128, 10, 128, 128, 128);
    f.addColorStop(0, "rgba(0,0,0,1)"); f.addColorStop(0.7, "rgba(0,0,0,.92)"); f.addColorStop(1, "rgba(0,0,0,0)"); gg.fillStyle = f; gg.fillRect(0, 0, 256, 256); this.glow = gl;
  }
  /** Paint the floor again, for when the lettering has loaded. */
  repaint() { this.painted = -1; }
  event(e: GameEvent) {
    const add = (color: string, size: number, text = "", life = 0.9) => this.bursts.push({ x: e.x, y: e.y, age: 0, life, color, size, text, under: e.type === "alert" || e.type === "rage" });
    if (e.type === "pickup") add(GOLD, 120, `+${e.amount}`); if (e.type === "bank") add(GOLD, 240, `${e.amount} SAVED!`, 1.6);
    if (e.type === "full") add(CREAM, 90, "TOO HEAVY!", 1.1); if (e.type === "join") add(CREAM, 160); if (e.type === "clear") add(GOLD, 900, "", 1.6);
    if (e.type === "torch") add(COLORS[3], 700, "LIGHTS ON!", 1.4); if (e.type === "turbo") add(COLORS[1], 420, "TURBO!", 1.4); if (e.type === "nap") add(COLORS[0], 700, "NAP TIME!", 1.4); if (e.type === "bright") add(CREAM, 60, "ALREADY BRIGHT!", 1.2);
    if (e.type === "caught") { add("#b48cff", 260, "GULP!", 1.8); this.jolt = 0.6; } if (e.type === "alert") add("#b48cff", 60, "HUH?", 1); if (e.type === "rage") { add(RAGE, 240, "GRAAAH!", 1.3); this.jolt = 0.35; }
  }
  /** Chunky outlined lettering. */
  private words(s: string, x: number, y: number, size: number, color = CREAM, font = DISPLAY, max = W - 80) {
    const g = this.g; g.font = `${font === BODY ? "700 " : ""}${size}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.strokeStyle = INK; g.lineWidth = Math.max(6, size * 0.17); g.strokeText(s, x, y, max); g.fillStyle = color; g.fillText(s, x, y, max);
  }
  /** The same words for people on both long sides of the Board. */
  private both(s: string, y: number, size: number, color = CREAM, x = W / 2, font = DISPLAY) { this.words(s, x, y, size, color, font); this.turned(W - x, H - y, () => this.words(s, 0, 0, size, color, font)); }
  private turned(x: number, y: number, f: () => void) { const g = this.g; g.save(); g.translate(x, y); g.rotate(Math.PI); f(); g.restore(); }
  private hole(m: HoleLook, dt: number, floor: Floor | null, size = 1, shown = true) {
    let h = this.holes.get(m); if (!h) this.holes.set(m, h = newHole()); if (dt) animateHole(h, m, this.calm ? dt * 0.4 : dt, floor); if (!shown) return;
    drawHole(this.g, m, h, size, floor);
  }

  draw(game: Game, pieces: Piece[], dt: number, lobby: Lobby) {
    const g = this.g; this.t += dt; this.jolt = Math.max(0, this.jolt - dt); g.setTransform(1, 0, 0, 1, 0, 0);
    const want = lobby.screen === "game" ? game.level : 2;
    if (this.painted !== want) { this.house = paintHouse(want); this.painted = want; this.grumbles = []; }
    if (lobby.screen !== "game") { this.menu(lobby, dt); return; }
    if (this.jolt && !this.calm) g.translate(Math.sin(this.t * 90) * 12 * this.jolt, Math.cos(this.t * 70) * 9 * this.jolt);
    g.drawImage(this.house, 0, 0);
    const playing = game.phase === "play";
    for (const l of game.loot) drawLoot(g, l.x, l.y + Math.sin(this.t * 3 + l.bob) * 4, l.type, 1.35, this.t + l.bob);
    this.lights = this.findLights(game); g.save();
    if (this.lights && !game.torch) { const seen = new Path2D(); for (const l of this.lights) sightline(seen, l, false); g.clip(seen); } // in the fog a Gulp shows only where light truly falls on it
    for (const m of game.monsters) {
      const near = !this.lights || game.torch > 0 || this.lights.some(l => Math.hypot(l.at.x - m.x, l.at.y - m.y) < l.r + 260); this.hole(m, dt, game.floor, 1, near); if (!near || m.state !== "sleep") continue;
      for (let i = 0; i < 3; i++) { const k = (this.t * 0.5 + i / 3) % 1, a = g.globalAlpha; g.globalAlpha = Math.sin(k * Math.PI); this.words("Z", m.x + 34 + k * 30, m.y - 30 - k * 45, 26 + k * 18); g.globalAlpha = a; }
    }
    g.restore();
    if (playing) for (const m of game.monsters) {
      const due = (this.nextGrumble.get(m) ?? 0) - dt; if (due <= 0 && this.lit(game, m) && m.state !== "sleep") this.grumbles.push({ x: m.x, y: m.y, age: 0 });
      this.nextGrumble.set(m, due <= 0 ? 1.7 - m.rage * 1.3 : due); // tummy rumbles, seen only where there is light
    }
    this.grumbles = this.grumbles.filter(c => (c.age += dt) < 0.9);
    for (const c of this.grumbles) { const k = c.age / 0.9; g.globalAlpha = 0.7 * (1 - k); g.strokeStyle = "#b48cff"; g.lineWidth = 6; g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = 60 + k * 110 + Math.sin(a * 9) * 6; g.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r); } g.stroke(); g.globalAlpha = 1; }
    this.shouts(game, dt, true);
    this.darkness(game);
    for (const n of game.noises) { // sound: bold close by, a ripple to the far walls
      const loud = Math.min(1, n.loud / 450), near = Math.max(0, 1 - n.r / (140 + loud * 520)), far = 1 - n.r / TUNE.soundRange;
      g.globalAlpha = near * 0.85 + far * (0.08 + loud * 0.22); g.strokeStyle = n.color; g.lineWidth = 3 + loud * (2 + near * 12); circle(g, n.x, n.y, n.r); g.stroke(); g.globalAlpha = 1;
    }
    for (const s of game.ships.values()) this.ship(s);
    if (game.phase === "gather") this.zones(game, lobby); else for (const p of game.players) this.player(p, game, dt);
    if (this.simulated) for (const q of pieces) this.toy(q, game);
    this.shouts(game, dt, false);
    this.frame(game, lobby); lobby.buttons().forEach(b => this.button(b));
    if (this.debug) for (const q of pieces) { const left = q.x > W / 2; this.words(`#${q.glyphId}`, q.x + (left ? -150 : 150), q.y, 44, "#fff"); }
  }

  private twinkle(x: number, y: number, s: number, a = 1) { const g = this.g; g.globalAlpha = a; g.fillStyle = "#ffe9a0"; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.28 : s, q = i / 8 * TAU; g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } g.closePath(); g.fill(); g.globalAlpha = 1; }

  /** Pops of colour and words. Whatever comes from a Gulp goes under the fog, so it cannot give one away. */
  private shouts(game: Game, dt: number, under: boolean) {
    const g = this.g; this.bursts = this.bursts.filter(b => b.under !== under || (b.age += dt) < b.life);
    for (const b of this.bursts) {
      if (b.under !== under || (under && !this.lit(game, b))) continue;
      const k = b.age / b.life, pop = Math.min(1, k * 5), out = Math.min(1, (1 - k) * 3); g.globalAlpha = out; g.strokeStyle = b.color; g.lineCap = "round"; g.lineWidth = 12 * (1 - k) + 1;
      g.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = 85 + b.size * (1 - (1 - k) ** 2); g.moveTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r); g.lineTo(b.x + Math.cos(a) * (r + 34 * (1 - k)), b.y + Math.sin(a) * (r + 34 * (1 - k))); } g.stroke();
      if (b.text) { const size = 54 * (0.5 + pop * 0.5 + Math.sin(pop * Math.PI) * 0.4), o = 125 + k * 30, x = Math.max(200, Math.min(W - 200, b.x)); this.words(b.text, x, b.y > H - 230 ? b.y - o - 60 : b.y + o, size, b.color); this.turned(x, b.y < 230 ? b.y + o + 60 : b.y - o, () => this.words(b.text, 0, 0, size, b.color)); }
      g.globalAlpha = 1;
    }
  }

  /** Every light in the fog this frame, or null when there is no fog to see through. */
  private lights: Light[] | null = null;
  private findLights(game: Game): Light[] | null {
    if (!game.lv.fog || (game.phase !== "play" && game.phase !== "over")) return null;
    const light = (p: Pt, r: number): Light => ({ at: { x: p.x, y: p.y }, r, rays: Array.from({ length: RAYS }, (_, i) => game.floor.ray(p, (i / RAYS) * TAU, r)) }), out: Light[] = [];
    for (const p of game.players) if (!p.caught || (this.steps.get(p)?.gone ?? 0) < 1.5) out.push(light(p, game.lv.lamp + Math.sin(this.t * 7 + p.seat * 2) * 6));
    return out;
  }
  private lit(game: Game, p: Pt) { return !this.lights || game.torch > 0 || this.lights.some(l => Math.hypot(l.at.x - p.x, l.at.y - p.y) < l.r && game.floor.sees(l.at, p)); }

  private darkness(game: Game) {
    const lv = game.lv, shade = game.phase === "gather" ? (lv.fog ? 1 : 0.72) : lv.fog && game.phase !== "clear" ? 1 - Math.min(1, game.torch / 0.7) : 0; if (!shade) return;
    const d = this.dg; d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = "source-over"; d.clearRect(0, 0, W / 2, H / 2);
    d.fillStyle = lv.fog ? `rgba(0,0,0,${shade})` : `rgba(30,22,74,${shade})`; d.fillRect(0, 0, W / 2, H / 2);
    if (this.lights) {
      d.globalCompositeOperation = "destination-out"; d.scale(0.5, 0.5);
      for (const l of this.lights) { d.save(); d.clip(sightline(new Path2D(), l, true)); d.drawImage(this.glow, l.at.x - l.r, l.at.y - l.r, l.r * 2, l.r * 2); d.restore(); }
    }
    this.g.drawImage(this.dark, 0, 0, W, H);
  }

  /** The quarter circle each robot starts from. It fills with that robot's own colour. */
  private zones(game: Game, lobby: Lobby) {
    const g = this.g, first = game.level === game.first;
    for (const seat of game.seats) {
      const p = game.players.find(q => q.seat === seat), ready = !!p?.ready; if (!p && !first) continue;
      const apex = corner(seat, 0, 0), a0 = zoneStart[seat], beat = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.t * 3.2), color = p?.color ?? CREAM, r = ZONE + (ready ? 0 : beat * 8), at = CORNERS[seat];
      const wedge = (q: number) => { g.beginPath(); g.moveTo(apex.x, apex.y); g.arc(apex.x, apex.y, q, a0, a0 + TAU / 4); g.closePath(); };
      wedge(r); inked(g, ready || p ? color : "#4a3a78", 14); g.globalAlpha = 1;
      if (ready) { g.save(); wedge(r); g.clip(); for (let i = 0; i < 9; i++) { const k = (this.t * 0.35 + i * 0.37) % 1, s = corner(seat, 80 + k * 240, 0.12 + (i * 0.61 % 1) * 1.3); g.globalAlpha = 0.8 * Math.sin(k * Math.PI); g.fillStyle = "#fff"; g.fillRect(s.x - 8, s.y - 8, 16, 16); } g.globalAlpha = 1; g.restore(); }
      else { g.strokeStyle = CREAM; g.lineWidth = 8; g.setLineDash([26, 20]); g.lineDashOffset = -this.t * 40; g.beginPath(); g.arc(apex.x, apex.y, r - 24, a0, a0 + TAU / 4); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; }
      circle(g, at.x, at.y, 70); g.fillStyle = "rgba(43,27,61,.28)"; g.fill(); g.strokeStyle = ready ? "#fff" : CREAM; g.lineWidth = 6; g.stroke();
      if (!ready) { g.save(); g.translate(at.x, at.y); if (at.y < H / 2) g.rotate(Math.PI); g.globalAlpha = 0.6 + beat * 0.4; drawRobot(g, 0, 14, 36 + beat * 3, p?.color ?? "#e9dff5", { time: this.t }); g.restore(); g.globalAlpha = 1; }
      const who = lobby.personAt(seat);
      if (who) { // the name runs round the arc, upright for whoever sits there
        const text = who.name.toUpperCase().slice(0, 14); g.font = `40px ${DISPLAY}`; const width = [...text].reduce((s, c) => s + g.measureText(c).width + 2, 0), R = ZONE + 44; let a = a0 + TAU / 8 - width / R / 2;
        for (const ch of text) { const w = g.measureText(ch).width + 2; a += w / R / 2; g.save(); g.translate(apex.x + Math.cos(a) * R, apex.y + Math.sin(a) * R); g.rotate(a + Math.PI / 2); this.words(ch, 0, 0, 40, p?.color ?? CREAM); g.restore(); a += w / R / 2; }
      }
    }
  }

  private player(p: Player, game: Game, dt: number) {
    const g = this.g, load = Game.load(p); let s = this.steps.get(p); if (!s) this.steps.set(p, s = { x: p.x, y: p.y, walk: 0, moving: 0, gone: 0 });
    const d = Math.hypot(p.x - s.x, p.y - s.y); s.x = p.x; s.y = p.y; s.walk += d * 0.085; s.moving += (Math.min(1, d / Math.max(0.001, dt) / 120) - s.moving) * Math.min(1, dt * 12);
    if (p.caught) { // slurped into the Gulp, then spat out dizzy
      const fed = game.monsters.find(m => m.state === "feed" && Math.hypot(m.x - p.x, m.y - p.y) < 90); if (!s.gone && fed) { const h = this.holes.get(fed); if (h) h.gulp = 1.2; } s.gone += dt;
      const k = s.gone / 0.8, back = Math.min(1, (s.gone - 2.6) * 4);
      if (k < 1 && fed) { g.save(); g.translate(p.x + (fed.x - p.x) * k, p.y + (fed.y - p.y) * k); g.rotate(k * k * 12); drawRobot(g, 0, 0, 32 * (1 - k) + 1, p.color, { dizzy: true, time: this.t }); g.restore(); }
      else if (back > 0) { g.globalAlpha = 0.85; drawRobot(g, p.x, p.y, 28 * back, GREY, { dizzy: true, time: this.t }); g.globalAlpha = 1; for (let i = 0; i < 3; i++) this.twinkle(p.x + Math.cos(this.t * 3 + i * 2.1) * 38, p.y - 52 + Math.sin(this.t * 3 + i * 2.1) * 10, 10); }
      return;
    }
    s.gone = 0;
    if (p.piece && p.apart) { // the hand has outrun the player, or gone through a wall
      const far = Math.hypot(p.piece.x - p.x, p.piece.y - p.y) > TUNE.leash; g.strokeStyle = far ? RAGE : p.color; g.lineWidth = 9; g.setLineDash([2, 20]); g.lineCap = "round"; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.piece.x, p.piece.y); g.stroke(); g.setLineDash([]);
      if (far) { circle(g, p.x, p.y, 88 + Math.sin(this.t * 8) * 12); g.stroke(); }
    }
    if (game.phase === "play" && !p.piece) { g.strokeStyle = p.color; g.lineWidth = 7; g.setLineDash([16, 14]); circle(g, p.x, p.y, 116 + Math.sin(this.t * 5) * 6); g.stroke(); g.setLineDash([]); }
    // Everything a player must read sits outside the footprint of the plastic robot
    g.lineWidth = 18; g.strokeStyle = INK; circle(g, p.x, p.y, 94); g.stroke(); g.lineWidth = 9; g.strokeStyle = p.color; g.stroke();
    if (load) { g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 22; const end = -Math.PI / 2 + TAU * load / TUNE.maxLoad; g.beginPath(); g.arc(p.x, p.y, 94, -Math.PI / 2, end); g.stroke(); g.strokeStyle = load > 5 ? RAGE : GOLD; g.lineWidth = 12; g.stroke(); }
    if (game.turbo > 0) { // whoosh
      g.lineCap = "round"; g.strokeStyle = COLORS[1]; g.lineWidth = 7; g.globalAlpha = Math.min(1, game.turbo * 2) * (0.35 + s.moving * 0.65);
      for (let i = -2; i <= 2; i++) { const a = p.heading + Math.PI + i * 0.3, r = 112 + (this.t * 260 + i * 37 + 200) % 34, l = 26 + s.moving * 30; g.beginPath(); g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); g.lineTo(p.x + Math.cos(a) * (r + l), p.y + Math.sin(a) * (r + l)); g.stroke(); }
      g.globalAlpha = 1;
    }
    drawRobot(g, p.x, p.y, 30, p.color, { look: p.heading, walk: s.walk, moving: s.moving, time: this.t });
    p.carry.forEach((t, i) => { const a = -Math.PI / 2 + i * 0.56 + this.t * 0.3; drawLoot(g, Math.max(48, Math.min(W - 48, p.x + Math.cos(a) * 128)), Math.max(48, Math.min(H - 48, p.y + Math.sin(a) * 128 + Math.sin(s.walk * 2 + i) * 5 * s.moving)), t, 0.9, this.t + i); });
  }
  private ship(s: { glyphId: number; x: number; y: number; cooldown: number; pulses: number; down: boolean }) {
    if (!s.down) return; const g = this.g; g.lineWidth = 20; g.strokeStyle = INK; circle(g, s.x, s.y, 94); g.stroke(); g.lineCap = "round"; g.lineWidth = 11;
    g.strokeStyle = s.pulses ? "#fff" : s.cooldown ? GREY : SHIP_COLORS[s.glyphId]; g.beginPath(); g.arc(s.x, s.y, 94, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0.001, 1 - s.cooldown / TUNE.sirenCooldown)); g.stroke();
  }
  /** Browser only: a stand-in for the plastic piece. */
  private toy(q: Piece, game: Game) {
    const g = this.g, p = game.players.find(o => o.glyphId === q.glyphId), c = p?.color ?? ROBOT_COLORS[q.glyphId] ?? SHIP_COLORS[q.glyphId] ?? GREY;
    if (p?.caught) return; const step = p && this.steps.get(p), on = p && game.phase === "play" && Math.hypot(q.x - p.x, q.y - p.y) < 60;
    if (on) return; // the player itself is standing here
    if (p && game.phase === "play") { g.strokeStyle = c; g.lineWidth = 7; g.lineCap = "round"; g.setLineDash([2, 20]); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.6; }
    if (isShip(q.glyphId)) drawShip(g, q.x, q.y, 44, c, this.t); else drawRobot(g, q.x, q.y + 8, 38, c, { time: this.t, walk: step?.walk }); g.globalAlpha = 1;
  }

  private pill(x: number, y: number, w: number, h: number, fill: string) { box(this.g, x - w / 2, y - h / 2, w, h, h / 2); inked(this.g, fill, 7); }
  private frame(game: Game, lobby: Lobby) {
    const g = this.g, n = game.level + 1, of = LEVELS.length;
    if (game.phase === "gather") {
      const first = game.level === game.first, ready = game.players.filter(p => p.ready).length;
      if (first) { const all = ready === game.seats.length; this.both(all ? "ALL ABOARD!" : "PLACE YOUR BOTS", 345 + 520, 84, all ? GOLD : CREAM); this.both(all ? "Keep your ships handy, then tap Start." : `Stand a robot in ${game.seats.length > 1 ? "each corner" : "the corner"}.`, 345 + 600, 38, CREAM, W / 2, BODY); }
      else { this.both(game.lv.name.toUpperCase(), 800, 96, GOLD); this.both(`Floor ${n} of ${of}. ${game.lv.hint}`, 880, 40, CREAM, W / 2, BODY); this.both(ready && game.countdown < TUNE.countdownSeconds ? `Starting in ${Math.ceil(game.countdown)}!` : "Bots, back to your corners!", 950, 48); }
      return;
    }
    // The gold frame shrinks as the floor empties, so progress reads from every seat
    const total = game.lv.loot + game.lv.lootPerPlayer * game.players.length, left = game.lootLeft, L = 2 * (W - 28 + H - 28);
    g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = 20; g.strokeRect(14, 14, W - 28, H - 28); if (left) { g.strokeStyle = GOLD; g.lineWidth = 10; g.setLineDash([Math.max(1, L * left / total - 10), L]); g.strokeRect(14, 14, W - 28, H - 28); g.setLineDash([]); }
    if (game.phase === "play" || game.phase === "clear") {
      for (const y of [H - 36, 36]) this.pill(W / 2, y, 420, 58, DUSK);
      this.both(left ? `${left} TREASURE${left === 1 ? "" : "S"} LEFT` : "ALL CLEAR!", H - 35, 36);
      for (const p of game.players) { const x = [330, 1590, 1370, 550][p.seat]; for (const [cx, cy] of [[x, H - 36], [W - x, 36]]) this.pill(cx, cy, 180, 56, p.color); this.both(String(p.score), H - 35, 38, "#fff", x); }
      if (game.phase === "clear") { g.fillStyle = "rgba(30,22,74,.6)"; g.fillRect(0, 0, W, H); this.confetti(); this.both("SQUEAKY CLEAN!", 740, 130, GOLD); this.both(`Going up: ${LEVELS[n].name}`, 850, 60); game.players.forEach((p, i, a) => drawRobot(g, W / 2 + (i - (a.length - 1) / 2) * 150, HATCH.y - Math.abs(Math.sin(this.t * 6 + i)) * 40, 48, p.color, { dizzy: p.caught, time: this.t })); }
      return;
    }
    g.fillStyle = "rgba(30,22,74,.9)"; g.fillRect(0, 0, W, H); if (game.won) this.confetti();
    this.words(game.won ? "MANOR EMPTIED!" : "GULPED!", W / 2, 190, 170, game.won ? GOLD : "#b48cff"); this.words(game.won ? game.first ? "You cleared the top floor" : `You cleared all ${of} floors` : `You made it to floor ${n} of ${of}, ${game.lv.name}`, W / 2, 320, 46, CREAM, BODY);
    this.words(`${game.total}`, W / 2, 440, 120, GOLD); this.words(game.players.length > 1 ? "in treasure together" : "in treasure", W / 2, 525, 40, CREAM, BODY);
    const best = Math.max(...game.players.map(p => p.score));
    [...game.players].sort((p, q) => SEAT_ORDER.indexOf(p.seat) - SEAT_ORDER.indexOf(q.seat)).forEach((p, i, a) => { const x = W / 2 + (i - (a.length - 1) / 2) * 300, y = 700; drawRobot(g, x, y - (p.caught ? 0 : Math.abs(Math.sin(this.t * 5 + i)) * 24), 62, p.color, { dizzy: p.caught, time: this.t }); if (a.length > 1) { if (best && p.score === best) drawLoot(g, x, y - 122, 1, 1.5, this.t); this.words(String(p.score), x, 800, 48, p.color); this.words(lobby.personAt(p.seat)?.name ?? "", x, 850, 32, CREAM, BODY, 280); } });
  }
  private confetti() { const g = this.g; for (let i = 0; i < 60; i++) { const y = (this.t * (140 + i % 7 * 30) + i * 97) % (H + 60) - 30; g.save(); g.translate((i * 211 + Math.sin(this.t * 2 + i) * 40) % W, y); g.rotate(this.t * 3 + i); g.fillStyle = [...COLORS, CREAM][i % 5]; g.fillRect(-9, -6, 18, 12); g.restore(); } }

  /* ---------- Menus ---------- */
  private menu(lobby: Lobby, dt: number) {
    const g = this.g; g.fillStyle = NIGHT; g.fillRect(0, 0, W, H);
    if (lobby.screen === "title") {
      g.drawImage(this.house, 0, 0); g.fillStyle = "rgba(16,9,40,.4)"; g.fillRect(0, 0, W, H);
      const span = W + 1500, lead = (this.t * 230) % span - 100; // the chase: four bots, one very cross Gulp
      COLORS.forEach((c, i) => { const x = lead - i * 145; drawRobot(g, x, 640 + (i % 2) * 24, 48, c, { look: i ? 0 : Math.PI, walk: this.t * 13 + i * 1.6, moving: 1, time: this.t }); drawLoot(g, x + 6, 548 + (i % 2) * 24 + Math.sin(this.t * 13 + i) * 6, i % 3, 1.1, this.t); });
      this.star.x = lead - 850; this.star.y = 645 + Math.sin(this.t * 2) * 14; this.hole(this.star, dt, null, 1.7);
      const say = "HUSH MANOR"; g.font = `230px ${DISPLAY}`; let x = W / 2 - [...say].reduce((s, c) => s + g.measureText(c).width, 0) / 2;
      [...say].forEach((ch, i) => { g.font = `230px ${DISPLAY}`; const w = g.measureText(ch).width, hop = this.calm ? 0 : Math.sin(this.t * 2.6 + i * 0.6) * 12; g.save(); g.translate(x + w / 2, 270 + hop); g.rotate(Math.sin(i * 2.3) * 0.06); g.fillStyle = INK; this.words(ch, 0, 12, 230, INK); this.words(ch, 0, 0, 230, i < 4 ? GOLD : CREAM); g.restore(); x += w; });
      this.words(`Version ${VERSION}`, W - 150, H - 45, 28, CREAM, BODY);
      this.words("Tiptoe in. Grab the loot. Don't wake the Gulp!", W / 2, 450, 46, CREAM, BODY);
    } else {
      g.fillStyle = DUSK; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(180,150,255,.055)"; for (let i = -2; i < 16; i++) { const x = i * 140 + (this.t * 20) % 140; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, 0); g.lineTo(x - 230, H); g.lineTo(x - 300, H); g.fill(); }
      if (lobby.screen === "players") { this.words("WHO'S SNEAKING IN?", W / 2, 150, 110, GOLD); this.words("Add up to 4 players", W / 2, 250, 44, CREAM, BODY); }
      else if (lobby.screen === "floors") {
        this.words("PICK A FLOOR", W / 2, 110, 110, GOLD); this.words("The higher you start, the harder it gets.", W / 2, 205, 42, CREAM, BODY);
        const next = LEVELS.findIndex((_, i) => !this.maps[i]); if (next >= 0) { const [c, m] = layer(312, 176); m.imageSmoothingQuality = "high"; m.drawImage(paintHouse(next), 0, 0, 312, 176); this.maps[next] = c; } // one a frame, so the screen opens at once
      } else this.how(dt);
    }
    lobby.buttons().forEach(b => this.button(b));
  }
  private how(dt: number) {
    const g = this.g, t = this.t; this.words("HOW TO PLAY", W / 2, 105, 100, GOLD);
    const cards: [string, string[], (x: number, y: number) => void][] = [
      ["SNEAK", ["Slide your robot through", "the doors. Walls stop you!"], (x, y) => { drawRobot(g, x + Math.sin(t * 1.5) * 70, y, 52, COLORS[0], { look: Math.cos(t * 1.5) > 0 ? 0 : Math.PI, walk: t * 9, moving: 1, time: t }); }],
      ["GRAB", ["Drop every treasure down the", "middle hatch to go up a floor."], (x, y) => { for (let i = 0; i < 3; i++) drawLoot(g, x - 100 + i * 100, y - Math.abs(Math.sin(t * 3 + i)) * 26, i, 1.9, t); }],
      ["SHHH!", ["Big loads are slow and noisy.", "Creep, or stand still, to hide."], (x, y) => { for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i / 3) % 1; g.globalAlpha = 1 - k; g.strokeStyle = COLORS[2]; g.lineWidth = 9; circle(g, x, y, 40 + k * 90); g.stroke(); } g.globalAlpha = 1; drawRobot(g, x, y, 46, COLORS[2], { walk: t * 9, moving: 1, time: t }); }],
      ["THE GULP", ["It can't see, but it hears", "everything. Noise makes it mad!"], (x, y) => { Object.assign(this.calmStar, { x, y, rage: 0.5 - 0.5 * Math.cos(t * 0.8), heading: 0 }); this.hole(this.calmStar, dt, null, 0.72); }],
      ["SHIPS", ["Plop one down to use its trick.", "One minute to recharge."], (x, y) => { [["SIREN", 5], ["TORCH", 6], ["NAP", 7], ["TURBO", 8]].forEach(([name, id], i) => { const sx = x + (i - 1.5) * 128, c = SHIP_COLORS[id as number]; drawShip(g, sx, y - 22 + Math.sin(t * 3 + i) * 5, 36, c, t + i); this.words(name as string, sx, y + 42, 26, c); }); }],
      ["GULPED?", ["You're back next floor, as long", "as one bot is still sneaking."], (x, y) => { drawRobot(g, x, y, 52, COLORS[3], { dizzy: true, time: t }); for (let i = 0; i < 3; i++) this.twinkle(x + Math.cos(t * 3 + i * 2.1) * 70, y - 90 + Math.sin(t * 3 + i * 2.1) * 16, 15); }],
    ];
    cards.forEach(([title, lines, art], i) => { const x = W / 2 + (i % 3 - 1) * 580, y = 345 + Math.floor(i / 3) * 370; box(g, x - 270, y - 165, 540, 345, 40); inked(g, "#43367e", 8); g.save(); box(g, x - 266, y - 161, 532, 337, 36); g.clip(); art(x, y - 45); g.restore(); this.words(title, x, y + 58, 48, GOLD); lines.forEach((l, j) => this.words(l, x, y + 106 + j * 38, 31, CREAM, BODY, 510)); });
  }
  private button(b: Button) {
    const g = this.g, x = b.x + b.w / 2, y = b.y + b.h / 2, beat = this.calm ? 0 : Math.sin(this.t * 5) * 0.025; g.save(); g.translate(x, y);
    if (b.look === "card") {
      const live = !!b.person || b.next; g.globalAlpha = live ? 1 : 0.45; if (b.next) g.scale(1 + beat, 1 + beat);
      box(g, -b.w / 2, -b.h / 2, b.w, b.h, 44); inked(g, b.person ? CREAM : "#43367e", 9);
      if (b.person) {
        circle(g, 0, -50, 104); inked(g, COLORS[Math.abs(b.person.id) % 4], 8); const f = b.person.face;
        if (f?.complete && f.naturalWidth) { g.save(); circle(g, 0, -50, 100); g.clip(); g.drawImage(f, -100, -150, 200, 200); g.restore(); } else drawRobot(g, 0, -36, 62, "#fff", { time: this.t });
        g.font = `44px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(b.label, 0, 102, b.w - 30); g.font = `700 30px ${BODY}`; g.textAlign = "center"; g.fillStyle = INK; g.fillText("Tap to change", 0, 165);
      } else { this.words("+", 0, -50, 170, b.next ? GOLD : CREAM); this.words(b.next ? "ADD PLAYER" : b.label.toUpperCase(), 0, 110, 40); }
      g.restore(); return;
    }
    if (b.look === "floor") {
      const i = b.floor!, lv = LEVELS[i], l = -b.w / 2, t = -b.h / 2; box(g, l, t, b.w, b.h, 34); inked(g, "#43367e", 9);
      if (this.maps[i]) { g.save(); box(g, l + 16, t + 16, 312, 176, 22); g.clip(); g.drawImage(this.maps[i], l + 16, t + 16); g.restore(); } box(g, l + 16, t + 16, 312, 176, 22); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
      circle(g, l + 34, t + 34, 34); inked(g, GOLD, 8); g.font = `42px ${DISPLAY}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = INK; g.fillText(String(i + 1), l + 34, t + 37);
      this.words(lv.name, 0, 62, 34, CREAM, DISPLAY, b.w - 36); const say = `${lv.monsters} Gulp${lv.monsters > 1 ? "s" : ""}${lv.fog ? ", dark" : ", lights on"}`; this.words(say, 0, 112, 28, "#cdb8ff", BODY); g.restore(); return;
    }
    if (b.look === "go") g.scale(1 + beat, 1 + beat); const w = b.w, h = b.h, rad = Math.min(h / 2, 46);
    box(g, -w / 2, -h / 2 + 12, w, h, rad); inked(g, INK, 10); box(g, -w / 2, -h / 2, w, h, rad); inked(g, b.look === "go" ? "#ff4fa0" : b.look === "round" ? GOLD : "#5a4bb0", 9); box(g, -w / 2 + 22, -h / 2 + 12, w - 44, 12, 6); g.fillStyle = "rgba(255,255,255,.35)"; g.fill();
    if (b.look === "round") { g.strokeStyle = INK; g.lineWidth = 13; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(8, -20); g.lineTo(-14, 0); g.lineTo(8, 20); g.stroke(); } else this.words(b.label, 0, 5, h * 0.5, "#fff", DISPLAY, w - 40);
    g.restore();
  }
}
