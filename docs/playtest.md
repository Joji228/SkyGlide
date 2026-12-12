# SkyGlide playtest · Flight and gear balance

**12 December 2026** · [Mount Olympus](https://joji228.github.io/SkyGlide/) · [Kestrel Pass](https://joji228.github.io/SkyGlide/?map=kestrel) · [Cima Rossa](https://joji228.github.io/SkyGlide/?map=dolomites) · [Controls](../README.md#controls)

## Flight length

The target is at least 90 seconds in a wingsuit before opening the parachute. The reference flights start with a sprint and take the left route around the first rock. The simulation runs at 1.53× during the main glide, previously 1.18×. It slows below 300 m altitude and returns to real time as the parachute opens. Times exclude the run-up and parachute descent.

| Stock suit | Olympus | Kestrel Pass | Cima Rossa |
| --- | ---: | ---: | ---: |
| Hand-me-down | 7.43 km · 102 s | 7.79 km · 107 s | 7.91 km · 108 s |
| Ridge | 8.76 km · 107 s | 9.05 km · 110 s | 9.16 km · 111 s |
| Kestrel | 9.71 km · 108 s | 9.82 km · 109 s | 10.18 km · 113 s |
| Apex | 12.66 km · 118 s | 12.47 km · 116 s | 12.83 km · 119 s |

All three mountains have ten valley turns after the first pair of rocks. Kestrel’s first five are 920–1,070 m apart. Reach 2,900 m in under 43 seconds for the speed bonus or under 35 seconds for the “Against time” challenge. The 12,400 m goal rewards a long glide across the lake or toward the coast.

## Controls and progression

The left route timing test varies two opening key holds independently by ±100 ms in 50 ms steps. The pilot then reads turn hints every 350 ms. Each column covers the same 400 attempts per mountain across four suits, with every upgrade set to level 0, 1, 2 or 5. The figures measure sensitivity to these inputs. They cannot predict human success or retention.

| Clean landings | Before | After |
| --- | ---: | ---: |
| Mount Olympus | 293 | 365 |
| Kestrel Pass | 276 | 366 |
| Cima Rossa | 276 | 388 |

On Cima Rossa with no upgrades, Ridge improved from 18 to 24 landings out of 25, and Kestrel from 14 to 23. Steering is still required. Tests also check the narrower right route, every upgrade level, and the consequences of releasing the controls before each ridge.

In Chrome with Pixel 7 touch emulation, a full flight on Cima Rossa reached 9,060 m with stock Ridge and 9,966 m with stock Kestrel. Both landed using the stick, on-screen hints, manual deployment and braking. The results stayed visible after releasing Brake. Physical devices may differ.

Crashing pays $100 per km. Landing pays $150 per km plus bonuses. Three impacts at 819 m earn $243, enough for Ridge and Seam tape after buying the starter suit. All 30 upgrades together cost $14,930, down from $18,670. The four suits cost $2,560 in total. Practice pays nothing.

On each mountain a scripted pilot alternated routes, bought suits first and reached Apex after four clean landings. Nine clean landings paid enough to cover every suit and all 30 upgrades. This excludes setups, daily and weekly rewards, cheat codes and time spent in menus.

## Landing accuracy and section times

Each mountain has eight fixed landing meadows. A safe wingsuit landing within 40 m of a white X earns $240 minus $5 per metre, rounded to the nearest dollar. A regular safe landing still earns its usual payout. The parachute lesson and practice flights do not earn this bonus.

Terrain checks sample a grid every two metres around each target for water, steep ground, trees and buildings. All four stock suits qualified on the scripted left approach on each mountain.

The flight log compares each completed section with the fastest prior time for that section on the same mountain, suit and opening route. Timing stops at deployment. A faster section can set a record even when the whole flight was shorter. Only safe landings count. Older saves retain the existing 2.9 km split and establish the remaining section records on the next safe landing.

## Parachute

The open wing targets 20 m/s forward speed in level flight and 32 m/s in a sustained dive. The brake prompt appears at 28 m above ground in normal flight and up to 49 m in a dive. Holding brake slows the approach and flares near the ground.

The first parachute lesson was tested with three body positions, two launch styles, six gear levels and independently varied delays of up to a second for deployment and braking. All 900 scripted attempts landed on each mountain. Another 40 dives per mountain tested the four stock suits on both approaches with up to a second of delay after the brake cue.

## Graphics

Five-second samples in headless Chrome on Windows with a Radeon RX 5700 XT via Direct3D 11. Each value is the average FPS over that sample. The browser viewport was 1920 × 1080.

| Mountain | Preset | Render size | Summit | Early glide | Spires | Gorge |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Olympus | Low | 1440 × 810 | 180 | 180 | 180 | 179.6 |
| Olympus | Medium | 1920 × 1080 | 180 | 180 | 179.6 | 179.8 |
| Olympus | High | 1920 × 1080 | 180 | 179.6 | 180 | 180 |
| Kestrel Pass | Low | 1440 × 810 | 180 | 179.2 | 180 | 180 |
| Kestrel Pass | Medium | 1920 × 1080 | 180 | 179.6 | 180 | 180 |
| Kestrel Pass | High | 1920 × 1080 | 180 | 179.4 | 180 | 178.6 |

The slowest sampled frame took 22.3 ms on High in Kestrel’s gorge. The 99th percentile frame time stayed at 5.7 ms in every sample. These short measurements do not guarantee a minimum frame rate.

Only the selected map loads. The forest renderer groups trees by location, uses simpler distant meshes and skips whole groups beyond the fog. Lake tiles retain the shoreline geometry across quality presets.

## Reproduce

After `npm ci`, run `npm test` and `npm run build`. The browser checks require Chrome installed locally.

| Command | Coverage |
| --- | --- |
| `node --experimental-strip-types tests/balance.mjs` | Olympus timing sweep, controls and career |
| `node --experimental-strip-types tests/balance.mjs dolomites audit` | Cima Rossa controls and gear sweep. Substitute `olympus` or `kestrel` for the other mountains. |
| `node --experimental-strip-types tests/balance.mjs kestrel` | Kestrel Pass timing sweep, controls and career |
| `node tests/browser.mjs maps` | Both mountains, records, gear and itemized earnings |
| `node tests/browser.mjs bench-pace` | Olympus rendering across three presets |
| `node tests/browser.mjs bench-kestrel-pace` | Kestrel Pass rendering across three presets |
| `node tests/browser.mjs bench-sync-mountains` | Forced GPU readback |
| `node tests/browser.mjs audit` | HUD, settings, mouse capture and saved route records |
| `node tests/mobile.mjs crag` | Landscape rotation, HUD and results |
| `node tests/mobile.mjs views` | Phone and tablet shop, settings and touch layouts |
| `node tests/mobile.mjs route` | Full Olympus flight using simulated touch input and on-screen cues |
| `node tests/mobile.mjs route kestrel` | Full Kestrel Pass flight using simulated touch input and on-screen cues |
| `node tests/mobile.mjs route dolomites 1` | Cima Rossa with stock Ridge. Use 2 for Kestrel. |
| `node tests/mobile.mjs brake dolomites` | Hold Brake through touchdown and check that results stay open. |
| `node tests/precision.mjs` | Check target visibility, payouts, section records, reloads and crashes on all three maps in local Chrome. |
| `node tests/mobile.mjs play` | Touch input, launch, first landing, purchase and flight |
