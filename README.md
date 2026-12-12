# SkyGlide

[![Play now](docs/play.svg)](https://joji228.github.io/SkyGlide/)

Fly a wingsuit through Kestrel Pass. Take the wide west bowl or thread the east notch, then land in the meadow to save your best distance.

<p>
  <img src="docs/screenshots/summit.jpg" alt="The summit launch deck above Kestrel Pass" width="49%">
  <img src="docs/screenshots/west-bowl.jpg" alt="Banking past the rock face into the west bowl" width="49%">
</p>

## Controls

Play in desktop Chrome or Edge with hardware acceleration enabled. For offline play, [download the ZIP](https://github.com/Joji228/SkyGlide/archive/refs/heads/main.zip), extract it and open `dist/index.html`.

- **Summit** · Walk with **WASD**, hold **Shift** to run, drag to look around, and press **Space** at the edge.
- **Flight** · Bank with **A/D** and release to roll level. Dive with **W** to gain airspeed, then flare with **S** to trade speed for lift.
- **Landing** · Press **Space** to deploy or let auto deploy take over. Steer with **A/D** and hold **S** to brake.

Press **G** at the summit or after a flight to open the shop. Earn cash for distance and clean landings. Upgrade your gear or test the orange Kestrel for free. Progress saves in this browser.

Press **R** to retry or **Esc** for mouse steering, graphics and other settings.

## Development

Built with TypeScript, Three.js and Vite. With Node.js 22.18+ installed, run `npm ci` followed by `npm run dev`. Use `npm test` to run the simulation tests and `npm run build` to rebuild the standalone game.
