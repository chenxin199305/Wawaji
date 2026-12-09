import { el, rand } from "./util.js";

/* Every doll is hand-drawn with inline SVG shapes and CSS colour vars. */

const face = (eyeY = 68) => `
  <ellipse class="blush" cx="30" cy="${eyeY + 9}" rx="7.5" ry="4.5"/>
  <ellipse class="blush" cx="90" cy="${eyeY + 9}" rx="7.5" ry="4.5"/>
  <ellipse class="ink" cx="45" cy="${eyeY}" rx="4.3" ry="5.3"/>
  <ellipse class="ink" cx="75" cy="${eyeY}" rx="4.3" ry="5.3"/>
  <ellipse class="shine" cx="43.6" cy="${eyeY - 1.6}" rx="1.6" ry="1.6"/>
  <ellipse class="shine" cx="73.6" cy="${eyeY - 1.6}" rx="1.6" ry="1.6"/>
  <path class="mouth" d="M54 ${eyeY + 13} q6 5 12 0"/>
`;

const base = `
  <ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/>
  <ellipse class="fur-2" cx="60" cy="94" rx="22" ry="22"/>
  <ellipse class="fur" cx="21" cy="78" rx="9" ry="17" transform="rotate(18 21 78)"/>
  <ellipse class="fur" cx="99" cy="78" rx="9" ry="17" transform="rotate(-18 99 78)"/>
  <ellipse class="fur-2" cx="44" cy="121" rx="13" ry="8"/>
  <ellipse class="fur-2" cx="76" cy="121" rx="13" ry="8"/>
  <path class="stitch" d="M41 96 q19 13 38 0"/>
`;

