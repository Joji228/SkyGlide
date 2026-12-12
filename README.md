# SkyGlide

[![Play now](docs/play.svg)](https://joji228.github.io/SkyGlide/)

Start with a parachute on Kestrel Pass. Earn your first wingsuit, then race down the west bowl or thread the east notch for a bigger payout.

<p>
  <img src="docs/screenshots/summit.jpg" alt="Phone controls on the summit launch deck" width="20%">
  <img src="docs/screenshots/west-bowl.jpg" alt="Banking into the west bowl on desktop" width="77%">
</p>

## Controls

Open **Play now** in a WebGL 2 browser. On Android, use Chrome and rotate to landscape for a wider view. Touch controls also work in portrait.

| Action | Phone or tablet | Keyboard and mouse |
| --- | --- | --- |
| Walk, run, look | Joystick, hold Run, swipe the view | WASD, Shift, drag |
| Run off the deck | Hold Run | Hold Shift + W |
| Steer, dive, slow down | Stick sideways, up, down | A/D, W, S |
| Open parachute | Tap Deploy | Space |
| Brake for landing | Hold Brake | Hold S |
| Shop, retry, settings | Shop or pause menu | G, R, Esc |

Sprint to the edge to launch automatically. Walking stops at the edge. Your first full parachute deployment pays $40 for the Hand-me-down.

Line up between the spires at **Split Crag**, beat 56 seconds to the meadow or push for the far bank. Land cleanly to keep the bonuses.

Open the shop to pin a challenge or upgrade glide, sprint, dive, parachute opening and brakes. Each challenge pays once. Gear and records save in your browser.

Phones start on Low graphics. Use the pause menu to change quality, swap the joystick side, enable auto deploy or turn off blood effects.

For offline desktop play, [download the ZIP](https://github.com/Joji228/SkyGlide/archive/refs/heads/main.zip), extract it and open `dist/index.html`.

## Development

Built with TypeScript, Three.js and Vite. With Node.js 22.18+ installed, run `npm ci` followed by `npm run dev`. Use `npm test` to run the simulation tests and `npm run build` to rebuild the standalone game.
