# SkyGlide playtest · Mount Olympus and Kestrel Pass

**12 December 2026** · [Mount Olympus](https://joji228.github.io/SkyGlide/) · [Kestrel Pass](https://joji228.github.io/SkyGlide/?map=kestrel) · [Controls](../README.md#controls)

## Flight length

The target is at least 90 seconds in a wingsuit before opening the parachute. The reference flights start with a sprint and take the left route around the first rock. The simulation runs at 1.53× during the main glide, previously 1.18×. It slows below 300 m altitude and returns to real time as the parachute opens. Times exclude the run-up and parachute descent.

| Stock suit | Olympus distance | Olympus glide | Kestrel distance | Kestrel glide |
| --- | ---: | ---: | ---: | ---: |
| Hand-me-down | 7.1 km | 99 s | 7.5 km | 104 s |
| Ridge | 8.0 km | 101 s | 8.4 km | 105 s |
| Kestrel | 8.9 km | 103 s | 9.2 km | 106 s |
| Apex | 12.7 km | 118 s | 12.5 km | 116 s |

Both mountains now have ten valley turns after the first pair of rocks. Kestrel’s first five are 920–1,070 m apart. Reach 2,900 m in under 43 seconds for the speed bonus or under 35 seconds for the “Against time” challenge. The 12,400 m goal rewards a long glide across the lake or toward the coast.

## Controls and progression

In 32 tests the pilot stopped steering at 2,340 m. All 32 hit the first ridge ahead. These tests cover both mountains, both approaches and all four suits with stock and fully upgraded gear. Another 68 tests released the controls partway through later turns on the left route. Each pilot hit terrain or trees within 35 seconds. With steering, every tested equipment tier has a route to a clean landing.

On Olympus the opening parachute lesson took about 19 seconds and paid $88. A scripted career alternated routes, bought suits first and reached Apex after four clean landings in 5 min 57 s of airtime. By flight 14 the pilot had earned $22,408 against a total gear cost of $21,230. The simulation excludes menu time, failed attempts, practice and cheat codes.

| Olympus test | Landings |
| --- | ---: |
| First freefall, varying body position, launch, gear and reaction time | 900 / 900 |
| Canopy dive until the brake cue, between zero and one second of delay | 40 / 40 |
| Starter suit, Muses bowl, two opening key holds | 20 / 25 |
| Starter suit, Skala notch, two opening key holds | 2 / 25 |
| Skala notch with one steering correction when prompted | 19 / 25 |

The key tests vary each opening hold independently by up to 100 ms of simulation time. After the spires the test pilot reads the bend hints every 350 ms and steers with full key presses. The correction test reads the hint at 1,280 m and allows a half-second steering input. The right notch demands active steering. These scripted results measure sensitivity. Human retention remains unmeasured.

A separate test applied full left or right steering 310 ms after each turn hint appeared and released the key with the same delay. All 32 combinations of mountain, suit, gear and approach landed. The pilot used a scripted opening and started following hints at 2,350 m.

Chrome tests checked the two-way map switch, separate flight records, shared gear and credits, and that each receipt adds up to the change in the wallet. In full flights with simulated phone touches, the starter suit landed after 7.01 km on Olympus and 7.35 km on Kestrel. Physical phones and tablets may perform differently.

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
| `node tests/mobile.mjs play` | Touch input, launch, first landing, purchase and flight |
