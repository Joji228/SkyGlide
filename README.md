<p align="center">
  <a href="https://joji228.github.io/SkyGlide/"><img src="docs/skyglide.svg" alt="SkyGlide — Olympus, Kestrel and Cima Rossa" width="100%"></a>
</p>

SkyGlide is a **GPT 6.3 Astra benchmark project**. The test is to build a playable wingsuit game from scratch in the browser, from the pilot’s stitched wing panels and wind physics to the mountain you fly down.

<p align="center">
  <a href="https://joji228.github.io/SkyGlide/"><img src="docs/play.svg" alt="Play SkyGlide now" width="194"></a>
  &nbsp;
  <a href="https://github.com/Joji228/SkyGlide/archive/refs/heads/main.zip"><img src="docs/download.svg" alt="Download ZIP for offline play" width="194"></a>
</p>

https://github.com/user-attachments/assets/5283eaca-fb4c-400b-9874-71bcf6b803a7

## Three mountains

Start on [Mount Olympus](https://joji228.github.io/SkyGlide/) at **2,918 m**, cross the lake on [Kestrel Pass](https://joji228.github.io/SkyGlide/?map=kestrel) at **3,340 m**, or dive between the red towers of [Cima Rossa](https://joji228.github.io/SkyGlide/?map=dolomites) at **3,170 m**. Cima Rossa is a fictional course inspired by the Italian Dolomites. Switch mountains in **Maps**. Your gear and wallet travel with you.

Olympus follows the E4 trail past Spilios Agapitos and Prionia, then opens into the Enipeas gorge and the coastal plain. The handmade terrain adapts the [national park map](https://necca.gov.gr/wp-content/uploads/2026/01/map.us_.pdf) and [Visit Greece route guide](https://www.visitgreece.gr/en/experiences/nature/mountains/mountaineering-on-olympus) for flight.

## Your first flight

Your first jump is a short parachute lesson. Sprint off the deck and deploy when prompted. Steer toward the ledge, release Dive and hold Brake until you land. The wing slows down and flares close to the ground. Your first full deployment pays the $40 you need for the Hand-me-down wingsuit.

In a wingsuit, go left around the first rock for more room or take the narrow gap on the right for extra cash. Look for an optional stone arch on the right. Rejoin the valley between the next two rocks. Turn left on Olympus and Cima Rossa or right on Kestrel. Start each turn just before you pass the cliff.

You keep **$100 per km** even if you crash. Land safely for **$150 per km** plus bonuses. Fly 2,900 m down the valley in under 43 seconds for a speed bonus, or fly close to the ground or a cliff for extra money. A clean glide with the starter wingsuit lasts about 100 seconds.

<p align="center">
  <img src="docs/screenshots/kestrel-lake.jpg" width="49%" alt="Approaching the glacial lake on Kestrel Pass">
  <img src="docs/screenshots/cima-rossa.jpg" width="49%" alt="Sunrise on the launch deck above Cima Rossa">
</p>

## Make each run count

- **Shop** has four wingsuits and 30 upgrade levels. Choose one setup at a time. Long wings help you glide farther but take longer to bank.
- **Flight log** lets you set the weather, find side routes, and unlock suit colours. Try the daily flight or land 30 km in a week. Days reset at midnight UTC and weeks start on Monday.
- **Records** lets you race a ghost of your longest safe glide on each mountain in the same suit. Saves stay in this browser.
- **Precision landings** earn up to $240. After a wingsuit flight, land within 40 m of a white X. The route map shows eight meadows on each mountain.
- **Section times** show where you gained or lost time. Open the comparison on the results screen to see your previous best for each stretch in the same suit on the same route.
- **Watch replay** on the results screen to scrub through a turn, slow it down or see it from above. Starting another flight replaces the replay.

## Controls

| Action | Keyboard and mouse | [Phone or tablet](docs/screenshots/summit.jpg) |
| --- | --- | --- |
| Walk and look | WASD to walk. Click the deck or start walking, then move the mouse to look around. Tab shows the cursor. | Joystick and swipe |
| Change camera | C | Camera icon |
| Launch automatically | Hold Shift + W | Hold Run |
| Turn, dive, slow down | A/D, W, S | Stick sideways, up, down |
| Tuck wings for speed | Hold Shift | Hold Tuck |
| Deploy parachute | Space | Tap Deploy |
| Brake for landing | Hold S | Hold Brake |
| Flight log | L | Log icon |
| Shop, return to summit, pause | G, R, Esc | Shop or pause menu |

Flight uses WASD by default. To keep steering with the mouse after takeoff, choose **WASD + mouse** under **Settings → Flight**.

Press **C** or tap the camera icon to cycle through Chase, Mid chase, Close chase and First person. You can also choose a view in **Settings → Display**. Your browser remembers it across flights.

Tucking reduces lift and makes turns wider. Release before a bend to spread your wings and recover lift. Tuck is available only in a wingsuit.

Use a WebGL 2 browser. Play in landscape on desktop, phone or tablet. Touch devices start on Low. If your browser cannot rotate automatically, turn your device sideways. Pause to change quality, swap the joystick side, enable auto deploy or disable blood effects.

<details>
<summary>Want to try upgrades right away?</summary>

Pause, open **Codes**, enter `joji` and press **Apply**. Each entry adds $10,000 to your in-game balance. Buy the Hand-me-down suit first to unlock upgrades.

</details>

**Offline on desktop** · Extract the ZIP and open `dist/index.html`.

## Development

Built with TypeScript, Three.js and Vite. With Node.js 22.18+ installed, run `npm ci` and `npm run dev`. Run `npm test` for the simulation suite and `npm run build` for the standalone game. With Chrome installed, run `node tests/solo.mjs` to check replays, equipment and the flight log on desktop and emulated touch screens.

[Read the performance and gameplay audit](docs/playtest.md) for measured frame times, flight balance and repeatable tests.
