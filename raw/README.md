# raw/ — WorldSmith raw output

This folder holds raw output from worldsmith.io. Do not edit it. Rewrite it in our own words before it goes into a design doc (W2).

**Status: batch 1 ran on Dec 20, 2026** with the account signed in to the Cloud browser. All WorldSmith text output includes 5e stats and numbers. Ignore those parts (W4). The base town map was drawn outside WorldSmith on Dec 20, 2026.

## Batch 1: town map and three shops

| # | What | Prompt | Output file | Status |
|---|---|---|---|---|
| 1 | Town: Marrow Bay | `prompts/01-town-map.md` | `output/01-town-map.md` (text), `output/01-town-map-base.svg` + `.png` (base map), `output/01-town-map-marrow-grid.svg` + `.png` (Sci-fi reskin) | Done. World generator gave the text; base map drawn in SVG; Marrow Grid reskin copied from the base map (W5). |
| 2 | Rift & Co. (Modern) | `prompts/02-shop-rift-and-co.md` | `output/02-shop-rift-and-co.md` | Done |
| 3 | The Gateworks (Sci-fi) | `prompts/03-shop-the-gateworks.md` | `output/03-shop-the-gateworks.md` | Done |
| 4 | The Threshold (Fantasy) | `prompts/04-shop-the-threshold.md` | `output/04-shop-the-threshold.md` | Done |

## What we ran

- **Prompt 1 (town):** the **Maps** generator has no prompt or custom note field. It only makes room-and-corridor layouts from presets (Classic, Compact, etc.). It cannot draw a town. So we ran the same note in the **World** generator instead. Settings: World Size Tiny, Number of Continents 1, Custom note = world note + town note. Result: a text world called Marrow Bay with all 10 districts, 8 landmarks, 3 layers, and a 5-part timeline. **Base map (added Dec 20):** WorldSmith has no tool that takes a town prompt for a map. Maps = room layouts; Map Library = pre-made images. So the base map was drawn in SVG from `../planning/10-town-plan.md` and `../planning/03-breach-map.md`. Files: `output/01-town-map-base.svg` (source) and `output/01-town-map-base.png` (render). This is not WorldSmith output.
- **Prompt 2 (Rift & Co.):** Shop generator. Type: Adventuring Gear. Inventory Size: Medium (6-15). Price Range: Moderate. Custom note = world note + shop note.
- **Prompt 3 (The Gateworks):** Shop generator. Type: Adventuring Gear. Inventory Size: Medium (6-15). Price Range: Moderate. Custom note = world note + shop note.
- **Prompt 4 (The Threshold):** Shop generator. Type: Alchemist. Inventory Size: Medium (6-15). Price Range: Moderate. Custom note = world note + shop note.

## What to look at first

- **Base map:** check the 10 districts, 8 landmarks, river and bay, Lantern Ring, street names, and breach badges. Hollow grey badges (B07, B08, B09) are unstable gates; they do not show on the player map (R18).
- **Marrow Grid reskin (Sci-fi):** a copy of the base map with the same shapes, labels, and badges. Check the dark blue night, neon glow, and rain.
- **Names and function:** each shop used the 8 stock names we asked for. The "Magic Items" section holds the breach gear; the "Standard Items" section holds extra filler items WorldSmith added.
- **Prices:** the output has its own prices and 5e rules (hit points, saving throws, spell-style usage). Do not keep them. Use our shop table in `../planning/04-breacher-shops.md`.
- **Keeper details:** each keeper has a look, voice, history, secret, and quest hook. These are useful raw material.
- **Town text:** check the district names and the timeline against `../planning/10-town-plan.md`. WorldSmith added a few things we did not ask for (for example, Old Bridge instability numbers).

## Still open

- **Review the base map:** check it against `../planning/10-town-plan.md`. Move any district, street, or marker you want changed.
- **Reskin:** the Marrow Grid copy is done (`output/01-town-map-marrow-grid.svg` + `.png`). The Marrowhold copy is still open. Keep the shapes, change the look only (W5).
- **Licence (W6):** check the WorldSmith licence before we ship any generated text or art.

## Notes

- **Map (W5):** one base map for Marrow Bay. Do not generate three layouts.
- **Licence (W6):** raw output here is for review only.
- Plan and rules: `../planning/08-worldsmith-plan.md`. Shop facts: `../planning/04-breacher-shops.md`. Town facts: `../planning/10-town-plan.md`.
