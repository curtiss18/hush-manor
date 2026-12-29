import { Board } from "@board.fun/web-sdk";
import type { Game } from "./game.ts";
import { LEVELS } from "./levels.ts";
import { H, HATCH, W, type Pt } from "./map.ts";

export interface Person { name: string; face?: HTMLImageElement; id: number }
/** Who is playing. On a Board the system owns this list; in a browser it is made up. */
export interface People { list(): Person[]; add(): Promise<void>; edit(p: Person): Promise<void> }

export function boardPeople(): People {
  const faces = new Map<string, HTMLImageElement>(); let extra = 0;
  const list = (): Person[] => {
    try {
      const all: Person[] = Board.session.getPlayers().slice(0, 4).map(p => {
        let face = faces.get(p.avatarId);
        if (!face) { face = new Image(); faces.set(p.avatarId, face); const img = face; Board.avatar.forPlayer(p).then(src => { img.src = src; }, () => {}); }
        return { name: p.name || "Player", face, id: p.sessionId };
      });
      while (all.length < Math.max(1, Math.min(4, extra))) all.push({ name: `Player ${all.length + 1}`, id: -1 - all.length });
      return all;
    } catch { return Array.from({ length: Math.max(1, extra) }, (_, i) => ({ name: `Player ${i + 1}`, id: -1 - i })); } // services still waking up
  };
  return {
    list,
    // If the system panel cannot open, a plain seat still lets people play.
    add: async () => { try { await Board.session.presentAddPlayer(); } catch { extra = Math.min(4, list().length + 1); } },
    edit: async p => { if (p.id < 0) { extra = Math.max(1, list().length - 1); return; } try { await Board.session.presentReplacePlayer(p.id); } catch { /* list stays as it was */ } },
  };
}
export function browserPeople(): People {
  let ids = [1];
  return { list: () => ids.map((id, i) => ({ id, name: `Player ${i + 1}` })), add: async () => { if (ids.length < 4) ids.push(Math.max(...ids) + 1); }, edit: async p => { if (ids.length > 1) ids = ids.filter(i => i !== p.id); } };
}

export type Screen = "title" | "how" | "players" | "floors" | "game";
export interface Button { id: string; x: number; y: number; w: number; h: number; label: string; look: "go" | "plain" | "round" | "card" | "floor"; person?: Person; floor?: number; next?: boolean }
/** Seats fill bottom left, top right, top left, bottom right, so two players sit opposite each other. */
export const SEAT_ORDER = [3, 2, 0, 1];

export class Lobby {
  screen: Screen = "title"; private busy = 0; private age = 0;
  /** Seconds the current screen has been up. */
  get since() { return this.age; }
  constructor(private game: Game, private people: People, private hooks: { quit(): void; screen(s: Screen): void }) { game.manual = true; }
  get roster() { return this.people.list(); }
  personAt(seat: number): Person | undefined { return this.roster[SEAT_ORDER.indexOf(seat)]; }
  show(s: Screen) { this.screen = s; this.age = 0; if (s === "game") this.game.seats = SEAT_ORDER.slice(0, this.roster.length); this.game.restart(); this.hooks.screen(s); }
  tick(dt: number) { this.age += dt; this.busy = Math.max(0, this.busy - dt); }

  /** Everything that can be tapped now. The view draws exactly this list. */
  buttons(): Button[] {
    const g = this.game, mid = W / 2, b = (id: string, label: string, x: number, y: number, w: number, look: Button["look"] = "plain", h = 96, more: Partial<Button> = {}): Button => ({ id, label, x: x - w / 2, y: y - h / 2, w, h, look, ...more });
    const back = b("back", "", 100, 100, 104, "round", 104);
    if (this.screen === "title") return [b("play", "PLAY", mid, 850, 460, "go", 140), b("how", "HOW TO PLAY", mid, 985, 380, "plain", 88), b("quit", "BACK TO LIBRARY", 250, 1000, 380, "plain", 76)];
    if (this.screen === "how") return [back, b("play", "PLAY", mid, 980, 400, "go", 116)];
    if (this.screen === "players") {
      const who = this.roster, cards = [0, 1, 2, 3].map(i => b(who[i] ? `edit${i}` : "add", who[i]?.name ?? `Player ${i + 1}`, mid + (i - 1.5) * 390, 550, 350, "card", 430, { person: who[i], next: i === who.length }));
      return [back, ...cards.filter(c => c.person || c.next), ...cards.filter(c => !c.person && !c.next).map(c => ({ ...c, id: "" })), b("bots", "NEXT", mid, 940, 440, "go", 130)];
    }
    if (this.screen === "floors") return [back, ...LEVELS.map((l, i) => b(`floor${i}`, l.name, mid + (i % 5 - 2) * 368, i < 5 ? 440 : 815, 344, "floor", 340, { floor: i }))];
    if (g.phase === "gather" && g.level === g.first) {
      const ready = g.players.filter(p => p.ready).length, out: Button[] = [b("back", "BACK", mid, 760, 230, "plain", 76)];
      if (ready) out.push(ready === g.seats.length ? b("start", "START!", HATCH.x, HATCH.y, 480, "go", 150) : b("start", `START WITH ${ready}`, HATCH.x, HATCH.y, 440, "plain", 100));
      return out;
    }
    if (g.phase === "over" && g.overFor > 1.2) return [b("again", "PLAY AGAIN", mid, 960, 440, "go", 120), b("floors", "PICK A FLOOR", mid - 480, 960, 420, "plain", 100), b("menu", "MAIN MENU", mid + 480, 960, 420, "plain", 100)];
    return [];
  }
  /** True when the touch landed on a button. */
  tap(at: Pt): boolean {
    const hit = this.buttons().find(b => b.id && at.x > b.x - 8 && at.x < b.x + b.w + 8 && at.y > b.y - 8 && at.y < b.y + b.h + 8);
    if (hit) this.press(hit.id); return !!hit;
  }
  enter() { const b = this.buttons().find(q => q.look === "go") ?? this.buttons().find(q => q.id === "start" || q.id === `floor${this.game.first}`); if (b) this.press(b.id); }
  private press(id: string) {
    const g = this.game, wait = (open: () => Promise<void>) => { if (this.busy) return; this.busy = 3; void open().finally(() => { this.busy = 0; }); }; // one system panel at a time, but a panel that never answers must not lock the screen
    if (id === "play") this.show("players"); else if (id === "how") this.show("how"); else if (id === "quit") this.hooks.quit();
    else if (id === "back") this.show(this.screen === "game" ? "floors" : this.screen === "floors" ? "players" : "title");
    else if (id === "menu") { g.first = 0; this.show("title"); }
    else if (/^floor\d/.test(id)) { g.first = +id.slice(5); this.show("game"); }
    else if (id === "bots" || id === "floors") this.show("floors"); else if (id === "again") this.show("game"); else if (id === "start") g.go();
    else if (id === "add") wait(() => this.people.add());
    else if (id.startsWith("edit")) { const p = this.roster[+id[4]]; if (p) wait(() => this.people.edit(p)); }
  }
}
export const inBoard = (p: Pt) => p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
