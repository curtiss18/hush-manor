// Bots play each floor on its own: `node test/balance.ts [floor 1-10] [players] [rounds] [ships]`.
// They run for the safest cell when a monster is close and drop a ship when one is angry. They never stand still or team up.
import { Game, type Piece } from "../src/game.ts";
import { LEVELS } from "../src/levels.ts";
import { COLS, CORNERS, HATCH, ROWS, cellOf, center, type Pt } from "../src/map.ts";
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const only = +(process.argv[2] ?? 0) - 1, crowd = +(process.argv[3] ?? 1), N = +(process.argv[4] ?? 30), fleet = +(process.argv[5] ?? 2);
LEVELS.forEach((lv, level) => {
  if (only >= 0 && level !== only) return;
  const f = lv.floor, cells = COLS * ROWS, id = (p: Pt) => { const { c, r } = cellOf(p); return r * COLS + c; }, at = (i: number) => center(i % COLS, (i / COLS) | 0);
  const D = Array.from({ length: cells }, (_, s) => { // steps between every pair of cells
    const d = Array(cells).fill(99), q = [s]; d[s] = 0;
    for (const i of q) { const c = i % COLS, r = (i / COLS) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (f.isOpen(c, r, c + a, r + b) && d[i + a + b * COLS] === 99) { d[i + a + b * COLS] = d[i] + 1; q.push(i + a + b * COLS); } }
    return d;
  });
  const out: string[] = [];
  for (const greed of [1, 3, 6]) {
    let cleared = 0, secs = 0, share = 0, furies = 0;
    for (let k = 1; k <= N; k++) {
      const g = new Game(seeded(k * 971)), ps: Piece[] = Array.from({ length: crowd }, (_, i) => ({ glyphId: i + 1, ...CORNERS[i] }));
      g.update(1 / 60, ps); g.first = level; g.restart(); g.update(1 / 60, ps); while (g.phase === "gather") g.update(1 / 60, ps);
      const goals = ps.map(() => HATCH as Pt), run = ps.map(() => false), ships: Piece[] = [], ready = Array(fleet).fill(0), all = g.lootLeft; let t = 0;
      while (g.phase === "play" && t < 300) {
        g.players.forEach((p, i) => {
          if (p.caught) return; const load = Game.load(p), q = ps[i], me = id(p);
          if (Math.round(t * 60) % 12 === i) {
            const ms = g.monsters.filter(m => m.state !== "sleep").map(m => ({ c: id(m), v: Math.max(m.speed, lv.wander), rage: m.rage }));
            const close = Math.min(...ms.map(m => D[m.c][me] - m.rage * 1.5), 99); run[i] = close < 2.6;
            if (run[i] || close < 4) { const s = ready.findIndex(r => r <= t); if (s >= 0 && ms.some(m => m.rage > 0.3)) { ready[s] = t + 61; ships[s] = { glyphId: 5 + s, ...at(D[me].reduce((b, d, c) => (d < 99 && d > D[me][b] ? c : b), me)) }; } }
            if (run[i]) { // go where I arrive well before they do
              let best = me, top = -1e9; const mine = Game.topSpeed(load);
              for (let c = 0; c < cells; c++) { const slack = Math.min(...ms.map(m => D[m.c][c] / m.v)) * mine - D[me][c]; if (D[me][c] < 7 && slack > top) { top = slack; best = c; } }
              goals[i] = at(best);
            } else { const safe = g.loot.filter(l => !ms.some(m => D[m.c][id(l)] < 2)); goals[i] = load < greed && safe.length ? safe.sort((a, b) => D[me][id(a)] - D[me][id(b)] || Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] : load ? HATCH : p; }
          }
          const n = f.routeStep(p, goals[i]), lead = Math.hypot(n.x - q.x, n.y - q.y) || 1, v = Math.min(lead, Game.topSpeed(load) * (run[i] ? 1 : 0.65) / 60);
          q.x += (n.x - q.x) / lead * v; q.y += (n.y - q.y) / lead * v;
        });
        for (let s = 0; s < fleet; s++) if (ready[s] - t < 1) delete ships[s]; // lift it when recharged
        g.update(1 / 60, [...ps, ...ships.filter(Boolean)]); t += 1 / 60;
        furies += g.events.splice(0).filter(e => e.type === "rage").length;
      }
      cleared += +(g.phase === "clear" || g.won); secs += t; share += 1 - g.lootLeft / all;
    }
    out.push(`carry ${greed}: ${Math.round(cleared / N * 100)}% in ${Math.round(secs / N)}s (${Math.round(share / N * 100)}% of loot, enraged ${(furies / N).toFixed(1)}x)`);
  }
  console.log(`${level + 1} ${lv.name}, ${crowd}p: cleared ${out.join(", ")}`);
});
