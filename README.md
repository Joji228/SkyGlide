# SkyGlide

[![Play now](docs/play.svg)](https://joji228.github.io/SkyGlide/)

Start with a parachute on Kestrel Pass. Earn your first wingsuit, then race down the west bowl or thread the east notch for a bigger payout.

<p>
  <img src="docs/screenshots/summit.jpg" alt="The summit launch deck above Kestrel Pass" width="49%">
  <img src="docs/screenshots/west-bowl.jpg" alt="Banking past the rock face into the west bowl" width="49%">
</p>

## Controls

Play in desktop Chrome or Edge with hardware acceleration enabled. For offline play, [download the ZIP](https://github.com/Joji228/SkyGlide/archive/refs/heads/main.zip), extract it and open `dist/index.html`.

- **Summit** · Walk with **WASD**, hold **Shift** to run, drag to look around, and press **Space** at the edge.
- **First jump** · Press **Space** at the deployment prompt and hold **S** near the ground to brake. Your first full deployment pays $40 for a patched wingsuit.
- **Wingsuit** · Bank with **A/D** and release to roll level. Dive with **W** for speed and flare with **S** for lift.
- **Parachute** · Press **Space** to deploy. Steer with **A/D**, dive with **W**, and brake with **S**.

Press **G** at the summit or after a flight to open the shop. Earn cash for distance and clean landings. Upgrade your gear or test the orange Kestrel for free. Progress saves in this browser.

Press **R** to retry. **Esc** opens flight assists, graphics and audio controls. Manual deployment is the default for new players. Fatal impacts show blood, which you can turn off under **Display**.

## Development

Built with TypeScript, Three.js and Vite. With Node.js 22.18+ installed, run `npm ci` followed by `npm run dev`. Use `npm test` to run the simulation tests and `npm run build` to rebuild the standalone game.
