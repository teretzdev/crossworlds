# WorldSmith log (rule W3)

What we generated in WorldSmith, the prompt we used, the settings, and where the raw result went. Raw files stay unchanged in `raw/output/`. Rewrite them before they go into a design doc (W2).

Campaign: **Breachline** (W1). Account: the user's WorldSmith login, used in the Cloud browser.

## Batch 1 — town and three shops (Dec 20, 2026)

| # | What we generated | Generator | Prompt used | Settings | Raw file | Status |
|---|---|---|---|---|---|---|
| 1 | Town: Marrow Bay (text world, not a map image) | World | `raw/prompts/01-town-map.md`: world note + town note | World Size: Tiny. Number of Continents: 1. Other fields: blank. | `raw/output/01-town-map.md` | Done with a change. See note 1. |
| 2 | Rift & Co. (Modern shop) | Shop | `raw/prompts/02-shop-rift-and-co.md`: world note + shop note | Type: Adventuring Gear. Inventory Size: Medium (6-15). Price Range: Moderate. | `raw/output/02-shop-rift-and-co.md` | Done |
| 3 | The Gateworks (Sci-fi shop) | Shop | `raw/prompts/03-shop-the-gateworks.md`: world note + shop note | Type: Adventuring Gear. Inventory Size: Medium (6-15). Price Range: Moderate. | `raw/output/03-shop-the-gateworks.md` | Done |
| 4 | The Threshold (Fantasy shop) | Shop | `raw/prompts/04-shop-the-threshold.md`: world note + shop note | Type: Alchemist. Inventory Size: Medium (6-15). Price Range: Moderate. | `raw/output/04-shop-the-threshold.md` | Done |

### Notes

1. **Town map not drawn.** The prompt asked for the Maps generator. That generator has no prompt field. It only makes room-and-corridor layouts from presets. So we ran the same note in the World generator (model: balanced). The result is text, not a map image. A drawn base map was made later, outside WorldSmith. See the next section.
2. All raw output includes 5e stats, hit points, and its own prices. Ignore these parts (W4). Use `04-breacher-shops.md` for stock and prices.
3. The shop generator put our 8 asked items under "Magic Items" and added its own filler items under "Standard Items".
4. Each shop took one try. Failures: 2 server errors (code 422) from the first shop tab when a second prompt was sent on the same tab. Fix: open a new Shop tab for each prompt.

## Drawn base map — made outside WorldSmith (Dec 20, 2026)

| What | Tool | Source | Settings | Result | Status |
|---|---|---|---|---|---|
| Marrow Bay base map (Modern layer) | None in WorldSmith. Maps = room-and-corridor layout only. Map Library = pre-made images. `/generator/image/aimaps` redirects to Map Library. | `planning/10-town-plan.md`, `planning/03-breach-map.md`, `planning/02-zone-rules.md` (R18) | SVG, 1600 x 1150. 10 districts, 8 landmarks, river and bay, Lantern Ring, 8 street names, 12 breach badges, 3 under-construction tags. | `raw/output/01-town-map-base.svg` (source), `raw/output/01-town-map-base.png` (render) | Done |
| Marrow Grid reskin (Sci-fi layer) | None in WorldSmith. Copy of the base map (W5). | `raw/output/01-town-map-base.svg` | SVG, 1600 x 1150. Same shapes and labels as the base map. New look: dark blue night, neon glow, rain, lit cyan roads, dark blue-green water. Text changed for this zone only: L6 undersea line now says server tunnels, static conduits, dead stations. | `raw/output/01-town-map-marrow-grid.svg` (source), `raw/output/01-town-map-marrow-grid.png` (render) | Done |

This file is not WorldSmith output. It is the base shape to copy twice and reskin (W5). Copy 1 (Marrow Grid, Sci-fi) is done. Copy 2 (Marrowhold, Fantasy) is still open.

## Batch 2 — not run yet

From `08-worldsmith-plan.md`:

- Maps: The Vault, Old Bridge, Market, Grand Central Tower.
- Items: Phase Band, Stabilizer Suit, Ward Charm, Phase Watch, Breach Scanner, Riftglass, Filter Mask, Thermal Coat, Rune Ward, the 3 anchors, the 3 key items, the 3 resources.
- NPCs: the Broker, Mara Voss, CLERK-7, Old Brannoc, the modern clerk, the fantasy scribe.
- Story and quest: "The Quiet Ledger" pitch and clues.
- Roll tables: breach schedule, patrol gaps, camera gaps, exit chase events.

## Open

- Reskin the base map for Marrowhold (W5). Copy 1, Marrow Grid, is done.
- Review both map skins: base map (Modern) and Marrow Grid (Sci-fi).
- Licence check before shipping any generated text or art (W6).
