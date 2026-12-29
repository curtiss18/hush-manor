import { BODY, CREAM, GOLD, INK, TAU, box, circle, inked, type Ctx } from "./art.ts";
import { LEVELS, type Room } from "./levels.ts";
import { CELL, COLS, H, HATCH, OX, OY, ROWS, W, WALL, cellOf, cornerAt, center, type Floor } from "./map.ts";

export const NIGHT = "#140d29";
/** After dark: deep colours, so robots, loot and the Gulp's glow stand out. */
const FLOOR: Record<Room, [string, string, "tile" | "board" | "stone"]> = {
  cellar: ["#2c4852", "#3a5b66", "stone"], store: ["#57402f", "#463326", "board"], kitchen: ["#5c6480", "#3e4560", "tile"], carpet: ["#4c3848", "#3e2d3c", "board"],
  library: ["#355241", "#2a4335", "board"], music: ["#663a4a", "#542e3d", "board"], garden: ["#33604a", "#28503d", "tile"], study: ["#624631", "#503827", "board"],
  trophy: ["#66512a", "#544221", "board"], dining: ["#6a343e", "#572933", "board"], bed: ["#38497c", "#2d3c6a", "board"], gallery: ["#5b5382", "#453e69", "tile"],
  attic: ["#574450", "#473742", "board"], passage: ["#46376e", "#392c5c", "board"], hall: ["#7d709c", "#4a3c70", "tile"],
};
/** Wallpaper, one pattern per floor. */
const PAPER = [["#27444c", "#31535c"], ["#6d2f38", "#7f3a42"], ["#3a2c5e", "#483873"], ["#1f4f49", "#296059"], ["#4b2a63", "#5b3676"], ["#69303a", "#7b3c45"], ["#642f55", "#763b65"], ["#2a4076", "#35508c"], ["#2b3b63", "#364a78"], ["#553526", "#664231"]];
const RUG: Partial<Record<Room, [string, string]>> = { library: ["#1f5247", "#d3aa4e"], music: ["#93303f", "#dba85f"], dining: ["#2c5a68", "#d3bd8c"], bed: ["#86395f", "#e0b3c4"], study: ["#8f3a30", "#d9a748"], trophy: ["#2f4790", "#deb551"] };
const WALLTOP = "#a493d0", RUNNER = "#92303e", TRIM = "#d19f57";

