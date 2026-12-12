# SkyGlide playtest · Kestrel Pass

**12 December 2026** · [Play the game](https://joji228.github.io/SkyGlide/) · [Controls](../README.md#controls)

**Verdict** — The strongest reason to retry is learning a better line through the pass. The west bowl gives the starter suit room to recover. The east notch demands a second steering decision before Split Crag. The six upgrade tracks give each suit more room to grow. A practiced pilot can still unlock Apex in four clean flights.

## Flight and balance

| Test | Result | What it tells us |
| --- | --- | --- |
| First freefall | 900 of 900 landed | With the pilot pointed straight, the ledge accommodates immediate pulls and up to one second of delay. |
| Steep canopy descent | 40 of 40 landed | All four stock suits on both approaches recovered when braking up to a second after the revised cue. |
| Starter, two fixed steering inputs | West 20/25 · East 2/25 | The same degree of timing variation is much harder to absorb on the east approach. |
| Starter, east with a correction | 19/25 landed | A single tap toward the gap when prompted can save a run. The game leaves steering to the player. |
| Touch-only west bowl | 3,102 m · $730 | A simulated phone completed a manual flight including banking, deploying and braking. |

**Method.** The freefall sweep combines three body positions, two summit approaches (sprint immediately or walk for four seconds first), six equipment states from stock through level five and five delays each for pulling and braking. Steering tests vary the duration of both key holds independently by up to 100 ms of simulation time. The correction test reads the hint at 1,280 m down the valley and allows a half-second input. These deterministic cases measure sensitivity. They do not predict the percentage of humans who will succeed.

The initial audit found an immediate pull after a dive could carry the canopy into trees. The landing shelf now extends farther down the valley. The brake prompt also appears earlier during steep canopy dives and stays visible through the flare. The physics suite checks energy, wind, wing pressure, bank reversals, canopy inflation, terrain and tree contact, and matching outcomes at 30, 60, 120 and 180 Hz.

## Launch and handling

The pilot sweeps the arms out before spreading the legs. The flight model uses the same timing to pressurize the wings. A frame-by-frame test follows both hips, knees and ankles from walking through a sprint and the first 1.8 seconds airborne. At 120 simulation steps per second, the largest joint rotation in the fastest boot test dropped from 17.6° to 12.6° per step during tuning.

All four fully upgraded suits landed on the west and east approaches. The east beach now has space for Kestrel's longer glide, and the far bank gives Apex more room to flare. The steering test withholds the key release after a right-click and checks that the bank returns to neutral in both directions.

## Graphics and performance

Headless Chrome on Windows used the Radeon RX 5700 XT via Direct3D 11. The full High run at 1920 × 1080 rendered **12,372 frames in 68.89 seconds**, from the sprint to a 3,091 m west bowl landing. The average was **179.6 FPS**, the 99th percentile frame time was 5.7 ms and the slowest frame was 16.9 ms. The frame budget at 60 FPS is 16.7 ms.

Separate five-second samples forced a GPU readback every frame. These stress tests include the cost of synchronizing the CPU and GPU. The mountain tiles skip water shading and Medium simplifies distant terrain. In two consecutive Medium deck samples, the frame rate went from 131 FPS with a shared shader for all tiles to 151.8 FPS with the separate programs.

| Preset | Render size | Deck | Early glide | Split Crag approach |
| --- | --- | ---: | ---: | ---: |
| Low | 1440 × 810 | 176.8 FPS | 179 FPS | 179.6 FPS |
| Medium | 1920 × 1080 | 151.8 FPS | 155 FPS | 165.6 FPS |
| High | 1920 × 1080 | 147.6 FPS | 140.6 FPS | 167.8 FPS |

The shoreline regression sampled four approaches at each preset, 24 frames per approach. The worst frame had 21 pixels with large color changes in the sampled region, below the threshold of 60. Small-screen checks covered the pinned challenge, joystick, deployment button and results. The 568 × 320 layout now fits all six upgrade buttons and the 320 × 568 layout fits the Codes form. Touch tests used Chrome phone emulation on a desktop GPU. Battery drain, thermal throttling and real Android frame rates remain unmeasured.

## Replay value

A scripted career bought suits first, alternated routes, made clean landings and collected one-time bonuses. It unlocked Apex on flight four after **3 min 43 s airborne** and earned **$22,150** by flight 23, enough for all **$21,230** of suits and upgrades. That took **27 min 17 s airborne** and excludes menu time, running, failed attempts and practice. This run used stock gear and no cheat codes.

The new Pitch track speeds up dives and pullouts while keeping the same maximum angle. The five Glide levels extend a full-sprint west bowl run from roughly 3,090 to 3,260 m on the starter suit and 5,070 to 5,680 m on Apex. At maximum level, the sprint reaches 31.9 km/h, full-dive drag falls by 25%, opening takes 1.25 seconds and steady full-brake descent in still air is about 2 m/s.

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
| `node tests/browser.mjs gait` | Joint motion and takeoff across all suits |
| `node tests/browser.mjs controls` | Lost key releases, repeatable credits and 30 purchases |
| `node tests/browser.mjs audit` | HUD, settings, mouse capture and saved route records |
| `node tests/mobile.mjs crag` | Small-screen HUD and results |
| `node tests/mobile.mjs route` | Touch flight with manual deployment |
