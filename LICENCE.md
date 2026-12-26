# Licence notes

Simple record of what is in this repo and what licence each part has.

## Code

The code in `src/`, `scripts/`, `server/` and the project config is original work for **Breachline**.
Copyright (c) 2026 teretzdev / Breachline contributors.

All rights reserved. No open-source licence is granted here. The repo owner can add a licence later (for example, MIT) if they choose one.

## Art, maps and screenshots

The town maps in `raw/output/` (SVG and PNG) and the screenshots in `docs/screenshots/` are original project art. They were drawn or rendered for this project, not copied from WorldSmith or from another game.

## WorldSmith output

The files in `raw/output/` that came from worldsmith.io (batch 1, batch 3, and batch 2 when it runs) are **raw material only**.

- All shipped text in `planning/` and `src/` was rewritten by hand.
- Some names, lore points and structure were kept from the raw output.
- 5e-only parts (stats, hit points, dice, prices) were dropped (rule W4).

## Third-party packages

These come from `package.json` and keep their own licences:

| Package | Use | Licence |
|---|---|---|
| `three` | 3D rendering | MIT |
| `vite` | Dev server and build | MIT |
| `typescript` | Type checker | Apache-2.0 |
| `@types/three` | Type defs for three | MIT |
| `@resvg/resvg-js` | SVG to PNG renders (dev only) | MPL-2.0 (resvg) |
| `dejavu-fonts-ttf` | Font files for renders (dev only) | Bitstream Vera / DejaVu licence |

## Rule W6 — WorldSmith licence status

**Open.** Do not ship WorldSmith-generated text or art in a public or commercial build until the owner re-checks the WorldSmith terms.

What was checked on 2026-12-26:

- The WorldSmith legal page (https://www.worldsmith.io/legal) says its Content is provided for "personal, non-commercial use or internal business purpose only".
- The beta site terms (https://worldsmithbeta.com/legal) say the user owns the Outputs and may use them "for any lawful purpose, including commercially", subject to third-party licences.
- The licence page (https://www.worldsmith.io/license-attribution) says the platform uses AI tools and open SRD material, and that it cannot guarantee every output stays within all licences.

The two terms pages disagree on commercial use. The owner must confirm which terms apply to the account and plan used for this campaign before any generated text or art is shipped. This repo keeps raw output as unshipped reference only and ships handwritten rewrites.
