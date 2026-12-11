import * as THREE from "three";
import { rand } from "./util.js";

/* Dolls are small plush blobs built from primitives. The same palette drives
   the 3D models and the flat prize-shelf thumbnails. */

const PALETTES = {
  bear: { fur: "#c98f63", fur2: "#ecc5a0", accent: "#ffb4c8", ink: "#241127" },
  bunny: { fur: "#f6e9da", fur2: "#ffd7e1", accent: "#ff9ab8", ink: "#241127" },
  cat: { fur: "#ef9f56", fur2: "#ffd9ae", accent: "#ffb4c8", ink: "#241127" },
  frog: { fur: "#8fd39b", fur2: "#cdf0cc", accent: "#ffb4c8", ink: "#241127" },
  panda: { fur: "#f7f0e6", fur2: "#35303c", accent: "#ffb4c8", ink: "#241127" },
  penguin: { fur: "#38445e", fur2: "#fdf6e8", accent: "#ffb04d", ink: "#241127" },
  duck: { fur: "#f8d15c", fur2: "#ffeaa4", accent: "#ff8f3d", ink: "#241127" },
  axolotl: { fur: "#ff96a8", fur2: "#ffc4cd", accent: "#ff6b9d", ink: "#241127" },
  dino: { fur: "#95dec2", fur2: "#d6f6e5", accent: "#4fae8e", ink: "#241127" },
  sheep: { fur: "#f4ebdd", fur2: "#e6d3bd", accent: "#ffb4c8", ink: "#241127" },
};

const TYPES = [
  { id: "bear", name: "Honey Bear", weight: 1.2 },
  { id: "bunny", name: "Mochi Bunny", weight: 0.85 },
  { id: "cat", name: "Marmalade Cat", weight: 0.95 },
  { id: "frog", name: "Pond Frog", weight: 0.7 },
  { id: "panda", name: "Bamboo Panda", weight: 1.35 },
  { id: "penguin", name: "Tux Penguin", weight: 1.1 },
  { id: "duck", name: "Puddle Duck", weight: 0.8 },
  { id: "axolotl", name: "Axo Pal", weight: 0.75 },
  { id: "dino", name: "Sprout Dino", weight: 1.25 },
  { id: "sheep", name: "Cloud Sheep", weight: 0.9 },
];

const byId = new Map(TYPES.map((t) => [t.id, t]));
export const DOLL_IDS = TYPES.map((t) => t.id);
export const dollType = (id) => byId.get(id) || byId.get("bear");
export const dollName = (id) => byId.get(id)?.name || "Plush Pal";

/* ---------------- shared geometry + material ---------------- */

