# 12 — Build plan (3D slice 1)

This file records the build choices and the first 3D build. It follows `10-town-plan.md` (build order) and `02-zone-rules.md` (R1–R30).

## Final suggestions (decision for this build)

1. **Make it 3D with Three.js, in the browser.** One shared town in real 3D: tall buildings, third-person camera, shadows, water, fog, neon and rain. A browser build runs on any test PC and can be shown in the preview panel. We move to a desktop engine only if the test asks for it.
2. **Use the base map as the shape source (R1).** All three zones use the same district rects, roads, bridge, river, bay, building footprints, and heights. Only the skin changes. This is rule W5 in 3D.
3. **Build all three zone skins now.** The base map makes the skins cheap. The player starts in Modern, and the first shop is Rift & Co. (Modern). B03 and B10 let a tester reach Fantasy and Sci-fi before the keyed and unstable gates exist.
4. **Keep the real clock (R29) but add test speeds.** At 1x, one game day is 72 minutes (36 light, 36 dark): one real minute is one game minute. Use 2x or 4x to test windows faster. A 4x window is still longer than the 4-second crossing (B10: 45 s / 4 = 11 s). The Wait button skips to dawn or dusk at a shop. This is a test tool, not a rule change.
5. **Start money is a test grant.** Each player starts with $150, 150 chips, and 150 crowns. This lets a tester buy one stabilizer (100) and one local resource (10) in each zone. Remove it when the mission economy starts. **Guess.**
6. **Use the agreed prices and rules as written.** Stabilizers at 100, gate finders at 60, consumables at 30, resources at 10, other zones' resources buy at 20, exchange at 1:1 with a 10% fee.
7. **Open shop ranks stay locked for now.** Rank 1 stock is open: stabilizer, gate finder, consumable, resource. Rank 2 (key copies, hints) and Rank 3 (wards, anchors, key recharge) show as locked until shop jobs exist.
8. **Do not block on the open questions.** Name, party size, and shared currency do not block the 3D loop. Keep "Breachline" as the working title and 3 players (one per zone) as the first party shape.
9. **Check the licence (W6) before shipping.** WorldSmith text is not in this build. All game text is written from our planning docs.

## What is in the first 3D build

- **Town:** one 3D town from the base map: river, bay, Old Bridge (L1), 8 districts, landmark models (Vault, Tower, Glasshouse, Market, Docks, Harbor Light), roads, Lantern Ring, trees, and generated buildings.
- **Three zone skins:**
  - Modern — Marrow Bay: warm greys, stone, daylight, blue water, warm windows at night.
  - Sci-fi — Marrow Grid: dark blue night, neon signs, rain, glowing roads, dark water, bright tower and lighthouse beams.
  - Fantasy — Marrowhold: green-gold dusk, stone and timber, peaked roofs, torches and warm lantern lights.
- **Player:** third-person character. Move with W A S D. Drag the mouse to turn the camera. Use the wheel to zoom. Buildings block movement.
- **Clock:** 72-minute day, 36 light and 36 dark. Night shades the Modern and Fantasy maps. Test speeds 1x, 2x, 4x, and Pause.
- **Gates (timed):**
  - B01 Old Bridge (L1), Modern ↔ Sci-fi. Every 12 min, open 90 s. First window at 00:00.
  - B03 The Docks (L3), Modern ↔ Fantasy. Every 20 min, open 2 min. First window at 00:06.
  - B10 Harbor Light (L8), Sci-fi ↔ Fantasy. Every 15 min, open 45 s. First window at 00:09.
