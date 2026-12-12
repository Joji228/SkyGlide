# SkyGlide playtest · Mount Olympus and Kestrel Pass

**12 December 2026** · [Mount Olympus](https://joji228.github.io/SkyGlide/) · [Kestrel Pass](https://joji228.github.io/SkyGlide/?map=kestrel) · [Controls](../README.md#controls)

## Flight length

The target is 90 seconds in a wingsuit before deploying. A sprint, a gradual bank into the left bowl and a neutral glide produced these approximate distances and times. The flight timer accounts for the game’s 1.18× cruise speed. The measurements exclude the run-up and canopy descent.

| Stock suit | Olympus distance | Olympus glide | Kestrel distance | Kestrel glide |
| --- | ---: | ---: | ---: | ---: |
| Hand-me-down | 7.1 km | 123 s | 7.4 km | 127 s |
| Ridge | 8.0 km | 126 s | 8.2 km | 129 s |
| Kestrel | 8.9 km | 129 s | 9.1 km | 130 s |
| Apex | 13.8 km | 159 s | 13.3 km | 152 s |

The earlier Kestrel Pass runs covered about 3.1 km with the starter suit and 5.1 km with Apex. The new routes keep the first timed split at 2,900 m. The 12,400 m goal rewards a long glide across the lake or toward the coast. An early pull, steep dive or collision can shorten the flight.

## Controls and progression

On Olympus the opening parachute lesson took about 19 seconds and paid $88. A scripted career alternated routes, bought suits first and reached Apex after four clean landings in 7 min 12 s of airtime. By flight 13 the pilot had earned $21,790 against a total gear cost of $21,230. The simulation excludes menu time, failed attempts, practice and cheat codes.

| Olympus test | Landings |
| --- | ---: |
| First freefall, varying body position, launch, gear and reaction time | 900 / 900 |
| Canopy dive until the brake cue, between zero and one second of delay | 40 / 40 |
| Starter suit, Muses bowl, two timed key holds | 15 / 25 |
| Starter suit, Skala notch, two timed key holds | 1 / 25 |
| Skala notch with one steering correction when prompted | 19 / 25 |

The key tests vary each hold independently by up to 100 ms of simulation time. The correction test reads the hint at 1,280 m and allows a half-second steering input. The right notch demands active steering. These scripted results measure sensitivity. Human retention remains unmeasured.

Chrome tests checked the two-way map switch, separate flight records, shared gear and credits, and that each receipt adds up to the change in the wallet. Touch tests used Chrome device emulation, including a rotation during flight, simultaneous stick and button input, and landscape layouts from 568 × 320 to 1024 × 768. Physical phones and tablets may perform differently.

## Graphics

Five-second samples on Olympus in headless Chrome on Windows with a Radeon RX 5700 XT via Direct3D 11. Each value is the average FPS over that sample. The browser viewport was 1920 × 1080.

| Preset | Render size | Summit | Early glide | Spires |
| --- | --- | ---: | ---: | ---: |
| Low | 1440 × 810 | 105 | 170 | 174 |
| Medium | 1920 × 1080 | 98 | 175 | 176 |
| High | 1920 × 1080 | 100 | 175 | 176 |

Individual frames exceeded the 16.7 ms budget, especially on the summit. A separate stress run forced a GPU readback every frame, averaging 56–74 FPS across samples. These measurements do not guarantee a minimum frame rate.

Only the selected map loads. The forest renderer groups trees by location, uses simpler distant meshes and skips whole groups beyond the fog. Lake tiles retain the shoreline geometry across quality presets.

## Reproduce

After `npm ci`, run `npm test` and `npm run build`. The browser checks require Chrome installed locally.

| Command | Coverage |
| --- | --- |
| `node --experimental-strip-types tests/balance.mjs` | Olympus timing sweep, controls and career |
| `node tests/browser.mjs maps` | Both mountains, records, gear and itemized earnings |
| `node tests/browser.mjs bench-mountains` | Normal rendering across three presets |
| `node tests/browser.mjs bench-sync-mountains` | Forced GPU readback |
| `node tests/browser.mjs audit` | HUD, settings, mouse capture and saved route records |
| `node tests/mobile.mjs crag` | Landscape rotation, HUD and results |
| `node tests/mobile.mjs views` | Phone and tablet shop, settings and touch layouts |
| `node tests/mobile.mjs play` | Touch input, launch, first landing, purchase and flight |