/** A whole storey, painted once and reused every frame. */
export function paintHouse(level: number): HTMLCanvasElement {
  const lv = LEVELS[level], f = lv.floor, [p1, p2] = PAPER[level], cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d")!;
  const kind = (c: number, r: number) => lv.rooms[f.room(c, r)];
  g.fillStyle = NIGHT; g.fillRect(0, 0, W, H);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const [a, b, style] = FLOOR[kind(c, r)], x = OX + c * CELL, y = OY + r * CELL; g.fillStyle = a; g.fillRect(x, y, CELL, CELL); g.fillStyle = b;
    if (style === "tile") { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(x + i * 35, y + j * 35, 35, 35); }
    else if (style === "stone") for (const [i, j, w, h] of [[8, 10, 56, 36], [74, 6, 54, 44], [14, 58, 42, 40], [66, 62, 64, 32], [10, 106, 66, 26], [86, 102, 42, 30]]) { box(g, x + i, y + j, w, h, 13); g.fill(); }
    else for (let i = 0; i < 4; i++) { g.fillRect(x, y + i * 35, CELL, 4); g.fillRect(x + (i * 53 + c * 31) % CELL, y + i * 35, 4, 35); }
  }
  for (const id of Object.keys(lv.rooms)) {
    const cells: [number, number][] = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (f.room(c, r) === id) cells.push([c, r]);
    const cs = cells.map(q => q[0]), rs = cells.map(q => q[1]), c0 = Math.min(...cs), r0 = Math.min(...rs), w = Math.max(...cs) - c0 + 1, h = Math.max(...rs) - r0 + 1, look = RUG[lv.rooms[id]];
    if (!look || w * h !== cells.length || w < 2) continue;
    const x = OX + c0 * CELL + 70, y = OY + r0 * CELL + (h > 1 ? 86 : 52), rw = w * CELL - 140, rh = h * CELL - (h > 1 ? 130 : 78);
    for (let i = 8; i < rh; i += 14) for (const e of [x - 8, x + rw]) { box(g, e, y + i, 8, 6, 3); g.fillStyle = look[1]; g.fill(); }
    box(g, x, y, rw, rh, 16); inked(g, look[0], 6); g.setLineDash([14, 12]); g.strokeStyle = look[1]; g.lineWidth = 5; box(g, x + 15, y + 15, rw - 30, rh - 30, 8); g.stroke(); g.setLineDash([]);
  }
  if (lv.maze) for (const [wide, color] of [[39, INK], [35, RUNNER], [23, TRIM], [18, RUNNER], [0, TRIM]] as const) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { // runners follow the halls round every bend
    if (kind(c, r) !== "carpet") continue; const x = OX + (c + 0.5) * CELL, y = OY + (r + 0.5) * CELL, on = (a: number, b: number) => kind(c + a, r + b) === "carpet" && f.isOpen(c, r, c + a, r + b); g.fillStyle = color;
    if (!wide) { circle(g, x, y, 6); g.fill(); for (const [a, b] of [[1, 0], [0, 1]]) if (on(a, b)) for (const d of [35, 70, 105]) { circle(g, x + a * d, y + b * d, 6); g.fill(); } continue; }
    g.fillRect(x - wide, y - wide, wide * 2, wide * 2); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (on(a, b)) g.fillRect(x + Math.min(0, a * 70) - (a ? 0 : wide), y + Math.min(0, b * 70) - (b ? 0 : wide), a ? 70 : wide * 2, b ? 70 : wide * 2);
  }
  else for (let r = 2; r < 5; r += 2) for (let c = 0; c < COLS; c++) if (kind(c, r) === "carpet") { const x = OX + c * CELL, y = OY + (r + 0.5) * CELL; g.fillStyle = INK; g.fillRect(x, y - 39, CELL, 78); g.fillStyle = RUNNER; g.fillRect(x, y - 35, CELL, 70); g.fillStyle = TRIM; for (let i = 0; i < 4; i++) { circle(g, x + 18 + i * 35, y, 6); g.fill(); } for (const d of [-28, 23]) g.fillRect(x, y + d, CELL, 5); }

  // Walls: a cream top with a wallpapered face, so the house reads as a doll's house
  shadeRooms(g, f);
  g.fillStyle = "rgba(10,4,26,.4)"; for (const w of f.walls) if (w.h > w.w) g.fillRect(w.x + 8, w.y + 12, w.w, w.h); else g.fillRect(w.x + 5, w.y + 34, w.w, 10);
  const flat = f.walls.filter(w => w.w > w.h), tall = f.walls.filter(w => w.w < w.h);
  for (const w of tall) { if (w.y + w.h > OY + ROWS * CELL) continue; g.fillStyle = INK; g.fillRect(w.x - 1, w.y, w.w + 2, w.h + 22); g.fillStyle = p1; g.fillRect(w.x + 4, w.y + w.h, w.w - 8, 18); }
  for (const w of flat) { if (w.y > OY + ROWS * CELL - 20) continue; g.fillStyle = INK; g.fillRect(w.x, w.y, w.w, w.h + 25); g.save(); g.beginPath(); g.rect(w.x + 4, w.y + w.h - 2, w.w - 8, 23); g.clip(); g.fillStyle = p1; g.fillRect(w.x, w.y, w.w, 60); g.fillStyle = p2; for (let x = Math.floor(w.x / 20) * 20; x < w.x + w.w; x += 20) g.fillRect(x, w.y, 9, 60); g.restore(); }
  g.fillStyle = INK; for (const w of f.walls) { box(g, w.x - 1, w.y - 1, w.w + 2, w.h + 2, 8); g.fill(); }
  g.fillStyle = WALLTOP; for (const w of f.walls) { box(g, w.x + 4, w.y + 4, w.w - 8, w.h - 8, 5); g.fill(); }

  // Furniture is painted on its own sheet and dimmed, then whatever glows goes on top
  const sheet = document.createElement("canvas"), p = sheet.getContext("2d")!; sheet.width = W; sheet.height = H; eyes = []; flames = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!f.isOpen(c, r, c, r - 1)) {
    if (cornerAt(center(c, r)) < 0) PROPS[kind(c, r)]?.(p, OX + c * CELL + 16, OY + r * CELL + 24, c * 3 + r);
    if (!f.isOpen(c, r, c - 1, r) && (c * 5 + r * 3) % 4 < 2) cobweb(p, OX + c * CELL + WALL, OY + r * CELL + WALL + 20);
  }
  p.globalCompositeOperation = "source-atop"; p.fillStyle = "rgba(26,13,58,.36)"; p.fillRect(0, 0, W, H); g.drawImage(sheet, 0, 0);
  if (level) for (let c = 0; c < COLS; c++) if (c % 3 === 1) moonbeam(g, OX + c * CELL + 20, OY + 34);
  for (const [x, y] of flames) candlelight(g, x, y, f);
  for (const [x, y, r, look] of eyes) { g.fillStyle = "rgba(255,226,110,.22)"; circle(g, x, y, r * 2.1); g.fill(); circle(g, x, y, r); inked(g, "#ffe98a", r * 0.5); g.fillStyle = INK; circle(g, x + Math.cos(look) * r * 0.42, y + Math.sin(look) * r * 0.42, r * 0.45); g.fill(); }
  paintHatch(g); return cv;
}
/** Things that shine in the dark, collected while the furniture is painted. */
let eyes: [number, number, number, number][] = [], flames: [number, number][] = [];
const peek = (x: number, y: number, r: number, look: number) => { eyes.push([x, y, r, look]); };
/** Rooms are gloomier along their walls. */
function shadeRooms(g: Ctx, f: Floor) {
  const deep = 46;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (f.isOpen(c, r, c + a, r + b)) continue;
    const x = OX + c * CELL, y = OY + r * CELL, ex = a > 0 ? x + CELL : x, ey = b > 0 ? y + CELL : y, s = g.createLinearGradient(ex, ey, ex - a * deep, ey - b * deep); s.addColorStop(0, "rgba(12,5,32,.5)"); s.addColorStop(1, "rgba(12,5,32,0)");
    g.fillStyle = s; g.fillRect(a > 0 ? ex - deep : x, b > 0 ? ey - deep : y, a ? deep : CELL, b ? deep : CELL);
  }
}
function moonbeam(g: Ctx, x: number, y: number) {
  const s = g.createLinearGradient(0, y, 0, y + 112); s.addColorStop(0, "rgba(170,205,255,.34)"); s.addColorStop(1, "rgba(170,205,255,.05)"); g.fillStyle = s;
  for (const row of [0, 1]) for (const col of [0, 1]) { const at = (u: number, v: number) => [x + col * 38 + u * 32 + (row * 56 + v * 50) * 0.24, y + row * 56 + v * 50] as const; g.beginPath(); g.moveTo(...at(0, 0)); g.lineTo(...at(1, 0)); g.lineTo(...at(1, 1)); g.lineTo(...at(0, 1)); g.fill(); }
}
/** A flame and the warm pool around it, which stops at the walls. */
function candlelight(g: Ctx, x: number, y: number, f: Floor) {
  const from = { x, y: y + 34 }, far = 150, s = g.createRadialGradient(x, from.y, 8, x, from.y, far); s.addColorStop(0, "rgba(255,184,84,.42)"); s.addColorStop(1, "rgba(255,150,60,0)");
  const { c, r } = cellOf(from), room = (a: number, b: number) => g.rect(OX + a * CELL, OY + b * CELL, CELL, CELL); g.beginPath(); room(c, r); // its own square and the open ones beside it. Not Floor.ray: calling that from here made it slow for the whole game
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) if (f.isOpen(c, r, c + a, r + b)) { room(c + a, r + b); if (a && f.isOpen(c, r, c, r + 1) && f.isOpen(c + a, r, c + a, r + 1) && f.isOpen(c, r + 1, c + a, r + 1)) room(c + a, r + 1); }
  g.fillStyle = s; g.fill();
  g.beginPath(); g.moveTo(x, y - 13); g.quadraticCurveTo(x + 11, y + 3, x, y + 8); g.quadraticCurveTo(x - 11, y + 3, x, y - 13); inked(g, "#ff9d2e", 4); g.beginPath(); g.ellipse(x, y + 2, 3, 5, 0, 0, TAU); g.fillStyle = "#fff0b0"; g.fill();
}
function cobweb(g: Ctx, x: number, y: number) {
  g.strokeStyle = "rgba(226,214,255,.55)"; g.lineWidth = 2.5; g.lineCap = "round"; const arms = [0.02, 0.4, 0.8, 1.2, 1.55], at = (a: number, d: number) => [x + Math.cos(a) * d, y + Math.sin(a) * d] as const;
  for (const a of arms) { g.beginPath(); g.moveTo(x, y); g.lineTo(...at(a, 46)); g.stroke(); }
  for (const d of [16, 29, 42]) { g.beginPath(); g.moveTo(...at(arms[0], d)); for (let i = 1; i < arms.length; i++) g.quadraticCurveTo(...at((arms[i] + arms[i - 1]) / 2, d * 0.8), ...at(arms[i], d)); g.stroke(); }
}
const slab = (g: Ctx, x: number, y: number, w: number, h: number, top: string, side: string) => { g.fillStyle = "rgba(43,27,61,.22)"; box(g, x + 3, y + 8, w + 4, h + 4, 8); g.fill(); box(g, x, y, w, h, 7); inked(g, side, 6); box(g, x, y, w, h - 9, 7); g.fillStyle = top; g.fill(); };
/** Furniture leans on the walls and never blocks anyone. Some of it is watching. */
const PROPS: Partial<Record<Room, (g: Ctx, x: number, y: number, n: number) => void>> = {
  carpet: (g, x, y, n) => { if (n % 4 !== 1) return; g.strokeStyle = INK; g.lineWidth = 11; g.lineCap = "round"; g.beginPath(); g.moveTo(x + 54, y - 6); g.lineTo(x + 54, y + 12); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 5; g.stroke(); circle(g, x + 54, y + 13, 7); inked(g, GOLD, 4); flames.push([x + 54, y - 13]); },
  library: (g, x, y, n) => { slab(g, x, y, 108, 34, "#b06a3c", "#8a4d29"); for (let i = 0; i < 8; i++) { const lean = (i + n) % 5 === 0; g.save(); g.translate(x + 15 + i * 11.5, y + 12); if (lean) g.rotate(0.25); box(g, -4.5, -9, 9, 20, 2); inked(g, ["#e8705a", "#ffc72e", "#4f9aa0", "#ff8fa8", "#fff3dc"][(i * 7 + n) % 5], 2.5); g.restore(); } },
  cellar: (g, x, y, n) => { for (let i = 0; i < 2 + n % 2; i++) { const a = x + 20 + i * 38; circle(g, a, y + 16, 17); inked(g, "#c98549", 5); circle(g, a, y + 16, 11); g.strokeStyle = "#8a4d29"; g.lineWidth = 3; g.stroke(); if ((i + n) % 3 === 0) { peek(a - 6, y + 13, 5, 1.2); peek(a + 6, y + 13, 5, 1.2); } } },
  store: (g, x, y, n) => { slab(g, x + 2, y, 46, 40, "#e2a861", "#b57f42"); g.strokeStyle = "#8a5a2a"; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 9, y + 5); g.lineTo(x + 41, y + 25); g.moveTo(x + 41, y + 5); g.lineTo(x + 9, y + 25); g.stroke(); if (n % 3) slab(g, x + 58, y + 4, 36, 30, "#ffcf8a", "#c9944f"); },
  passage: (g, x, y, n) => { if (n % 2) return; box(g, x + 44, y - 4, 16, 34, 4); inked(g, CREAM, 4); peek(x + 48, y + 12, 3.5, 1.5); peek(x + 57, y + 12, 3.5, 1.5); flames.push([x + 52, y - 13]); },
  attic: (g, x, y, n) => { if (n % 2) { slab(g, x + 8, y, 78, 38, "#e8705a", "#b84d3a"); box(g, x + 40, y + 10, 14, 15, 4); inked(g, GOLD, 4); } else { slab(g, x, y, 44, 36, "#e2a861", "#b57f42"); circle(g, x + 82, y + 18, 18); inked(g, "#7fc4d6", 5); g.strokeStyle = CREAM; g.lineWidth = 4; g.beginPath(); g.arc(x + 82, y + 18, 11, 3.4, 4.8); g.stroke(); } },
  kitchen: (g, x, y, n) => { slab(g, x, y, 108, 38, "#fff3dc", "#d9b98f"); for (let i = 0; i < 2; i++) { const a = x + 32 + i * 44; circle(g, a, y + 14, 12); inked(g, n % 2 ? "#5a5470" : "#ffd9a8", 4); if (n % 2 === 0) { peek(a - 4, y + 12, 3.5, 1.5); peek(a + 5, y + 12, 3.5, 1.5); } } },
  garden: (g, x, y, n) => { for (let i = 0; i < 9; i++) { g.save(); g.translate(x + 54, y + 20); g.rotate(i * 0.7 + n); g.beginPath(); g.ellipse(21, 0, 19, 8, 0.2, 0, TAU); inked(g, i % 2 ? "#3fa86a" : "#57c07f", 4); g.restore(); } circle(g, x + 54, y + 20, 12); inked(g, "#e8705a", 4); },
  music: (g, x, y, n) => { if (n % 2) return; slab(g, x, y, 108, 40, "#4a3a6a", "#33264d"); box(g, x + 6, y + 13, 96, 16, 3); g.fillStyle = "#fff"; g.fill(); g.fillStyle = INK; for (let i = 0; i < 12; i++) if (i % 7 !== 2 && i % 7 !== 6) g.fillRect(x + 12 + i * 7.6, y + 13, 5, 9); },
  study: (g, x, y) => { slab(g, x, y, 98, 34, "#c98549", "#8a4d29"); box(g, x + 14, y + 4, 26, 17, 3); inked(g, "#fff", 3); circle(g, x + 74, y + 12, 9); inked(g, GOLD, 4); },
  trophy: (g, x, y) => { for (const d of [6, 62]) { slab(g, x + d, y, 42, 32, "#fff3dc", "#c9a35a"); circle(g, x + d + 21, y + 10, 10); inked(g, GOLD, 4); peek(x + d + 17, y + 8, 3.5, 1.4); peek(x + d + 26, y + 8, 3.5, 1.4); } },
  dining: (g, x, y) => { slab(g, x, y, 108, 38, "#c98549", "#8a4d29"); for (const d of [28, 80]) { circle(g, x + d, y + 14, 13); inked(g, "#fff", 4); circle(g, x + d, y + 14, 6); g.fillStyle = "#7fd6e8"; g.fill(); } },
  bed: (g, x, y, n) => { if (n % 2) return slab(g, x + 30, y, 44, 32, "#ffcf8a", "#c9944f"); slab(g, x + 6, y, 94, 68, "#ff8fa8", "#d9637f"); for (const d of [13, 57]) { box(g, x + d, y + 6, 36, 20, 9); inked(g, "#fff", 4); } },
  gallery: (g, x, y, n) => { box(g, x + 24, y - 20, 60, 42, 6); inked(g, GOLD, 5); box(g, x + 31, y - 14, 46, 30, 4); g.fillStyle = ["#7fc4d6", "#ff8fa8", "#97ca7d"][n % 3]; g.fill(); circle(g, x + 54, y + 4, 12); inked(g, "#ffd9a8", 3); peek(x + 49, y + 1, 5, n); peek(x + 60, y + 1, 5, n); },
};
export function paintHatch(g: Ctx) {
  circle(g, HATCH.x, HATCH.y + 5, 76); g.fillStyle = "rgba(43,27,61,.25)"; g.fill();
  circle(g, HATCH.x, HATCH.y, 72); inked(g, GOLD, 8); circle(g, HATCH.x, HATCH.y, 56); inked(g, "#1f5560", 7);
  g.save(); circle(g, HATCH.x, HATCH.y, 53); g.clip(); g.strokeStyle = "#c98549"; g.lineWidth = 8; for (const d of [-20, 20]) { g.beginPath(); g.moveTo(HATCH.x + d, HATCH.y - 60); g.lineTo(HATCH.x + d, HATCH.y + 60); g.stroke(); } for (let i = -45; i < 60; i += 24) { g.beginPath(); g.moveTo(HATCH.x - 20, HATCH.y + i); g.lineTo(HATCH.x + 20, HATCH.y + i); g.stroke(); } g.restore();
  g.font = `700 22px ${BODY}`; g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle";
  for (let k = 0; k < 2; k++) [..."LOOT HERE"].forEach((ch, i) => { const a = k * Math.PI - Math.PI / 2 + (i - 4) * 0.27; g.save(); g.translate(HATCH.x + Math.cos(a) * 64, HATCH.y + Math.sin(a) * 64); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 1); g.restore(); });
}