const DOLLS = [
  {
    id: "bear",
    name: "Honey Bear",
    weight: 1.2,
    svg: `
      <circle class="fur" cx="29" cy="31" r="15"/>
      <circle class="fur-2" cx="29" cy="31" r="8"/>
      <circle class="fur" cx="91" cy="31" r="15"/>
      <circle class="fur-2" cx="91" cy="31" r="8"/>
      ${base}
      <ellipse class="fur-2" cx="60" cy="87" rx="18" ry="12"/>
      <path class="ink" d="M56 82 h8 l-4 5 z"/>
      <ellipse class="blush" cx="30" cy="77" rx="7.5" ry="4.5"/>
      <ellipse class="blush" cx="90" cy="77" rx="7.5" ry="4.5"/>
      <ellipse class="ink" cx="45" cy="67" rx="4.3" ry="5.3"/>
      <ellipse class="ink" cx="75" cy="67" rx="4.3" ry="5.3"/>
      <ellipse class="shine" cx="43.6" cy="65.4" rx="1.6" ry="1.6"/>
      <ellipse class="shine" cx="73.6" cy="65.4" rx="1.6" ry="1.6"/>
      <path class="mouth" d="M54 89 q6 5 12 0"/>
      <g transform="translate(60 51)">
        <path class="accent" d="M0 0 L-16 -7 L-14 8 Z"/>
        <path class="accent" d="M0 0 L16 -7 L14 8 Z"/>
        <circle class="ink" cx="0" cy="0" r="4"/>
      </g>
    `,
  },
  {
    id: "bunny",
    name: "Mochi Bunny",
    weight: 0.85,
    svg: `
      <ellipse class="fur" cx="42" cy="27" rx="11" ry="30" transform="rotate(-7 42 27)"/>
      <ellipse class="fur-2" cx="42" cy="27" rx="5.4" ry="22" transform="rotate(-7 42 27)"/>
      <ellipse class="fur" cx="78" cy="27" rx="11" ry="30" transform="rotate(7 78 27)"/>
      <ellipse class="fur-2" cx="78" cy="27" rx="5.4" ry="22" transform="rotate(7 78 27)"/>
      ${base}
      <path class="accent" d="M60 104 C50 96 48 88 55 86.6 C58 86 60 88.6 60 90 C60 88.6 62 86 65 86.6 C72 88 70 96 60 104 Z"/>
      ${face(68)}
      <path class="accent" d="M57 80 h6 l-3 4 z"/>
      <path class="stitch" d="M30 68 l-9 -2 M30 73 l-9 2"/>
      <path class="stitch" d="M90 68 l9 -2 M90 73 l9 2"/>
    `,
  },
  {
    id: "cat",
    name: "Marmalade Cat",
    weight: 0.95,
    svg: `
      <path class="fur" d="M25 45 L24 12 L50 29 Z"/>
      <path class="fur-2" d="M29 40 L29 20 L43 31 Z"/>
      <path class="fur" d="M95 45 L96 12 L70 29 Z"/>
      <path class="fur-2" d="M91 40 L91 20 L77 31 Z"/>
      <path class="tail" d="M95 100 q19 7 11 -17"/>
      ${base}
      <path class="stripe" d="M56 42 h8 l-1 7 h-6 z"/>
      <path class="stripe" d="M42 43 l7 2 -3 6 z"/>
      <path class="stripe" d="M78 43 l-7 2 3 6 z"/>
      <path class="stripe" d="M24 74 q7 2 10 6"/>
      <path class="stripe" d="M96 74 q-7 2 -10 6"/>
      ${face(68)}
      <path class="accent" d="M57 79 h6 l-3 4 z"/>
      <path class="mouth" d="M51 87 q3 3 6 0 M63 87 q3 3 6 0"/>
      <path class="whisker" d="M30 76 l-14 -3 M30 82 l-14 2 M90 76 l14 -3 M90 82 l14 2"/>
    `,
  },
  {
    id: "frog",
    name: "Pond Frog",
    weight: 0.7,
    svg: `
      ${base}
      <circle class="fur" cx="37" cy="33" r="15"/>
      <circle class="fur" cx="83" cy="33" r="15"/>
      <circle class="white" cx="37" cy="32" r="9"/>
      <circle class="white" cx="83" cy="32" r="9"/>
      <circle class="ink" cx="37" cy="33" r="4.2"/>
      <circle class="ink" cx="83" cy="33" r="4.2"/>
      <circle class="shine" cx="35.4" cy="31.4" r="1.6"/>
      <circle class="shine" cx="81.4" cy="31.4" r="1.6"/>
      <circle class="fur-2" cx="45" cy="99" r="5"/>
      <circle class="fur-2" cx="75" cy="97" r="4"/>
      <ellipse class="blush" cx="31" cy="73" rx="7.5" ry="4.5"/>
      <ellipse class="blush" cx="89" cy="73" rx="7.5" ry="4.5"/>
      <path class="mouth" d="M41 70 q19 21 38 0" stroke-width="3.4"/>
    `,
  },
  {
    id: "panda",
    name: "Bamboo Panda",
    weight: 1.35,
    svg: `
      <circle class="fur-2" cx="29" cy="31" r="15"/>
      <circle class="fur-2" cx="91" cy="31" r="15"/>
      <ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/>
      <ellipse class="white" cx="60" cy="95" rx="22" ry="21"/>
      <ellipse class="fur-2" cx="21" cy="78" rx="9" ry="17" transform="rotate(18 21 78)"/>
      <ellipse class="fur-2" cx="99" cy="78" rx="9" ry="17" transform="rotate(-18 99 78)"/>
      <ellipse class="fur-2" cx="44" cy="121" rx="13" ry="8"/>
      <ellipse class="fur-2" cx="76" cy="121" rx="13" ry="8"/>
      <ellipse class="fur-2" cx="44" cy="68" rx="11" ry="13" transform="rotate(-14 44 68)"/>
      <ellipse class="fur-2" cx="76" cy="68" rx="11" ry="13" transform="rotate(14 76 68)"/>
      <circle class="white" cx="45" cy="68" r="4.6"/>
      <circle class="white" cx="75" cy="68" r="4.6"/>
      <circle class="ink" cx="45" cy="68" r="3"/>
      <circle class="ink" cx="75" cy="68" r="3"/>
      <ellipse class="shine" cx="44" cy="66.8" rx="1.2" ry="1.2"/>
      <ellipse class="shine" cx="74" cy="66.8" rx="1.2" ry="1.2"/>
      <ellipse class="blush" cx="30" cy="80" rx="7" ry="4"/>
      <ellipse class="blush" cx="90" cy="80" rx="7" ry="4"/>
      <path class="ink" d="M56 79 h8 l-4 5 z"/>
      <path class="mouth" d="M54 87 q6 5 12 0"/>
    `,
  },
  {
    id: "penguin",
    name: "Tux Penguin",
    weight: 1.1,
    svg: `
      <ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/>
      <ellipse class="fur-2" cx="60" cy="91" rx="26" ry="29"/>
      <ellipse class="fur" cx="21" cy="78" rx="9" ry="17" transform="rotate(18 21 78)"/>
      <ellipse class="fur" cx="99" cy="78" rx="9" ry="17" transform="rotate(-18 99 78)"/>
      <ellipse class="accent" cx="44" cy="121" rx="13" ry="7"/>
      <ellipse class="accent" cx="76" cy="121" rx="13" ry="7"/>
      <path class="accent" d="M51 75 L69 75 L60 87 Z"/>
      <ellipse class="ink" cx="45" cy="62" rx="4.3" ry="5.3"/>
      <ellipse class="ink" cx="75" cy="62" rx="4.3" ry="5.3"/>
      <ellipse class="shine" cx="43.6" cy="60.4" rx="1.6" ry="1.6"/>
      <ellipse class="shine" cx="73.6" cy="60.4" rx="1.6" ry="1.6"/>
      <ellipse class="blush" cx="31" cy="72" rx="7" ry="4"/>
      <ellipse class="blush" cx="89" cy="72" rx="7" ry="4"/>
      <path class="stitch" d="M44 100 q16 10 32 0"/>
    `,
  },
  {
    id: "duck",
    name: "Puddle Duck",
    weight: 0.8,
    svg: `
      <path class="fur-2" d="M53 38 q-5 -12 4 -13 q2 8 4 12 q5 -11 12 -8 q-2 9 -8 14"/>
      ${base}
      <ellipse class="fur-2" cx="31" cy="86" rx="10" ry="14" transform="rotate(-24 31 86)"/>
      <ellipse class="fur-2" cx="89" cy="86" rx="10" ry="14" transform="rotate(24 89 86)"/>
      <ellipse class="accent" cx="60" cy="80" rx="13" ry="6"/>
      <path class="ink" d="M57 78 v3 M63 78 v3" stroke-width="1.4"/>
      ${face(65)}
      <path class="stitch" d="M50 31 q5 -3 8 0"/>
    `,
  },
  {
    id: "axolotl",
    name: "Axo Pal",
    weight: 0.75,
    svg: `
      <g fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round">
        <path d="M30 45 q-13 -5 -18 -15"/>
        <path d="M28 56 q-15 2 -23 -4"/>
        <path d="M32 66 q-14 8 -22 5"/>
        <path d="M90 45 q13 -5 18 -15"/>
        <path d="M92 56 q15 2 23 -4"/>
        <path d="M88 66 q14 8 22 5"/>
      </g>
      <g class="accent">
        <circle cx="11" cy="29" r="4.4"/>
        <circle cx="5" cy="52" r="4.4"/>
        <circle cx="10" cy="72" r="4.4"/>
        <circle cx="109" cy="29" r="4.4"/>
        <circle cx="115" cy="52" r="4.4"/>
        <circle cx="110" cy="72" r="4.4"/>
      </g>
      <path class="fur-2" d="M60 38 q-6 -15 1 -20 q5 2 3 9 q8 -6 10 1 q-4 8 -8 11 Z"/>
      ${base}
      <path class="accent" d="M95 102 q16 -4 10 -18" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round"/>
      ${face(68)}
      <path class="mouth" d="M52 83 q8 7 16 0"/>
    `,
  },
  {
    id: "dino",
    name: "Sprout Dino",
    weight: 1.25,
    svg: `
      <path class="accent" d="M34 43 L28 27 L45 34 Z"/>
      <path class="accent" d="M46 34 L44 17 L58 29 Z"/>
      <path class="accent" d="M62 30 L64 14 L74 28 Z"/>
      <path class="tail" d="M94 102 q20 0 14 -20"/>
      ${base}
      <path class="accent" d="M96 92 l4 -3 M98 98 l5 -2" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>
      <ellipse class="fur-2" cx="60" cy="100" rx="18" ry="14"/>
      <circle class="ink" cx="53" cy="76" r="2"/>
      <circle class="ink" cx="67" cy="76" r="2"/>
      <ellipse class="ink" cx="45" cy="66" rx="4.3" ry="5.3"/>
      <ellipse class="ink" cx="75" cy="66" rx="4.3" ry="5.3"/>
      <ellipse class="shine" cx="43.6" cy="64.4" rx="1.6" ry="1.6"/>
      <ellipse class="shine" cx="73.6" cy="64.4" rx="1.6" ry="1.6"/>
      <path class="mouth" d="M52 84 q8 6 16 0"/>
      <ellipse class="blush" cx="31" cy="76" rx="7" ry="4"/>
      <ellipse class="blush" cx="89" cy="76" rx="7" ry="4"/>
    `,
  },
  {
    id: "sheep",
    name: "Cloud Sheep",
    weight: 0.9,
    svg: `
      <g class="fur">
        <circle cx="30" cy="48" r="15"/>
        <circle cx="43" cy="30" r="16"/>
        <circle cx="62" cy="25" r="16"/>
        <circle cx="82" cy="33" r="15"/>
        <circle cx="94" cy="52" r="13"/>
        <circle cx="24" cy="70" r="12"/>
        <circle cx="96" cy="72" r="12"/>
        <circle cx="34" cy="103" r="14"/>
        <circle cx="86" cy="103" r="14"/>
      </g>
      <ellipse class="fur" cx="60" cy="82" rx="37" ry="43"/>
      <ellipse class="fur-2" cx="60" cy="65" rx="22" ry="19"/>
      <ellipse class="fur-2" cx="30" cy="63" rx="9" ry="6" transform="rotate(-24 30 63)"/>
      <ellipse class="fur-2" cx="90" cy="63" rx="9" ry="6" transform="rotate(24 90 63)"/>
      <ellipse class="fur" cx="49" cy="119" rx="12" ry="8"/>
      <ellipse class="fur" cx="71" cy="119" rx="12" ry="8"/>
      <path class="mouth" d="M46 67 q4 4 8 0 M66 67 q4 4 8 0"/>
      <path class="mouth" d="M55 79 q5 4 10 0"/>
      <ellipse class="blush" cx="40" cy="75" rx="6" ry="3.6"/>
      <ellipse class="blush" cx="80" cy="75" rx="6" ry="3.6"/>
      <g transform="translate(60 103)">
        <path class="accent" d="M0 0 L-12 -6 L-10 7 Z"/>
        <path class="accent" d="M0 0 L12 -6 L10 7 Z"/>
        <circle class="ink" cx="0" cy="0" r="3.4"/>
      </g>
    `,
  },
];

const byId = new Map(DOLLS.map((d) => [d.id, d]));

export const DOLL_IDS = DOLLS.map((d) => d.id);
export const dollName = (id) => byId.get(id)?.name || "Plush Pal";

export function dollSvg(id) {
  const doll = byId.get(id) || DOLLS[0];
  return `<svg viewBox="0 0 120 136" aria-hidden="true">${doll.svg}</svg>`;
}

export function createDoll(id) {
  const doll = byId.get(id) || DOLLS[0];
  const wrap = el("div", `doll doll--${doll.id}`);
  const inner = el("div", "doll-inner");
  inner.innerHTML = dollSvg(doll.id);
  wrap.appendChild(inner);
  wrap.style.setProperty("--wdur", `${rand(2.8, 4.8).toFixed(2)}s`);
  wrap.style.setProperty("--wdelay", `${rand(-4.5, 0).toFixed(2)}s`);
  wrap.dataset.type = doll.id;
  wrap.title = doll.name;
  return { el: wrap, type: doll };
}

export function miniDoll(id) {
  const doll = byId.get(id) || DOLLS[0];
  const node = el("div", `shelf-doll doll doll--${doll.id}`);
  node.innerHTML = dollSvg(doll.id);
  return node;
}
