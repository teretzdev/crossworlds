# 20 — Session summary: monsters, Capers 3–6, the Raid, the 10 lab rooms, network play, sound and minimap

Status: done and pushed. Date: Dec 26, 2026. Branch: `freebuff/ws-mad-scientist-lair-with-interdimensional-capers`.

This file records the work on ranked steps 5–9 of the Hinge plan (see `planning/18-session-summary.md`). The plan source is `planning/13-evil-lab.md` and `planning/14-capers.md`.

## 1. Step 5 — storm-born monsters

All 5 monsters are in `MONSTERS` in `src/data/lab.ts`. Brew each one in Mother's vat in the Theatre (E at the vat opens the recipe menu). A recipe needs its items and storm charges and takes 12 game minutes. E again wakes the monster: +1 Applause. Each monster is one of a kind.

| Monster | Needs | Charges | Where the parts come from |
|---|---|---|---|
| Stitched Colossus | nothing else | 2 | As before |
| The Gloaming | Chimney soot + Shadow under a door + a filled Night Jar | 2 | Modern shop ($10), Fantasy shop (10 crowns), Caper 2 prep |
| The Drowned Gentleman | Tailcoat + River water + drowned dockhand's imprint | 1 | Modern shop ($20), Fantasy shop (10 crowns), Caper 1 loot |
| The Iron Bride | Wedding dress, church bell, jail door (each prepped on the Bench) | 2 | Rift & Co. $20, The Threshold 20 crowns, The Gateworks 20 chips |
| Uncle Cerebrum | Glass jar + the Reclamation contract (Kestrel data core) | 2 | Modern shop ($10), Caper 4 loot |

