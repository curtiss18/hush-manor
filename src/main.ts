import { Board } from "@board.fun/web-sdk";
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/grandstander/latin-700.css";
import "./style.css";
import { Sound } from "./audio.ts";
import { Game } from "./game.ts";
import { LEVELS } from "./levels.ts";
import { boardInput, simInput } from "./input.ts";
import { drawRobot, drawShip } from "./art.ts";
import { ROBOT_COLORS, SHIP_COLORS } from "./config.ts";
import { Lobby, boardPeople, browserPeople } from "./lobby.ts";
import { CORNERS, H, W } from "./map.ts";
import { View } from "./render.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const onBoard = Board.isOnDevice, canvas = $<HTMLCanvasElement>("game"), tray = $("tray");
const game = new Game(), sound = new Sound(), view = new View(canvas, !onBoard);
const sim = onBoard ? null : simInput(canvas, tray, game), input = sim ?? boardInput();
let paused = false;
document.body.classList.toggle("board", onBoard);
/** Board system calls must never stop the game. */
const system = (f: () => void) => { if (onBoard) try { f(); } catch { /* service not ready */ } };
const lobby = new Lobby(game, onBoard ? boardPeople() : browserPeople(), {
  quit: () => system(() => Board.application.quit()),
  screen: s => { sim?.clear(); const pick = document.getElementById("floor") as HTMLSelectElement | null; if (pick) pick.value = String(game.first); system(() => (s === "title" ? Board.application.showProfileSwitcher() : Board.application.hideProfileSwitcher())); },
});
input.onTap(at => { if (paused) return false; const hit = lobby.tap(at); if (hit) sound.pop(); return hit || lobby.screen !== "game"; });
lobby.show("title");
void Promise.all(["Bagel Fat One", "Grandstander"].map(f => document.fonts.load(`700 40px "${f}"`))).then(() => view.repaint(), () => {});

if (onBoard) {
  sound.wake();
  Board.application.onPause(() => { paused = true; input.clear(); sound.sleep(); });
  Board.application.onResume(() => { paused = false; sound.wake(); });
  Board.pause.setContext({
    gameName: "Hush Manor", offerSaveOption: false,
    customButtons: [{ id: "restart", title: "Restart", icon: "circular_arrow" }, { id: "floors", title: "Pick a floor", icon: "door_with_arrow" }, { id: "numbers", title: "Show piece numbers", icon: "square" }],
    audioTracks: [{ id: "sound", name: "Sound", value: sound.volume * 100 }],
  });
  Board.pause.onResult(r => {
    const v = r.audioTracks?.find(t => t.id === "sound"); if (v) sound.setVolume(v.value / 100);
    if (r.action === "quit" || r.action === "save_and_quit") Board.application.quit();
    if (r.customButtonId === "restart") lobby.show("game");
    if (r.customButtonId === "floors") lobby.show("floors");
    if (r.customButtonId === "numbers") view.debug = !view.debug;
  });
} else {
  const names = ["Robot 1", "Robot 2", "Robot 3", "Robot 4", "Pink ship, siren", "Yellow ship, torch", "Purple ship, nap time", "Orange ship, turbo"];
  names.forEach((name, i) => {
    const b = document.createElement("button"), c = document.createElement("canvas"); b.dataset.id = String(i + 1); b.setAttribute("aria-label", `${name}: drag onto the board`); c.width = c.height = 104;
    const g = c.getContext("2d")!; if (i < 4) drawRobot(g, 52, 60, 32, ROBOT_COLORS[i + 1]); else drawShip(g, 52, 50, 38, SHIP_COLORS[i + 1]); b.append(c); tray.append(b);
  });
  const solo = () => { sound.wake(); lobby.show("game"); const at = CORNERS[game.seats[0]]; sim!.put(1, at.x, at.y); game.update(0.001, sim!.pieces()); game.go(); };
  const pick = $<HTMLSelectElement>("floor"); LEVELS.forEach((l, i) => pick.add(new Option(`${i + 1}. ${l.name}`, String(i))));
  pick.onchange = () => { game.first = +pick.value; if (lobby.screen === "game") solo(); pick.blur(); };
  $("solo").onclick = e => { solo(); (e.currentTarget as HTMLElement).blur(); };
  $("full").onclick = () => { const s = $("stage"); if (document.fullscreenElement) void document.exitFullscreen(); else s.requestFullscreen?.().catch(() => {}); };
  let muted = false; $("mute").onclick = e => { muted = !muted; sound.wake(); sound.setVolume(muted ? 0 : 0.8); (e.currentTarget as HTMLElement).textContent = muted ? "Sound on" : "Sound off"; };
  addEventListener("pointerdown", () => sound.wake()); addEventListener("keydown", e => { sound.wake(); if (e.key === "Enter" && !(e.target as HTMLElement).closest("button,select")) lobby.enter(); });
  document.addEventListener("visibilitychange", () => { paused = document.hidden; if (paused) sound.sleep(); else sound.wake(); });
}

let last = performance.now();
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) {
    sim?.steer(dt);
    lobby.tick(dt); const pieces = input.pieces(); if (lobby.screen === "game") game.update(dt, pieces);
    for (const e of game.events.splice(0)) { view.event(e); sound.play(e); }
    let near = 9999;
    if (game.phase === "play") for (const m of game.monsters) if (m.state !== "sleep") for (const p of game.players) if (!p.caught) near = Math.min(near, Math.hypot(p.x - m.x, p.y - m.y));
    sound.music(dt, Math.min(1, Math.max(0, 1 - near / 520, ...(game.phase === "play" ? game.monsters.map(m => m.rage) : []))));
    view.draw(game, sim?.shown() ?? pieces, dt, lobby);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
if (import.meta.env.DEV) Object.assign(window, { game, sim, lobby, W, H });