- **Crossing (R11, R13):** stand at the gate spot, press E during an open window, and stand still for 4 seconds. The player needs a stabilizer (any zone's stabilizer). A closed window or movement cancels the crossing.
- **Shops (L5 Market):** Rift & Co. (Modern), The Gateworks (Sci-fi), The Threshold (Fantasy). Buy rank 1 stock, sell other zones' resources for 20, exchange currency at 1:1 with a 10% fee, and use Wait (R30) at the shop.
- **Bag:** 8 shared slots.

## Not in this build yet

- Keyed gates (B02, B05, B06), unstable gates (B07–B09), crew gates (B11, B12), and the key cycle.
- Hand-off between two players (R12) and real multiplayer. This needs two game clients.
- Shop jobs, reputation ranks 2 and 3, hints, key recharge, stash, party board.
- Heat, guards, chases, warrants (R8), teammate revive with a consumable (R19), and disconnect handling (R21).
- "The Quiet Ledger" mission beats, NPCs, and the Broker.
- Sound, minimap, 3D labels, and mobile controls.

## Slice 1b — keyed and unstable gates (Dec 20, 2026)

Started the next 3D level step after the maps and renders. Same town shape and three skins. Added:

- **Keyed gates (R15):** B02 The Vault (Modern ↔ Fantasy), B05 Undercroft server hall (Modern ↔ Sci-fi), B06 Docks pier 4 (Sci-fi ↔ Fantasy). Each gate needs its key item in the bag. After a crossing, the key recharges for 10 game minutes.
- **Key pickups:** one per zone, at the landmark named in `03-breach-map.md`. Modern key card at the Vault office, Sci-fi cipher at the Tower data core, Fantasy rune at the Guild ledger at the Market. Press E near a floating crystal to take it.
- **Unstable gates (R16):** B07 Market back alley (Modern ↔ Sci-fi, cold static), B08 The Glasshouse (Modern ↔ Fantasy, rune heat), B09 Undercroft old line (Modern ↔ Fantasy, glass dust). They are always open and need the matching ward: Thermal Coat, Rune Ward, Filter Mask.
- **Wards open in shops:** the three zone wards are now Rank 1 stock (50 in local money) so B07–B09 can be tested. Anchors, key copies and hints stay locked. This is a test-build choice; revisit when shop jobs and ranks 2–3 are built.
- **3D markers:** gold portal rings for keyed gates, purple rings for unstable gates. Each ring is bright when its key/ward condition is met and dim when not. Timed gates keep the slice 1 look.
- **HUD:** gates list shows all gates in the zone, with state lines such as `sealed · needs Modern key card`, `key recharging · 09:59`, `ALWAYS OPEN · hazard: cold static · needs Thermal Coat`, or `READY`.
- **Health:** unstable gates still block the crossing without the ward. Damage-per-second and downed rules (R16, R19–R21) are not built yet.

Checks in the cloud browser (Dec 20, 2026):

- Bought Thermal Coat and Stabilizer Suit at The Gateworks; bought Rune Ward at The Threshold and Filter Mask at Rift & Co.
- Took all three key items at their landmark pickups.
- Crossed B07, B02, B06, B05, B08, B09. Checked the key recharge line after keyed crossings and the block message without a ward.
- `npm run build` passes (tsc + vite).

Renders:

- Map skins (1600 x 1150 PNG): `raw/output/01-town-map-base.png`, `01-town-map-marrow-grid.png`, `01-town-map-marrowhold.png` (via `node scripts/render-maps.mjs`).
- 3D level (1440 x 900 PNG): `docs/screenshots/slice1-modern.png`, `slice1-night-modern.png`, `slice1-scifi.png`, `slice1-fantasy.png`, `slice1b-keyed-gate.png`, `slice1b-shop-wards.png`.

## Slice 1b, part 2 — hazards, downed, and fall (Dec 21, 2026)

Finished the rules left open in slice 1b: R16 hazard damage, R19 downed, and R20 fall.

- **Health:** 100 max, shown as a bar in the HUD. The bar turns orange at 30 health or less. Opening a breacher shop (safe spot, R22) restores health to full. This heal is a test-build choice; the rules do not name a heal yet.
- **Unstable hazards (R16):** unstable gates are always open and only need a stabilizer to cross. Without the matching ward, the gate's local hazard hurts in its own zone near the gate (5.5 world units): B07 cold static in Sci-fi, B08 rune heat in Fantasy, B09 glass dust in Modern. Damage is 10 health per second. A ward blocks all damage from its hazard. The HUD gate line shows `needs Thermal Coat (10 health/s)` when the ward is missing.
- **Damage cancels a crossing (R13):** if the hazard hurts you while you channel, the crossing cancels. You can cross an unstable gate from the safe side without its ward and land in the hazard; you cannot channel out of the hazard until you walk clear or carry the ward.
- **Downed (R19):** at 0 health you are downed for 30 seconds. You cannot move, use gates, or open the shop. A DOWNED banner and the prompt show the countdown. Teammate revive with a consumable needs the two-player client, so in this single-player build the 30-second timer always runs.
- **Fall (R20):** after 30 seconds you wake at the breacher shop of the zone where you fell, with full health. You keep the bag and lose 10% of that zone's currency (rounded down). Pocket items do not exist in this build yet, so there is nothing else to lose.
- **Changes from slice 1b:** the no-ward crossing block on unstable gates is gone. Missing stabilizer still blocks crossing. The unstable-gate marker stays dim without the ward.
- **Dev test hook:** `window.__breachline.tick(seconds)` advances the game logic and draws one frame. Browser checks can use it while the tab is hidden and animation frames are paused.

Checks in the local browser (Dec 21, 2026):

- B07 in Sci-fi without Thermal Coat: health 100 → 88 in 1.2 s; hazard log line; gate line shows `needs Thermal Coat (10 health/s)`.
- Cross attempt from the hazard side: channel started, then cancelled by cold static damage (R13).
- Cross from Modern to Sci-fi without Thermal Coat: crossing finished, health fell to 98 after arrival.
- With Thermal Coat: no damage over 1 s; prompt and gate line show the ward ready.
- Downed: health 0, 30 s timer, banner, prompt, bag kept; wake at The Gateworks with 150 → 135 chips (10%), full health, player at the shop.
- B09 in Modern: glass dust exposure and damage. No stabilizer: crossing blocked with the buy message.
- Shop open restores health from 42 to 100.
- `npm run build` passes (tsc + vite).

Screenshot: `docs/screenshots/slice1b-hazard-downed.png` (1280 x 720 PNG).

## Build order after this

1. ~~Keyed and unstable gates + wards + key items (B02, B05, B06, B07–B09).~~ Done in slice 1b (without unstable-gate damage).
2. Two-client test for hand-off (R12). First try two browser tabs on one PC.
3. Shop jobs and ranks 2–3.
4. Heat and guards.
5. "The Quiet Ledger" mission steps.
6. WorldSmith batch 2 and licence check (W6).

## How to run

```bash
npm install
npm run dev
```

Open the local URL that Vite prints. `npm run build` makes the static site in `dist/`.

Add `?zone=scifi` or `?zone=fantasy` to the URL to start in that zone skin. This is a test tool to check the three looks.

On a PC without a graphics card (software WebGL), the game lowers its own quality: no extra smoothing, a smaller shadow map, and no high-DPI scaling.

## Tech

- Three.js (WebGL 2), Vite, TypeScript.
- Bloom by `UnrealBloomPass` with an `OutputPass` for tone mapping.
- Canvas-generated facade and sign textures. No downloaded art.
- Shapes come from `raw/output/01-town-map-base.svg` via `src/data/town.ts` and `src/data/world.ts`.

## Slice 1 control check (Dec 20, 2026)

Checked in the cloud browser:

- Shop buy, sell (Copper wire sold for 20 chips at The Gateworks), and exchange (50 chips → 45 dollars, 10% fee).
- Wait at the shop: light → 36:00 dusk (dark), then dark → next day 00:00 (light).
- Camera drag (yaw turns, pitch stops at 1.15) and wheel zoom (stops at 7 and 24).
- B01, B03, and B10 timed crossings: closed prompt, open prompt, 4-second crossing, zone change, and log line.
- Night lighting in Modern and Fantasy (dark sky, bright windows, torches).

Fixed in this check:

- B10 Harbor Light crossing spot sat inside the lighthouse model. Moved to map point 1322, 858 (world 52.2, 29.8), 3.3 units from the lighthouse center.
- Sky dome, background, and fog stayed daylight-bright at night. They now follow the dark half in Modern and Fantasy. Sci-fi stays dark blue all day (fixed night).
- The log list overlapped the HUD footer controls at short window heights. The log now scrolls in its own area.

Not checked: frame rate on a real graphics card, mobile touch controls, and screen sizes under 900 px wide beyond the stacked layout.
