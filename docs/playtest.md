# SkyGlide playtest · Kestrel Pass

**12 December 2026** · [Play the game](https://joji228.github.io/SkyGlide/) · [Controls](../README.md#controls)

**Verdict** — The strongest reason to retry is learning a better line through the pass. The west bowl gives the starter suit room to recover. The east notch demands a second steering decision before Split Crag. The purchase ladder alone is short enough that a practiced pilot can exhaust it in one session.

## Flight and balance

| Test | Result | What it tells us |
| --- | --- | --- |
| First freefall | 600 of 600 landed | With the pilot pointed straight, the ledge accommodates immediate pulls and up to one second of delay. |
| Steep canopy descent | 40 of 40 landed | All four stock suits on both approaches recovered when braking up to a second after the revised cue. |
| Starter, two fixed steering inputs | West 20/25 · East 2/25 | The same degree of timing variation is much harder to absorb on the east approach. |
| Starter, east with a correction | 19/25 landed | A single tap toward the gap when prompted can save a run. The game leaves steering to the player. |
| Touch-only west bowl | 3,103 m · $729 | A simulated phone completed a manual flight including banking, deploying and braking. |

**Method.** The freefall sweep combines three body positions, two starting positions, four equipment levels and five delays each for pulling and braking. Steering tests vary the duration of both key holds independently by up to 100 ms of simulation time. The correction test reads the hint at 1,280 m down the valley and allows a half-second input. These deterministic cases measure sensitivity. They do not predict the percentage of humans who will succeed.

The initial audit found an immediate pull after a dive could carry the canopy into trees. The landing shelf now extends farther down the valley. The brake prompt also appears earlier during steep canopy dives and stays visible through the flare. The physics suite checks energy, wind, wing pressure, bank reversals, canopy inflation, terrain and tree contact, and matching outcomes at 30, 60, 120 and 180 Hz.

## Graphics and performance

Headless Chrome on Windows used the Radeon RX 5700 XT via Direct3D 11. The full High run at 1920 × 1080 rendered **12,395 frames in 68.89 seconds**, from the sprint to a 3,091 m west bowl landing. Both the initial and final runs averaged **179.9 FPS**. The final 99th percentile frame time was 5.7 ms and the slowest frame was 11.2 ms, below the 16.7 ms budget for 60 FPS.

Separate five-second samples forced a GPU readback every frame. Results cluster near the browser's observed 180 Hz ceiling, so small differences between presets are inconclusive.

| Preset | Render size | Deck | Early glide | Split Crag approach |
| --- | --- | ---: | ---: | ---: |
| Low | 1440 × 810 | 180 FPS | 180 FPS | 180 FPS |
| Medium | 1920 × 1080 | 170.8 FPS | 179.4 FPS | 179.4 FPS |
| High | 1920 × 1080 | 178.8 FPS | 177.6 FPS | 179.4 FPS |

The shoreline regression sampled four approaches at each preset, 24 frames per approach. No run exceeded the flicker threshold. Small-screen checks covered the pinned challenge, joystick, deployment button and results. The 568 × 320 view needed a more compact results panel to keep the retry buttons in view. Touch tests used Chrome phone emulation on a desktop GPU. Battery drain, thermal throttling and real Android frame rates remain unmeasured.

## Replay value

A scripted career bought suits first, alternated routes, made clean landings and collected one-time bonuses. It unlocked Apex on flight four after **3 min 43 s airborne** and earned **$8,339** by flight nine, enough for all **$8,100** of equipment. That excludes menu time, running, failed attempts and practice. Prices are unchanged.

Each suit now has a separate meadow time on each route. A clean landing saves the time. Repeating the same line shows the gap to the previous best. Earlier overall records remain intact. Practice runs no longer advertise cash they cannot pay.

**Next playtest.** Watch new players attempt the first pull, buy the starter suit and choose a route without coaching. Record whether they choose another flight after the first crash and after unlocking Apex. Ask returning players what they came back to improve. Measure next-day and seven-day returns with a consenting cohort before changing the economy. No player telemetry was added and no human retention rate was measured.

## Reproduce

After `npm ci`, run `npm test` and `npm run build`. The browser checks require Chrome installed locally.

| Command | Coverage |
| --- | --- |
| `node --experimental-strip-types tests/balance.mjs` | Timing sweep, controls and career |
| `node tests/browser.mjs full-audit` | Whole High flight |
| `node tests/browser.mjs bench-sync-audit` | Three presets and GPU readback on the RX 5700 XT |
| `node tests/browser.mjs shore-review` | Water stability |
| `node tests/browser.mjs audit` | HUD, settings, mouse capture and saved route records |
| `node tests/mobile.mjs crag` | Small-screen HUD and results |
| `node tests/mobile.mjs route` | Touch flight with manual deployment |
