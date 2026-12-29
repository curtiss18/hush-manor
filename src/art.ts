import type { Monster } from "./game.ts";
import type { Floor, Pt } from "./map.ts";
/** Everything drawn as a character: fat plum outlines, flat colour, constant wobble. */
export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2, INK = "#2b1b3d", CREAM = "#fff3dc", GOLD = "#ffc72e", RAGE = "#ff3d5a";
export const DISPLAY = '"Bagel Fat One", "Arial Rounded MT Bold", sans-serif', BODY = '"Grandstander", "Trebuchet MS", sans-serif';
export const circle = (g: Ctx, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
export const box = (g: Ctx, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
/** Fill the current path and outline it in ink. */
export const inked = (g: Ctx, fill: string, line = 5) => { g.fillStyle = fill; g.strokeStyle = INK; g.lineWidth = line; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); g.fill(); };
export const eye = (g: Ctx, x: number, y: number, r: number, look: number, far = 0.42) => { circle(g, x, y, r); inked(g, "#fff", r * 0.5); g.fillStyle = INK; circle(g, x + Math.cos(look) * r * far, y + Math.sin(look) * r * far, r * 0.5); g.fill(); };

export interface Pose { look?: number; walk?: number; moving?: number; dizzy?: boolean; time?: number }
/** A round-eyed wind-up robot that waddles. */
export function drawRobot(g: Ctx, x: number, y: number, r: number, color: string, pose: Pose = {}) {
  const { look = Math.PI / 2, walk = 0, moving = 0, dizzy = false, time = 0 } = pose, s = r / 34, step = Math.sin(walk) * moving, hop = Math.abs(step) * 5, idle = Math.sin(time * 3 + x) * 0.025;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = "rgba(43,27,61,.28)"; g.beginPath(); g.ellipse(0, 37, 27, 8, 0, 0, TAU); g.fill();
  for (const d of [-1, 1]) { box(g, d * 11 - 9, 26 - Math.max(0, step * d) * 9, 18, 13, 6); inked(g, color); }
  g.translate(0, -hop); g.rotate(step * 0.12 + (dizzy ? Math.sin(time * 6) * 0.2 : 0)); g.scale(1 - idle, 1 + idle);
  for (const d of [-1, 1]) { circle(g, d * 23, 12 + step * d * 6, 7.5); inked(g, color); }
  box(g, -19, -4, 38, 35, 13); inked(g, color); box(g, -10, 7, 20, 15, 6); g.fillStyle = "rgba(255,255,255,.55)"; g.fill();
  const sway = Math.sin(walk * 1.3 + time * 4) * (2 + moving * 6); g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -38); g.quadraticCurveTo(0, -46, sway, -51); g.stroke(); circle(g, sway, -54, 6.5); inked(g, color);
  box(g, -29, -39, 58, 42, 15); inked(g, color); box(g, -22, -35, 30, 6, 3); g.fillStyle = "rgba(255,255,255,.45)"; g.fill();
  if (dizzy) { g.strokeStyle = INK; g.lineWidth = 3.5; for (const d of [-1, 1]) { circle(g, d * 13, -19, 11); inked(g, "#fff"); g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 16; i++) g.lineTo(d * 13 + Math.cos(i * 0.8 + time * 7) * i * 0.55, -19 + Math.sin(i * 0.8 + time * 7) * i * 0.55); g.stroke(); } }
  else if ((time + x * 0.01) % 3.7 < 0.12) { g.lineWidth = 5; g.strokeStyle = INK; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 13 - 8, -19); g.lineTo(d * 13 + 8, -19); g.stroke(); } }
  else for (const d of [-1, 1]) eye(g, d * 13, -19, 11, look);
  g.strokeStyle = INK; g.lineWidth = 3.5; g.beginPath(); if (dizzy) { g.arc(0, 1, 5, Math.PI, 0); } else g.arc(0, -7, 5, 0.2, Math.PI - 0.2); g.stroke();
  g.restore();
}
export function drawShip(g: Ctx, x: number, y: number, r: number, color: string, time = 0) {
  g.save(); g.translate(x, y); g.scale(r / 34, r / 34); g.rotate(Math.sin(time * 5) * 0.08);
  g.beginPath(); g.moveTo(-9, 22); g.lineTo(0, 38 + Math.sin(time * 20) * 4); g.lineTo(9, 22); inked(g, "#ff8a1f");
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 13, 2); g.quadraticCurveTo(d * 31, 10, d * 27, 28); g.lineTo(d * 10, 20); g.closePath(); inked(g, color); }
  g.beginPath(); g.moveTo(0, -38); g.bezierCurveTo(24, -20, 20, 12, 12, 24); g.lineTo(-12, 24); g.bezierCurveTo(-20, 12, -24, -20, 0, -38); g.closePath(); inked(g, CREAM);
  circle(g, 0, -7, 8); inked(g, "#7fd6e8", 4); g.restore();
}
/** 0 a stack of coins, 1 a crown, 2 a solid gold rubber duck. */
export function drawLoot(g: Ctx, x: number, y: number, type: number, s = 1, time = 0) {
  const b = Math.sin(time * 4 + x) * 0.07; g.save(); g.translate(x, y); g.scale(s * (1 + b), s * (1 - b));
  if (type === 0) for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse((i % 2) * 4 - 2, 11 - i * 9, 17, 9, 0, 0, TAU); inked(g, i === 2 ? "#ffe07a" : GOLD, 4); }
  else if (type === 1) { g.beginPath(); g.moveTo(-20, 15); g.lineTo(-22, -11); g.lineTo(-10, 0); g.lineTo(0, -18); g.lineTo(10, 0); g.lineTo(22, -11); g.lineTo(20, 15); g.closePath(); inked(g, GOLD); for (const [a, c, k] of [[-22, -13, "#ff4fa0"], [0, -20, "#4fd0c0"], [22, -13, "#ff4fa0"]] as const) { circle(g, a, c, 5); inked(g, k, 3); } }
  else { g.beginPath(); g.ellipse(-2, 9, 23, 15, 0, 0, TAU); inked(g, GOLD); circle(g, 9, -10, 13); inked(g, GOLD); g.beginPath(); g.ellipse(-2, 9, 21, 13, 0, 0, TAU); g.fillStyle = GOLD; g.fill(); g.beginPath(); g.ellipse(25, -7, 8, 5, 0.1, 0, TAU); inked(g, "#ff8a1f", 4); eye(g, 11, -14, 4.5, 0); g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(-7, 7, 8, 0.2, 2.6); g.stroke(); }
  g.restore();
}
export function mix(a: string, b: string, k: number): string { const p = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16); return `rgb(${[1, 3, 5].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join()})`; }

