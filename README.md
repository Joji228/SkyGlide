<p align="center">
  <a href="https://joji228.github.io/SkyGlide/"><img src="docs/skyglide.svg" alt="SkyGlide — Kestrel Pass" width="100%"></a>
</p>

SkyGlide is a **GPT 6.3 Astra benchmark project**. The test is to build a playable wingsuit game from scratch in the browser, from the pilot’s stitched wing panels and wind physics to the mountain you fly down.

<p align="center">
  <a href="https://joji228.github.io/SkyGlide/"><img src="docs/play.svg" alt="Play SkyGlide now" width="194"></a>
  &nbsp;
  <a href="https://github.com/Joji228/SkyGlide/archive/refs/heads/main.zip"><img src="docs/download.svg" alt="Download ZIP for offline play" width="194"></a>
</p>

[![Apex banking over the west bowl toward Split Crag](docs/screenshots/west-bowl.jpg)](https://joji228.github.io/SkyGlide/)

## Your first flight

Start with a parachute on the **2,840 m summit**. Sprint off the deck, deploy when prompted and brake over the grassy ledge. Your first full deployment pays the $40 you need for the Hand-me-down wingsuit.

Take the wide **west bowl** to learn the turns. Try the tighter **east notch** for extra cash, then line up between the spires at **Split Crag**. Skim the slopes or beat 56 seconds to the meadow. Land cleanly to keep the bonuses.

<p align="center">
  <img src="docs/screenshots/split-crag.jpg" width="49%" alt="Flying between the spires of Split Crag at 243 km/h">
  <img src="docs/screenshots/shop.jpg" width="49%" alt="The gear shop showing the Apex suit and its dive upgrade">
</p>

**Four wingsuits · 30 upgrade levels · Five challenges**<br>
Each upgrade has five levels. Tune glide, sprint speed, dive drag, parachute opening, brakes and pitch response. Compare distances in the shop and pin a challenge to the flight display. Each suit has a separate meadow time to beat on each route. Gear, earnings and records stay in your browser.

## Controls

| Action | Keyboard and mouse | [Phone or tablet](docs/screenshots/summit.jpg) |
| --- | --- | --- |
| Walk and look | WASD and drag | Joystick and swipe |
| Launch automatically | Hold Shift + W | Hold Run |
| Bank, dive, flare | A/D, W, S | Stick sideways, up, down |
| Tuck wings for speed | Hold Shift | Hold Tuck |
| Deploy parachute | Space | Tap Deploy |
| Brake for landing | Hold S | Hold Brake |
| Shop, return to summit, pause | G, R, Esc | Shop or pause menu |

Tucking reduces lift and makes turns wider. Release before a bend to spread your wings and recover lift. Tuck is available only in a wingsuit.

Use a WebGL 2 browser. Phones start on Low graphics and support portrait and landscape. Pause to change quality, swap the joystick side, enable auto deploy or disable blood effects.

<details>
<summary>Want to try upgrades right away?</summary>

Pause, open **Codes**, enter `joji` and press **Apply**. Each entry adds $10,000 to your in-game balance. Buy the Hand-me-down suit first to unlock upgrades.

</details>

**Offline on desktop** · Extract the ZIP and open `dist/index.html`.

## Development

Built with TypeScript, Three.js and Vite. With Node.js 22.18+ installed, run `npm ci` and `npm run dev`. Use `npm test` for the simulation suite and `npm run build` to rebuild the standalone game.

[Read the performance and gameplay audit](docs/playtest.md) for measured frame times, flight balance and repeatable tests.