let plushTex = null;
function plushTexture() {
  if (plushTex) return plushTex;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2600; i++) {
    const shade = 100 + Math.random() * 90;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},.85)`;
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillRect(x, y, Math.random() < 0.78 ? 1 : 2, 1);
  }
  plushTex = new THREE.CanvasTexture(canvas);
  plushTex.wrapS = plushTex.wrapT = THREE.RepeatWrapping;
  plushTex.repeat.set(3, 3);
  return plushTex;
}

const G = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLo: new THREE.SphereGeometry(1, 12, 9),
  capsule: new THREE.CapsuleGeometry(1, 1.4, 6, 12),
  cone: new THREE.ConeGeometry(1, 1, 12),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 12),
  torusArc: new THREE.TorusGeometry(1, 0.22, 6, 12, Math.PI),
  catTail: new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.25, 0.15, -0.22),
      new THREE.Vector3(0.55, 0.3, -0.32),
      new THREE.Vector3(0.5, 0.68, -0.25),
      new THREE.Vector3(0.3, 0.78, -0.15),
    ]),
    16,
    0.055,
    6,
    false
  ),
};

const materialCache = new Map();
function plush(color) {
  if (materialCache.has(color)) return materialCache.get(color);
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.96,
    metalness: 0,
    bumpMap: plushTexture(),
    bumpScale: 0.016,
  });
  materialCache.set(color, m);
  return m;
}
const inkMat = new THREE.MeshStandardMaterial({ color: 0x241127, roughness: 0.35 });
const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff6e9, roughness: 0.5 });
const shineMat = new THREE.MeshBasicMaterial({ color: 0xfff6e9 });

function blob(parent, mat, r, sx, sy, sz, x, y, z) {
  const mesh = new THREE.Mesh(G.sphere, mat);
  mesh.scale.set(r * sx, r * sy, r * sz);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function foot(parent, mat, x) {
  const mesh = new THREE.Mesh(G.sphereLo, mat);
  mesh.scale.set(0.11, 0.075, 0.13);
  mesh.position.set(x, 0.075, 0.17);
  parent.add(mesh);
}

function arm(parent, mat, x) {
  const mesh = new THREE.Mesh(G.sphereLo, mat);
  mesh.scale.set(0.085, 0.12, 0.1);
  mesh.position.set(x, 0.42, 0.05);
  mesh.rotation.z = x < 0 ? 0.5 : -0.5;
  parent.add(mesh);
}

function face(parent, p, { y = 0.58, spread = 0.14, z = 0.305, smile = true } = {}) {
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(G.sphereLo, inkMat);
    eye.scale.setScalar(0.042);
    eye.position.set(side * spread, y, z);
    parent.add(eye);
    const dot = new THREE.Mesh(G.sphereLo, shineMat);
    dot.scale.setScalar(0.013);
    dot.position.set(side * spread - 0.012, y + 0.014, z + 0.032);
    parent.add(dot);
    blob(parent, plush(p.accent), 1, 0.072, 0.038, 0.03, side * 0.225, y - 0.09, z - 0.015);
  }
  if (smile) {
    const mouth = new THREE.Mesh(G.torusArc, inkMat);
    mouth.scale.setScalar(0.038);
    mouth.position.set(0, y - 0.055, z + 0.012);
    mouth.rotation.z = Math.PI;
    parent.add(mouth);
  }
}

const shadowGeo = new THREE.PlaneGeometry(0.95, 0.8);
let shadowMat = null;

function shadowSprite() {
  if (!shadowMat) {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(20,6,28,.5)");
    grad.addColorStop(1, "rgba(20,6,28,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    shadowMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    });
  }
  const mesh = new THREE.Mesh(shadowGeo, shadowMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.012;
  mesh.userData.dollShadow = true;
  return mesh;
}

/* ---------------- per-type decoration ---------------- */

function earsBear(group, p) {
  for (const side of [-1, 1]) {
    blob(group, plush(p.fur), 0.13, 1, 1, 0.7, side * 0.25, 0.76, -0.02);
    blob(group, plush(p.fur2), 0.07, 1, 1, 0.7, side * 0.25, 0.76, 0.045);
  }
  blob(group, plush(p.fur2), 0.14, 1, 0.78, 0.6, 0, 0.5, 0.28);
  blob(group, inkMat, 0.035, 1, 0.8, 1, 0, 0.55, 0.36);
}

function earsBunny(group, p) {
  for (const side of [-1, 1]) {
    const ear = blob(group, plush(p.fur), 0.13, 0.62, 2.45, 0.4, side * 0.18, 1.06, -0.02);
    ear.rotation.z = side * 0.18;
    const inner = blob(group, plush(p.fur2), 0.08, 0.55, 2.3, 0.35, side * 0.18, 1.08, 0.035);
    inner.rotation.z = side * 0.18;
  }
  blob(group, plush(p.accent), 0.3, 1, 0.5, 0.4, 0, 0.16, 0.24);
}

function earsCat(group, p) {
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(G.cone, plush(p.fur));
    ear.scale.set(0.14, 0.26, 0.12);
    ear.position.set(side * 0.2, 0.86, -0.02);
    ear.rotation.z = -side * 0.3;
    group.add(ear);
    const inner = new THREE.Mesh(G.cone, plush(p.fur2));
    inner.scale.set(0.075, 0.16, 0.07);
    inner.position.set(side * 0.19, 0.85, 0.035);
    inner.rotation.z = -side * 0.3;
    group.add(inner);
  }
  group.add(new THREE.Mesh(G.catTail, plush(p.fur)));
}

function eyesFrog(group, p) {
  for (const side of [-1, 1]) {
    blob(group, plush(p.fur), 0.15, 1, 1, 1, side * 0.19, 0.79, 0.1);
    blob(group, whiteMat, 0.085, 1, 1, 1, side * 0.19, 0.8, 0.22);
    blob(group, inkMat, 0.042, 1, 1, 1, side * 0.19, 0.8, 0.28);
  }
  const mouth = new THREE.Mesh(G.torusArc, inkMat);
  mouth.scale.set(0.16, 0.1, 0.3);
  mouth.position.set(0, 0.46, 0.3);
  mouth.rotation.z = Math.PI;
  group.add(mouth);
}

function pandaMarkings(group, p) {
  for (const side of [-1, 1]) {
    blob(group, plush(p.fur2), 0.13, 1, 1, 0.7, side * 0.25, 0.78, -0.02);
    blob(group, plush(p.fur2), 0.115, 1, 1.35, 0.5, side * 0.145, 0.6, 0.255);
    blob(group, plush(p.fur2), 0.1, 0.7, 1.5, 0.7, side * 0.33, 0.4, 0.03);
  }
  blob(group, plush(p.fur2), 0.16, 1, 1, 0.5, 0, 0.34, 0.26);
}

function penguinMarkings(group, p) {
  blob(group, plush(p.fur2), 0.26, 1, 1.25, 0.5, 0, 0.4, 0.2);
  for (const side of [-1, 1]) {
    const flip = blob(group, plush(p.fur), 0.1, 0.7, 1.5, 0.9, side * 0.33, 0.38, 0.02);
    flip.rotation.z = side * 0.35;
    blob(group, plush(p.accent), 0.085, 1, 0.45, 0.6, side * 0.15, 0.1, 0.2);
  }
  const beak = new THREE.Mesh(G.cone, plush(p.accent));
  beak.scale.set(0.075, 0.13, 0.06);
  beak.position.set(0, 0.53, 0.38);
  beak.rotation.x = Math.PI / 2;
  group.add(beak);
}

function duckMarkings(group, p) {
  const tuft = blob(group, plush(p.fur2), 0.05, 1, 2, 1, 0, 0.9, -0.02);
  tuft.rotation.z = 0.4;
  const bill = blob(group, plush(p.accent), 0.11, 1, 0.42, 0.6, 0, 0.51, 0.36);
  bill.rotation.x = 0.2;
  for (const side of [-1, 1]) blob(group, plush(p.fur2), 0.1, 0.7, 1.4, 0.9, side * 0.34, 0.36, 0.02);
}

function gillsAxolotl(group, p) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const stalk = new THREE.Mesh(G.cylinder, plush(p.accent));
      stalk.scale.set(0.018, 0.15, 0.018);
      stalk.position.set(side * 0.4, 0.62 + i * 0.07, -0.04);
      stalk.rotation.z = side * (0.85 + i * 0.12);
      group.add(stalk);
      blob(group, plush(p.accent), 0.042, 1, 1, 1, side * (0.46 + i * 0.05), 0.78 + i * 0.08, -0.04);
    }
  }
  const tail = new THREE.Mesh(G.cone, plush(p.accent));
  tail.scale.set(0.1, 0.3, 0.05);
  tail.position.set(0.36, 0.22, -0.2);
  tail.rotation.z = -1;
  group.add(tail);
}

function dinoMarkings(group, p) {
  const spikes = [
    [0.0, 0.82, -0.16, 0.1, 0.22],
    [0.0, 0.66, -0.28, 0.11, 0.24],
    [0.0, 0.46, -0.32, 0.12, 0.26],
    [0.0, 0.25, -0.3, 0.1, 0.22],
  ];
  for (const [x, y, z, r, h] of spikes) {
    const spike = new THREE.Mesh(G.cone, plush(p.accent));
    spike.scale.set(r, h, r * 0.7);
    spike.position.set(x, y, z);
    spike.rotation.x = -0.5;
    group.add(spike);
  }
  const tail = new THREE.Mesh(G.cone, plush(p.fur));
  tail.scale.set(0.11, 0.4, 0.09);
  tail.position.set(0.34, 0.2, -0.16);
  tail.rotation.z = -0.9;
  group.add(tail);
  blob(group, plush(p.fur2), 0.16, 1, 0.85, 0.45, 0, 0.34, 0.24);
  blob(group, inkMat, 0.02, 1, 1, 1, -0.055, 0.48, 0.33);
  blob(group, inkMat, 0.02, 1, 1, 1, 0.055, 0.48, 0.33);
}

function woolSheep(group, p) {
  const puffs = [
    [-0.28, 0.68], [-0.18, 0.82], [0, 0.88], [0.18, 0.83], [0.29, 0.68],
    [-0.33, 0.5], [0.33, 0.5], [-0.24, 0.3], [0.24, 0.3],
  ];
  for (const [x, y] of puffs) blob(group, plush(p.fur), rand(0.12, 0.17), 1, 1, 0.75, x, y, -0.06);
  blob(group, plush(p.fur2), 0.19, 0.9, 1, 0.5, 0, 0.55, 0.26);
  blob(group, plush(p.accent), 0.12, 1.6, 0.5, 0.4, 0, 0.28, 0.24);
  for (const side of [-1, 1]) blob(group, plush(p.fur2), 0.06, 1, 0.7, 1, side * 0.24, 0.62, 0.29);
}

const DECOR = {
  bear: earsBear,
  bunny: earsBunny,
  cat: earsCat,
  frog: eyesFrog,
  panda: pandaMarkings,
  penguin: penguinMarkings,
  duck: duckMarkings,
  axolotl: gillsAxolotl,
  dino: dinoMarkings,
  sheep: woolSheep,
};

/* ---------------- public 3D builder ---------------- */

export function createDollModel(id) {
  const type = dollType(id);
  const p = PALETTES[type.id] || PALETTES.bear;
  const group = new THREE.Group();
  group.userData.type = type.id;

  const shadow = shadowSprite();
  group.userData.shadow = shadow;
  group.add(shadow);
  const body = blob(group, plush(p.fur), 0.38, 1, 1.12, 0.88, 0, 0.43, 0);
  body.castShadow = true;
  blob(group, plush(p.fur2), 0.3, 1, 0.9, 0.4, 0, 0.36, 0.24);
  foot(group, plush(p.fur), -0.17);
  foot(group, plush(p.fur), 0.17);
  arm(group, plush(p.fur), -0.37);
  arm(group, plush(p.fur), 0.37);

  if (type.id === "penguin") {
    penguinMarkings(group, p);
    face(group, p, { y: 0.62, spread: 0.13 });
  } else if (type.id === "panda") {
    pandaMarkings(group, p);
    face(group, p, { y: 0.58, spread: 0.145 });
  } else if (type.id === "frog") {
    eyesFrog(group, p);
  } else if (type.id === "sheep") {
    woolSheep(group, p);
    face(group, p, { y: 0.52, spread: 0.11, smile: false });
  } else if (type.id === "duck") {
    duckMarkings(group, p);
    face(group, p, { y: 0.62, spread: 0.13 });
  } else if (type.id === "axolotl") {
    gillsAxolotl(group, p);
    face(group, p, { y: 0.56, spread: 0.13 });
  } else if (type.id === "dino") {
    dinoMarkings(group, p);
    face(group, p, { y: 0.56, spread: 0.12 });
  } else if (type.id === "bunny") {
    face(group, p, { y: 0.56, spread: 0.13 });
    earsBunny(group, p);
  } else if (type.id === "cat") {
    face(group, p, { y: 0.56, spread: 0.13 });
    earsCat(group, p);
  } else {
    face(group, p, { y: 0.56, spread: 0.13 });
    earsBear(group, p);
  }

  group.scale.setScalar(1);
  return group;
}

/* ---------------- flat thumbnails for the prize shelf ---------------- */

const SVG = {
  bear: `<circle class="fur" cx="29" cy="31" r="15"/><circle class="fur-2" cx="29" cy="31" r="8"/><circle class="fur" cx="91" cy="31" r="15"/><circle class="fur-2" cx="91" cy="31" r="8"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="fur-2" cx="60" cy="94" rx="22" ry="22"/><ellipse class="fur" cx="21" cy="78" rx="9" ry="17" transform="rotate(18 21 78)"/><ellipse class="fur" cx="99" cy="78" rx="9" ry="17" transform="rotate(-18 99 78)"/><ellipse class="fur-2" cx="44" cy="121" rx="13" ry="8"/><ellipse class="fur-2" cx="76" cy="121" rx="13" ry="8"/><g transform="translate(60 51)"><path class="accent" d="M0 0 L-16 -7 L-14 8 Z"/><path class="accent" d="M0 0 L16 -7 L14 8 Z"/><circle class="ink" cx="0" cy="0" r="4"/></g><ellipse class="ink" cx="45" cy="67" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="67" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="65.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="65.4" rx="1.6" ry="1.6"/><path class="mouth" d="M54 89 q6 5 12 0"/>`,
  bunny: `<ellipse class="fur" cx="42" cy="27" rx="11" ry="30" transform="rotate(-7 42 27)"/><ellipse class="fur-2" cx="42" cy="27" rx="5.4" ry="22" transform="rotate(-7 42 27)"/><ellipse class="fur" cx="78" cy="27" rx="11" ry="30" transform="rotate(7 78 27)"/><ellipse class="fur-2" cx="78" cy="27" rx="5.4" ry="22" transform="rotate(7 78 27)"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="fur-2" cx="60" cy="94" rx="22" ry="22"/><ellipse class="fur-2" cx="44" cy="121" rx="13" ry="8"/><ellipse class="fur-2" cx="76" cy="121" rx="13" ry="8"/><path class="accent" d="M60 104 C50 96 48 88 55 86.6 C58 86 60 88.6 60 90 C60 88.6 62 86 65 86.6 C72 88 70 96 60 104 Z"/><ellipse class="ink" cx="45" cy="68" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="68" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="66.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="66.4" rx="1.6" ry="1.6"/><path class="accent" d="M57 80 h6 l-3 4 z"/><path class="mouth" d="M54 85 q6 5 12 0"/>`,
  cat: `<path class="fur" d="M25 45 L24 12 L50 29 Z"/><path class="fur-2" d="M29 40 L29 20 L43 31 Z"/><path class="fur" d="M95 45 L96 12 L70 29 Z"/><path class="fur-2" d="M91 40 L91 20 L77 31 Z"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="fur-2" cx="60" cy="94" rx="22" ry="22"/><path class="accent" d="M57 79 h6 l-3 4 z"/><ellipse class="ink" cx="45" cy="68" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="68" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="66.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="66.4" rx="1.6" ry="1.6"/><path class="mouth" d="M51 87 q3 3 6 0 M63 87 q3 3 6 0"/><path class="whisker" d="M30 76 l-14 -3 M30 82 l-14 2 M90 76 l14 -3 M90 82 l14 2"/>`,
  frog: `<circle class="fur" cx="37" cy="33" r="15"/><circle class="fur" cx="83" cy="33" r="15"/><circle class="white" cx="37" cy="32" r="9"/><circle class="white" cx="83" cy="32" r="9"/><circle class="ink" cx="37" cy="33" r="4.2"/><circle class="ink" cx="83" cy="33" r="4.2"/><circle class="shine" cx="35.4" cy="31.4" r="1.6"/><circle class="shine" cx="81.4" cy="31.4" r="1.6"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="blush" cx="31" cy="73" rx="7.5" ry="4.5"/><ellipse class="blush" cx="89" cy="73" rx="7.5" ry="4.5"/><path class="mouth" d="M41 70 q19 21 38 0" stroke-width="3.4"/>`,
  panda: `<circle class="fur-2" cx="29" cy="31" r="15"/><circle class="fur-2" cx="91" cy="31" r="15"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="white" cx="60" cy="95" rx="22" ry="21"/><ellipse class="fur-2" cx="44" cy="68" rx="11" ry="13" transform="rotate(-14 44 68)"/><ellipse class="fur-2" cx="76" cy="68" rx="11" ry="13" transform="rotate(14 76 68)"/><circle class="white" cx="45" cy="68" r="4.6"/><circle class="white" cx="75" cy="68" r="4.6"/><circle class="ink" cx="45" cy="68" r="3"/><circle class="ink" cx="75" cy="68" r="3"/><path class="ink" d="M56 79 h8 l-4 5 z"/><path class="mouth" d="M54 87 q6 5 12 0"/>`,
  penguin: `<ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="fur-2" cx="60" cy="91" rx="26" ry="29"/><path class="accent" d="M51 75 L69 75 L60 87 Z"/><ellipse class="ink" cx="45" cy="62" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="62" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="60.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="60.4" rx="1.6" ry="1.6"/>`,
  duck: `<path class="fur-2" d="M53 38 q-5 -12 4 -13 q2 8 4 12 q5 -11 12 -8 q-2 9 -8 14"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="accent" cx="60" cy="80" rx="13" ry="6"/><ellipse class="ink" cx="45" cy="65" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="65" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="63.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="63.4" rx="1.6" ry="1.6"/>`,
  axolotl: `<g class="accent"><circle cx="11" cy="29" r="4.4"/><circle cx="5" cy="52" r="4.4"/><circle cx="10" cy="72" r="4.4"/><circle cx="109" cy="29" r="4.4"/><circle cx="115" cy="52" r="4.4"/><circle cx="110" cy="72" r="4.4"/></g><path class="fur-2" d="M60 38 q-6 -15 1 -20 q5 2 3 9 q8 -6 10 1 q-4 8 -8 11 Z"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><path class="accent" d="M95 102 q16 -4 10 -18" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round"/><ellipse class="ink" cx="45" cy="68" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="68" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="66.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="66.4" rx="1.6" ry="1.6"/><path class="mouth" d="M52 83 q8 7 16 0"/>`,
  dino: `<path class="accent" d="M34 43 L28 27 L45 34 Z"/><path class="accent" d="M46 34 L44 17 L58 29 Z"/><path class="accent" d="M62 30 L64 14 L74 28 Z"/><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="fur-2" cx="60" cy="100" rx="18" ry="14"/><ellipse class="ink" cx="45" cy="66" rx="4.3" ry="5.3"/><ellipse class="ink" cx="75" cy="66" rx="4.3" ry="5.3"/><ellipse class="shine" cx="43.6" cy="64.4" rx="1.6" ry="1.6"/><ellipse class="shine" cx="73.6" cy="64.4" rx="1.6" ry="1.6"/><path class="mouth" d="M52 84 q8 6 16 0"/>`,
  sheep: `<g class="fur"><circle cx="30" cy="48" r="15"/><circle cx="43" cy="30" r="16"/><circle cx="62" cy="25" r="16"/><circle cx="82" cy="33" r="15"/><circle cx="94" cy="52" r="13"/><circle cx="24" cy="70" r="12"/><circle cx="96" cy="72" r="12"/></g><ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/><ellipse class="fur-2" cx="60" cy="65" rx="22" ry="19"/><path class="mouth" d="M46 67 q4 4 8 0 M66 67 q4 4 8 0"/><path class="mouth" d="M55 79 q5 4 10 0"/><g transform="translate(60 103)"><path class="accent" d="M0 0 L-12 -6 L-10 7 Z"/><path class="accent" d="M0 0 L12 -6 L10 7 Z"/><circle class="ink" cx="0" cy="0" r="3.4"/></g>`,
};

export function miniDoll(id) {
  const type = dollType(id);
  const p = PALETTES[type.id] || PALETTES.bear;
  const node = document.createElement("div");
  node.className = "shelf-doll";
  node.style.setProperty("--fur", p.fur);
  node.style.setProperty("--fur2", p.fur2);
  node.style.setProperty("--accent", p.accent);
  node.style.setProperty("--ink", p.ink);
  node.innerHTML = `<svg viewBox="0 0 120 136" aria-hidden="true">${SVG[type.id] || SVG.bear}</svg>`;
  node.title = type.name;
  return node;
}

const sharedGeoms = new Set([...Object.values(G), shadowGeo]);

export function disposeDollModel(model) {
  model.traverse((node) => {
    if (node.isMesh && !sharedGeoms.has(node.geometry)) node.geometry.dispose();
  });
}