- New shop items in `src/data/shops.ts`: `wedding-dress`, `tailcoat`, `chimney-soot`, `glass-jar`, `jail-door`, `church-bell`, `river-water`, `door-shadow`.
- Caper 1 now also gives `dockhandImprint` (state flag).
- Each woken monster has a low-poly model before the dais in the Theatre (coat and hat, tailcoat, white dress with a brass bell heart, brain in a jar on a nephew's shoulders).
- Caper block reasons use these monsters: Caper 3 needs the Iron Bride awake; Caper 5 needs 2 charges or a monster; Caper 6 needs the Anchors and the contract.

## 2. Step 6 — Capers 3–6

Added to `CAPERS` in `src/data/lab.ts` with 3 layer jobs each, markers and boards as before.

| Caper | Jobs (M / S / F) | Prerequisite | Reward on finish |
|---|---|---|---|
| 3 The Iron Bride | Bank wedding and chime / Swap the data core / Guild wedding and alms boxes | Iron Bride awake | +100 in each currency, Vault Tunnel back door, Modern key card, `brideProven`, imprints |
| 4 The Ghost in Ward Nine | Pull the Tower breaker / Sign the Reclamation contract / Miracle candle and procession | Jammer built + Iron Bride proven | Tower Lift back door, `contract`, `sableImprint` |
| 5 The Patron Saint of Lost Things | Swap the lighthouse lens / Lift the Sci-fi Anchor / Preach from the watchfire tower | Dial Lock open + 2 charges or a monster | Harbor Lamp Room and Undercroft Chapel back doors, 3 Anchors, 1 storm charge, −1 Suspicion in all layers |
| 6 The Trial of the Three-Faced Saint | Swap the evidence box / Play the Null Choir / Put the Iron Bride on the stand | Anchors + contract | Civic Saint: Suspicion 0 in all layers and cap 2 after this, `deepKeys`, Applause set to 5 |

- Caper 6 is the endgame gate of the chain. The next show (the First Bell and the B12 Overlap) stays as a story hook; there is no new level after it.

## 3. The Raid on Marrow House (prompt 14)

Suspicion 6 in a layer now starts a playable Raid instead of only a log warning.

- The Raid opens a panel: 3 surges, 2 rounds each, and each round the Doctor gives the clone crew one order.
- **Orders:** Hold the Door (+1, +1 more if the Stitched Colossus is awake), Fake the Alarm (+1, +1 more if a cover is picked in the Cloakroom), Stage the Retreat (+1, +1 more if the roster has 3 squads).
- **Showpieces:** send the Colossus (+1, once per raid), the Encore (+2, once per raid), spend 1 Applause (+1, once per surge).
- **Hold a surge:** 3 points in its 2 rounds. **Win** 2 or more surges: Suspicion in that layer drops to 2. At maximum Applause (5) the Doctor also gets the Civic Saint token. **Lose:** the layer's front closes for 2 game days and Suspicion is set to 4. The closed front blocks that layer's Hall door and the Hinge front in town until the time passes.
- The panel cannot be closed during an active Raid.

## 4. The 12 rooms

The Hall, the Map Room and the Theatre were already built. The other 8 rooms are now built in `buildSideRooms()` in `src/scene/lab.ts`, in their own spaces far from town.

| Room | What is there | E action |
|---|---|---|
| Gallery | Velvet seat rows, gramophone, Applause meter | Rehearse the laugh: +1 Applause, once per caper |
| Stormworks | Brass rods, tuning forks, three weather glasses, jar rack | Catch 1 storm charge when a layer's storm window is open (one per day) |
| Nursery | Clone pods, iron bunks, Ditto desk | Grow a clone squad: 1 storm charge, 2 → 3 squads max |
| Cloakroom | Three wardrobes, alms boxes | Cycle cover: none → Modern orderly coat → Sci-fi coverall → Fantasy white hood |
| Bench | Slate benches, glassware, centrifuge, surgical table, jars | Prep one Iron Bride prop from the bag (dress, bell, jail door) |
| Reliquary | Relic shelves, strongbox, cracked First Bell | Marrow Purse: change 50 $/chips/crowns 1:1 with no fee |
| The Root | Brick arches, black water, sewer boat, barrels, 2 cells, hidden stair | With the Dial Lock open: go to the Undercroft in the dial layer |
| Quiet Ward | Six white iron beds, bottle line, nurse clone | Rest: heal to 100, once per day |

- **How to enter:** press E at the inner door in the Hall. A room directory panel lists all 10 rooms. The Room Dial still opens the inner door for the Map Room and the Theatre; walking into the doorway enters the dial room.
- One shared box room shell and station per side room; room lights were raised after the first screenshots came out too dark.
- HUD "Evil plans" now lists the woken monsters, squads and the current cover.

## 5. Step 8 — real network multiplayer

- `server/relay.mjs`: a dependency-free Node WebSocket relay. Start it with `node server/relay.mjs` (or `PORT=8787 node server/relay.mjs`). Clients join a room at `ws://host:PORT/room/<name>` and messages are sent to the other clients in that room, not echoed back.
- `src/net/relay.ts`: browser helper `openRelay(url, onMessage)` and `relayUrlFromPage()`.
- In the game, add `?relay=ws://127.0.0.1:8787/room/main` to the page address (or set `VITE_RELAY_URL`). Then the party link uses the WebSocket relay instead of the same-browser `BroadcastChannel`. Without a relay URL, the old two-tab link still works.
- Hand-off messages, presence and the shared clock use the same message format on both links.
- Limits: the relay is plain text (no TLS, no login, no room secret). Run it on a trusted network or behind a TLS proxy.

## 6. Step 9 — audio, minimap, labels, mobile

- **Audio** (`src/audio.ts`): 16 short sounds made with WebAudio (no files): clicks, doors, job chime, caper fanfare, the Doctor's laugh, vat, wake, key, wrong, raid siren, raid win/lose, coin, bell, ghost, bride. A **Sound on / Sound off** button sits in the speed row. Audio unlocks on the first key or pointer press.
- **Minimap** (`src/ui/minimap.ts`): a radar in the bottom-right of the stage. It shows the river and bay, gates (colour by kind, ring when ready), caper jobs for the active caper, the shop, landmarks, the Hinge front, and the Doctor. Inside the Hinge it shows the current room name.
- **Labels:** room name boards in the 3D rooms, the Gate/Market/Hinge HUD rows and the minimap are the labels. There are no floating 3D name tags in the town.
- **Mobile polish** (`src/style.css`): smaller minimap and HUD on narrow screens, larger touch targets (buttons and panel cards), one-column panel grids, hidden keyboard footer on small screens, panel width fits the screen.

## 7. Step 7 — WorldSmith batch 2 and licence

- `planning/worldsmith-batch-2.md`: 4 batch 2 prompts prepared (Roll Table, Treasure, Shop, Calendar). **Not run.** WorldSmith needs a signed-in browser session, so the prompts wait for the next run.
- `LICENCE.md` at the repo root: code all rights reserved (no open-source licence chosen), original art and maps, WorldSmith output is raw material only, third-party package licences listed.
- **W6 is still open.** `worldsmith.io/legal` says content is for personal, non-commercial use; `worldsmithbeta.com/legal` says the user owns outputs and may use them commercially. The owner must re-check the terms before a public or commercial build.

## 8. Files changed

| File | Changes |
|---|---|
| `src/data/lab.ts` | 10 rooms, `SideRoom`, `ALL_ROOMS`, `ROOM_NAMES`, `ROOM_BLURB`, `ROOM_ORIGIN`, `ROOM_STATION`, `roomWalkable`, `MONSTERS`, `BRIDE_PROPS`, Raid constants, Capers 3–6. |
| `src/data/shops.ts` | 8 new shop items (Iron Bride props and monster parts). |
| `src/scene/lab.ts` | 4 new monster models in the Theatre; `TheatreView` changes; `buildSideRooms()`. |
| `src/scene/hinge.ts` | Dial mark angles and colours for all 10 rooms. |
| `src/main.ts` | State, monster brewing, Capers 3–6, Raid, 8 side-room actions, lab panels, room directory, network relay wiring, sound hooks, minimap drawing, HUD rows, dev hooks. |
| `index.html` | Minimap canvas, lab overlay, Sound button, favicon stub, footer text. |
| `src/style.css` | Minimap, lab panels, Raid panel, mobile polish. |
| `src/audio.ts`, `src/net/relay.ts`, `src/ui/minimap.ts`, `server/relay.mjs`, `server/test-relay.mjs` | New files. |
| `LICENCE.md`, `planning/worldsmith-batch-2.md` | New files. |
| `planning/08-worldsmith-plan.md`, `planning/worldsmith-log.md`, `planning/README.md`, `planning/12-build-plan.md`, `planning/18-session-summary.md` | Status updates and pointers. |

## 9. Checks run (Dec 26, 2026)

- `npm run build` passes (tsc strict + vite build).
- Relay self-test `node server/test-relay.mjs`: PASS (two clients, no echo).
- Browser smoke test with Puppeteer (headless Chromium, dev server on `127.0.0.1:5201`) through `window.__breachline`, all PASS:
  - Enter all 10 rooms.
  - Brew and wake all 5 monsters; blocked brews without the required part (dockhand imprint, contract).
  - Plan and finish Capers 3–6 with their rewards, back doors, flags, Suspicion changes and Civic Saint cap of 2.
  - Raid: automatic start at Suspicion 6, Applause boost, win with a cover (3 surges held, Suspicion 2, panel closes by DOM click), lose with no cover and 2 squads (front closed for 2 game days, Suspicion 4, Hall door exit blocked).
  - All 8 side-room actions and their once-per-caper/day limits; Marrow Purse fee-free change; Root exit to the Undercroft; Quiet Ward rest.
  - Room directory panel (10 buttons, click opens the Bench), vat menu (5 recipes).
  - Minimap canvas drawn, Sound toggle works, HUD Monsters row shows.
  - Relay: two separate pages on `?relay=ws://127.0.0.1:8788/room/main` connect; page 2 sees one peer in Sci-fi; no page errors.
- Screenshots viewed: Theatre with the awoken Gloaming, Gallery, Stormworks, Reliquary, Quiet Ward, town with minimap. Gallery was too dark at first; room lighting was raised and checked again.
- Not checked: a full play through Day 1 with real key presses; a real phone or touch device; sound by ear (only the mute toggle and no-error checks); W6 terms with WorldSmith.

## 10. Still open

1. W6 licence check (WorldSmith terms) and the batch 2 WorldSmith run.
2. Real hardware/touch test for the mobile styles.
3. Floating 3D labels in the town (only HUD, boards and minimap now).
4. Caper 4–6 numbers and the Raid thresholds are first guesses; they need a playtest like Capers 1–3.
5. Clones are a squad counter (2–3 squads). The full roster roles and the Chorus flaw are not simulated.
6. Sound is short SFX only. There is no music or ambient loop.
7. The relay server is plain WebSocket without TLS or auth.
