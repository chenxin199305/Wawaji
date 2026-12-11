# Wawaji

A 3D browser claw machine game rendered with Three.js — part of this repo,
which is published as a static GitHub Pages site.

Play: https://chenxin199305.github.io/Wawaji/

## How it plays

Line the claw up over a plush doll and drop it. The aim ring marks a doll the
claw can catch; a clean grab carries it to the chute and onto the prize shelf,
while a loose grip slips back into the pile. After a slip the next grab gets a
pity grip so a run of bad luck does not spiral.

Every drop costs one credit. PLAY AGAIN spends a credit to start another
attempt; at zero credits it is disabled and INSERT COIN is the only way to
continue.

## Controls

- **← / →** or **A / D** — move left and right
- **↑ / W** — forward, **↓ / S** — back
- **Space** or **Enter** — drop
- **Tap or drag the glass** — aim with mouse or touch
- **On-screen controls** — hold the arrows / BACK / FWD, press DROP
- **INSERT COIN** — add a credit and resume at zero; **M** mute, **R** reset

Keyboard hints and visible focus rings are built in, and the result dialog is
announced as an alert dialog with live status text. `prefers-reduced-motion`
stops the marquee bulbs, idle coin, shelf pops, twinkles and cabinet shakes.

## Low-quality mode

Add `?quality=low` to the URL for a cheaper render on weak GPUs. The game also
adapts quality automatically when frames drop.

## Documentation

- Root [`README.md`](../README.md) — overview, local development, repository layout
- [`DEPLOY.md`](DEPLOY.md) — GitHub Pages deployment notes, kept current
