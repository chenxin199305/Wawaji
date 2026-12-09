import { audio } from "./audio.js";

export function bindControls(game) {
  const { btnLeft, btnRight, btnDrop, btnCoin, btnMute, btnReset, btnAgain, glass } = game.refs;
  const heldDirs = new Set();

  const startMove = (dir) => {
    audio.unlock();
    if (heldDirs.has(dir)) return;
    heldDirs.add(dir);
    game.startMove(dir);
  };

  const endMove = (dir) => {
    heldDirs.delete(dir);
    game.endMove(dir);
  };

  const bindHold = (button, dir) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      startMove(dir);
    });
    button.addEventListener("pointerup", () => endMove(dir));
    button.addEventListener("pointercancel", () => endMove(dir));
    button.addEventListener("lostpointercapture", () => endMove(dir));
  };

  bindHold(btnLeft, -1);
  bindHold(btnRight, 1);

  btnDrop.addEventListener("click", (event) => {
    audio.unlock();
    if (event.detail !== 0) btnDrop.blur();
    game.drop();
  });
  btnCoin.addEventListener("click", (event) => {
    audio.unlock();
    if (event.detail !== 0) btnCoin.blur();
    game.insertCoin();
  });
  btnAgain.addEventListener("click", (event) => {
    if (event.detail !== 0) btnAgain.blur();
    game.playAgain();
  });
  btnMute.addEventListener("click", (event) => {
    if (event.detail !== 0) btnMute.blur();
    game.toggleMute();
  });
  btnReset.addEventListener("click", (event) => {
    if (event.detail !== 0) btnReset.blur();
    game.reset();
  });

  glass.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    audio.unlock();
    game.pointAt(event.clientX);
  });

  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === "ArrowLeft" || key === "a" || key === "A") {
      event.preventDefault();
      startMove(-1);
    } else if (key === "ArrowRight" || key === "d" || key === "D") {
      event.preventDefault();
      startMove(1);
    } else if (key === " " || key === "Spacebar" || key === "Enter") {
      const focused = document.activeElement;
      if (focused && focused.tagName === "BUTTON") return;
      event.preventDefault();
      if (event.repeat) return;
      audio.unlock();
      if (game.state === "result") game.playAgain();
      else game.drop();
    } else if (key === "m" || key === "M") {
      game.toggleMute();
    } else if (key === "r" || key === "R") {
      game.reset();
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key;
    if (key === "ArrowLeft" || key === "a" || key === "A") endMove(-1);
    if (key === "ArrowRight" || key === "d" || key === "D") endMove(1);
  });

  window.addEventListener("blur", () => {
    for (const dir of [...heldDirs]) endMove(dir);
  });

  window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
  window.addEventListener("keydown", () => audio.unlock(), { once: true });
}
