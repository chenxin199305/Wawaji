# Wawaji

A browser claw machine game in 3D. Sooji! Built with Three.js, no build step — HTML, CSS, and JavaScript.

## Game overview

Step up to an arcade cabinet, insert a coin, and try your luck at the claw. Slide the claw along the gantry, line it up over a plush doll, and drop it. A clean grab carries the doll to the chute and onto your prize shelf; a loose grip lets it slip back into the pile. Every miss costs a credit, so pick your target carefully.

The game renders a lit cabinet interior in real time: neon sign, plush dolls built from primitives, a swinging claw, confetti, synthesized sound effects, a prize counter, and a mute toggle that remembers your choice across visits.

## Controls

- **Arrow Left / Arrow Right** (or **A / D**) — move the claw along the gantry
- **Space** or **Enter** — drop the claw
- **Drag on the glass** — aim the claw directly, works with mouse and touch
- **On-screen buttons** — tap or click the arcade controls (works on touch devices)
- **M** — mute, **R** — reset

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
