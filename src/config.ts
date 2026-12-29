/** Shown on the title screen, so a tester can tell which build is on the Board. */
export const VERSION = "0.12";
/** Numbers worth tuning in a playtest. What changes from floor to floor is in levels.ts. Distances are Board pixels. */
export const TUNE = {
  countdownSeconds: 2, // just long enough to take your hand away
  clearSeconds: 3, // celebration before the next floor
  absentSeconds: 20, // a floor starts without a robot that never comes back to its corner
  // Explorer
  walkSpeed: 330, // empty-handed top speed
  loadDrag: 0.11, // higher = loot slows you more
  leash: 260, // robot further than this from its explorer: the explorer waits
  explorerRadius: 26,
  pickupRadius: 58,
  maxLoad: 8,
  haulBonus: 0.25, // each extra treasure banked together adds this share
  // Sound
  stride: 78, // distance between footsteps
  // Every sound crosses the whole floor. Loudness decides how much it angers a monster.
  stepLoudness: 110, // an empty-handed running step
  loudnessPerLoad: 42, // extra per unit of loot weight
  sneakFactor: 0.4, // loudness of the slowest step, as a share of a full-speed step
  soundSpeed: 3000, // corner to corner in under a second
  soundRange: 2200, // more than corner to corner
  distanceFade: 0.6, // a sound from the far corner angers this much less than one close by
  // Monsters: rage
  rageFade: 0.06, // lost every second, so slow quiet steps never add up to much
  silence: 1.2, // after this many seconds without the sound it is following...
  silentFade: 0.2, // ...rage drains this fast
  sameDirection: 30, // degrees: another sound from this close to the last one counts as the same prey
  // Monsters: working as a pack
  sharedRoute: 1.2, // extra steps a monster will walk to avoid each cell another one is using
  elbowRoom: 190, // closer than this to one that is ahead of it, a monster hangs back...
  hangBack: 0.55, // ...at this share of its speed
  cutOffPace: 0.7, // share of its speed while circling round to cut a player off
  // Monsters
  searchSeconds: 0.9, // a sniff around before moving on
  catchRadius: 54,
  // Ships are sirens
  sirenLoudness: 800,
  sirenLoad: 4,
  sirenPulses: 2,
  sirenCooldown: 60, // every ship recharges for this long
  torchSeconds: 4,
  turboSeconds: 5,
  turboBoost: 1.5,
  napSeconds: 4,
  shipSettle: 0.35, // a piece must be read as a ship for this long before it sounds
  misreadReach: 220, // a ship number this close to where a robot just vanished is that robot, misread
  misreadSeconds: 3, // ...or anywhere on the board, this soon after a caught robot was picked up. Older gaps are a real ship
};
export const LOOT = [
  { kind: "coins", weight: 1, value: 100 },
  { kind: "crown", weight: 2, value: 250 },
  { kind: "duck", weight: 3, value: 500 },
] as const;
const PURPLE = "#7467ff", ORANGE = "#ff8a1f", PINK = "#ff4fa0", YELLOW = "#ffd83a";
/** The four Arcade colours, for menus and confetti. */
export const COLORS = [PURPLE, ORANGE, PINK, YELLOW];
/** Piece numbers in the Arcade set (model v1.4.2), read off a real Board. Any other number is ignored. */
export const ROBOT_COLORS: Record<number, string> = { 1: YELLOW, 2: PURPLE, 3: ORANGE, 4: PINK };
export const SHIP_COLORS: Record<number, string> = { 5: PINK, 6: YELLOW, 7: PURPLE, 8: ORANGE };
/** What each ship does when it is set down. */
export type Power = "siren" | "torch" | "nap" | "turbo";
export const POWERS: Record<number, Power> = { 5: "siren", 6: "torch", 7: "nap", 8: "turbo" };
export const isRobot = (glyphId: number) => glyphId in ROBOT_COLORS;
export const isShip = (glyphId: number) => glyphId in SHIP_COLORS;
