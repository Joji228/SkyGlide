<p align="center">
  <a href="https://joji228.github.io/SkyGlide/"><img src="docs/skyglide.svg" alt="SkyGlide — Mount Olympus and Kestrel Pass" width="100%"></a>
</p>

SkyGlide is a **GPT 6.3 Astra benchmark project**. The test is to build a playable wingsuit game from scratch in the browser, from the pilot’s stitched wing panels and wind physics to the mountain you fly down.

<p align="center">
  <a href="https://joji228.github.io/SkyGlide/"><img src="docs/play.svg" alt="Play SkyGlide now" width="194"></a>
  &nbsp;
  <a href="https://github.com/Joji228/SkyGlide/archive/refs/heads/main.zip"><img src="docs/download.svg" alt="Download ZIP for offline play" width="194"></a>
</p>

[![Flying over Mount Olympus toward the Enipeas gorge](docs/screenshots/olympus.jpg)](https://joji228.github.io/SkyGlide/)

## Two mountains

Start on [Mount Olympus](https://joji228.github.io/SkyGlide/) at **2,918 m** or choose [Kestrel Pass](https://joji228.github.io/SkyGlide/?map=kestrel) at **3,340 m**. Use **Maps** at the summit or after landing. Your wallet and equipment travel with you. Each mountain keeps its own records.

Olympus follows the E4 trail past Spilios Agapitos and Prionia, then opens into the Enipeas gorge and the coastal plain. The handmade terrain adapts the [national park map](https://necca.gov.gr/wp-content/uploads/2026/01/map.us_.pdf) and [Visit Greece route guide](https://www.visitgreece.gr/en/experiences/nature/mountains/mountaineering-on-olympus) for flight.

## Your first flight

Your first jump is a short parachute lesson. Sprint off the deck, deploy when prompted and brake over the grassy ledge. Your first full deployment pays the $40 you need for the Hand-me-down wingsuit.

In a wingsuit, go left around the first rock for more room or take the narrow gap on the right for extra cash. Fly between the next two rocks. The valley then turns left on Olympus and right on Kestrel. Start your next turn just before you pass each cliff.

Fly 2,900 m down the valley in under 43 seconds for a speed bonus. Fly close to the ground or a cliff for extra money. Land safely to keep your bonuses. A clean glide with the starter wingsuit lasts about 100 seconds.

<p align="center">
  <img src="docs/screenshots/kestrel-lake.jpg" width="49%" alt="Approaching the glacial lake on Kestrel Pass">
  <img src="docs/screenshots/earnings.jpg" width="49%" alt="Itemized flight earnings after a landing">
</p>

**Four wingsuits · 30 upgrade levels · Five challenges**<br>
Each upgrade has five levels. Tune glide, sprint speed, dive drag, parachute opening, brakes and pitch response. Compare distances in the shop and pin a challenge to the flight display. Each suit has a separate split time to beat on each route. Gear, earnings and records stay in your browser.

## Controls

| Action | Keyboard and mouse | [Phone or tablet](docs/screenshots/summit.jpg) |
| --- | --- | --- |
| Walk and look | WASD and drag | Joystick and swipe |
| Launch automatically | Hold Shift + W | Hold Run |
| Turn, dive, slow down | A/D, W, S | Stick sideways, up, down |
| Tuck wings for speed | Hold Shift | Hold Tuck |
| Deploy parachute | Space | Tap Deploy |
| Brake for landing | Hold S | Hold Brake |
| Shop, return to summit, pause | G, R, Esc | Shop or pause menu |

Tucking reduces lift and makes turns wider. Release before a bend to spread your wings and recover lift. Tuck is available only in a wingsuit.

Use a WebGL 2 browser. Play in landscape on desktop, phone or tablet. Touch devices start on Low. If your browser cannot rotate automatically, turn your device sideways. Pause to change quality, swap the joystick side, enable auto deploy or disable blood effects.

<details>
<summary>Want to try upgrades right away?</summary>

Pause, open **Codes**, enter `joji` and press **Apply**. Each entry adds $10,000 to your in-game balance. Buy the Hand-me-down suit first to unlock upgrades.

</details>

**Offline on desktop** · Extract the ZIP and open `dist/index.html`.

## Development

Built with TypeScript, Three.js and Vite. With Node.js 22.18+ installed, run `npm ci` and `npm run dev`. Use `npm test` for the simulation suite and `npm run build` to rebuild the standalone game.

[Read the performance and gameplay audit](docs/playtest.md) for measured frame times, flight balance and repeatable tests.
