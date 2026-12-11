import * as THREE from "three";
import { clamp, rand } from "./util.js";

export const WORLD = {
  halfW: 3.05,
  height: 7.4,
  halfD: 2.5,
  railY: 6.62,
  homeX: -2.05,
  chute: { x: -2.35, halfW: 0.62, halfD: 0.78 },
  grab: { reach: 0.62, zReach: 0.82 },
  bounds: { minX: -2.58, maxX: 2.62, minZ: -1.12, maxZ: 1.12 },
};

export const HOME_Z = 0;

const CAM_FOV = 36;
const PARAMS = new URLSearchParams(window.location.search);
const LOW_QUALITY = PARAMS.get("quality") === "low";
const REDUCED_MOTION = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function pixelRatio(width) {
  if (LOW_QUALITY) return 1;
  return Math.min(window.devicePixelRatio || 1, width < 620 ? 1.25 : 1.5);
}

function canvasTexture(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowTexture(inner = "rgba(255,255,255,1)", outer = "rgba(255,255,255,0)") {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.4, inner);
    grad.addColorStop(1, outer);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

function aimTexture() {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, w * 0.08, cx, cy, w / 2);
    grad.addColorStop(0, "rgba(255,255,255,.1)");
    grad.addColorStop(0.34, "rgba(255,255,255,.07)");
    grad.addColorStop(0.43, "rgba(255,255,255,.55)");
    grad.addColorStop(0.47, "rgba(255,255,255,.16)");
    grad.addColorStop(0.6, "rgba(255,255,255,.2)");
    grad.addColorStop(0.72, "rgba(255,255,255,.92)");
    grad.addColorStop(0.8, "rgba(255,255,255,1)");
    grad.addColorStop(0.85, "rgba(16,22,38,.9)");
    grad.addColorStop(0.9, "rgba(16,22,38,.35)");
    grad.addColorStop(1, "rgba(16,22,38,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.beginPath();
    ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

function paintBackWall(tex) {
  const ctx = tex.image.getContext("2d");
  const w = tex.image.width;
  const h = tex.image.height;

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#331a4d");
  sky.addColorStop(0.45, "#5a2a68");
  sky.addColorStop(0.78, "#a83f6d");
  sky.addColorStop(1, "#d8768f");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 170; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h * 0.72;
    ctx.fillStyle = `rgba(255,240,214,${rand(0.15, 0.85)})`;
    const r = rand(0.7, 2.4);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const moon = ctx.createRadialGradient(w * 0.79, h * 0.15, 4, w * 0.79, h * 0.15, 92);
  moon.addColorStop(0, "rgba(255,246,220,1)");
  moon.addColorStop(0.55, "rgba(255,232,196,.9)");
  moon.addColorStop(1, "rgba(255,214,180,0)");
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(w * 0.79, h * 0.15, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,250,235,.95)";
  ctx.beginPath();
  ctx.arc(w * 0.79, h * 0.15, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,214,224,.4)";
  for (const [cx, cy, s] of [[0.2, 0.3, 1], [0.62, 0.24, 0.75], [0.33, 0.42, 0.6]]) {
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(cx * w + (i - 2) * 38 * s, cy * h + Math.abs(i - 2) * 10, 42 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // bunting
  ctx.strokeStyle = "rgba(255,236,214,.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.1);
  ctx.quadraticCurveTo(w / 2, h * 0.17, w, h * 0.1);
  ctx.stroke();
  const flagColors = ["#ff6b9d", "#ffd166", "#8fd0ff", "#a8e6c4", "#ffb4c8"];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const x = t * w;
    const y = h * 0.1 + Math.sin(t * Math.PI) * h * 0.07;
    ctx.fillStyle = flagColors[i % flagColors.length];
    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x + 18, y);
    ctx.lineTo(x, y + 52);
    ctx.closePath();
    ctx.fill();
  }

  // neon sign
  const sx = w / 2;
  const sy = h * 0.3;
  ctx.save();
  ctx.shadowColor = "#ff7cae";
  ctx.shadowBlur = 34;
  ctx.strokeStyle = "#ffd7e8";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(sx - 250, sy - 108, 500, 216, 30);
  ctx.stroke();
  ctx.strokeStyle = "#ff8fbd";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(sx - 232, sy - 90, 464, 180, 22);
  ctx.stroke();
  ctx.shadowBlur = 26;
  ctx.fillStyle = "#fff2f7";
  ctx.textAlign = "center";
  ctx.font = "900 92px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("LUCKY", sx, sy - 14);
  ctx.fillStyle = "#ffd166";
  ctx.font = "800 52px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("P R I Z E", sx, sy + 54);
  ctx.restore();

  // floor pad
  const floorGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  floorGrad.addColorStop(0, "rgba(216,120,150,0)");
  floorGrad.addColorStop(1, "rgba(232,152,177,.9)");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
}

function paintFloor(tex) {
  const ctx = tex.image.getContext("2d");
  const w = tex.image.width;
  const h = tex.image.height;
  ctx.fillStyle = "#e5a2b6";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,.5)";
  ctx.lineWidth = 3;
  const cell = w / 8;
  for (let x = 0; x <= w; x += cell) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += cell) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = cell / 2; x < w; x += cell) {
    for (let y = cell / 2; y < h; y += cell) {
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintPrizeLabel(tex) {
  const ctx = tex.image.getContext("2d");
  const w = tex.image.width;
  const h = tex.image.height;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#ffd166");
  grad.addColorStop(1, "#f2a93b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#5a2a10";
  ctx.font = "900 96px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PRIZE", w / 2, h / 2 + 6);
  ctx.strokeStyle = "rgba(90,42,16,.55)";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);
}

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LOW_QUALITY, powerPreference: "high-performance" });
  renderer.setPixelRatio(pixelRatio(window.innerWidth || 1280));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = !LOW_QUALITY;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x140b21);
  scene.fog = new THREE.FogExp2(0x140b21, 0.016);

  const camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 60);
  camera.position.set(0, 4.35, 13.4);
  camera.lookAt(0, 3.4, 0);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const root = new THREE.Group();
  scene.add(root);

  const chrome = (color = 0xf3eef5, rough = 0.24) =>
    new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: rough });
  const glossy = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.08 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf8e2d5, roughness: 0.66 });

  const W = WORLD.halfW;
  const H = WORLD.height;
  const D = WORLD.halfD;

  /* ---------- backdrop ---------- */

  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 22),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(512, 384, (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h * 0.4, w * 0.6);
        g.addColorStop(0, "#3b2054");
        g.addColorStop(0.6, "#1c1029");
        g.addColorStop(1, "#0b0714");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }),
      fog: false,
    })
  );
  backdrop.position.set(0, 5, -9);
  scene.add(backdrop);

  /* ---------- cabinet shell ---------- */

  const cabinet = new THREE.Group();
  root.add(cabinet);

  const backTex = canvasTexture(1024, 1216, () => {});
  paintBackWall(backTex);
  backTex.anisotropy = maxAniso;
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H), new THREE.MeshBasicMaterial({ map: backTex }));
  backWall.position.set(0, H / 2, -D + 0.02);
  backWall.castShadow = false;
  cabinet.add(backWall);

  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.1, H, D * 2), cream);
    wall.position.set(side * (W + 0.05), H / 2, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    cabinet.add(wall);

    const glassSide = new THREE.Mesh(
      new THREE.PlaneGeometry(D * 2 - 0.24, H - 0.5),
      new THREE.MeshPhysicalMaterial({
        color: 0xdff1ff,
        transparent: true,
        opacity: 0.07,
        roughness: 0.04,
        metalness: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    glassSide.position.set(side * (W - 0.08), H / 2, 0);
    glassSide.rotation.y = Math.PI / 2;
    cabinet.add(glassSide);
  }

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.2, 0.16, D * 2), cream);
  ceiling.position.set(0, H, 0);
  cabinet.add(ceiling);

  // floor
  const floorTex = canvasTexture(512, 512, () => {});
  paintFloor(floorTex);
  floorTex.anisotropy = maxAniso;
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(1.6, 1.4);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.02 });
  const floorDepth = 0.16;
  const chute = WORLD.chute;

  const floorParts = [
    { w: W - (chute.x + chute.halfW) + 0.08, d: D * 2, x: (chute.x + chute.halfW + W) / 2, z: 0 },
    { w: chute.halfW * 2, d: D - chute.halfD, x: chute.x, z: (chute.halfD + D) / 2 },
    { w: chute.halfW * 2, d: D - chute.halfD, x: chute.x, z: -(chute.halfD + D) / 2 },
    { w: chute.x - chute.halfW + W, d: chute.halfD * 2, x: (chute.x - chute.halfW - W) / 2, z: 0 },
  ];
  for (const part of floorParts) {
    if (part.w <= 0.02) continue;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(part.w, 0.02), floorDepth, part.d), floorMat);
    mesh.position.set(part.x, -floorDepth / 2, part.z);
    mesh.receiveShadow = true;
    cabinet.add(mesh);
  }

  // chute pit + flap
  const pit = new THREE.Mesh(
    new THREE.BoxGeometry(chute.halfW * 2, 0.5, chute.halfD * 2),
    new THREE.MeshStandardMaterial({ color: 0x1d0f24, roughness: 0.9 })
  );
  pit.position.set(chute.x, -0.3, 0);
  cabinet.add(pit);

  const chuteLip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, chute.halfD * 2 + 0.12), chrome());
  chuteLip.position.set(chute.x + chute.halfW, 0.03, 0);
  cabinet.add(chuteLip);

  const chuteGlow = new THREE.PointLight(0xff9bbf, 5, 2.4, 2);
  chuteGlow.position.set(chute.x, 0.35, 0);
  cabinet.add(chuteGlow);

  const labelTex = canvasTexture(256, 128, () => {});
  paintPrizeLabel(labelTex);
  const flapPivot = new THREE.Group();
  flapPivot.position.set(chute.x, 0.62, D - 0.04);
  cabinet.add(flapPivot);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.5, 0.04), new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.5 }));
  flap.position.set(0, -0.25, 0);
  flap.castShadow = true;
  flapPivot.add(flap);

  // chrome frame + glass
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, 0.12), chrome());
    post.position.set(side * (W + 0.02), H / 2, D + 0.02);
    post.castShadow = true;
    cabinet.add(post);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.26, 0.16, 0.16), chrome());
  topBar.position.set(0, H - 0.02, D + 0.02);
  cabinet.add(topBar);
  const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.26, 0.14, 0.18), chrome());
  bottomBar.position.set(0, 0.02, D + 0.02);
  cabinet.add(bottomBar);

  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 2, H - 0.4),
    new THREE.MeshPhysicalMaterial({
      color: 0xcfeeff,
      transparent: true,
      opacity: 0.06,
      roughness: 0.03,
      metalness: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  frontGlass.position.set(0, H / 2, D);
  cabinet.add(frontGlass);

  // ceiling lamps
  for (const x of [-1.4, 1.4]) {
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.16, 16), chrome(0xfff0f6, 0.4));
    housing.position.set(x, H - 0.12, 0.75);
    cabinet.add(housing);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff3d6 })
    );
    bulb.position.set(x, H - 0.24, 0.75);
    cabinet.add(bulb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture("rgba(255,240,205,.85)"), transparent: true, depthWrite: false })
    );
    halo.scale.set(1.1, 1.1, 1);
    halo.position.copy(bulb.position);
    cabinet.add(halo);
  }

  // marquee inner glow strip
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(W * 1.3, 0.06, 0.06),
    new THREE.MeshBasicMaterial({ color: 0xff9dc4 })
  );
  strip.position.set(0, H - 0.05, D - 0.12);
  cabinet.add(strip);

  /* ---------- claw ---------- */

  const railSpan = W - 0.34;
  for (const side of [-1, 1]) {
    const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, D * 2 - 0.3, 12), chrome());
    sideRail.rotation.x = Math.PI / 2;
    sideRail.position.set(side * railSpan, WORLD.railY, 0);
    cabinet.add(sideRail);
  }

  const bridge = new THREE.Group();
  bridge.position.set(0, WORLD.railY, HOME_Z);
  cabinet.add(bridge);
  const bridgeBar = new THREE.Mesh(new THREE.BoxGeometry(railSpan * 2 + 0.3, 0.08, 0.16), chrome(0xd9cbae, 0.34));
  bridge.add(bridgeBar);
  for (const side of [-1, 1]) {
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.24), chrome(0xb9a9c4, 0.4));
    shoe.position.x = side * railSpan;
    shoe.castShadow = true;
    bridge.add(shoe);
  }

  const trolley = new THREE.Group();
  trolley.position.set(WORLD.homeX, 0, 0);
  bridge.add(trolley);

  const trolleyBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.42), chrome(0xe6dcea, 0.32));
  trolleyBody.castShadow = true;
  trolley.add(trolleyBody);
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), chrome(0xb9a9c4));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, 0.13, side * 0.14);
    trolley.add(wheel);
  }
  const trolleyLamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc46b }));
  trolleyLamp.position.set(0, -0.16, 0.16);
  trolley.add(trolleyLamp);

  const cableMat = new THREE.MeshStandardMaterial({ color: 0x6d5c78, roughness: 0.6 });
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 8), cableMat);
  cable.position.set(0, -0.5, 0);
  trolley.add(cable);

  const claw = new THREE.Group();
  trolley.add(claw);

  const carry = new THREE.Group();
  trolley.add(carry);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.26, 14), chrome(0xd8cede, 0.3));
  hub.castShadow = true;
  claw.add(hub);
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), chrome(0xfff0f7, 0.25));
  hubCap.scale.y = 0.7;
  hubCap.position.y = 0.14;
  claw.add(hubCap);

  const prongs = new THREE.Group();
  claw.add(prongs);
  claw.scale.setScalar(1.6);
  const prongMats = chrome(0xf7edf8, 0.22);
  for (let i = 0; i < 3; i++) {
    const prong = new THREE.Group();
    prong.rotation.y = (i / 3) * Math.PI * 2;
    prongs.add(prong);
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.04, 0.34, 8), prongMats);
    seg1.position.set(0, -0.12, 0.07);
    seg1.rotation.x = -0.5;
    seg1.castShadow = true;
    prong.add(seg1);
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.033, 0.3, 8), prongMats);
    seg2.position.set(0, -0.38, 0.17);
    seg2.rotation.x = 0.55;
    seg2.castShadow = true;
    prong.add(seg2);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 8), prongMats);
    tip.position.set(0, -0.55, 0.22);
    tip.rotation.x = Math.PI + 0.55;
    prong.add(tip);
  }

  const trolleyLampHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture("rgba(255,196,107,.9)"), transparent: true, depthWrite: false })
  );
  trolleyLampHalo.scale.set(0.6, 0.6, 1);
  trolleyLampHalo.position.copy(trolleyLamp.position);
  trolley.add(trolleyLampHalo);

  /* ---------- aim assist decal ---------- */

  const aim = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD.grab.reach * 2, WORLD.grab.zReach * 2),
    new THREE.MeshBasicMaterial({
      map: aimTexture(),
      color: 0xffd0e2,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
  );
  aim.rotation.x = -Math.PI / 2;
  aim.position.y = -WORLD.railY + 0.02;
  aim.renderOrder = 2;
  aim.visible = false;
  aim.name = "aim-decal";
  trolley.add(aim);

  const AIM_IDLE = { color: 0xbfe4ff, opacity: 0.56, scale: 1 };
  const AIM_GRAB = { color: 0xffc94f, opacity: 0.78, scale: 1.03 };
  const aimMaxX = Math.max(0, W - WORLD.grab.reach - 0.06);
  let aimVisible = false;
  let aimCatchable = false;
  let aimTime = 0;

  function placeAim() {
    const worldX = clamp(trolley.position.x, -aimMaxX, aimMaxX);
    aim.position.x = worldX - trolley.position.x;
  }
  placeAim();

  function paintAim() {
    const spec = aimCatchable ? AIM_GRAB : AIM_IDLE;
    aim.material.color.setHex(spec.color);
    aim.material.opacity = spec.opacity;
    aim.scale.setScalar(spec.scale);
  }

  function setAim(visible, catchable = false) {
    const nextVisible = Boolean(visible);
    const nextCatchable = Boolean(catchable);
    if (nextVisible === aimVisible && nextCatchable === aimCatchable) return;
    aimVisible = nextVisible;
    aimCatchable = nextCatchable;
    aim.visible = aimVisible;
    placeAim();
    paintAim();
  }

  let clawOpen = 1;
  let tipY = 5.35;

  function setClawOpen(value) {
    clawOpen = clamp(value, 0, 1);
    const angle = THREE.MathUtils.lerp(0.34, -0.42, clawOpen);
    prongs.children.forEach((prong) => {
      prong.rotation.x = angle;
    });
  }
  setClawOpen(1);

  function setTip(y) {
    tipY = y;
    const offset = WORLD.railY - y;
    claw.position.y = -offset - 0.24;
    cable.scale.y = Math.max(0.001, offset - 0.3);
    cable.position.y = -(offset - 0.3) / 2 - 0.18;
  }
  setTip(tipY);

  function setClawX(x) {
    trolley.position.x = clamp(x, WORLD.bounds.minX, WORLD.bounds.maxX);
    claw.position.x = 0;
  }

  function setClawZ(z) {
    bridge.position.z = clamp(z, WORLD.bounds.minZ, WORLD.bounds.maxZ);
    claw.position.z = 0;
  }

  /* ---------- lighting ---------- */

  scene.add(new THREE.AmbientLight(0xffe6f3, 0.68));
  scene.add(new THREE.HemisphereLight(0xffd8ee, 0x311a44, 1.15));

  const keyLight = new THREE.SpotLight(0xfff0d8, 82, 22, 0.95, 0.65, 1.6);
  keyLight.position.set(0, 9.2, 4.6);
  keyLight.target.position.set(0, 0, 0);
  keyLight.castShadow = !LOW_QUALITY;
  keyLight.shadow.mapSize.set(LOW_QUALITY ? 768 : 1024, LOW_QUALITY ? 768 : 1024);
  keyLight.shadow.bias = -0.0012;
  scene.add(keyLight, keyLight.target);

  const pinkLight = new THREE.PointLight(0xff77ad, 24, 11, 2);
  pinkLight.position.set(-2.5, 5.4, 1.7);
  scene.add(pinkLight);

  const cyanLight = new THREE.PointLight(0x7cc8ff, 16, 10, 2);
  cyanLight.position.set(2.6, 4.4, 1.4);
  scene.add(cyanLight);

  const signLight = new THREE.PointLight(0xff8fc0, 20, 9, 2);
  signLight.position.set(0, 5.6, -1.6);
  scene.add(signLight);

  /* ---------- interaction helpers ---------- */

  const aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function aimAt(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(aimPlane, hit)) return null;
    return {
      x: clamp(hit.x, WORLD.bounds.minX, WORLD.bounds.maxX),
      z: clamp(hit.z, WORLD.bounds.minZ, WORLD.bounds.maxZ),
      valueOf() {
        return this.x;
      },
    };
  }

  /* ---------- resize + parallax ---------- */

  let viewW = 1;
  let viewH = 1;
  let parallaxX = 0;
  let parallaxY = 0;
  let shake = 0;

  function resize(width, height) {
    viewW = Math.max(1, width);
    viewH = Math.max(1, height);
    renderer.setPixelRatio(pixelRatio(window.innerWidth || viewW));
    renderer.setSize(viewW, viewH, false);

    const aspect = viewW / viewH;
    camera.aspect = aspect;
    const fitAspect = clamp(aspect, 0.5, 3);
    camera.fov = aspect < 0.7 ? CAM_FOV * Math.min(1.45, Math.sqrt(0.7 / aspect)) : CAM_FOV;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const vertical = (H * 0.54) / tan;
    const horizontal = (W + 0.25) / (tan * fitAspect);
    const dist = clamp(Math.max(vertical, horizontal) + D + 1.4, 13.6, 20.5);
    camera.position.z = dist;
    camera.position.y = H * 0.6;
    camera.lookAt(0, H * 0.46, 0);
    camera.updateProjectionMatrix();
  }

  function setParallax(x, y) {
    parallaxX = clamp(x, -1, 1);
    parallaxY = clamp(y, -1, 1);
  }

  function kick(amount = 0.16) {
    shake = amount * (REDUCED_MOTION ? 0.5 : 1);
  }

  let flapTarget = 0;
  let flapVel = 0;
  let flapRest = true;
  let chutePulse = 0;
  let lampTime = 0;

  function update(dt) {
    shake = Math.max(0, shake - dt * 0.55);
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;
    camera.position.x = parallaxX * 0.42 + sx;
    camera.position.y = H * 0.6 + -parallaxY * 0.28 + sy;
    camera.lookAt(parallaxX * 0.12, H * 0.46 - parallaxY * 0.12, 0);

    if (aimVisible) {
      aimTime += dt;
      placeAim();
      const pulse = 0.5 + 0.5 * Math.sin(aimTime * 4.4);
      const depth = clamp((5.35 - tipY) / (5.35 - 1.12), 0, 1);
      const spec = aimCatchable ? AIM_GRAB : AIM_IDLE;
      aim.material.opacity = spec.opacity * (0.84 + depth * 0.16) * (0.76 + pulse * 0.24);
      aim.scale.setScalar(spec.scale * (0.975 + pulse * 0.05));
    }

    carry.position.y = claw.position.y + (carried ? heldOffset.y - carried.position.y : 0);

    lampTime += dt;
    if (lampTime >= 0.13) {
      lampTime = 0;
      trolleyLamp.material.color.setHex(aimCatchable ? 0xffd08a : Math.sin(performance.now() / 420) > 0 ? 0xffd08a : 0xc47a2a);
    }

    if (!flapRest) {
      flapTarget = THREE.MathUtils.lerp(flapTarget, 0, Math.min(1, dt * 2.2));
      flapVel += (flapTarget - flapPivot.rotation.x) * 68 * dt;
      flapVel *= Math.pow(0.08, dt);
      flapPivot.rotation.x = clamp(flapPivot.rotation.x + flapVel * dt, -2.5, 0.45);
      if (Math.abs(flapVel) < 0.012 && Math.abs(flapTarget) < 0.02) {
        flapPivot.rotation.x = 0;
        flapVel = 0;
        flapTarget = 0;
        flapRest = true;
      }
    }

    if (chutePulse > 0) {
      chutePulse = Math.max(0, chutePulse - dt * 1.9);
      chuteGlow.intensity = 5 + chutePulse * 11;
    }

    renderer.render(scene, camera);
  }

  function popFlap() {
    flapTarget = -2.2;
    flapVel = -7.5;
    flapRest = false;
    chutePulse = 1;
    chuteGlow.intensity = 16;
  }

  const heldOffset = new THREE.Vector3(0, -0.82, 0.04);
  let carried = null;

  function setDollShadow(object, visible) {
    const shadow = object.userData.shadow;
    if (shadow) {
      shadow.visible = visible;
      return;
    }
    object.traverse((node) => {
      if (node.userData.dollShadow) node.visible = visible;
    });
  }

  function attach(object) {
    carried = object;
    carry.add(object);
    object.position.copy(heldOffset);
    object.rotation.set(0.06, 0, 0.04);
    setDollShadow(object, false);
    kick(0.1);
  }

  function detach(object) {
    carry.remove(object);
    if (carried === object) carried = null;
    setDollShadow(object, true);
  }

  const machine = {
    claw,
    scene,
    root: cabinet,
    heldOffset,
    setClawX,
    setClawZ,
    setTip,
    setClawOpen,
    setAim,
    get tipY() {
      return tipY;
    },
    attach,
    detach,
    popFlap,
    kick,
    aimAt,
    setParallax,
    resize,
    update,
  };

  return machine;
}
