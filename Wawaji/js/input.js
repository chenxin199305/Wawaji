import { audio } from "./audio.js";

export function bindControls(game) {
  const { btnLeft, btnRight, btnDrop, btnCoin, btnMute, btnReset, btnAgain, glass, btnForward, btnBack } = game.refs;
  const held = { x: new Set(), z: new Set() };
  let dragging = false;

  const startMove = (axis, dir) => {
    audio.unlock();
    held[axis].add(dir);
    game.startMove(axis, dir);
  };

  const endMove = (axis, dir) => {
    held[axis].delete(dir);
    const remaining = [...held[axis]];
    if (remaining.length) game.startMove(axis, remaining[remaining.length - 1]);
    else game.endMove(axis, dir);
  };

  const releaseAll = () => {
    held.x.clear();
    held.z.clear();
    game.clearMoves();
  };

  const bindHold = (button, axis, dir) => {
    if (!button) return;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      startMove(axis, dir);
    });
    button.addEventListener("pointerup", () => endMove(axis, dir));
    button.addEventListener("pointercancel", () => endMove(axis, dir));
    button.addEventListener("lostpointercapture", () => endMove(axis, dir));
  };

  bindHold(btnLeft, "x", -1);
  bindHold(btnRight, "x", 1);
  bindHold(btnForward, "z", -1);
  bindHold(btnBack, "z", 1);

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

  const aim = (event) => {
    const rect = glass.getBoundingClientRect();
    game.machine.setParallax(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      ((event.clientY - rect.top) / rect.height) * 2 - 1
    );
  };

  glass.addEventListener("pointermove", (event) => {
    aim(event);
    if (event.pointerType === "mouse" || dragging) game.pointAt(event.clientX, event.clientY);
  });

  glass.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    audio.unlock();
    dragging = true;
    glass.setPointerCapture?.(event.pointerId);
    aim(event);
    game.pointAt(event.clientX, event.clientY);
  });

  glass.addEventListener("pointerup", () => (dragging = false));
  glass.addEventListener("pointercancel", () => (dragging = false));
  glass.addEventListener("pointerleave", (event) => {
    dragging = false;
    if (event.pointerType === "mouse") game.machine.setParallax(0, 0);
  });

  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === "ArrowLeft" || key === "a" || key === "A") {
      event.preventDefault();
      startMove("x", -1);
    } else if (key === "ArrowRight" || key === "d" || key === "D") {
      event.preventDefault();
      startMove("x", 1);
    } else if (key === "ArrowUp" || key === "w" || key === "W") {
      event.preventDefault();
      startMove("z", -1);
    } else if (key === "ArrowDown" || key === "s" || key === "S") {
      event.preventDefault();
      startMove("z", 1);
    } else if (key === " " || key === "Spacebar" || key === "Enter") {
      const focused = document.activeElement;
      const buttonFocused = focused && focused.tagName === "BUTTON";
      if (game.state === "result") {
        event.preventDefault();
        if (event.repeat) return;
        audio.unlock();
        if (game.credits > 0) game.playAgain();
        else game.insertCoin();
        return;
      }
      if (buttonFocused) return;
      event.preventDefault();
      if (event.repeat) return;
      audio.unlock();
      if (game.state === "idle") game.insertCoin();
      else game.drop();
    } else if (key === "m" || key === "M") {
      if (event.repeat) return;
      game.toggleMute();
    } else if (key === "r" || key === "R") {
      if (event.repeat) return;
      game.reset();
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key;
    if (key === "ArrowLeft" || key === "a" || key === "A") endMove("x", -1);
    if (key === "ArrowRight" || key === "d" || key === "D") endMove("x", 1);
    if (key === "ArrowUp" || key === "w" || key === "W") endMove("z", -1);
    if (key === "ArrowDown" || key === "s" || key === "S") endMove("z", 1);
  });

  window.addEventListener("blur", releaseAll);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      releaseAll();
      game.setPaused(true);
    } else {
      game.setPaused(false);
    }
  });

  window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
  window.addEventListener("keydown", () => audio.unlock(), { once: true });
}
