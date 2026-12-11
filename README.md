# Wawaji

A browser claw machine game in 3D. Sooji! Built with Three.js, no build step — HTML, CSS, and JavaScript.

## Game overview

Step up to an arcade cabinet, insert a coin, and try your luck at the claw. Aim along both axes — left/right and near/far — line the claw up over a plush doll, and drop it. A clean grab carries the doll to the chute and onto your prize shelf; a loose grip lets it slip back into the pile.

The aim ring under the claw marks the doll it can actually reach. A grab that slips mid-lift makes the next grab a pity grip, so a bad roll does not cascade. Each drop spends one credit: while credits remain, PLAY AGAIN starts another attempt and spends one; at zero credits PLAY AGAIN is disabled and INSERT COIN is the only way to continue.

The game renders a lit cabinet interior in real time: neon sign, plush dolls built from primitives, a swinging claw, confetti, synthesized sound effects, a prize counter, and a mute toggle that remembers your choice across visits.

## Controls

- **Arrow Left / Arrow Right** (or **A / D**) — move the claw left and right
- **Arrow Up / W** — push the claw forward (away from you)
- **Arrow Down / S** — pull the claw back (toward you)
- **Space** or **Enter** — drop the claw
- **Tap or drag on the glass** — aim the claw directly, works with mouse and touch
- **On-screen controls** — tap or hold the arrow, BACK and FWD buttons, then press DROP (works on touch devices)
- **INSERT COIN** — add a credit; it is the only way out of a zero-credit result
- **M** — mute, **R** — reset

## Accessibility and performance

- Full keyboard play, visible focus rings, an `alertdialog` result card, and polite live-region status updates.
- **`?quality=low`** on the URL (for example `/Wawaji/?quality=low`) lowers render quality on weak GPUs; quality also adapts to the device.
- With **prefers-reduced-motion** enabled, marquee bulbs, the idle coin, shelf pops, twinkles and cabinet shakes stop.

## Play the live site

<https://chenxin199305.github.io/Wawaji/>

Every push to `main` deploys the site automatically via GitHub Actions and GitHub Pages — see [`Wawaji/DEPLOY.md`](Wawaji/DEPLOY.md) for details.

## Run locally

No build step is required. Serve the repository root and open the `/Wawaji/` path; relative asset URLs are resolved from there:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/Wawaji/
```

## Repository layout

```text
Wawaji/                    the game (index.html, styles.css, js/, vendor/)
.github/workflows/         GitHub Pages deployment pipeline
```

Three.js is vendored at `Wawaji/vendor/three.module.js` and mapped in the page's import map, so the game runs offline with no package manager.

## Notes

- GitHub Pages for a **private** repository requires a paid GitHub plan (Pro, Team, or Enterprise). On a free plan the site only builds and serves if the repository is public.
