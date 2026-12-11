import * as THREE from "three";
import { clamp, dist, lerp, pick, rand } from "./util.js";
import { createDollModel, disposeDollModel, DOLL_IDS, dollName, dollType, miniDoll } from "./dolls.js";
import { storage } from "./storage.js";
import { audio } from "./audio.js";
import { WORLD } from "./scene.js";

const MIN_X = -2.58;
const MAX_X = 2.62;
const HOME_X = WORLD.homeX;
const TOP_Y = 5.35;
const BOTTOM_Y = 1.12;
const REACH = 0.62;
const Z_REACH = 0.82;
const MOVE_SPEED = 2.1;
const DROP_SPEED = 3.6;
const LIFT_SPEED = 1.9;
const RETURN_SPEED = 2.7;
const CLOSE_MS = 560;
const RELEASE_MS = 520;
const RESULT_MS = 3400;
const PIT_COUNT = 8;
const SHELF_SLOTS = 12;
const MAX_CREDITS = 9;
const DOLL_R = 0.3;

const ACTIVE = new Set(["dropping", "closing", "lifting", "returning", "releasing"]);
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
    this.moveDirs = [];
    this.dolls = [];
    this.held = null;
    this.grip = 0;
    this.lastWon = null;
    this.x = HOME_X;
    this.tipY = TOP_Y;
    this.sway = 0;
    this.timers = new Set();
    this.resultTimer = null;
    this.lastStatus = "";

    this.buildPit();
    this.renderShelf();
    this.syncMute();
    this.refresh();
    this.machine.setClawX(this.x);
    this.machine.setTip(this.tipY);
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
    };
    doll.weight = dollType(id).weight;
    this.machine.root.add(model);
    this.dolls.push(doll);
    this.place(doll);
    return doll;
  }

  buildPit() {
    for (const doll of this.dolls) {
      doll.model.parent?.remove(doll.model);
      disposeDollModel(doll.model);
    }
    this.dolls = [];
    this.held = null;
    const pool = [...DOLL_IDS].sort(() => Math.random() - 0.5);
    for (let i = 0; i < PIT_COUNT; i++) {
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 30; tries++) {
        x = rand(PILE.minX, PILE.maxX);
        z = rand(PILE.minZ, PILE.maxZ);
        if (!this.dolls.some((d) => dist(d.x, x) < DOLL_R * 1.9 && dist(d.z, z) < DOLL_R * 1.9)) break;
      }
      this.createDollRecord(pool[i % pool.length], x, z);
    }
  }

  spawnDoll() {
    const doll = this.createDollRecord(pick(DOLL_IDS), rand(0.4, 2.3), rand(-0.9, 0.9), true);
    doll.vy = rand(-1.6, 0);
    this.setScared(doll, true, 1000);
  }

  setScared(doll, scared, ms = 600) {
    doll.scared = scared;
    if (doll.scaredTimer) clearTimeout(doll.scaredTimer);
    if (scared) doll.scaredTimer = setTimeout(() => (doll.scared = false), ms);
  }

  place(doll) {
    doll.model.position.set(doll.x, doll.y, doll.z);
    doll.model.rotation.set(0, doll.rot, doll.tilt);
    const wobble = doll.scared ? Math.sin(performance.now() / 55) * 0.09 : 0;
    doll.model.rotation.z = doll.tilt + wobble;
    const jump = doll.scared ? Math.abs(Math.sin(performance.now() / 90)) * 0.035 : 0;
    doll.model.position.y += jump;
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
    this.particles.spawn(new THREE.Vector3(this.x, 1.1, 2.1), "coin", 12, 0.7);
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

  pointAt(clientX, clientY) {
    if (this.state !== "ready" || this.credits <= 0) return;
    const worldX = this.machine.aimAt(clientX, clientY);
    if (worldX == null) return;
    this.x = clamp(worldX, MIN_X, MAX_X);
    this.machine.setClawX(this.x);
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
    this.particles.spawn(new THREE.Vector3(this.x, this.tipY, 0.1), "dust", 10, 0.7);
    this.machine.kick(0.09);

    const candidates = this.dolls
      .filter((d) => d.state === "resting" && dist(d.x, this.x) <= REACH && dist(d.z, 0) <= Z_REACH)
      .sort((a, b) => dist(a.x, this.x) + dist(a.z, 0) - dist(b.x, this.x) - dist(b.z, 0));
    const target = candidates[0] || null;

    if (target) {
      const offset = Math.hypot(dist(target.x, this.x) / REACH, dist(target.z, 0) / Z_REACH);
      const alignment = clamp(1 - offset * 0.85, 0, 1);
      this.grip = clamp(alignment * rand(0.5, 1.05) * (1.4 - target.weight * 0.35), 0, 0.97);
      if (typeof this.forceGrip === "number") this.grip = this.forceGrip;
      this.showGrip(Math.round(this.grip * 100), this.grip >= 0.44);
      this.setScared(target, true, 700);
    } else {
      this.grip = 0;
      this.showGrip(0, false);
    }

    const success = target && this.grip >= 0.44;

    this.after(380, () => this.machine.setClawOpen(0));

    this.after(CLOSE_MS, () => {
      if (success && this.dolls.includes(target)) {
        this.held = target;
        target.state = "held";
        target.vx = target.vy = target.vz = 0;
        this.machine.attach(target.model);
        target.model.position.copy(heldOffset);
        target.model.rotation.set(0.1, 0, 0);
        this.particles.spawn(tmpVec.set(target.x, 0.75, target.z), "spark", 12, 1);
        audio.grab();
        this.setStatus(`GRIP ${Math.round(this.grip * 100)}% — LIFTING`);
      } else {
        this.setStatus("EMPTY CLAW…");
      }
      this.setState("lifting");
      audio.motorStart();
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
      return;
    }

    this.after(RELEASE_MS, () => {
      if (this.state === "releasing") this.finishMiss();
    });
  }

  dropIntoChute(doll) {
    this.machine.detach(doll.model);
    doll.model.getWorldPosition(tmpVec);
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

  finishWin() {
    if (this.state === "result") return;
    this.stopHolding();
    audio.motorStop();
    this.setState("result");
    this.setStatus("PRIZE COLLECTED!");
    this.showResult(true, this.lastWon);
    audio.win();
    this.machine.kick(0.3);
    this.particles.spawn(new THREE.Vector3(0, 4.6, 1.4), "confetti", 34, 1.4);
    this.particles.spawn(new THREE.Vector3(WORLD.chute.x, 0.9, 0.6), "spark", 12, 1);
    this.announce(`You win! ${dollName(this.lastWon)} joined your prize shelf.`);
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
    this.machine.kick(0.22);
    this.particles.spawn(new THREE.Vector3(this.x, 0.7, 0.15), "dust", 12, 0.8);
    this.announce("So close! The claw came back empty.");
    this.resultTimer = this.after(RESULT_MS, () => this.endResult());
  }

  stopHolding() {
    if (this.held) this.machine.detach(this.held.model);
    this.machine.setClawOpen(1);
    this.held = null;
  }

  endResult() {
    if (this.state !== "result") return;
    this.hideResult();
    this.machine.setClawOpen(1);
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
    if (win && dollId) this.refs.resultArt.appendChild(miniDoll(dollId));
    this.refs.resultTitle.textContent = win ? "YOU WIN!" : "SO CLOSE!";
    this.refs.resultLine.textContent = win
      ? `${dollName(dollId)} joined your prize shelf!`
      : "The claw came back empty. Try again?";
  }

  /* ---------------- grip + payout ---------------- */

  showGrip(percent, good) {
    this.gripReadout.textContent = `GRIP ${percent}%`;
    this.gripReadout.classList.toggle("bad", !good);
    this.gripReadout.classList.add("show");
    this.after(1600, () => this.gripReadout.classList.remove("show"));
  }

  slip() {
    if (!this.held) return;
    const doll = this.held;
    this.held = null;
    this.machine.setClawOpen(0.15);
    this.machine.detach(doll.model);
    doll.model.getWorldPosition(tmpVec);
    this.machine.root.add(doll.model);
    doll.model.position.copy(tmpVec);
    doll.state = "falling";
    doll.x = clamp(this.x + rand(-0.12, 0.12), MIN_X, MAX_X);
    doll.z = clamp(tmpVec.z + rand(-0.1, 0.1), -1.15, 1.15);
    doll.y = Math.max(0.5, tmpVec.y - 0.2);
    doll.vx = rand(-1.4, 1.4);
    doll.vz = rand(-0.5, 0.5);
    doll.vy = -0.2;
    doll.rot = rand(-0.5, 0.5);
    doll.spin = rand(-4, 4);
    this.gripReadout.classList.remove("show");
    this.particles.spawn(tmpVec.clone().setY(doll.y), "dust", 10, 0.8);
    audio.slip();
    this.setStatus("IT SLIPPED!", true);
    this.announce("The doll slipped out of the claw!");
  }

  removeDoll(doll, won) {
    const index = this.dolls.indexOf(doll);
    if (index === -1) return;
    this.dolls.splice(index, 1);
    if (doll.scaredTimer) clearTimeout(doll.scaredTimer);
    doll.model.parent?.remove(doll.model);
    disposeDollModel(doll.model);

    if (won) {
      this.lastWon = doll.id;
      this.prizes.push(doll.id);
      storage.savePrizes(this.prizes);
      this.renderShelf();
      this.machine.popFlap();
      audio.chute();
      this.particles.spawn(new THREE.Vector3(WORLD.chute.x, 0.45, 1.1), "spark", 14, 1);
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
    this.machine.setClawX(this.x);
    this.machine.setTip(this.tipY);
    this.setState("idle");
    this.setStatus("INSERT COIN TO PLAY");
    this.machine.kick(0.2);
    this.announce("Game reset. Insert a coin to play.");
  }

  /* ---------------- per-frame ---------------- */

  holdDoll(dt) {
    if (!this.held) return;
    this.sway += dt;
    const sway = Math.sin(this.sway * 6.2) * 0.07;
    const doll = this.held;
    doll.model.position.x = lerp(doll.model.position.x, heldOffset.x + Math.sin(this.sway * 4.6) * 0.045, 0.22);
    doll.model.position.y = lerp(doll.model.position.y, heldOffset.y, 0.3);
    doll.model.rotation.z = sway;
    doll.model.rotation.y = sway * 0.7;
  }

  rollSlip(dt) {
    if (!this.held) return;
    const rate = 0.04 + (1 - this.grip) * 0.34 + this.held.weight * 0.02;
    if (Math.random() < dt * rate) this.slip();
  }

  separateDolls() {
    for (let i = 0; i < this.dolls.length; i++) {
      const a = this.dolls[i];
      if (a.state === "held") continue;
      for (let j = i + 1; j < this.dolls.length; j++) {
        const b = this.dolls[j];
        if (b.state === "held") continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const min = DOLL_R * 1.75;
        if (d > 0.0001 && d < min) {
          const push = (min - d) / 2;
          a.x -= (dx / d) * push;
          a.z -= (dz / d) * push;
          b.x += (dx / d) * push;
          b.z += (dz / d) * push;
        }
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
        }
      }

      if (!inChute) {
        doll.x = clamp(doll.x, MIN_X, PILE.maxX + 0.2);
        doll.z = clamp(doll.z, PILE.minZ - 0.1, PILE.maxZ + 0.1);
      }
      if (doll.x < WORLD.chute.x - 0.4) doll.x = WORLD.chute.x - 0.4;
    }
    this.separateDolls();
    for (const doll of this.dolls) {
      if (doll.state !== "held") this.place(doll);
    }
  }

  updateNear() {
    for (const doll of this.dolls) {
      if (doll.state !== "resting") continue;
      const near = dist(doll.x, this.x) < 0.85 && Math.abs(doll.z) < 0.8;
      if (near !== doll.scared) this.setScared(doll, near, 400);
    }
  }

  update(dt) {
    if (this.state === "ready") {
      const dir = this.moveDirs[this.moveDirs.length - 1] || 0;
      if (dir !== 0) {
        this.x = clamp(this.x + dir * MOVE_SPEED * dt, MIN_X, MAX_X);
        this.machine.setClawX(this.x);
      }
    } else if (this.state === "dropping") {
      this.tipY -= DROP_SPEED * dt;
      if (this.tipY <= BOTTOM_Y) {
        this.tipY = BOTTOM_Y;
        this.machine.setTip(this.tipY);
        this.beginClose();
      }
    }

    if (this.state === "lifting") {
      this.tipY = Math.min(TOP_Y, this.tipY + LIFT_SPEED * dt);
      this.machine.setTip(this.tipY);
      this.holdDoll(dt);
      this.rollSlip(dt);
      if (this.tipY >= TOP_Y) {
        this.setState("returning");
        audio.motorStart();
        this.setStatus("RETURNING…");
      }
    } else if (this.state === "returning") {
      this.x = Math.max(HOME_X, this.x - RETURN_SPEED * dt);
      this.machine.setClawX(this.x);
      this.holdDoll(dt);
      this.rollSlip(dt);
      if (this.x <= HOME_X + 0.02) {
        this.x = HOME_X;
        this.machine.setClawX(this.x);
        this.startRelease();
      }
    } else if (this.state === "result") {
      this.x = lerp(this.x, HOME_X, 0.1);
      this.tipY = lerp(this.tipY, TOP_Y, 0.12);
      this.machine.setClawX(this.x);
      this.machine.setTip(this.tipY);
    }

    this.machine.setTip(this.tipY);
    if (this.held) this.holdDoll(dt);
    this.updateDolls(dt);
    if (this.state === "ready") this.updateNear();
  }
}
