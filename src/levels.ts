import { Floor } from "./map.ts";

export type Room = "cellar" | "store" | "kitchen" | "carpet" | "library" | "music" | "garden" | "study" | "trophy" | "dining" | "bed" | "gallery" | "attic" | "passage" | "hall";
export interface Level {
  name: string; hint: string; floor: Floor; rooms: Record<string, Room>;
  /** Pitch black everywhere the light does not reach. */
  fog: boolean;
  lamp: number; // how far each player's own light reaches in the fog
  monsters: number;
  wander: number; // speed while calm, including when it drifts towards a sound
  hunt: number; huntPerLoad: number; // speed when fully enraged, plus extra for the loot it hears
  temper: number; // rage gained from one empty-handed running step (rage runs from 0 to 1)
  reaction: number; // seconds a calm monster takes to turn towards a sound
  loot: number; lootPerPlayer: number;
  /** Full of dead ends or one-door rooms, whatever its height in the house. */
  maze?: boolean;
}
/** The same doors on the left and right halves of a floor. */
const mirror = (doors: string) => doors + " " + doors.replace(/(\d+),(\d+)/g, (_, c, r) => `${12 - +c},${r}`);
/** The way up. Each floor is darker and its Gulps sharper than the one below. Plain floors also get more open; the two mazes among them trap people instead. */
export const LEVELS: Level[] = [
  {
    name: "The Cellar", hint: "One sleepy Gulp. It hears every step you take.",
    fog: false, lamp: 500, monsters: 1, wander: 38, hunt: 125, huntPerLoad: 5, temper: 0.03, reaction: 0.7, loot: 4, lootPerPlayer: 1,
    rooms: { A: "store", B: "cellar", C: "store", D: "cellar", E: "store", F: "cellar", G: "store", I: "store", J: "cellar", K: "store", L: "store", M: "cellar", N: "cellar", O: "store", P: "cellar", Q: "store", R: "cellar", S: "store", h: "hall" },
    floor: new Floor(["AABBBCCCDDDEE", "AABBBCCCDDDEE", "FFFGGhhhIIJJJ", "KKKGGhhhIILLL", "MMMGGhhhIINNN", "OOPPPQQQRRRSS", "OOPPPQQQRRRSS"],
      "1,0-2,0 0,1-0,2 4,1-5,1 3,1-3,2 6,1-6,2 7,0-8,0 9,1-9,2 10,1-11,1 12,1-12,2 1,2-1,3 2,2-3,2 0,3-0,4 4,3-5,3 7,3-8,3 1,4-1,5 2,4-3,4 11,2-11,3 9,2-10,2 12,3-12,4 9,4-10,4 11,4-11,5 1,6-2,6 3,4-3,5 4,5-5,5 6,4-6,5 7,6-8,6 9,4-9,5 10,5-11,5",
      "3,0-3,1 6,0-6,1 9,0-9,1 3,5-3,6 6,5-6,6 9,5-9,6 3,3-4,3 8,3-9,3"),
  },
  {
    name: "The Kitchens", hint: "Lights out! You only see what's near you.",
    fog: true, lamp: 430, monsters: 1, wander: 50, hunt: 155, huntPerLoad: 7, temper: 0.04, reaction: 0.5, loot: 5, lootPerPlayer: 1,
    rooms: { A: "store", B: "kitchen", C: "garden", c: "carpet", D: "store", E: "study", F: "study", G: "store", N: "dining", I: "kitchen", J: "store", h: "hall" },
    floor: new Floor(["AAABBBBBBCCCC", "AAABBBBBBCCCC", "ccccchhhccccc", "DDDEEhhhFFGGG", "ccccchhhccccc", "NNNNIIIIIJJJJ", "NNNNIIIIIJJJJ"],
      "1,1-1,2 2,0-3,0 6,1-6,2 8,1-9,1 11,1-11,2 4,1-4,2 1,2-1,3 2,3-2,4 2,3-3,3 4,3-5,3 4,2-5,2 7,2-8,2 7,3-8,3 9,3-10,3 11,2-11,3 10,3-10,4 4,4-5,4 7,4-8,4 1,4-1,5 3,6-4,6 6,4-6,5 8,5-9,5 11,4-11,5 8,4-8,5",
      "5,0-6,0 6,6-7,6 2,2-3,2 9,4-10,4"),
  },
  {
    name: "The Servants' Halls", hint: "Long halls, and some go nowhere!", maze: true,
    fog: true, lamp: 400, monsters: 1, wander: 51.5, hunt: 155.5, huntPerLoad: 7.1, temper: 0.0402, reaction: 0.42, loot: 3, lootPerPlayer: 1,
    // One loop runs round the outside, with a spoke to each side of the hatch. The rest are hallways four or five cells long that go nowhere.
    rooms: { c: "carpet", s: "carpet", t: "carpet", m: "carpet", b: "carpet", o: "passage", O: "passage", q: "passage", Q: "passage", r: "passage", R: "passage", v: "passage", V: "passage", h: "hall" },
    floor: new Floor(["ccccccccccccc", "cooooomOOOOOc", "cqqqqhhhQQQQc", "csssshhhttttc", "crrrrhhhRRRRc", "cvvvvvbVVVVVc", "ccccccccccccc"],
      mirror("0,3-1,3 4,3-5,3 6,0-6,1 6,1-6,2 6,4-6,5 6,5-6,6 0,1-1,1 4,2-5,2 0,4-1,4 5,5-6,5")),
  },
  {
    name: "The Grand Floor", hint: "Two Gulps! Send one off after a ship.",
    fog: true, lamp: 370, monsters: 2, wander: 53, hunt: 156, huntPerLoad: 7.2, temper: 0.0405, reaction: 0.35, loot: 4, lootPerPlayer: 2,
    rooms: { L: "library", M: "music", C: "garden", c: "carpet", S: "study", T: "trophy", K: "kitchen", D: "dining", B: "bed", h: "hall" },
    floor: new Floor(["LLLLMMMMMCCCC", "LLLLMMMMMCCCC", "ccccchhhccccc", "SSScchhhccTTT", "ccccchhhccccc", "KKKKDDDDDBBBB", "KKKKDDDDDBBBB"],
      "1,1-1,2 3,0-4,0 6,1-6,2 8,1-9,1 11,1-11,2 2,3-3,3 0,3-0,4 9,3-10,3 12,2-12,3 1,4-1,5 3,6-4,6 6,4-6,5 8,5-9,5 11,4-11,5 4,2-5,2 7,2-8,2 4,4-5,4 7,4-8,4"),
  },
  {
    name: "The Secret Passages", hint: "Twisty! Remember the way you came in.", maze: true,
    fog: true, lamp: 342, monsters: 2, wander: 55, hunt: 157.5, huntPerLoad: 7.4, temper: 0.0412, reaction: 0.28, loot: 3, lootPerPlayer: 1,
    // The way to each corner is the middle hall and the side hall. Everything folded up between them is a dead end.
    rooms: { k: "carpet", K: "carpet", a: "carpet", A: "carpet", w: "carpet", W: "carpet", b: "carpet", B: "carpet", u: "carpet", o: "carpet", p: "passage", P: "passage", y: "passage", Y: "passage", z: "passage", Z: "passage", q: "passage", Q: "passage", x: "passage", X: "passage", v: "passage", V: "passage", m: "trophy", n: "trophy", h: "hall" },
    floor: new Floor(["kyyzwuuuWZYYK", "kpyzwmmmWZYPK", "kpyzwhhhWZYPK", "kaaaahhhAAAAK", "kqxvbhhhBVXQK", "kqxvbnnnBVXQK", "kxxvboooBVXXK"],
      mirror("0,1-1,1 0,0-1,0 3,0-4,0 4,2-5,2 4,0-5,0 6,0-6,1 0,3-1,3 4,3-5,3 0,5-1,5 0,6-1,6 3,6-4,6 4,4-5,4 4,6-5,6 6,5-6,6")),
  },
  {
    name: "The Long Gallery", hint: "Big rooms. Not many walls to hide behind.",
    fog: true, lamp: 315, monsters: 2, wander: 57, hunt: 159, huntPerLoad: 7.6, temper: 0.042, reaction: 0.2, loot: 6, lootPerPlayer: 2,
    rooms: { A: "library", B: "music", C: "trophy", D: "study", G: "gallery", h: "hall" },
    floor: new Floor(["AAAAAGGGBBBBB", "AAAAAGGGBBBBB", "GGGGGhhhGGGGG", "GGGGGhhhGGGGG", "GGGGGhhhGGGGG", "CCCCCGGGDDDDD", "CCCCCGGGDDDDD"],
      "0,1-0,2 3,1-3,2 4,0-5,0 9,1-9,2 12,1-12,2 7,0-8,0 0,4-0,5 3,4-3,5 4,6-5,6 9,4-9,5 12,4-12,5 7,6-8,6 6,1-6,2 6,4-6,5 4,2-5,2 4,4-5,4 7,2-8,2 7,4-8,4", "2,3-3,3 9,3-10,3"),
  },
  {
    name: "The Guest Wing", hint: "Every room has one door. Don't get cornered!", maze: true,
    fog: true, lamp: 290, monsters: 2, wander: 58.5, hunt: 160.5, huntPerLoad: 7.8, temper: 0.0425, reaction: 0.15, loot: 3, lootPerPlayer: 1,
    // Each corner room sits at the end of its own long hallway. The other rooms open at the end farthest from the hatch.
    rooms: { A: "study", B: "garden", C: "music", D: "library", E: "bed", G: "bed", K: "dining", L: "dining", F: "trophy", H: "trophy", i: "passage", j: "passage", k: "passage", l: "passage", t: "carpet", b: "carpet", c: "carpet", d: "carpet", e: "carpet", f: "carpet", g: "carpet", x: "carpet", h: "hall" },
    floor: new Floor(["AAiiiitjjjjBB", "AAEEEEtGGGGBB", "ccccchhhddddd", "fFFFFhhhHHHHg", "eeeeehhhxxxxx", "CCKKKKbLLLLDD", "CCkkkkbllllDD"],
      mirror("1,0-2,0 5,0-6,0 6,1-6,2 2,1-2,2 4,2-5,2 0,2-0,3 0,3-0,4 1,2-1,3 4,4-5,4 2,4-2,5 1,6-2,6 5,6-6,6 6,4-6,5")),
  },
  {
    name: "The Bedchambers", hint: "Three grumpy Gulps. Tiptoe!",
    fog: true, lamp: 265, monsters: 3, wander: 60, hunt: 162, huntPerLoad: 8, temper: 0.043, reaction: 0.1, loot: 6, lootPerPlayer: 2,
    rooms: { A: "bed", B: "bed", C: "bed", D: "bed", c: "carpet", h: "hall" },
    floor: new Floor(["AAAAcccccBBBB", "AAAAcccccBBBB", "ccccchhhccccc", "ccccchhhccccc", "ccccchhhccccc", "CCCCcccccDDDD", "CCCCcccccDDDD"],
      "3,0-4,0 3,1-4,1 0,1-0,2 2,1-2,2 8,0-9,0 8,1-9,1 10,1-10,2 12,1-12,2 3,5-4,5 3,6-4,6 0,4-0,5 2,4-2,5 8,5-9,5 8,6-9,6 10,4-10,5 12,4-12,5 5,1-5,2 6,1-6,2 6,4-6,5 7,4-7,5 4,3-5,3 4,4-5,4 7,2-8,2 7,3-8,3"),
  },
  {
    name: "The Lonely Wing", hint: "Far-off rooms, one door each. Plan your way out!", maze: true,
    fog: true, lamp: 242, monsters: 3, wander: 62, hunt: 164, huntPerLoad: 8.2, temper: 0.0435, reaction: 0.07, loot: 3, lootPerPlayer: 1,
    // One long hall runs across the house and two run up and down it. Rooms hang off the far ends.
    rooms: { A: "bed", D: "bed", B: "music", C: "music", R: "library", L: "library", K: "study", M: "study", G: "garden", Q: "garden", J: "kitchen", P: "kitchen", T: "trophy", N: "dining", a: "carpet", E: "carpet", s: "carpet", S: "carpet", e: "carpet", F: "carpet", v: "carpet", V: "carpet", w: "carpet", W: "carpet", t: "carpet", n: "carpet", h: "hall" },
    floor: new Floor(["AAsRRTTTLLSBB", "AAsRRtttLLSBB", "GGsvvhhhVVSQQ", "aaaaahhhEEEEE", "JJewwhhhWWFPP", "CCeKKnnnMMFDD", "CCeKKNNNMMFDD"],
      mirror("1,1-2,1 2,0-3,0 2,2-3,2 4,2-5,2 2,2-2,3 4,3-5,3 0,2-0,3 6,0-6,1 6,1-6,2 1,5-2,5 2,6-3,6 2,4-3,4 4,4-5,4 2,3-2,4 0,3-0,4 6,4-6,5 6,5-6,6")),
  },
  {
    name: "The Attic", hint: "Four Gulps, a tiny light, no walls. Good luck!",
    fog: true, lamp: 220, monsters: 4, wander: 64, hunt: 166, huntPerLoad: 8.5, temper: 0.044, reaction: 0.05, loot: 6, lootPerPlayer: 2,
    rooms: { a: "attic", h: "hall" },
    floor: new Floor(["aaaaaaaaaaaaa", "aaaaaaaaaaaaa", "aaaaahhhaaaaa", "aaaaahhhaaaaa", "aaaaahhhaaaaa", "aaaaaaaaaaaaa", "aaaaaaaaaaaaa"],
      "4,2-5,2 4,3-5,3 4,4-5,4 7,2-8,2 7,3-8,3 7,4-8,4 5,1-5,2 6,1-6,2 7,1-7,2 5,4-5,5 6,4-6,5 7,4-7,5",
      "2,1-3,1 2,1-2,2 9,1-10,1 10,1-10,2 2,5-3,5 2,4-2,5 9,5-10,5 10,4-10,5"),
  },
];
