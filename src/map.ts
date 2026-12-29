export const W = 1920, H = 1080, CELL = 140, COLS = 13, ROWS = 7, OX = 50, OY = 50, WALL = 9;
export interface Pt { x: number; y: number }
export interface Rect { x: number; y: number; w: number; h: number }
export const HATCH: Pt = { x: OX + 6.5 * CELL, y: OY + 3.5 * CELL };
export const cellOf = (p: Pt) => ({
  c: Math.max(0, Math.min(COLS - 1, Math.floor((p.x - OX) / CELL))),
  r: Math.max(0, Math.min(ROWS - 1, Math.floor((p.y - OY) / CELL))),
});
export const center = (c: number, r: number): Pt => ({ x: OX + (c + 0.5) * CELL, y: OY + (r + 0.5) * CELL });
export const inHouse = (p: Pt) => p.x > OX && p.y > OY && p.x < OX + COLS * CELL && p.y < OY + ROWS * CELL;
/** Where each seat starts every floor: top left, bottom right, top right, bottom left. Set in from the edge, clear of Board's own corner button. */
export const CORNERS: Pt[] = [{ x: 145, y: 145 }, { x: W - 145, y: H - 145 }, { x: W - 145, y: 145 }, { x: 145, y: H - 145 }];
/** Which corner cell a point is in, or -1. */
export const cornerAt = (p: Pt) => { const { c, r } = cellOf(p); return inHouse(p) ? CORNERS.findIndex(k => { const q = cellOf(k); return q.c === c && q.r === r; }) : -1; };
/** A robot counts as home anywhere in the big quarter circle at its corner. */
export const ZONE = 330;
const APEX: Pt[] = [{ x: 0, y: 0 }, { x: W, y: H }, { x: W, y: 0 }, { x: 0, y: H }];
export const zoneAt = (p: Pt) => APEX.findIndex(k => Math.hypot(k.x - p.x, k.y - p.y) < ZONE);
/** Angle at which each corner's quarter circle begins, going clockwise. */
export const zoneStart = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
/** A point in a corner's quarter circle: `a` runs from 0 to a quarter turn. */
export const corner = (seat: number, r: number, a: number): Pt => ({ x: APEX[seat].x + Math.cos(zoneStart[seat] + a) * r, y: APEX[seat].y + Math.sin(zoneStart[seat] + a) * r });

