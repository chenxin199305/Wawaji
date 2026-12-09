import { clamp, dist, lerp, pick, rand } from "./util.js";
import { createDoll, DOLL_IDS, dollName, miniDoll } from "./dolls.js";
import { storage } from "./storage.js";
import { audio } from "./audio.js";

const HOME_X = 8;
const MIN_X = 5;
const MAX_X = 94;
const TOP_Y = 28;
const BOTTOM_Y = 73;
const REACH = 8.5;
const MOVE_SPEED = 44;
const DROP_SPEED = 62;
const LIFT_SPEED = 32;
const RETURN_SPEED = 46;
const CLOSE_MS = 540;
const RELEASE_MS = 500;
const RESULT_MS = 3400;
const PIT_COUNT = 8;
const SHELF_SLOTS = 12;
const MAX_CREDITS = 9;

const ACTIVE = new Set(["dropping", "closing", "lifting", "returning", "releasing"]);

export class Game {
  constructor(refs, particles) {
    this.refs = refs;
    this.particles = particles;
    this.glass = refs.glass;
    this.pit = refs.pit;
    this.claw = refs.claw;
    this.status = refs.status;
    this.result = refs.result;
    this.shelf = refs.shelf;
    this.gripReadout = refs.gripReadout;

    this.state = "idle";
    this.credits = 0;
    this.attempts = storage.loadAttempts();
    this.prizes = storage.loadPrizes();
    this.muted = storage.loadMuted();
    this.moveDirs = [];
    this.dolls = [];
    this.held = null;
    this.grip = 0;
    this.lastWon = null;
    this.x = HOME_X;
    this.tipY = TOP_Y;
    this.sway = 0;
    this.timers = new Set();
    this.glassH = 600;
    this.resultTimer = null;
    this.lastStatus = "";

    this.buildPit();
    this.renderShelf();
    this.syncMute();
    this.refresh();
    this.layout();
    this.setStatus("INSERT COIN TO PLAY");
  }

  /* ---------------- setup ---------------- */

