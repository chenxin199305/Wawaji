# Wawaji

A browser claw machine game. Sooji! No dependencies, no build step — just HTML, CSS, and JavaScript.

## Game overview

Step up to an arcade cabinet, insert a coin, and try your luck at the claw. Move the claw along the gantry, line it up over a plush doll, and drop it. A clean grab carries the doll to the chute and onto your prize shelf; a loose grip lets it slip back into the pile. Every miss costs a credit, so pick your target carefully.

The game includes synthesized sound effects, screen shake, particles, a prize counter, and a mute toggle that remembers your choice across visits.

## Controls

- **Arrow Left / Arrow Right** — move the claw along the gantry
- **Space** — drop the claw
- **On-screen buttons** — tap or click the arcade controls (works on touch devices)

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
Wawaji/                    the game (index.html, styles.css, js/, assets/)
.github/workflows/         GitHub Pages deployment pipeline
```

## Notes

- GitHub Pages for a **private** repository requires a paid GitHub plan (Pro, Team, or Enterprise). On a free plan the site only builds and serves if the repository is public.

## Status

Initial scaffold. Game and deployment pipeline are under construction.
