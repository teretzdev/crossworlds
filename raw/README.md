# raw/ — WorldSmith raw output

This folder holds raw output from worldsmith.io. Do not edit it. Rewrite it in our own words before it goes into a design doc (W2).

**Status: batch 1 ran on Dec 20, 2026** with the account signed in to the Cloud browser. All raw output includes 5e stats and numbers. Ignore those parts (W4).

## Batch 1: town map and three shops

| # | What | Prompt | Output file | Status |
|---|---|---|---|---|
| 1 | Town: Marrow Bay | `prompts/01-town-map.md` | `output/01-town-map.md` | Done, with a change: World generator, text only. No map image. |
| 2 | Rift & Co. (Modern) | `prompts/02-shop-rift-and-co.md` | `output/02-shop-rift-and-co.md` | Done |
| 3 | The Gateworks (Sci-fi) | `prompts/03-shop-the-gateworks.md` | `output/03-shop-the-gateworks.md` | Done |
| 4 | The Threshold (Fantasy) | `prompts/04-shop-the-threshold.md` | `output/04-shop-the-threshold.md` | Done |

## What we ran

- **Prompt 1 (town):** the **Maps** generator has no prompt or custom note field. It only makes room-and-corridor layouts from presets (Classic, Compact, etc.). It cannot draw a town. So we ran the same note in the **World** generator instead. Settings: World Size Tiny, Number of Continents 1, Custom note = world note + town note. Result: a text world called Marrow Bay with all 10 districts, 8 landmarks, 3 layers, and a 5-part timeline. **We still need a drawn town map.**
- **Prompt 2 (Rift & Co.):** Shop generator. Type: Adventuring Gear. Inventory Size: Medium (6-15). Price Range: Moderate. Custom note = world note + shop note.
- **Prompt 3 (The Gateworks):** Shop generator. Type: Adventuring Gear. Inventory Size: Medium (6-15). Price Range: Moderate. Custom note = world note + shop note.
- **Prompt 4 (The Threshold):** Shop generator. Type: Alchemist. Inventory Size: Medium (6-15). Price Range: Moderate. Custom note = world note + shop note.

## What to look at first

- **Names and function:** each shop used the 8 stock names we asked for. The "Magic Items" section holds the breach gear; the "Standard Items" section holds extra filler items WorldSmith added.
- **Prices:** the output has its own prices and 5e rules (hit points, saving throws, spell-style usage). Do not keep them. Use our shop table in `../planning/04-breacher-shops.md`.
- **Keeper details:** each keeper has a look, voice, history, secret, and quest hook. These are useful raw material.
- **Town text:** check the district names and the timeline against `../planning/10-town-plan.md`. WorldSmith added a few things we did not ask for (for example, Old Bridge instability numbers).

## Still open

- **Town map image:** draw it in the WorldSmith map editor, or with another map tool. Use the layout in `../planning/10-town-plan.md`. Generate one base map, then reskin three times (W5).
- **Licence (W6):** check the WorldSmith licence before we ship any generated text or art.

## Notes

- **Map (W5):** one base map for Marrow Bay. Do not generate three layouts.
- **Licence (W6):** raw output here is for review only.
- Plan and rules: `../planning/08-worldsmith-plan.md`. Shop facts: `../planning/04-breacher-shops.md`. Town facts: `../planning/10-town-plan.md`.
