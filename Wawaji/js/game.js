import * as THREE from "three";
import { approach, clamp, dist, lerp, pick, rand } from "./util.js";
import { createDollModel, disposeDollModel, DOLL_IDS, dollName, dollType, miniDoll } from "./dolls.js";
import { storage } from "./storage.js";
import { audio } from "./audio.js";
import { WORLD } from "./scene.js";

const MIN_X = WORLD.bounds?.minX ?? -2.58;
const MAX_X = WORLD.bounds?.maxX ?? 2.62;
const MIN_Z = WORLD.bounds?.minZ ?? -1.12;
const MAX_Z = WORLD.bounds?.maxZ ?? 1.12;
const HOME_X = WORLD.homeX;
const HOME_Z = WORLD.homeZ ?? 0;
const TOP_Y = 5.35;
const BOTTOM_Y = 1.12;
const REACH = 0.62;
const Z_REACH = 0.82;
const GRIP_MIN = 0.28;
const MOVE_SPEED = 2.1;
const DROP_SPEED = 3.6;
const LIFT_SPEED = 1.9;
const RETURN_SPEED = 2.7;
const EMPTY_LIFT_SPEED = (TOP_Y - BOTTOM_Y) / 0.9;
const EMPTY_RETURN_SEC = 0.9;
const CLOSE_MS = 560;
const BITE_MS = 220;
const RELEASE_MS = 520;
const RELEASE_WATCHDOG_MS = 1800;
const RESULT_MS = 3400;
const EMPTY_RESULT_MS = 1800;
const PIT_COUNT = 8;
const SHELF_SLOTS = 12;
const MAX_CREDITS = 9;
const DOLL_R = 0.3;

const ACTIVE = new Set(["dropping", "closing", "biting", "lifting", "returning", "releasing"]);
const ON_CLAW = new Set(["biting", "lifting", "returning", "releasing"]);
const PILE = { minX: -1.05, maxX: 2.5, minZ: -1.08, maxZ: 1.08 };

const heldOffset = new THREE.Vector3(0, -1.0, 0.03);
const tmpVec = new THREE.Vector3();

export class Game {
  constructor(refs, particles, machine) {
    this.refs = refs;
    this.particles = particles;
    this.machine = machine;
    this.glass = refs.glass;
    this.status = refs.status;
    this.result = refs.result;
    this.shelf = refs.shelf;
    this.gripReadout = refs.gripReadout;

    this.state = "idle";
    this.credits = 0;
    this.attempts = storage.loadAttempts();
    this.prizes = storage.loadPrizes();
    this.muted = storage.loadMuted();
    this.moveX = 0;
    this.moveZ = 0;
    this.paused = false;
    this.round = 0;
    this.dolls = [];
    this.held = null;
    this.grip = 0;
    this.grabOffset = 0;
    this.slipStreak = 0;
    this.pityActive = false;
    this.emptyClaw = false;
    this.lastWon = null;
    this.lastResultWin = false;
    this.x = HOME_X;
    this.z = HOME_Z;
    this.tipY = TOP_Y;
    this.sway = 0;
    this.timers = new Set();
    this.resultTimer = null;
    this.gripTimer = null;
    this.refillDue = 0;
    this.pendingRefills = 0;
    this.returnT = 0;
    this.returnFrom = null;
    this.prevFocus = null;
    this.lastStatus = "";

    this.buildPit();
    this.renderShelf();
    this.syncMute();
    this.refresh();
    this.machine.setClawX(this.x);
    this.machine.setClawZ?.(this.z);
    this.machine.setTip(this.tipY);
    this.machine.setAim?.(false, false);
    this.setStatus("INSERT COIN TO PLAY");
  }

  /* ---------------- setup ---------------- */