/** Edges between two neighbouring cells, written "c,r-c,r". */
const edges = (list: string) => new Set(list.trim().split(/\s+/).filter(Boolean).flatMap(e => { const [a, b] = e.split("-"); return [e, `${b}-${a}`]; }));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Floor {
  walls: Rect[] = [];
  /** Solid cell edges inside the house: the higher, the safer. */
  innerWalls = 0;
  private doors: Set<string>; private screens: Set<string>; private plan: string[];
  /** One letter per cell. A wall stands wherever two letters differ, unless a door joins them. Screens add walls inside a room. */
  constructor(plan: string[], doors: string, screens = "") {
    this.plan = plan; this.doors = edges(doors); this.screens = edges(screens);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c <= COLS; c++) if (!this.isOpen(c - 1, r, c, r)) {
      this.walls.push({ x: OX + c * CELL - WALL, y: OY + r * CELL - WALL, w: WALL * 2, h: CELL + WALL * 2 }); if (c && c < COLS) this.innerWalls++;
    }
    for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) if (!this.isOpen(c, r - 1, c, r)) {
      this.walls.push({ x: OX + c * CELL - WALL, y: OY + r * CELL - WALL, w: CELL + WALL * 2, h: WALL * 2 }); if (r && r < ROWS) this.innerWalls++;
    }
  }
  room(c: number, r: number) { return this.plan[r]?.[c] ?? "#"; }
  isOpen(c: number, r: number, c2: number, r2: number): boolean {
    const a = this.room(c, r), b = this.room(c2, r2), e = `${c},${r}-${c2},${r2}`;
    if (a === "#" || b === "#") return false;
    return a === b ? !this.screens.has(e) : this.doors.has(e);
  }
  /** Next point to walk to on the shortest route. Two joined cells form a convex box, so walking to centres never clips a wall. */
  routeStep(from: Pt, to: Pt): Pt {
    const a = cellOf(from), b = cellOf(to);
    if (a.c === b.c && a.r === b.r) return to;
    const seen = new Int16Array(COLS * ROWS).fill(-1), q = [b.r * COLS + b.c];
    seen[q[0]] = q[0];
    const goal = a.r * COLS + a.c;
    for (let i = 0; i < q.length && seen[goal] < 0; i++) {
      const c = q[i] % COLS, r = (q[i] / COLS) | 0;
      for (const [dc, dr] of DIRS) {
        const n = (r + dr) * COLS + c + dc;
        if (this.isOpen(c, r, c + dc, r + dr) && seen[n] < 0) { seen[n] = q[i]; q.push(n); }
      }
    }
    if (seen[goal] < 0) return from;
    const n = seen[goal], c = n % COLS, r = (n / COLS) | 0;
    return c === b.c && r === b.r ? to : center(c, r);
  }
  private maps = new Map<number, Int16Array>();
  /** Walking distance in cells between two points. */
  steps(a: Pt, b: Pt): number {
    const p = cellOf(a), q = cellOf(b), from = p.r * COLS + p.c; let d = this.maps.get(from);
    if (!d) {
      d = new Int16Array(COLS * ROWS).fill(999); d[from] = 0; const line = [from];
      for (const n of line) for (const k of this.next(n)) if (d[k] === 999) { d[k] = d[n] + 1; line.push(k); }
      this.maps.set(from, d);
    }
    return d[q.r * COLS + q.c];
  }
  private next(n: number): number[] { const c = n % COLS, r = (n / COLS) | 0; return DIRS.filter(([dc, dr]) => this.isOpen(c, r, c + dc, r + dr)).map(([dc, dr]) => (r + dr) * COLS + c + dc); }
  /** Cheapest way between two points when some cells cost extra: the cells to walk through, start and end included. */
  route(from: Pt, to: Pt, extra: Float32Array): number[] {
    const p = cellOf(from), q = cellOf(to), a = p.r * COLS + p.c, b = q.r * COLS + q.c, cost = new Float32Array(COLS * ROWS).fill(Infinity), back = new Int16Array(COLS * ROWS).fill(-1), open = new Set([a]); cost[a] = 0;
    while (open.size) {
      let n = -1; for (const k of open) if (n < 0 || cost[k] < cost[n]) n = k;
      if (n === b) break; open.delete(n);
      for (const k of this.next(n)) { const v = cost[n] + 1 + (k === b ? 0 : extra[k]); if (v < cost[k]) { cost[k] = v; back[k] = n; open.add(k); } }
    }
    if (back[b] < 0) return [a];
    const way = [b]; while (way[0] !== a) way.unshift(back[way[0]]); return way;
  }
  /** How far a straight line from `at` gets before it meets a wall, up to `max`. */
  ray(at: Pt, angle: number, max: number): number {
    const dx = Math.cos(angle), dy = Math.sin(angle), { x, y } = at; let t = max; // reading `at` once matters: this runs over a thousand times a frame, for many kinds of object
    for (const w of this.walls) {
      const x1 = (w.x - x) / dx, x2 = (w.x + w.w - x) / dx, y1 = (w.y - y) / dy, y2 = (w.y + w.h - y) / dy;
      const near = Math.max(Math.min(x1, x2), Math.min(y1, y2)), far = Math.min(Math.max(x1, x2), Math.max(y1, y2));
      if (near < far && near > 0 && near < t) t = near;
    }
    return t;
  }
  /** Nothing solid between two points. */
  sees(a: Pt, b: Pt): boolean { const d = Math.hypot(b.x - a.x, b.y - a.y); return this.ray(a, Math.atan2(b.y - a.y, b.x - a.x), d) >= d; }
  /** Push a circle out of every wall it overlaps. */
  collide(p: Pt, rad: number): void {
    for (const w of this.walls) {
      const nx = Math.max(w.x, Math.min(p.x, w.x + w.w)), ny = Math.max(w.y, Math.min(p.y, w.y + w.h));
      const dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
      if (d >= rad) continue;
      if (d > 0.001) { p.x = nx + (dx / d) * rad; p.y = ny + (dy / d) * rad; }
      else if (w.w < w.h) p.x = p.x < w.x + w.w / 2 ? w.x - rad : w.x + w.w + rad;
      else p.y = p.y < w.y + w.h / 2 ? w.y - rad : w.y + w.h + rad;
    }
  }
}
