import { Board, BoardContactPhase } from "@board.fun/web-sdk";
import { isShip } from "./config.ts";
import { Game, type Piece } from "./game.ts";
import { CELL, CORNERS, H, OX, OY, W, zoneAt, type Pt } from "./map.ts";

/** One shape for real pieces and simulated ones, so the game cannot tell them apart. */
export interface Input { pieces(): Piece[]; onTap(cb: (at: Pt) => boolean): void; clear(): void }

export function boardInput(): Input {
  /** Pieces by number, with when each was last seen: a sensor flicker must not read as lifting the piece. */
  const seen = new Map<number, Piece & { at: number }>();
  const still = new Set<number>(); // on the glass in the latest frame
  let fingers = new Set<number>(); const taps: ((at: Pt) => boolean)[] = [];
  Board.input.subscribe(contacts => {
    const live = contacts.filter(c => c.phase !== BoardContactPhase.Ended && c.phase !== BoardContactPhase.Canceled);
    for (const c of live) if (c.glyphId > 0) seen.set(c.glyphId, { glyphId: c.glyphId, x: c.x, y: c.y, at: performance.now() });
    live.forEach(c => still.add(c.glyphId)); for (const id of still) if (!live.some(c => c.glyphId === id)) still.delete(id);
    const touch = live.filter(c => c.glyphId === 0), f = new Set(touch.map(c => c.contactId));
    for (const c of touch) if (!fingers.has(c.contactId)) taps.forEach(t => t({ x: c.x, y: c.y }));
    fingers = f;
  });
  return {
    pieces: () => { const t = performance.now(); for (const [id, p] of seen) if (!still.has(id) && t - p.at > 250) seen.delete(id); return [...seen.values()]; },
    onTap: cb => taps.push(cb), clear: () => { seen.clear(); still.clear(); fingers.clear(); },
  };
}


/**
 * Browser stand-in for a Board, for one person testing.
 * Press anywhere and the current robot is placed there; its player walks to it, round walls. Press close by to creep.
 * Ships are dragged. Keys also work. None of this runs on a Board, where the real robot must be moved by hand.
 */