interface Grip { x: number; y: number; fx: number; fy: number; k: number }
/** What the monster is drawn from. Rage speeds up `phase`; `pull` blends in the climbing arms when it is enraged. */
export interface Hole { phase: number; pull: number; kick: number; gulp: number; grips: Grip[] }
export const newHole = (): Hole => ({ phase: Math.random() * 50, pull: 0, kick: 0, gulp: 0, grips: [] });
export type HoleLook = Pick<Monster, "x" | "y" | "heading" | "rage" | "state" | "mood">;

/** Where an arm thrown out at `angle` lands: on the first wall it meets, else on the floor. */
function reach(m: Pt, angle: number, far: number, floor: Floor | null): Pt {
  const hit = floor?.ray(m, angle, far) ?? far, t = hit < far ? hit + 6 : far;
  return { x: m.x + Math.cos(angle) * t, y: m.y + Math.sin(angle) * t };
}
export function animateHole(h: Hole, m: HoleLook, dt: number, floor: Floor | null) {
  h.phase += dt * (m.state === "sleep" ? 0.7 : 1.5 + m.rage * 10);
  h.kick = Math.max(0, h.kick - dt * 4); h.gulp = Math.max(0, h.gulp - dt);
  const climbing = m.mood === 2 && m.state === "hunt"; h.pull += ((climbing ? 1 : 0) - h.pull) * Math.min(1, dt * 7);
  if (h.pull < 0.03) { h.grips = []; return; }
  while (h.grips.length < 4) h.grips.push({ x: m.x, y: m.y, fx: m.x, fy: m.y, k: 1 - h.grips.length * 0.3 });
  h.grips.forEach((p, i) => {
    if (p.k < 1) { p.k += dt * 7; if (p.k >= 1) h.kick = 1; return; } // still flying out; landing yanks the body forward
    const dx = p.x - m.x, dy = p.y - m.y;
    if (climbing && (dx * Math.cos(m.heading) + dy * Math.sin(m.heading) < 15 || Math.hypot(dx, dy) > 230)) {
      const to = reach(m, m.heading + (i % 2 ? 1 : -1) * (i < 2 ? 0.35 : 0.8), i < 2 ? 185 : 150, floor); Object.assign(p, { fx: p.x, fy: p.y, x: to.x, y: to.y, k: 0 });
    }
  });
}
/** A tapered arm along `pts`: fat where it leaves the body, round at the tip. */
function arm(pts: Pt[], from: number, to: number): Path2D {
  const path = new Path2D(), n = pts.length, L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = from + (to - from) * Math.sqrt(i / (n - 1)), ox = -(b.y - a.y) / l * w, oy = (b.x - a.x) / l * w; L.push({ x: pts[i].x + ox, y: pts[i].y + oy }); R.push({ x: pts[i].x - ox, y: pts[i].y - oy }); }
  const end = pts[n - 1], a = Math.atan2(L[n - 1].y - end.y, L[n - 1].x - end.x);
  path.moveTo(L[0].x, L[0].y); for (const p of L) path.lineTo(p.x, p.y); path.arc(end.x, end.y, to, a, a - Math.PI, true); for (const p of R.reverse()) path.lineTo(p.x, p.y); path.closePath(); return path;
}
/** The Gulp: a hungry little black hole with far too many arms. */
export function drawHole(g: Ctx, m: HoleLook, h: Hole, size = 1, floor: Floor | null = null) {
  const calm = m.state === "sleep" ? 0.75 : 1, R = (46 + m.rage * 7 + Math.sin(h.phase * 0.8) * 2 + Math.sin(h.gulp * 9) * h.gulp * 10) * calm, rim = mix("#c9a2ff", "#ff5a70", m.rage), arms: Path2D[] = [], lurch = h.kick * 14;
  const n = 12;
  for (let i = 0; i < n; i++) {
    const base = i / n * TAU + h.phase * 0.05, ahead = (1 + Math.cos(base - m.heading)) / 2, want = (50 + (i * 5 % 4) * 9 + m.rage * 14) * calm * (1 - h.pull * ahead * 0.75),
      space = floor ? Math.min(...[-0.45, 0, 0.45].map(d => floor.ray(m, base + d, 220))) - R * 0.8 - 8 : want, len = Math.min(want, space), pts: Pt[] = []; // arms in front shrink away to make room for the climbing ones
    if (len < 12) continue; // squashed flat against a wall
    for (let j = 0; j <= 9; j++) { const t = j / 9, a = base + t * t * 0.55 * Math.sin(h.phase + i * 1.05) + t * 0.22 * Math.sin(h.phase * 1.3 - t * 3 + i * 1.05), d = R * 0.8 + len * t; pts.push({ x: Math.cos(a) * d, y: Math.sin(a) * d }); }
    arms.push(arm(pts, 13 * calm, 4 * calm));
  }
  for (const [i, p] of h.grips.entries()) { // climbing arms: thrown ahead, then hauled in
    const q = Math.min(1, p.k), k = 1 - (1 - q) ** 3, flight = Math.sin(q * Math.PI), tx = (p.fx + (p.x - p.fx) * k - m.x) * h.pull / size, ty = (p.fy + (p.y - p.fy) * k - m.y) * h.pull / size, l = Math.hypot(tx, ty) || 1, bend = (i % 2 ? 1 : -1) * (14 + flight * 36), mx = tx / 2 - ty / l * bend, my = ty / 2 + tx / l * bend, pts: Pt[] = [];
    if (l < R) continue;
    for (let j = 0; j <= 9; j++) { const t = j / 9, u = 1 - t, wob = Math.sin(t * Math.PI) * Math.sin(h.phase * 1.6 + t * 5 + i) * 5; pts.push({ x: 2 * u * t * mx + t * t * tx - ty / l * wob, y: 2 * u * t * my + t * t * ty + tx / l * wob }); }
    arms.push(arm(pts, 17, 8)); const a = Math.atan2(ty - my, tx - mx);
    for (const d of [-0.85, 0, 0.85]) arms.push(arm([{ x: tx - Math.cos(a) * 4, y: ty - Math.sin(a) * 4 }, { x: tx + Math.cos(a + d) * 19, y: ty + Math.sin(a + d) * 19 }], 7, 5.5)); // stubby fingers
  }
  const body = new Path2D(); body.ellipse(0, 0, R * (1 + h.kick * 0.2), R * (1 - h.kick * 0.12), m.heading, 0, TAU); arms.push(body);
  g.save(); g.translate(m.x + Math.cos(m.heading) * lurch, m.y + Math.sin(m.heading) * lurch); g.scale(size, size);
  g.lineJoin = "round"; g.strokeStyle = rim; g.lineWidth = 13; for (const p of arms) g.stroke(p); g.fillStyle = "#0b0612"; for (const p of arms) g.fill(p);
  // The swirl: light going round the drain
  g.lineCap = "round"; const seen = g.globalAlpha;
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { g.lineWidth = 6.5 - k * 0.9; g.globalAlpha = seen * (0.95 - k * 0.11); g.beginPath(); for (let j = 0; j <= 3; j++) { const t = (k + j / 3) / 6, a = i / 3 * TAU + h.phase * 0.7 + t * 3.4, d = R * (0.84 - t * 0.66); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.stroke(); }
  g.globalAlpha = seen; g.fillStyle = CREAM; for (let i = 0; i < 6; i++) { const t = (h.phase * 0.11 + i / 6) % 1, a = i * 2.4 + t * 5, d = R * (0.92 - t * 0.85); circle(g, Math.cos(a) * d, Math.sin(a) * d, 3.6 * (1 - t) + 0.8); g.fill(); }
  g.restore();
}
