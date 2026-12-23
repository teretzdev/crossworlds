// Raid basis defaults (planning/23-raid-basis.md, from the Mecha Depot chat).
// First-test values live here, in one plain config object. Engine-free.

export type MoveMode = 'foot' | 'mecha';

export const RAID_PROPS = {
  // Players and teams
  playersFirstTest: 4,
  playersLater: 8,
  humansPerSession: 6, // two teams of 3 (decision row 40)
  guestsMaxPerSession: 5, // owner + 5 others
  teamsPerSession: 2,
  teamSize: 3,
  friendlyFireOptional: true, // host sets it on or off for the session (decision row 41)
  friendlyFireInsideTeamDefault: false,
  friendlyFireBetweenTeamsDefault: true,
  mechLimitFirstTest: 1,
  mechLimitAt8Players: 2,
  spawnProtectionSeconds: 10,
  disconnectedGraceSeconds: 60,

  // Raid timing (seconds)
  raidSecondsFirstTest: 5 * 60,
  raidSecondsLater: [12 * 60, 15 * 60] as [number, number],
  heavyExitOpensAtSeconds: 2 * 60,
  stormClosesHeavyExitBeforeEndSeconds: 60,
  crawlerClosesAfterOwnerLeavesSeconds: 60,
  deathBodyStaysSeconds: 60,

  // Interactions (seconds)
  pickupSeconds: 1,
  wideGateSeconds: 3,
  startOldMechaSeconds: 30,
  boardMechaSeconds: 2,
  callSmallExitSeconds: 10,
  callHeavyExitSeconds: 25,
  revivePartnerSeconds: 15,

  // Bags
  bagSmallOnFoot: 10,
  bagHeavyInMecha: 4,

  // Map
  mapSizeMeters: 120,
  maxSightLineMeters: 40,
  spawnMinDistanceMeters: 15,
  commonLootBoxes: 60,
  rareLootBoxes: 12,
  heavyLootSpots: 8,
  fuelCells: 3,
  oldMechas: 1,
  enemyAi: 24,
  enemyAiActiveAtOnce: 12,
  smallExits: 2,
  heavyExits: 1,
  spawnPointsFoot: 6,
  spawnPointsMecha: 2,
} as const;

export type RaidProps = typeof RAID_PROPS;