  after(ms, fn) {
    const round = this.round;
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (round !== this.round) return;
      fn();
    }, ms);
    this.timers.add(id);
    return id;
  }

  clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.resultTimer = null;
    this.gripTimer = null;
    this.refillDue = 0;
    this.pendingRefills = 0;
  }

  createDollRecord(id, x, z, falling = false) {
    const model = createDollModel(id);
    const doll = {
      id,
      name: dollName(id),
      weight: 1,
      model,
      state: falling ? "falling" : "resting",
      x,
      y: falling ? rand(2.6, 3.4) : 0,
      z,
      vx: falling ? rand(-0.7, 0.7) : 0,
      vy: 0,
      vz: falling ? rand(-0.4, 0.4) : 0,
      rot: rand(-Math.PI, Math.PI),
      spin: falling ? rand(-2, 2) : 0,
      tilt: 0,
      scared: false,
      scaredTimer: null,
    };
    doll.weight = dollType(id).weight;
    this.machine.root.add(model);
    this.dolls.push(doll);
    this.place(doll);
    return doll;
  }

  freePitSpot() {
    const gap = DOLL_R * 1.9;
    for (let tries = 0; tries < 40; tries++) {
      const x = rand(PILE.minX, PILE.maxX);
      const z = rand(PILE.minZ, PILE.maxZ);
      const blocked = this.dolls.some((d) => dist(d.x, x) < gap && dist(d.z, z) < gap);
      if (!blocked) return { x, z };
    }
    return { x: rand(PILE.minX, PILE.maxX), z: rand(PILE.minZ, PILE.maxZ) };
  }

  buildPit() {
    for (const doll of this.dolls) {
      this.clearDollTimer(doll);
      doll.model.parent?.remove(doll.model);
      disposeDollModel(doll.model);
    }
    this.dolls = [];
    this.held = null;
    const pool = [...DOLL_IDS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < PIT_COUNT; i++) {
      const spot = this.freePitSpot();
      this.createDollRecord(pool[i % pool.length], spot.x, spot.z);
    }
  }

  spawnDoll() {
    const spot = this.freePitSpot();
    const doll = this.createDollRecord(pick(DOLL_IDS), spot.x, spot.z, true);
    doll.vy = rand(-1.6, 0);
    this.setScared(doll, true, 1000);
  }

  clearDollTimer(doll) {
    if (!doll.scaredTimer) return;
    clearTimeout(doll.scaredTimer);
    this.timers.delete(doll.scaredTimer);
    doll.scaredTimer = null;
  }

  setScared(doll, scared, ms = 600) {
    doll.scared = scared;
    this.clearDollTimer(doll);
    if (!scared) return;
    doll.scaredTimer = this.after(ms, () => {
      doll.scaredTimer = null;
      if (this.dolls.includes(doll)) doll.scared = false;
    });
  }

  place(doll) {
    doll.model.position.set(doll.x, doll.y, doll.z);
    doll.model.rotation.set(0, doll.rot, doll.tilt);
    const wobble = doll.scared ? Math.sin(performance.now() / 55) * 0.09 : 0;
    doll.model.rotation.z = doll.tilt + wobble;
    const jump = doll.scared ? Math.abs(Math.sin(performance.now() / 90)) * 0.035 : 0;
    doll.model.position.y += jump;
  }

  /* ---------------- pause + audio ---------------- */

  setPaused(paused) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.clearMoves();
    if (paused) {
      audio.motorStop();
      this.machine.setAim?.(false, false);
    }
  }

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
    for (const button of [this.refs.btnLeft, this.refs.btnRight, this.refs.btnForward, this.refs.btnBack]) {
      if (button) button.disabled = !ready;
    }
    this.refs.btnDrop.disabled = !ready;
    this.refs.btnDrop.classList.toggle("ready", ready);

    const resultUp = this.state === "result";
    const canAgain = resultUp && this.credits > 0;
    this.refs.btnAgain.disabled = !canAgain;
    this.refs.btnAgain.innerHTML =
      resultUp && !canAgain
        ? `INSERT COIN <span class="play-again-coin" aria-hidden="true"></span>`
        : `PLAY AGAIN <span class="play-again-coin" aria-hidden="true"></span>`;
    this.refs.btnAgain.setAttribute("aria-label", canAgain ? "Play again, costs one credit" : "Insert a coin to play again");

    this.refs.btnCoin.disabled = ACTIVE.has(this.state) || (this.credits >= MAX_CREDITS && !resultUp);
  }

  setState(state) {
    this.state = state;
    this.refresh();
  }

  /* ---------------- public controls ---------------- */

  insertCoin() {
    if (this.state === "result") {
      const full = this.credits >= MAX_CREDITS;
      this.hideResult();
      if (!full) {
        this.credits += 1;
        audio.coin();
        this.particles.spawn(new THREE.Vector3(this.x, 1.1, 2.1), "coin", 12, 0.7);
      }
      this.setState("ready");
      this.setStatus(full ? "MAX CREDITS — MOVE AND DROP" : "READY — MOVE AND DROP");
      this.announce(
        full
          ? "Already at maximum credits. Move the claw and drop."
          : `Credit inserted. ${this.credits} credit${this.credits === 1 ? "" : "s"}.`
      );
      return;
    }
    if (!["idle", "ready"].includes(this.state) || this.credits >= MAX_CREDITS) return;
    this.credits += 1;
    audio.coin();
    this.particles.spawn(new THREE.Vector3(this.x, 1.1, 2.1), "coin", 12, 0.7);
    this.setState("ready");
    this.setStatus("READY — MOVE AND DROP");
    this.announce(`Credit inserted. ${this.credits} credit${this.credits === 1 ? "" : "s"}.`);
  }

  playAgain() {
    if (this.state !== "result") return;
    this.hideResult();
    if (this.credits <= 0) {
      this.setState("idle");
      this.setStatus("INSERT COIN TO PLAY");
      this.announce("Out of credits. Insert a coin to continue.");
      return;
    }
    this.beginDrop();
  }

  startMove(axis, dir) {
    if (axis === "z") this.moveZ = dir;
    else this.moveX = dir;
    if (this.state === "ready") audio.motorStart();
  }

  endMove(axis, dir) {
    if (axis === "z") {
      if (this.moveZ === dir) this.moveZ = 0;
    } else if (this.moveX === dir) {
      this.moveX = 0;
    }
    if (!this.moveX && !this.moveZ && this.state === "ready") audio.motorStop();
  }

  clearMoves() {
    this.moveX = 0;
    this.moveZ = 0;
    audio.motorStop();
  }

  pointAt(clientX, clientY) {
    if (this.state !== "ready" || this.credits <= 0) return;
    const aim = this.machine.aimAt(clientX, clientY);
    if (aim == null) return;
    const aimX = typeof aim === "number" ? aim : (aim.x ?? this.x);
    const aimZ = typeof aim === "number" ? this.z : (aim.z ?? this.z);
    this.x = clamp(aimX, MIN_X, MAX_X);
    this.z = clamp(aimZ, MIN_Z, MAX_Z);
    this.machine.setClawX(this.x);
    this.machine.setClawZ?.(this.z);
  }

  drop() {
    if (this.state !== "ready" || this.credits <= 0) return;
    this.beginDrop();
  }

  beginDrop() {
    this.round += 1;
    this.credits -= 1;
    this.attempts += 1;
    storage.saveAttempts(this.attempts);
    this.hideResult();
    this.held = null;
    this.lastWon = null;
    this.lastResultWin = false;
    this.emptyClaw = false;
    this.pityActive = false;
    this.grabOffset = 0;
    this.grip = 0;
    this.returnT = 0;
    this.returnFrom = null;
    this.clearGripReadout();
    this.setState("dropping");
    this.setStatus("DROPPING…");
    this.machine.setAim?.(false, false);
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
    this.particles.spawn(new THREE.Vector3(this.x, this.tipY, this.z), "dust", 10, 0.7);
    this.machine.kick(0.09);

    const reach = WORLD.grab?.reach ?? REACH;
    const zReach = WORLD.grab?.zReach ?? Z_REACH;
    const offsetOf = (doll) => Math.hypot((doll.x - this.x) / reach, (doll.z - this.z) / zReach);
    const candidates = this.dolls
      .filter((doll) => doll.state === "resting" && offsetOf(doll) <= 1)
      .sort((a, b) => offsetOf(a) - offsetOf(b));
    const target = candidates[0] || null;

    let success = false;
    if (target) {
      const offset = offsetOf(target);
      this.grabOffset = offset;
      const alignment = clamp(1 - offset, 0, 1);
      const pity = this.slipStreak >= 2;
      let grip = 0.34 + alignment * 0.5 * rand(0.82, 1.06) - (target.weight - 1) * 0.07;
      if (pity) grip = Math.max(grip, 0.78);
      if (typeof this.forceGrip === "number") grip = this.forceGrip;
      this.grip = clamp(grip, 0, 0.97);
      success = this.grip >= GRIP_MIN;
      this.pityActive = pity && success;
      if (this.pityActive) {
        this.showGrip(100, true, true);
        this.setStatus("LUCKY GRIP!");
        this.announce("Lucky grip! The claw will hold tight.");
      } else {
        this.showGrip(Math.round(this.grip * 100), success);
      }
      this.setScared(target, true, 700);
    } else {
      this.grip = 0;
      this.grabOffset = 0;
      this.pityActive = false;
      this.showGrip(0, false);
    }
    if (!success) this.slipStreak += 1;

    this.after(380, () => {
      if (this.state === "closing") this.machine.setClawOpen(0);
    });

    this.after(CLOSE_MS, () => {
      if (this.state !== "closing") return;
      if (success && target && this.dolls.includes(target)) {
        this.held = target;
        target.state = "held";
        target.vx = target.vy = target.vz = 0;
        this.machine.attach(target.model);
        target.model.position.copy(this.machine.heldOffset || heldOffset);
        target.model.position.x = 0;
        target.model.rotation.set(0.1, 0, 0);
        this.particles.spawn(tmpVec.set(target.x, 0.75, target.z), "spark", 12, 1);
        audio.grab();
        this.setStatus(this.pityActive ? "LUCKY GRIP — HOLDING" : `GRIP ${Math.round(this.grip * 100)}% — HOLDING`);
        this.setState("biting");
        this.after(BITE_MS, () => {
          if (this.state !== "biting") return;
          this.setState("lifting");
          this.setStatus("LIFTING…");
          audio.motorStart();
          this.planSlip();
        });
      } else {
        this.emptyClaw = true;
        this.pityActive = false;
        this.setStatus("EMPTY CLAW — ALIGN OVER A DOLL");
        this.announce("The claw missed the dolls. Move over a doll and try again.");
        this.setState("lifting");
        audio.motorStart();
      }
    });
  }

  planSlip() {
    if (!this.held || this.pityActive) return;
    if (typeof this.forceGrip === "number" && this.forceGrip >= 0.9) return;
    const liftSec = Math.max(0.2, (TOP_Y - this.tipY) / LIFT_SPEED);
    const returnSec = Math.max(0.25, (dist(this.x, HOME_X) + dist(this.z, HOME_Z)) / RETURN_SPEED);
    const at = rand(0.15, 0.75) * (liftSec + returnSec);
    const phase = at <= liftSec ? "lifting" : "returning";
    const base = phase === "lifting" ? 0.08 : 0.16;
    const chance = clamp(base + (1 - this.grip) * 0.3 + (this.held.weight - 0.7) * 0.1, 0, 0.85);
    if (Math.random() >= chance) return;
    this.after(at * 1000, () => {
      if (this.held && ["lifting", "returning"].includes(this.state)) this.slip(phase);
    });
  }

  startRelease() {
    this.setState("releasing");
    this.machine.setClawOpen(1);
    audio.release();
    audio.motorStop();
    this.setStatus("RELEASING…");

    if (this.held) {
      const doll = this.held;
      this.held = null;
      this.dropIntoChute(doll);
      this.after(RELEASE_WATCHDOG_MS, () => {
        if (!this.dolls.includes(doll)) return;
        if (this.lastResultWin) return;
        if (!["releasing", "result"].includes(this.state)) return;
        this.returnDollToPit(doll);
        this.finishMiss();
      });
      return;
    }

    this.after(RELEASE_MS, () => {
      if (this.state === "releasing") this.finishMiss();
    });
  }

  dropIntoChute(doll) {
    doll.model.getWorldPosition(tmpVec);
    this.machine.detach(doll.model);
    doll.model.rotation.set(rand(-0.3, 0.3), rand(-Math.PI, Math.PI), rand(-0.3, 0.3));
    this.machine.root.add(doll.model);
    doll.model.position.copy(tmpVec);
    doll.state = "falling";
    doll.x = WORLD.chute.x + rand(-0.08, 0.08);
    doll.z = rand(-0.28, 0.28);
    doll.y = Math.max(0.4, tmpVec.y);
    doll.vx = rand(-0.3, 0.3);
    doll.vy = -0.4;
    doll.vz = 0;
    doll.rot = rand(-0.4, 0.4);
    doll.spin = rand(-3, 3);
  }

  returnDollToPit(doll) {
    const spot = this.freePitSpot();
    doll.state = "resting";
    doll.x = spot.x;
    doll.z = spot.z;
    doll.y = 0;
    doll.vx = doll.vy = doll.vz = 0;
    doll.rot = rand(-Math.PI, Math.PI);
    doll.spin = 0;
    doll.tilt = 0;
    this.place(doll);
    this.setScared(doll, true, 500);
  }

  finishWin() {
    if (this.state === "result" && this.lastResultWin) return;
    this.stopHolding();
    audio.motorStop();
    this.lastResultWin = true;
    this.slipStreak = 0;
    this.pityActive = false;
    this.setState("result");
    this.setStatus("PRIZE COLLECTED!");
    this.showResult(true, this.lastWon);
    audio.win();
    this.machine.kick(0.3);
    this.particles.spawn(new THREE.Vector3(0, 4.6, 1.4), "confetti", 34, 1.4);
    this.particles.spawn(new THREE.Vector3(WORLD.chute.x, 0.9, 0.6), "spark", 12, 1);
    this.announce(
      this.credits > 0
        ? `You win! ${dollName(this.lastWon)} joined your prize shelf.`
        : `You win! ${dollName(this.lastWon)} joined your prize shelf. Insert a coin to keep playing.`
    );
    this.resultTimer = this.after(RESULT_MS, () => this.endResult());
  }

  finishMiss() {
    if (this.lastResultWin) return;
    if (["idle", "ready", "dropping", "closing"].includes(this.state)) return;
    if (this.state === "result") this.hideResult();
    this.stopHolding();
    audio.motorStop();
    this.setState("result");
    this.setStatus("THE CLAW CAME BACK EMPTY", true);
    this.showResult(false, null);
    audio.fail();
    this.machine.kick(0.22);
    this.particles.spawn(new THREE.Vector3(this.x, 0.7, this.z), "dust", 12, 0.8);
    this.announce(
      this.credits > 0 ? "So close! The claw came back empty." : "So close! Insert a coin to try again."
    );
    const delay = this.emptyClaw ? EMPTY_RESULT_MS : RESULT_MS;
    this.resultTimer = this.after(delay, () => this.endResult());
  }

  stopHolding() {
    if (this.held) {
      const doll = this.held;
      this.held = null;
      doll.model.getWorldPosition(tmpVec);
      this.machine.detach(doll.model);
      this.machine.root.add(doll.model);
      doll.model.position.copy(tmpVec);
      doll.state = "falling";
      doll.x = clamp(tmpVec.x, PILE.minX, PILE.maxX);
      doll.z = clamp(tmpVec.z, PILE.minZ, PILE.maxZ);
      doll.y = Math.max(0.6, tmpVec.y);
      doll.vx = 0;
      doll.vy = -0.2;
      doll.vz = 0;
      doll.rot = rand(-Math.PI, Math.PI);
      doll.spin = rand(-2, 2);
      doll.tilt = 0;
      this.setScared(doll, true, 500);
    }
    this.machine.setClawOpen(1);
  }

  endResult() {
    if (this.state !== "result") return;
    this.hideResult();
    this.machine.setClawOpen(1);
    if (this.credits > 0) {
      this.setState("ready");
      this.setStatus("READY — MOVE AND DROP");
      if (this.moveX || this.moveZ) audio.motorStart();
    } else {
      this.setState("idle");
      this.setStatus("INSERT COIN TO PLAY");
      this.announce("Out of credits. Insert a coin to play.");
    }
  }

  hideResult() {
    const wasOpen = !this.result.hidden;
    const active = document.activeElement;
    this.result.hidden = true;
    if (this.resultTimer) {
      clearTimeout(this.resultTimer);
      this.timers.delete(this.resultTimer);
      this.resultTimer = null;
    }
    if (!wasOpen) {
      this.prevFocus = null;
      return;
    }
    const prev = this.prevFocus;
    this.prevFocus = null;
    if (prev?.isConnected && prev.focus && this.result.contains(active)) prev.focus({ preventScroll: true });
  }

  showResult(win, dollId) {
    if (this.result.hidden) {
      const active = document.activeElement;
      this.prevFocus = active instanceof HTMLElement && !this.result.contains(active) ? active : null;
    }
    this.result.hidden = false;
    this.result.classList.toggle("fail", !win);
    this.refs.resultArt.innerHTML = "";
    if (win && dollId) this.refs.resultArt.appendChild(miniDoll(dollId));
    this.refs.resultTitle.textContent = win ? "YOU WIN!" : "SO CLOSE!";
    const name = win && dollId ? dollName(dollId) : "";
    this.refs.resultLine.textContent = win
      ? this.credits > 0
        ? `${name} joined your prize shelf!`
        : `${name} joined your prize shelf! Insert a coin to keep playing.`
      : this.credits > 0
        ? "The claw came back empty. Try again?"
        : "The claw came back empty. Insert a coin to try again.";
    this.refs.btnAgain.focus({ preventScroll: true });
    if (document.activeElement !== this.refs.btnAgain) {
      this.refs.btnCoin.focus({ preventScroll: true });
    }
  }

  /* ---------------- grip + payout ---------------- */

  clearGripReadout() {
    if (this.gripTimer) {
      clearTimeout(this.gripTimer);
      this.timers.delete(this.gripTimer);
      this.gripTimer = null;
    }
    this.gripReadout.classList.remove("show", "lucky");
  }

  showGrip(percent, good, lucky = false) {
    this.clearGripReadout();
    this.gripReadout.textContent = lucky ? "LUCKY GRIP!" : `GRIP ${percent}%`;
    this.gripReadout.classList.toggle("bad", !good);
    this.gripReadout.classList.toggle("lucky", lucky);
    this.gripReadout.classList.add("show");
    this.gripTimer = this.after(1600, () => {
      this.gripTimer = null;
      this.gripReadout.classList.remove("show");
    });
  }

  slipReason(phase, doll) {
    if (this.grabOffset > 0.55) return "OFF-CENTER";
    if (doll.weight >= 1.15) return "TOO HEAVY";
    if (phase === "returning" || this.state === "returning") return "TOO FAST";
    return "LOST GRIP";
  }

  slip(phase) {
    if (!this.held) return;
    const doll = this.held;
    const reason = this.slipReason(phase, doll);
    this.held = null;
    this.machine.setClawOpen(0.15);
    doll.model.getWorldPosition(tmpVec);
    this.machine.detach(doll.model);
    this.machine.root.add(doll.model);
    doll.model.position.copy(tmpVec);
    doll.state = "falling";
    doll.x = clamp(this.x + rand(-0.14, 0.14), MIN_X, MAX_X);
    doll.z = clamp(this.z + rand(-0.1, 0.1), PILE.minZ, PILE.maxZ);
    doll.y = Math.max(0.5, tmpVec.y - 0.2);
    doll.vx = rand(-1.5, 1.5);
    doll.vz = rand(-0.5, 0.5);
    doll.vy = -0.2;
    doll.rot = rand(-0.5, 0.5);
    doll.spin = rand(-4, 4);
    this.clearGripReadout();
    this.particles.spawn(tmpVec.clone().setY(doll.y), "dust", 10, 0.8);
    audio.slip();
    this.slipStreak += 1;
    this.pityActive = false;
    this.emptyClaw = true;
    if (this.state === "returning") {
      this.returnFrom = { x: this.x, z: this.z };
      this.returnT = 0;
    }
    this.setStatus(`IT SLIPPED — ${reason}!`, true);
    this.announce(`The doll slipped out of the claw — ${reason.toLowerCase()}.`);
  }

  removeDoll(doll, won) {
    const index = this.dolls.indexOf(doll);
    if (index === -1) return;
    this.dolls.splice(index, 1);
    this.clearDollTimer(doll);
    if (this.held === doll) this.held = null;
    doll.model.parent?.remove(doll.model);
    disposeDollModel(doll.model);
    this.clearGripReadout();

    if (!won) return;

    this.lastWon = doll.id;
    this.prizes.push(doll.id);
    storage.savePrizes(this.prizes);
    this.renderShelf();
    this.machine.popFlap();
    audio.chute();
    this.particles.spawn(new THREE.Vector3(WORLD.chute.x, 0.45, 1.1), "spark", 14, 1);
    this.slipStreak = 0;
    this.pityActive = false;
    this.pendingRefills = Math.min(PIT_COUNT, this.pendingRefills + 1);
    if (!this.refillDue) this.refillDue = performance.now() + 1500;

    if (this.state === "result") {
      if (this.lastResultWin) return;
      this.hideResult();
      this.finishWin();
    } else if (ON_CLAW.has(this.state)) {
      this.finishWin();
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
    this.round += 1;
    this.clearTimers();
    audio.motorStop();
    audio.reset();
    this.stopHolding();
    this.hideResult();
    this.moveX = 0;
    this.moveZ = 0;
    this.credits = 0;
    this.attempts = 0;
    this.prizes = [];
    this.grip = 0;
    this.grabOffset = 0;
    this.slipStreak = 0;
    this.pityActive = false;
    this.emptyClaw = false;
    this.lastWon = null;
    this.lastResultWin = false;
    this.returnT = 0;
    this.returnFrom = null;
    this.pendingRefills = 0;
    this.prevFocus = null;
    this.x = HOME_X;
    this.z = HOME_Z;
    this.tipY = TOP_Y;
    this.sway = 0;
    this.clearGripReadout();
    this.particles.clear();
    storage.clearStats();
    this.buildPit();
    this.renderShelf();
    this.machine.setClawX(this.x);
    this.machine.setClawZ?.(this.z);
    this.machine.setTip(this.tipY);
    this.machine.setClawOpen(1);
    this.machine.setAim?.(false, false);
    this.setState("idle");
    this.setStatus("INSERT COIN TO PLAY");
    this.machine.kick(0.2);
    this.announce("Game reset. Insert a coin to play.");
  }

  /* ---------------- per-frame ---------------- */

  holdDoll(dt) {
    if (!this.held) return;
    const offset = this.machine.heldOffset || heldOffset;
    this.sway += dt;
    const sway = Math.sin(this.sway * 6.2) * 0.07;
    const doll = this.held;
    doll.model.position.x = lerp(doll.model.position.x, offset.x + Math.sin(this.sway * 4.6) * 0.045, 0.22);
    doll.model.position.y = lerp(doll.model.position.y, offset.y, 0.3);
    doll.model.position.z = lerp(doll.model.position.z, offset.z, 0.3);
    doll.model.rotation.z = sway;
    doll.model.rotation.y = sway * 0.7;
  }

  separable(doll) {
    return doll !== this.held && (doll.state === "resting" || (doll.state === "falling" && doll.y <= 0.9));
  }

  separateDolls() {
    const min = DOLL_R * 1.75;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.dolls.length; i++) {
        const a = this.dolls[i];
        if (!this.separable(a)) continue;
        for (let j = i + 1; j < this.dolls.length; j++) {
          const b = this.dolls[j];
          if (!this.separable(b)) continue;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.0001 && d < min) {
            const push = (min - d) / 2;
            a.x -= (dx / d) * push;
            a.z -= (dz / d) * push;
            b.x += (dx / d) * push;
            b.z += (dz / d) * push;
          }
        }
      }
      for (const doll of this.dolls) {
        if (doll.state !== "resting") continue;
        doll.x = clamp(doll.x, PILE.minX, PILE.maxX);
        doll.z = clamp(doll.z, PILE.minZ, PILE.maxZ);
      }
    }
  }

  updateDolls(dt) {
    for (let i = this.dolls.length - 1; i >= 0; i--) {
      const doll = this.dolls[i];
      if (doll.state !== "falling") continue;
      if (doll === this.held) continue;
      doll.vy -= 9.2 * dt;
      doll.x += doll.vx * dt;
      doll.y += doll.vy * dt;
      doll.z += doll.vz * dt;
      doll.rot += doll.spin * dt;

      const inChute = doll.x < WORLD.chute.x + WORLD.chute.halfW - 0.12 && Math.abs(doll.z) < WORLD.chute.halfD;
      const floorY = inChute ? -0.32 : 0;

      if (doll.y <= floorY && doll.vy < 0) {
        doll.y = floorY;
        if (inChute) {
          this.removeDoll(doll, true);
          continue;
        }
        if (doll.vy < -2.4) {
          doll.vy *= -0.34;
          doll.vx *= 0.7;
          doll.vz *= 0.7;
          this.particles.spawn(new THREE.Vector3(doll.x, 0.06, doll.z), "dust", 4, 0.5);
        } else {
          doll.vy = 0;
          doll.vx = 0;
          doll.vz = 0;
          doll.spin = 0;
          doll.tilt = 0;
          doll.state = "resting";
          doll.y = 0;
          doll.rot = rand(-Math.PI, Math.PI);
          this.setScared(doll, true, 500);
          doll.x = clamp(doll.x, PILE.minX, PILE.maxX);
          doll.z = clamp(doll.z, PILE.minZ, PILE.maxZ);
        }
      }

      if (!inChute) {
        doll.x = clamp(doll.x, MIN_X, PILE.maxX + 0.2);
        doll.z = clamp(doll.z, MIN_Z, MAX_Z);
      }
      if (doll.x < WORLD.chute.x - 0.4) doll.x = WORLD.chute.x - 0.4;
    }
    this.separateDolls();
    for (const doll of this.dolls) {
      if (doll.state === "resting") {
        doll.x = clamp(doll.x, PILE.minX, PILE.maxX);
        doll.z = clamp(doll.z, PILE.minZ, PILE.maxZ);
      }
      if (doll.state !== "held") this.place(doll);
    }
  }

  updateNear() {
    for (const doll of this.dolls) {
      if (doll.state !== "resting") continue;
      const near = dist(doll.x, this.x) < 0.85 && dist(doll.z, this.z) < 0.8;
      if (near !== doll.scared) this.setScared(doll, near, 400);
    }
  }

  catchableUnderClaw() {
    const reach = WORLD.grab?.reach ?? REACH;
    const zReach = WORLD.grab?.zReach ?? Z_REACH;
    return this.dolls.some(
      (doll) =>
        doll.state === "resting" &&
        Math.hypot(dist(doll.x, this.x) / reach, dist(doll.z, this.z) / zReach) <= 1
    );
  }

  updateAim() {
    const live = this.state === "ready" && this.credits > 0;
    if (!live) {
      this.machine.setAim?.(false, false);
      return;
    }
    this.machine.setAim?.(true, this.catchableUnderClaw());
  }

  update(dt) {
    if (this.paused) return;

    if (this.refillDue && performance.now() >= this.refillDue) {
      this.refillDue = 0;
      const space = PIT_COUNT - this.dolls.length;
      if (space > 0) {
        const count = Math.min(space, this.pendingRefills);
        for (let i = 0; i < count; i++) this.spawnDoll();
        this.pendingRefills -= count;
      } else {
        this.pendingRefills = 0;
      }
      if (this.pendingRefills > 0) this.refillDue = performance.now() + 250;
    }

    if (this.state === "ready") {
      if (this.moveX || this.moveZ) {
        if (this.moveX) this.x = clamp(this.x + this.moveX * MOVE_SPEED * dt, MIN_X, MAX_X);
        if (this.moveZ) this.z = clamp(this.z + this.moveZ * MOVE_SPEED * dt, MIN_Z, MAX_Z);
        this.machine.setClawX(this.x);
        this.machine.setClawZ?.(this.z);
        audio.motorStart();
      }
    } else if (this.state === "dropping") {
      this.tipY -= DROP_SPEED * dt;
      if (this.tipY <= BOTTOM_Y) {
        this.tipY = BOTTOM_Y;
        this.machine.setTip(this.tipY);
        this.beginClose();
      }
    }

    if (this.state === "biting") {
      this.holdDoll(dt);
    } else if (this.state === "lifting") {
      this.tipY = Math.min(TOP_Y, this.tipY + (this.emptyClaw ? EMPTY_LIFT_SPEED : LIFT_SPEED) * dt);
      this.machine.setTip(this.tipY);
      this.holdDoll(dt);
      if (this.tipY >= TOP_Y) {
        this.setState("returning");
        if (this.emptyClaw) {
          this.returnT = 0;
          this.returnFrom = { x: this.x, z: this.z };
        }
        audio.motorStart();
        this.setStatus("RETURNING…");
      }
    } else if (this.state === "returning") {
      if (this.emptyClaw && this.returnFrom) {
        this.returnT = Math.min(1, this.returnT + dt / EMPTY_RETURN_SEC);
        this.x = lerp(this.returnFrom.x, HOME_X, this.returnT);
        this.z = lerp(this.returnFrom.z, HOME_Z, this.returnT);
        this.machine.setClawX(this.x);
        this.machine.setClawZ?.(this.z);
        this.holdDoll(dt);
        if (this.returnT >= 1) {
          this.x = HOME_X;
          this.z = HOME_Z;
          this.startRelease();
        }
      } else {
        const step = RETURN_SPEED * dt;
        this.x = Math.max(HOME_X, this.x - step);
        this.z = approach(this.z, HOME_Z, step);
        this.machine.setClawX(this.x);
        this.machine.setClawZ?.(this.z);
        this.holdDoll(dt);
        if (this.x <= HOME_X + 0.02 && Math.abs(this.z - HOME_Z) < 0.02) {
          this.x = HOME_X;
          this.z = HOME_Z;
          this.machine.setClawX(this.x);
          this.machine.setClawZ?.(this.z);
          this.startRelease();
        }
      }
    } else if (this.state === "result") {
      this.x = lerp(this.x, HOME_X, 0.1);
      this.z = lerp(this.z, HOME_Z, 0.1);
      this.machine.setClawX(this.x);
      this.machine.setClawZ?.(this.z);
    }

    this.machine.setTip(this.tipY);
    this.updateDolls(dt);
    if (this.state === "ready") this.updateNear();
    this.updateAim();
  }
}
