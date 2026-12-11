import { Game } from "./game.js";
import { Particles } from "./particles.js";
import { bindControls } from "./input.js";
import { createWorld } from "./scene.js";
import { audio } from "./audio.js";

const $ = (id) => document.getElementById(id);

const refs = {
  cabinet: $("cabinet"),
  glass: $("glass"),
  scene: $("scene"),
  status: $("status"),
  result: $("result"),
  resultArt: $("result-art"),
  resultTitle: $("result-title"),
  resultLine: $("result-line"),
  shelf: $("shelf"),
  gripReadout: $("grip-readout"),
  live: $("live"),
  credit: $("stat-credit"),
  prizes: $("stat-prizes"),
  attempts: $("stat-attempts"),
  btnLeft: $("btn-left"),
  btnRight: $("btn-right"),
  btnDrop: $("btn-drop"),
  btnCoin: $("btn-coin"),
  btnAgain: $("btn-again"),
  btnMute: $("btn-mute"),
  btnReset: $("btn-reset"),
};

let machine;
try {
  machine = createWorld(refs.scene);
} catch (error) {
  const fallback = document.createElement("p");
  fallback.className = "webgl-fallback";
  fallback.textContent = "This cabinet needs WebGL. Enable hardware acceleration or try a current browser to play.";
  refs.glass.appendChild(fallback);
  console.error(error);
}

if (machine) {
  const particles = new Particles(machine.scene);
  const game = new Game(refs, particles, machine);

  bindControls(game);

  const resize = () => {
    const rect = refs.glass.getBoundingClientRect();
    machine.resize(rect.width, rect.height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(refs.glass);
  window.addEventListener("resize", resize);
  resize();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.update(dt);
    particles.update(dt);
    machine.update(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* handy for manual poking from the console */
  window.__wawaji = game;
  window.__wawajiAudio = audio;
}
