import { Game } from "./game.js";
import { Particles } from "./particles.js";
import { bindControls } from "./input.js";
import { audio } from "./audio.js";

const $ = (id) => document.getElementById(id);

const refs = {
  cabinet: $("cabinet"),
  glass: $("glass"),
  pit: $("pit"),
  claw: $("claw"),
  status: $("status"),
  result: $("result"),
  resultArt: $("result-art"),
  resultTitle: $("result-title"),
  resultLine: $("result-line"),
  shelf: $("shelf"),
  flap: document.querySelector(".chute-flap"),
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

const particles = new Particles($("fx"));
const game = new Game(refs, particles);

bindControls(game);

const observer = new ResizeObserver(() => {
  game.layout();
  particles.resize();
});
observer.observe(refs.glass);

window.addEventListener("resize", () => particles.resize());

let last = performance.now();
let fxClock = 0;
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.update(dt);
  fxClock += dt;
  if (fxClock >= 1 / 30) {
    particles.update(fxClock);
    fxClock = 0;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* handy for manual poking from the console */
window.__wawaji = game;
window.__wawajiAudio = audio;