export function simInput(canvas: HTMLCanvasElement, tray: HTMLElement, game: Game) {
  const down = new Map<number, Piece>(), goals = new Map<number, Pt & { creep: boolean }>(), keys = new Set<string>(), taps: ((at: Pt) => boolean)[] = [];
  /** What each finger holds. loose: it came from the tray and has not reached the board yet. */
  const held = new Map<number, { piece: Piece; loose: boolean }>();
  let current = 1;
  const raw = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; };
  const inside = (p: Pt) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
  const clamp = (p: Pt) => ({ x: Math.max(OX + 40, Math.min(W - OX - 40, p.x)), y: Math.max(OY + 40, Math.min(H - OY - 40, p.y)) });
  const mark = () => tray.querySelectorAll<HTMLElement>("[data-id]").forEach(b => b.classList.toggle("out", down.has(+b.dataset.id!)));
  const player = (id: number) => game.players.find(p => p.glyphId === id);
  const send = (id: number, to: Pt, fresh: boolean) => {
    const p = player(id); if (!p || p.caught) return;
    const goal = { ...clamp(to), creep: false }; game.floor.collide(goal, 27);
    const far = Math.hypot(goal.x - p.x, goal.y - p.y);
    goal.creep = fresh ? far < CREEP : !!goals.get(id)?.creep && far < CREEP * 1.3;
    goals.set(id, goal);
  };
  const place = (q: Piece, to: Pt, fresh: boolean) => { if (game.phase === "play" && player(q.glyphId)) send(q.glyphId, to, fresh); else Object.assign(q, to); };

  tray.addEventListener("pointerdown", e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-id]"); if (!b) return;
    e.preventDefault(); const id = +b.dataset.id!;
    if (down.has(id) && !isShip(id)) { current = id; return; } // already playing: just choose it
    const piece = { glyphId: id, ...raw(e) }; down.set(id, piece); held.set(e.pointerId, { piece, loose: true }); mark();
  });
  canvas.addEventListener("pointerdown", e => {
    e.preventDefault(); const at = raw(e); if (taps.some(t => t(at))) return;
    const near = (q: Pt, r: number) => Math.hypot(q.x - at.x, q.y - at.y) < r;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    let piece = [...down.values()].find(q => near(goals.get(q.glyphId) ?? q, isShip(q.glyphId) ? 70 : 95));
    const k = zoneAt(at), joining = game.phase === "gather" && game.level === game.first;
    if (joining && !piece) { // an empty corner: the next robot joins there
      const id = [1, 2, 3, 4].find(i => !down.has(i)); if (!id || !game.seats.includes(k)) return;
      down.set(id, { glyphId: id, ...CORNERS[k] }); current = id; mark(); return;
    }
    if (!piece) { // empty floor: the current robot goes there
      const robots = [...down.values()].filter(q => !isShip(q.glyphId) && !player(q.glyphId)?.caught);
      piece = robots.find(q => q.glyphId === current) ?? robots[0]; if (!piece) return;
      
    }
    if (!isShip(piece.glyphId)) current = piece.glyphId;
    held.set(e.pointerId, { piece, loose: false });
    if (!isShip(piece.glyphId)) place(piece, clamp(at), true);
  });
  addEventListener("pointermove", e => {
    const h = held.get(e.pointerId); if (!h) return;
    const at = raw(e); if (h.loose && inside(at) && !isShip(h.piece.glyphId)) h.loose = false;
    if (isShip(h.piece.glyphId) || h.loose) Object.assign(h.piece, at); else place(h.piece, clamp(at), false); // a robot stops at the edge
  });
  const drop = (e: PointerEvent) => {
    const h = held.get(e.pointerId); held.delete(e.pointerId);
    if (h && !inside(h.piece)) down.delete(h.piece.glyphId);
    mark();
  };
  addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
  addEventListener("keydown", e => { if (/^(Arrow|Key[WASD]$|Shift)/.test(e.code)) { keys.add(e.code); if (e.code.startsWith("Arrow")) e.preventDefault(); } });
  addEventListener("keyup", e => { if (e.code.startsWith("Shift")) { keys.delete("ShiftLeft"); keys.delete("ShiftRight"); } keys.delete(e.code); });
  addEventListener("blur", () => keys.clear());
  const KEYS: Record<number, string[]> = { 1: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"], 2: ["KeyA", "KeyD", "KeyW", "KeyS"] };
  return {
    pieces: () => [...down.values()].filter(inside), onTap: (cb: (at: Pt) => boolean) => { taps.push(cb); },
    /** Where to draw the toys: a robot stands where it was pressed while its player catches up. */
    shown: () => [...down.values()].filter(inside).map(p => ({ ...p, ...goals.get(p.glyphId) })),
    clear: () => { down.clear(); held.clear(); goals.clear(); current = 1; mark(); },
    put(glyphId: number, x: number, y: number) { goals.delete(glyphId); down.set(glyphId, { glyphId, x, y }); mark(); },
    /** Walks each robot just ahead of its player, as a careful hand would. */
    steer(dt: number) {
      if (game.phase !== "play") goals.clear();
      for (const p of game.players) {
        const q = down.get(p.glyphId); if (!q) continue; if (p.caught) { goals.delete(p.glyphId); continue; }
        const [l, r, u, d] = KEYS[p.glyphId] ?? [], dx = +keys.has(r) - +keys.has(l), dy = +keys.has(d) - +keys.has(u), n = Math.hypot(dx, dy);
        if (n && game.phase === "gather") { q.x = p.x; q.y = p.y; continue; }
        if (game.phase !== "play") continue;
        let vx = 0, vy = 0, creep = keys.has("ShiftLeft") || keys.has("ShiftRight"), room = Infinity;
        if (n) { goals.delete(p.glyphId); vx = dx / n; vy = dy / n; }
        else {
          const goal = goals.get(p.glyphId); if (!goal) continue;
          if (Math.hypot(goal.x - p.x, goal.y - p.y) < 5) { q.x = goal.x; q.y = goal.y; if (![...held.values()].some(h => h.piece === q)) goals.delete(p.glyphId); continue; }
          const next = game.floor.routeStep(p, goal); room = Math.hypot(next.x - q.x, next.y - q.y); if (room > 0.01) { vx = (next.x - q.x) / room; vy = (next.y - q.y) / room; }
          creep ||= goal.creep;
        }
        const v = Math.min(room, game.speedOf(p) * (creep ? 0.3 : 1) * dt); q.x += vx * v; q.y += vy * v;
        const gx = q.x - p.x, gy = q.y - p.y, g = Math.hypot(gx, gy); // stay close when a wall stops the player
        if (g > 40) { q.x = p.x + gx / g * 40; q.y = p.y + gy / g * 40; }
      }
    },
  };
}
/** A press this close to the player means creep. */
const CREEP = CELL * 1.4;