  after(ms, fn) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.resultTimer = null;
  }

  layout() {
    this.glassH = this.glass.clientHeight || 600;
    this.applyClaw();
  }

  createDollRecord(id, x, y, falling = false) {
    const built = createDoll(id);
    const el = built.el;
    const inner = el.firstChild;
    el.style.width = `${rand(13.2, 16.4).toFixed(1)}cqw`;
    const doll = {
      id: built.type.id,
      name: built.type.name,
      weight: built.type.weight,
      el,
      inner,
      state: falling ? "falling" : "resting",
      x,
      y,
      vx: falling ? rand(-8, 8) : 0,
      vy: 0,
      rot: rand(-8, 8),
      floor: rand(84, 90),
      scaredTimer: null,
    };
    this.pit.appendChild(el);
    this.dolls.push(doll);
    this.place(doll);
    return doll;
  }

  buildPit() {
    for (const doll of this.dolls) doll.el.remove();
    this.dolls = [];
    this.held = null;
    const pool = [...DOLL_IDS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < PIT_COUNT; i++) {
      const x = 24 + (i / (PIT_COUNT - 1)) * 66 + rand(-2.5, 2.5);
      this.createDollRecord(pool[i % pool.length], clamp(x, 22, 92), rand(84, 89));
    }
  }

  spawnDoll() {
    const doll = this.createDollRecord(pick(DOLL_IDS), rand(24, 90), 9, true);
    doll.vy = rand(10, 30);
    doll.el.classList.add("scared");
    this.after(900, () => doll.el.classList.remove("scared"));
  }

  place(doll) {
    doll.el.style.left = `${doll.x}%`;
    doll.el.style.top = `${doll.y}%`;
    doll.inner.style.setProperty("--rot", `${doll.rot}deg`);
  }

  /* ---------------- audio + mute ---------------- */

  syncMute() {
    audio.setMuted(this.muted);
    const button = this.refs.btnMute;
    button.setAttribute("aria-pressed", String(this.muted));
    button.setAttribute("aria-label", this.muted ? "Unmute sound" : "Mute sound");
  }

  toggleMute() {
    this.muted = !this.muted;
    storage.saveMuted(this.muted);
    this.syncMute();
    audio.unlock();
    this.announce(this.muted ? "Sound muted" : "Sound on");
  }

  /* ---------------- HUD ---------------- */

  announce(text) {
    this.refs.live.textContent = text;
  }

  setStatus(text, alert = false) {
    if (text === this.lastStatus) {
      this.status.classList.toggle("alert", alert);
      return;
    }
    this.lastStatus = text;
    this.status.textContent = text;
    this.status.classList.toggle("alert", alert);
  }

  updateHud() {
    this.refs.credit.textContent = String(this.credits);
    this.refs.prizes.textContent = String(this.prizes.length);
    this.refs.attempts.textContent = String(this.attempts);
  }

  refresh() {
    this.updateHud();
    const ready = this.state === "ready" && this.credits > 0;
    this.refs.btnLeft.disabled = !ready;
    this.refs.btnRight.disabled = !ready;
    this.refs.btnDrop.disabled = !ready;
    this.refs.btnDrop.classList.toggle("ready", ready);
    this.refs.btnCoin.disabled = ACTIVE.has(this.state) || this.credits >= MAX_CREDITS;
  }

  setState(state) {
    this.state = state;
    this.refresh();
  }

  /* ---------------- public controls ---------------- */

  insertCoin() {
    if (this.credits >= MAX_CREDITS) return;
    if (this.state === "result") {
      this.hideResult();
      this.setState("ready");
    } else if (!["idle", "ready"].includes(this.state)) {
      return;
    }
    this.credits = Math.min(MAX_CREDITS, this.credits + 1);
    audio.coin();
    this.particles.spawn(50, 92, "coin", 8, 0.7);
    this.refresh();
    this.setState("ready");
    this.setStatus("READY — MOVE AND DROP");
    this.announce(`Credit inserted. ${this.credits} credit${this.credits === 1 ? "" : "s"}.`);
  }

  playAgain() {
    if (this.state !== "result") return;
    this.hideResult();
    this.credits = Math.min(MAX_CREDITS, this.credits + 1);
    audio.coin();
    this.refresh();
    this.setState("ready");
    this.setStatus("READY — MOVE AND DROP");
    this.announce("New credit. Move the claw and drop.");
  }

  startMove(dir) {
    if (this.state !== "ready") return;
    if (!this.moveDirs.includes(dir)) this.moveDirs.push(dir);
    audio.motorStart();
  }

  endMove(dir) {
    this.moveDirs = this.moveDirs.filter((d) => d !== dir);
    if (this.moveDirs.length === 0 && this.state === "ready") audio.motorStop();
  }

  pointAt(clientX) {
    if (this.state !== "ready" || this.credits <= 0) return;
    const rect = this.glass.getBoundingClientRect();
    this.x = clamp(((clientX - rect.left) / rect.width) * 100, MIN_X, MAX_X);
    this.applyClaw();
  }

  drop() {
    if (this.state !== "ready" || this.credits <= 0) return;
    this.credits -= 1;
    this.attempts += 1;
    storage.saveAttempts(this.attempts);
    this.moveDirs = [];
    this.held = null;
    this.lastWon = null;
    this.hideResult();
    this.setState("dropping");
    this.setStatus("DROPPING…");
    audio.motorStart();
    audio.dropStart();
    this.announce("Claw dropping.");
  }

  /* ---------------- state machine ---------------- */

  beginClose() {
    this.setState("closing");
    this.setStatus("CLOSING…");
    audio.motorStop();
    audio.thunk();
    this.particles.spawn(this.x, this.tipY + 2, "dust", 10, 0.7);
    this.claw.classList.add("closing");

    const candidates = this.dolls
      .filter((d) => d.state === "resting" && dist(d.x, this.x) <= REACH)
      .sort((a, b) => dist(a.x, this.x) - dist(b.x, this.x));
    const target = candidates[0] || null;

    if (target) {
      const offset = dist(target.x, this.x);
      const alignment = clamp(1 - offset / REACH, 0, 1);
      this.grip = clamp(alignment * rand(0.5, 1.05) * (1.4 - target.weight * 0.35), 0, 0.97);
      if (typeof this.forceGrip === "number") this.grip = this.forceGrip;
      this.showGrip(Math.round(this.grip * 100), this.grip >= 0.44);
      target.el.classList.add("scared");
      this.after(600, () => target.el.classList.remove("scared"));
    } else {
      this.grip = 0;
      this.showGrip(0, false);
    }

    const success = target && this.grip >= 0.44;

    this.after(420, () => this.claw.classList.add("closed"));

    this.after(CLOSE_MS, () => {
      if (success && this.dolls.includes(target)) {
        this.held = target;
        target.state = "held";
        target.vx = 0;
        target.vy = 0;
        target.el.classList.add("held");
        this.particles.burstAt(target.el, "spark", 12);
        audio.grab();
        this.claw.classList.remove("closed");
        this.claw.classList.add("holding");
        this.setStatus(`GRIP ${Math.round(this.grip * 100)}% — LIFTING`);
      } else {
        this.claw.classList.add("closed");
        this.setStatus("EMPTY CLAW…");
      }
      this.setState("lifting");
      audio.motorStart();
    });
  }

  startRelease() {
    this.setState("releasing");
    this.claw.classList.remove("holding", "closed");
    audio.release();
    audio.motorStop();
    this.setStatus("RELEASING…");

    if (this.held) {
      const doll = this.held;
      this.held = null;
      doll.state = "falling";
      doll.x = clamp(HOME_X + rand(-1.5, 1.5), 5, 11);
      doll.y = this.tipY + 7;
      doll.vx = rand(-5, 5);
      doll.vy = 26;
      doll.el.classList.remove("held");
      doll.el.classList.add("sliding");
      this.place(doll);
      return; // the fall into the chute decides the outcome
    }

    this.after(RELEASE_MS, () => {
      if (this.state === "releasing") this.finishMiss();
    });
  }

  finishWin() {
    if (this.state === "result") return;
    this.stopHolding();
    audio.motorStop();
    this.setState("result");
    const name = dollName(this.lastWon);
    this.setStatus("PRIZE COLLECTED!");
    this.showResult(true, this.lastWon);
    audio.win();
    this.shake("shake");
    this.particles.spawn(50, 12, "confetti", 28, 1.3);
    this.particles.spawn(50, 55, "spark", 8, 1.1);
    this.announce(`You win! ${name} joined your prize shelf.`);
    this.resultTimer = this.after(RESULT_MS, () => this.endResult());
  }

  finishMiss() {
    if (this.state === "result") return;
    this.stopHolding();
    audio.motorStop();
    this.setState("result");
    this.setStatus("THE CLAW CAME BACK EMPTY", true);
    this.showResult(false, null);
    audio.fail();
    this.shake("shake");
    this.particles.spawn(this.x, 70, "dust", 10, 0.8);
    this.announce("So close! The claw came back empty.");
    this.resultTimer = this.after(RESULT_MS, () => this.endResult());
  }

  stopHolding() {
    this.claw.classList.remove("holding", "closing", "closed");
    this.held = null;
  }

  endResult() {
    if (this.state !== "result") return;
    this.hideResult();
    this.claw.classList.remove("closing", "closed", "holding");
    if (this.credits > 0) {
      this.setState("ready");
      this.setStatus("READY — MOVE AND DROP");
    } else {
      this.setState("idle");
      this.setStatus("INSERT COIN TO PLAY");
    }
  }

  hideResult() {
    this.result.hidden = true;
    if (this.resultTimer) {
      clearTimeout(this.resultTimer);
      this.timers.delete(this.resultTimer);
      this.resultTimer = null;
    }
  }

  showResult(win, dollId) {
    this.result.hidden = false;
    this.result.classList.toggle("fail", !win);
    this.refs.resultArt.innerHTML = "";
    if (win && dollId) {
      const mini = miniDoll(dollId);
      mini.classList.add("doll", `doll--${dollId}`);
      this.refs.resultArt.appendChild(mini);
    }
    this.refs.resultTitle.textContent = win ? "YOU WIN!" : "SO CLOSE!";
    this.refs.resultLine.textContent = win
      ? `${dollName(dollId)} joined your prize shelf!`
      : "The claw came back empty. Try again?";
  }

  /* ---------------- grip + payout ---------------- */

  showGrip(percent, good) {
    this.gripReadout.textContent = `GRIP ${percent}%`;
    this.gripReadout.style.background = good ? "" : "#ff9b7a";
    this.gripReadout.classList.add("show");
    this.after(1600, () => this.gripReadout.classList.remove("show"));
  }

  slip() {
    if (!this.held) return;
    const doll = this.held;
    this.held = null;
    doll.state = "falling";
    doll.x = this.x + rand(-1, 1);
    doll.y = this.tipY + 7;
    doll.vx = rand(-26, 26);
    doll.vy = rand(-24, 6);
    doll.rot = rand(-16, 16);
    doll.el.classList.remove("held");
    doll.el.classList.add("sliding");
    this.place(doll);
    this.claw.classList.remove("holding");
    this.claw.classList.add("closed");
    this.gripReadout.classList.remove("show");
    this.particles.spawn(doll.x, doll.y, "dust", 10, 0.8);
    audio.slip();
    this.setStatus("IT SLIPPED!", true);
    this.announce("The doll slipped out of the claw!");
  }

  removeDoll(doll, won) {
    const index = this.dolls.indexOf(doll);
    if (index === -1) return;
    this.dolls.splice(index, 1);
    if (doll.scaredTimer) clearTimeout(doll.scaredTimer);
    doll.el.classList.remove("held", "sliding");
    doll.el.remove();

    if (won) {
      this.lastWon = doll.id;
      this.prizes.push(doll.id);
      storage.savePrizes(this.prizes);
      this.renderShelf();
      this.refs.flap.classList.remove("pop");
      void this.refs.flap.offsetWidth;
      this.refs.flap.classList.add("pop");
      audio.chute();
      this.particles.spawn(HOME_X + 5, 88, "spark", 14, 1);
      this.after(1500, () => {
        if (this.dolls.length < PIT_COUNT) this.spawnDoll();
      });
      if (["lifting", "returning", "releasing"].includes(this.state)) this.finishWin();
    }
  }

  renderShelf() {
    this.shelf.innerHTML = "";
    const overflow = Math.max(0, this.prizes.length - SHELF_SLOTS);
    const visible = this.prizes.slice(-(SHELF_SLOTS - (overflow > 0 ? 1 : 0)));
    for (let i = 0; i < SHELF_SLOTS; i++) {
      const slot = document.createElement("div");
      slot.className = "shelf-slot";
      const id = visible[i];
      if (id) {
        slot.appendChild(miniDoll(id));
      } else if (i === visible.length && overflow > 0) {
        slot.classList.add("more");
        slot.dataset.more = `+${overflow + 1}`;
      }
      this.shelf.appendChild(slot);
    }
    this.updateHud();
  }

  /* ---------------- reset ---------------- */

  reset() {
    this.clearTimers();
    audio.motorStop();
    audio.reset();
    this.stopHolding();
    this.hideResult();
    this.moveDirs = [];
    this.credits = 0;
    this.attempts = 0;
    this.prizes = [];
    this.grip = 0;
    this.lastWon = null;
    this.x = HOME_X;
    this.tipY = TOP_Y;
    this.gripReadout.classList.remove("show");
    this.particles.clear();
    storage.clearStats();
    this.buildPit();
    this.renderShelf();
    this.result.hidden = true;
    this.setState("idle");
    this.setStatus("INSERT COIN TO PLAY");
    this.applyClaw();
    this.shake("shake");
    this.announce("Game reset. Insert a coin to play.");
  }

  /* ---------------- per-frame ---------------- */

  shake(kind) {
    const cab = this.refs.cabinet;
    cab.classList.remove("shake", "shake-hard");
    void cab.offsetWidth;
    cab.classList.add(kind);
    this.after(650, () => cab.classList.remove(kind));
  }

  applyClaw() {
    const clawH = this.claw.getBoundingClientRect().height || 64;
    const tipPx = (this.tipY / 100) * this.glassH;
    const line = clamp(tipPx - clawH, 0, this.glassH * 1.2);
    const xValue = `${this.x.toFixed(2)}%`;
    const lineValue = `${line.toFixed(1)}px`;
    if (xValue !== this.lastClawX) {
      this.lastClawX = xValue;
      this.glass.style.setProperty("--claw-x", xValue);
    }
    if (lineValue !== this.lastLine) {
      this.lastLine = lineValue;
      this.glass.style.setProperty("--line", lineValue);
    }
  }

  holdDoll(dt) {
    if (!this.held) return;
    this.sway += dt;
    const sway = Math.sin(this.sway * 7) * 5;
    const doll = this.held;
    const targetX = clamp(this.x + Math.sin(this.sway * 5) * 0.55, 3, 97);
    doll.x = lerp(doll.x, targetX, 0.22);
    doll.y = lerp(doll.y, this.tipY + 7, 0.3);
    doll.rot = sway;
    this.place(doll);
  }

  rollSlip(dt) {
    if (!this.held) return;
    const rate = 0.04 + (1 - this.grip) * 0.34 + this.held.weight * 0.02;
    if (Math.random() < dt * rate) this.slip();
  }

  updateDolls(dt) {
    for (let i = this.dolls.length - 1; i >= 0; i--) {
      const doll = this.dolls[i];
      if (doll.state !== "falling") continue;
      if (doll === this.held) continue;
      doll.vy += 420 * dt;
      doll.x += doll.vx * dt;
      doll.y += doll.vy * dt;
      doll.rot += doll.vx * dt * 1.4;

      if (doll.x < 15.2 && doll.y > 96) {
        this.removeDoll(doll, true);
        continue;
      }

      if (doll.x < 15.2) {
        doll.x = clamp(doll.x, 1, 14);
      } else {
        doll.x = clamp(doll.x, 17, 96);
        if (doll.y >= doll.floor) {
          doll.y = doll.floor;
          if (doll.vy > 55) {
            doll.vy *= -0.32;
            doll.vx *= 0.7;
            this.particles.spawn(doll.x, doll.y, "dust", 4, 0.5);
          } else {
            doll.vy = 0;
            doll.vx = 0;
            doll.state = "resting";
            doll.rot = rand(-6, 6);
            doll.el.classList.remove("sliding");
            doll.el.classList.add("scared");
            doll.scaredTimer = setTimeout(() => doll.el.classList.remove("scared"), 500);
          }
        }
      }
      this.place(doll);
    }
  }

  updateNear() {
    const nearR = 12;
    for (const doll of this.dolls) {
      if (doll.state !== "resting") continue;
      const d = dist(doll.x, this.x);
      doll.el.classList.toggle("near", d < nearR);
      doll.el.classList.toggle("scared", d < 6);
    }
  }

  update(dt) {
    const active = ACTIVE.has(this.state);

    if (this.state === "ready") {
      const dir = this.moveDirs[this.moveDirs.length - 1] || 0;
      if (dir !== 0) {
        this.x = clamp(this.x + dir * MOVE_SPEED * dt, MIN_X, MAX_X);
      }
    } else if (this.state === "dropping") {
      this.tipY += DROP_SPEED * dt;
      if (this.tipY >= BOTTOM_Y) {
        this.tipY = BOTTOM_Y;
        this.beginClose();
      }
    } else if (this.state === "closing") {
      /* wait for the scheduled lift */
    }

    if (this.state === "lifting") {
      this.tipY = Math.max(TOP_Y, this.tipY - LIFT_SPEED * dt);
      this.holdDoll(dt);
      this.rollSlip(dt);
      if (this.tipY <= TOP_Y) {
        this.setState("returning");
        audio.motorStart();
        this.setStatus("RETURNING…");
      }
    } else if (this.state === "returning") {
      this.x = Math.max(HOME_X, this.x - RETURN_SPEED * dt);
      this.holdDoll(dt);
      this.rollSlip(dt);
      if (this.x <= HOME_X + 0.35) {
        this.x = HOME_X;
        this.applyClaw();
        this.startRelease();
      }
    } else if (this.state === "releasing") {
      /* doll falls into the chute via physics */
    } else if (this.state === "result") {
      this.x = lerp(this.x, HOME_X, 0.1);
      this.tipY = lerp(this.tipY, TOP_Y, 0.12);
    }

    if (active) this.applyClaw();
    else if (this.state === "idle" || this.state === "ready") this.applyClaw();

    this.updateDolls(dt);
    if (this.state === "ready") this.updateNear();
  }
}
