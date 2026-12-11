import * as THREE from "three";
import { rand } from "./util.js";

const MAX = 100;

const PALETTES = {
  confetti: ["#ff6b9d", "#ffd166", "#8fd0ff", "#a8e6c4", "#ffb4c8", "#ffffff"],
  spark: ["#ffe9a8", "#ffd166", "#fff6dc", "#ffb4c8"],
  dust: ["#eac3cf", "#c79aac", "#8f6f83"],
  coin: ["#ffd166", "#fff0b3", "#f2a93b"],
};

function softTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,.8)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.glow = softTexture();
    this.confettiGeo = new THREE.PlaneGeometry(1, 0.55);
    this.materials = new Map();
    this.coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  }

  material(kind, color) {
    const key = `${kind}:${color}`;
    const cached = this.materials.get(key);
    if (cached) return cached;
    const material =
      kind === "confetti"
        ? new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
        : new THREE.SpriteMaterial({
            map: this.glow,
            color,
            transparent: true,
            depthWrite: false,
            opacity: kind === "dust" ? 0.7 : 1,
            blending: kind === "dust" ? THREE.NormalBlending : THREE.AdditiveBlending,
          });
    this.materials.set(key, material);
    return material;
  }

  create(kind, color) {
    if (kind === "confetti") return new THREE.Mesh(this.confettiGeo, this.material(kind, color));
    return new THREE.Sprite(this.material(kind, color));
  }

  spawn(position, kind = "spark", count = 10, spread = 1) {
    if (this.coarse) count = Math.ceil(count * 0.55);
    const colors = PALETTES[kind] || PALETTES.spark;
    for (let i = 0; i < count && this.items.length < MAX; i++) {
      const color = colors[(Math.random() * colors.length) | 0];
      const mesh = this.create(kind, color);
      const angle = kind === "confetti" ? rand(-Math.PI, Math.PI) : rand(-Math.PI, Math.PI * 0.3);
      const speed = rand(0.6, 3.2) * spread;
      mesh.position.copy(position);
      mesh.position.x += rand(-0.12, 0.12);
      mesh.position.z += rand(-0.12, 0.12);
      const size = kind === "dust" ? rand(0.16, 0.34) : rand(0.1, 0.22);
      mesh.scale.setScalar(size);
      this.scene.add(mesh);
      this.items.push({
        mesh,
        kind,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + (kind === "confetti" ? 2.2 : 0.7),
        vz: rand(-1.4, 1.4),
        life: 1,
        decay: rand(0.5, 1.05),
        gravity: kind === "confetti" ? 3.4 : kind === "dust" ? 0.15 : 2.6,
        drag: kind === "dust" ? 0.9 : 0.985,
        spin: rand(-6, 6),
        size,
      });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.items.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vz *= Math.pow(p.drag, dt * 60);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.z += p.spin * dt;
      p.mesh.rotation.x += p.spin * dt * 0.6;
      if (p.kind === "confetti") {
        p.mesh.scale.setScalar(p.size * (0.55 + p.life * 0.45));
      } else {
        p.mesh.scale.setScalar(p.size * (0.6 + p.life * 0.8));
      }
      if (p.mesh.position.y < 0.03) {
        p.mesh.position.y = 0.03;
        p.vy = Math.abs(p.vy) * 0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
    }
  }

  clear() {
    for (const p of this.items) this.scene.remove(p.mesh);
    this.items.length = 0;
  }
}
