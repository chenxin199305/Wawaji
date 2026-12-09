import { clamp, rand } from "./util.js";

const MAX = 180;

const PALETTES = {
  confetti: ["#ff6b9d", "#ffd166", "#8fd0ff", "#a8e6c4", "#ffb4c8", "#ffffff"],
  spark: ["#ffe9a8", "#ffd166", "#fff6dc", "#ffb4c8"],
  dust: ["#eac3cf", "#c79aac", "#8f6f83"],
  coin: ["#ffd166", "#fff0b3", "#f2a93b"],
};

export class Particles {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.items = [];
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  spawn(xPct, yPct, kind = "spark", count = 10, spread = 1) {
    const colors = PALETTES[kind] || PALETTES.spark;
    for (let i = 0; i < count && this.items.length < MAX; i++) {
      const angle = kind === "confetti" ? rand(-Math.PI, Math.PI) : rand(-Math.PI * 0.9, -Math.PI * 0.1);
      const speed = rand(40, 190) * spread;
      this.items.push({
        x: (xPct / 100) * this.w,
        y: (yPct / 100) * this.h,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === "confetti" ? 60 : 20),
        size: kind === "dust" ? rand(2, 5) : rand(2.5, 7),
        color: colors[(Math.random() * colors.length) | 0],
        life: 1,
        decay: rand(0.5, 1.1),
        gravity: kind === "confetti" ? 240 : kind === "dust" ? 10 : 170,
        drag: kind === "dust" ? 0.9 : 0.985,
        spin: rand(-7, 7),
        rot: rand(0, Math.PI * 2),
        kind,
      });
    }
  }

  burstAt(node, kind = "spark", count = 10) {
    const host = this.canvas.getBoundingClientRect();
    const rect = node.getBoundingClientRect();
    const x = ((rect.left + rect.width / 2 - host.left) / host.width) * 100;
    const y = ((rect.top + rect.height / 2 - host.top) / host.height) * 100;
    this.spawn(x, y, kind, count);
  }

  update(dt) {
    if (this.items.length === 0) {
      if (this.dirty) {
        this.ctx.clearRect(0, 0, this.w, this.h);
        this.dirty = false;
      }
      return;
    }
    this.dirty = true;
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      c.globalAlpha = clamp(p.life, 0, 1);
      c.fillStyle = p.color;
      if (p.kind === "spark" || p.kind === "coin") {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.beginPath();
        for (let s = 0; s < 4; s++) {
          c.rotate(Math.PI / 2);
          c.moveTo(0, -p.size);
          c.quadraticCurveTo(p.size * 0.22, 0, 0, p.size * 0.26);
        }
        c.fill();
        c.restore();
      } else if (p.kind === "confetti") {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        c.restore();
      } else {
        c.beginPath();
        c.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  clear() {
    this.items.length = 0;
    this.ctx.clearRect(0, 0, this.w, this.h);
  }
}
