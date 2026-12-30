// Pictures for the sample book, drawn for this app. No statue, temple, or face of a Tirthankar appears anywhere.
const range = (count) => Array.from({ length: count }, (_, at) => at);
const round = (value) => Math.round(value * 100) / 100;
const on = (cx, cy, r, turn) => [round(cx + Math.sin(turn) * r), round(cy - Math.cos(turn) * r)];
let made = 0;

export const svg = (box, inside, extra = "") => `<svg viewBox="${box}" ${extra}>${inside}</svg>`;
function fade(kind, colors, place = "") {
  const id = `f${++made}`;
  const tag = kind === "round" ? "radialGradient" : "linearGradient";
  return [`<defs><${tag} id="${id}" ${place || (kind === "round" ? "" : 'x1="0" y1="0" x2="0" y2="1"')}>${colors.map(([at, color, see = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${see}"/>`).join("")}</${tag}></defs>`, `url(#${id})`];
}
const glow = (x, y, r, color = "#fff3c4") => { const [defs, paint] = fade("round", [[0, color, 0.95], [0.45, color, 0.4], [1, color, 0]]); return `${defs}<circle cx="${x}" cy="${y}" r="${r}" fill="${paint}"/>`; };
const spark = (x, y, size, color = "#ffe9a3") => `<path fill="${color}" d="M${x} ${y - size}q${size * 0.18} ${size * 0.82} ${size} ${size}q${-size * 0.82} ${size * 0.18} ${-size} ${size}q${-size * 0.18} ${-size * 0.82} ${-size} ${-size}q${size * 0.82} ${-size * 0.18} ${size} ${-size}Z"/>`;

// A lotus: petals fanned around one point.
export function lotus(x, y, size, { tip = "#e83e8c", base = "#ffd3e6", line = "#c2256e" } = {}) {
  const [defs, paint] = fade("line", [[0, tip], [1, base]]);
  const [defsTwo, front] = fade("line", [[0, "#ff8fbd"], [1, "#fff3f8"]]);
  const petal = "M0 0C-15-9-16-29 0-49 16-29 15-9 0 0Z";
  const row = (turns, scale, fill) => turns.map((turn) => `<path d="${petal}" fill="${fill}" stroke="${line}" stroke-width="0.7" transform="rotate(${turn}) scale(${scale})"/>`).join("");
  return `${defs}${defsTwo}<g transform="translate(${x} ${y}) scale(${size})">${row([-72, 72], 0.8, paint)}${row([-50, 50], 0.93, paint)}${row([-27, 27], 1, paint)}${row([0], 1.05, paint)}${row([-58, 58], 0.6, front)}${row([-34, 34], 0.7, front)}${row([-12, 12], 0.74, front)}</g>`;
}
const leaf = (x, y, length, turn, fill, vein = "#ffffff80") => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${length / 40})"><path fill="${fill}" d="M0 0C-13-9-13-28 0-40 13-28 13-9 0 0Z"/><path fill="none" stroke="${vein}" stroke-width="1.2" stroke-linecap="round" d="M0-1V-34M0-12l-6-6M0-12l6-6M0-21l-5-5M0-21l5-5"/></g>`;
const bird = (x, y, size, body, wing, flip = 1) => `<g transform="translate(${x} ${y}) scale(${size * flip} ${size})"><path fill="${body}" d="M-17 3c4-11 17-14 25-7l9 1-7 4c-1 9-10 13-19 11l-13 5Z"/><path fill="${wing}" d="M-8 2C-4-13 6-20 16-22 14-9 8 2-1 6Z"/><circle cx="7" cy="-1.500" r="1.300" fill="#3a2448"/></g>`;
const butterfly = (x, y, size, one, two, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><path fill="${one}" d="M0 0C-4-14-19-17-19-6-19 3-8 5 0 1 8 5 19 3 19-6 19-17 4-14 0 0Z"/><path fill="${two}" d="M0 1C-9 3-13 10-8 14-3 17-1 8 0 3 1 8 3 17 8 14 13 10 9 3 0 1Z"/><path stroke="#3a2448" stroke-width="1.700" stroke-linecap="round" fill="none" d="M0-4V11M0-4c-1-5-4-7-6-8M0-4c1-5 4-7 6-8"/></g>`;

export const swastik = (x, y, size, color, dots = color) => `<g transform="translate(${x} ${y}) scale(${size})"><path fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="miter" stroke-linecap="square" d="M0 0V-9H9M0 0H9V9M0 0V9H-9M0 0H-9V-9"/>${[[-4.7, -4.7], [4.7, -4.7], [4.7, 4.7], [-4.7, 4.7]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="1.300" fill="${dots}"/>`).join("")}</g>`;

// A ring of beads around a flower.
export function malaRing({ beads = 54, r = 100, color = "#ffd36b", flower = true } = {}) {
  const [defs, paint] = fade("round", [[0, "#fffbe6"], [0.5, color], [1, "#e08a1e"]], 'cx="0.35" cy="0.3" r="0.8"');
  return svg("0 0 300 270", `${glow(150, 128, 128)}${defs}${range(beads).map((at) => { const [x, y] = on(150, 126, r, (at / beads) * Math.PI * 2 + Math.PI); return `<circle cx="${x}" cy="${y}" r="${at === 0 ? 7 : 4.6}" fill="${paint}"/>`; }).join("")}
    <path stroke="#ffe39a" stroke-width="2" fill="none" stroke-linecap="round" d="M150 234v10m-5-9-3 13m13-13 3 13M150 236l-1 15"/>${flower ? lotus(150, 166, 1.55) : ""}${spark(38, 34, 8)}${spark(266, 46, 6)}${spark(262, 222, 7)}${spark(36, 216, 5)}`);
}

// Twenty-four flames around one light.
export function flames() {
  const [defs, paint] = fade("line", [[0, "#fff8d6"], [0.6, "#ffd34d"], [1, "#ff8a1f"]]);
  const flame = (x, y, size) => `<path fill="${paint}" transform="translate(${x} ${y}) scale(${size})" d="M0-15c1 7 7 9 7 16a7 7 0 0 1-14 0c0-5 5-7 7-16Z"/>`;
  return svg("0 0 300 270", `${glow(150, 132, 134)}${defs}${range(24).map((at) => { const [x, y] = on(150, 134, 106, (at / 24) * Math.PI * 2); return `<path fill="#ffffff" opacity="0.92" d="M${x - 9} ${y + 6}h18c-1 6-5 8-9 8s-8-2-9-8Z"/>${flame(x, y, 0.78)}`; }).join("")}
    ${range(24).map((at) => { const [a, b] = on(150, 134, 56, (at / 24) * Math.PI * 2), [c, d] = on(150, 134, at % 2 ? 72 : 80, (at / 24) * Math.PI * 2); return `<path stroke="#fff3c4" stroke-width="2.400" stroke-linecap="round" d="M${a} ${b}L${c} ${d}"/>`; }).join("")}<circle cx="150" cy="134" r="46" fill="#fff6d2"/>${lotus(150, 160, 1.02)}`);
}

// Scriptures on a wooden stand, with light over the open pages.
export function scripture() {
  const [defs, paper] = fade("line", [[0, "#fffdf4"], [1, "#ffe7b8"]]);
  const lines = (x, sign) => range(5).map((at) => `<path d="M${x} ${128 + at * 9}q${sign * 32} ${-9} ${sign * 66} ${-2}" stroke="#c98a5b" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.75"/>`).join("");
  return svg("0 0 300 270", `${glow(150, 92, 120)}${range(9).map((at) => { const [x, y] = on(150, 120, 104, (at - 4) * 0.33); const [a, b] = on(150, 120, 62, (at - 4) * 0.33); return `<path d="M${a} ${b}L${x} ${y}" stroke="#fff3c4" stroke-width="3" stroke-linecap="round" opacity="0.85"/>`; }).join("")}
    ${defs}<path fill="#a8326f" d="M56 170 150 184l94-14 6 12-100 17-100-17Z"/><path fill="${paper}" stroke="#e8c98d" d="M150 176c-22-16-56-22-92-15l-6-54c37-7 72 0 98 17 26-17 61-24 98-17l-6 54c-36-7-70-1-92 15Z"/><path d="M150 124v52" stroke="#dcb87a" stroke-width="2"/>${lines(142, -1)}${lines(158, 1)}
    <path fill="#8a4f2b" d="M92 190h16l58 56h-18ZM208 190h-16l-58 56h18Z"/><path fill="#a86638" d="M92 190h16l58 56h-9ZM208 190h-16l-26 25 7 8Z"/><ellipse cx="150" cy="251" rx="84" ry="6" fill="#00000022"/>${spark(62, 66, 7)}${spark(244, 74, 8)}`);
}

// A living meadow: tree, birds, butterflies, water, and a fish.
export function meadow() {
  const [skyDefs, sun] = fade("round", [[0, "#fffbe0"], [1, "#ffd766"]]);
  const [hillDefs, hill] = fade("line", [[0, "#b9f0a0"], [1, "#46b978"]]);
  const [waterDefs, water] = fade("line", [[0, "#b7f2ff"], [1, "#4cb6e0"]]);
  return svg("0 0 300 270", `${skyDefs}${hillDefs}${waterDefs}${glow(226, 62, 74)}<circle cx="226" cy="62" r="25" fill="${sun}"/><path fill="#8be0a0" d="M0 190c44-44 90-46 138-16s110 22 162-14v110H0Z"/><path fill="${hill}" d="M0 206c60-26 118-20 170 2s92 10 130-4v66H0Z"/>
    <path fill="#8a5a36" d="M83 214c5-20 5-44 2-66h15c-2 22 0 46 7 66Z"/>${[[64, 118, 34], [122, 116, 36], [92, 88, 42], [70, 140, 26], [118, 142, 27]].map(([x, y, r], at) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${["#2fae6d", "#27a064", "#3cc07c", "#249a60", "#36b673"][at]}"/>`).join("")}${[[70, 96], [104, 74], [128, 104], [88, 124], [58, 126], [116, 136]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.500" fill="#ffd34d"/>`).join("")}
    <path fill="${water}" d="M150 236c30-12 88-14 150-8v42H126c0-14 8-28 24-34Z"/><path stroke="#ffffff" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.8" d="M170 248h34m24-8h30m-46 18h40"/><path fill="#ff9f43" d="M196 256c7-7 18-7 25 0-7 6-18 6-25 0Zm25 0 9-6v12Z"/><circle cx="202" cy="254.500" r="1.300" fill="#3a2448"/>
    ${bird(182, 104, 1.15, "#ffffff", "#ffe1ee")}${bird(250, 126, 0.85, "#fff3c4", "#ffb84d", -1)}${butterfly(166, 168, 0.8, "#ff7fb2", "#ffd34d", -16)}${butterfly(34, 176, 0.65, "#8f7bff", "#ff9fce", 14)}${range(9).map((at) => { const x = 16 + at * 15; return `<path stroke="#1f8a58" stroke-width="2" d="M${x} 252v-13"/><circle cx="${x}" cy="237" r="4" fill="${["#ff7fb2", "#ffffff", "#ffd34d"][at % 3]}"/>`; }).join("")}`);
}

// Five buds that open one after another.
export function fiveBuds() {
  const places = [[42, 186, 0.62], [96, 158, 0.78], [150, 134, 1.02], [204, 158, 0.78], [258, 186, 0.62]];
  const [defs, water] = fade("line", [[0, "#cfeaff"], [1, "#7aa8ff"]]);
  return svg("0 0 300 270", `${defs}${glow(150, 100, 118)}${places.map(([x, y]) => `<path d="M${x} ${y}C${x - 7} ${y + 30} ${x + 5} 218 ${x} 240" stroke="#3aa76d" stroke-width="5" fill="none" stroke-linecap="round"/>`).join("")}${places.map(([x, y, s]) => lotus(x, y + 4, s * 1.12)).join("")}<path fill="${water}" d="M0 222c40-9 74 7 112 1s70-8 108 0 56 2 80-2v49H0Z"/>${[[40, 240, 26], [112, 250, 32], [196, 246, 30], [262, 254, 25]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="7" fill="#48bd80"/><path d="M${x} ${y}l${r * 0.7}-4" stroke="#ffffff90" stroke-width="1.500"/>`).join("")}${spark(150, 44, 9)}${spark(60, 84, 6)}${spark(242, 92, 7)}`);
}

// Three gems over a path that climbs to the light.
export function threeGems() {
  const gem = (x, y, s, one, two, three) => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="${one}" d="M-26-10-14-26h28L26-10 0 28Z"/><path fill="${two}" d="M-26-10h52L0 28Z"/><path fill="${three}" d="M-10-10h20L0 28Z"/><path fill="#ffffff99" d="M-14-26-10-10-26-10ZM14-26 10-10-10-10 0-26Z"/></g>`;
  const [defs, land] = fade("line", [[0, "#ffffff"], [1, "#9fdcff"]]);
  return svg("0 0 300 270", `${defs}${glow(150, 72, 104)}<path fill="#ffffff55" d="M0 246 72 160l44 46 34-66 40 62 34-40 76 84v24H0Z"/><path fill="${land}" d="M60 270 150 128l90 142Z"/><path fill="none" stroke="#f0a83c" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" d="M128 264c36-8 60-20 34-32s-34-20-8-30 14-20-1-28-6-18-3-24"/>
    ${gem(74, 100, 1.05, "#ff8fbd", "#e83e8c", "#c2256e")}${gem(150, 62, 1.35, "#ffe58a", "#ffc53d", "#f08c00")}${gem(226, 100, 1.05, "#9ff0c8", "#35c48a", "#0f8f7a")}${spark(112, 40, 6)}${spark(196, 36, 7)}${spark(150, 114, 6, "#ffffff")}`);
}

// One truth seen through many glasses.
export function manySides() {
  const colors = ["#ff5f8f", "#ffb02e", "#ffe14d", "#3fd08a", "#3bb6f0", "#a06bff"];
  return svg("0 0 300 270", `${glow(150, 134, 132, "#ffffff")}${colors.map((color, at) => { const [x, y] = on(150, 134, 44, (at / 6) * Math.PI * 2); return `<circle cx="${x}" cy="${y}" r="58" fill="${color}" fill-opacity="0.5" stroke="#ffffff" stroke-opacity="0.8" stroke-width="1.500"/>`; }).join("")}
    <circle cx="150" cy="134" r="27" fill="#ffffff"/>${lotus(150, 151, 0.62)}${colors.map((color, at) => { const [x, y] = on(150, 134, 122, (at / 6) * Math.PI * 2); return `<g transform="translate(${x} ${y}) rotate(${at * 60})"><path fill="#ffffff" d="M-15 0C-7-10 7-10 15 0 7 10-7 10-15 0Z"/><circle r="5.500" fill="${color}"/><circle r="2.400" fill="#3a2448"/></g>`; }).join("")}`);
}

// The four fires, and the still water that puts them out.
export function calmLake(fires = true) {
  const [defs, fire] = fade("line", [[0, "#fff3a8"], [0.5, "#ffae34"], [1, "#ff4d3d"]]);
  const [waterDefs, water] = fade("line", [[0, "#d7f5ff"], [1, "#58b8ea"]]);
  return svg("0 0 300 270", `${defs}${waterDefs}${glow(150, 160, 126, "#ffe6ef")}${(fires ? [[42, 96, 1.05], [106, 74, 1.3], [194, 74, 1.3], [258, 96, 1.05]] : []).map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="${fire}" d="M2-34c3 14 18 18 18 36A20 20 0 0 1-20 4c0-9 5-13 9-19 1 6 4 8 7 9C-7-16-3-26 2-34Z"/><path fill="#fff6c9" d="M1-4c2 6 8 8 8 15a9 9 0 0 1-18 0c0-6 7-8 10-15Z"/></g>`).join("")}
    <path fill="${water}" d="M0 190h300v80H0Z"/>${[34, 62, 92, 124].map((r, at) => `<ellipse cx="150" cy="222" rx="${r}" ry="${r * 0.24}" fill="none" stroke="#ffffff" stroke-width="2" opacity="${0.95 - at * 0.2}"/>`).join("")}${lotus(150, 224, fires ? 1.3 : 2.1)}${fires ? "" : `${leaf(76, 236, 34, -78, "#48bd80")}${leaf(226, 236, 34, 78, "#48bd80")}${butterfly(238, 92, 0.9, "#ff9fce", "#ffd34d", 18)}${butterfly(58, 116, 0.7, "#a08bff", "#ff9fce", -14)}`}<ellipse cx="150" cy="226" rx="26" ry="4" fill="#2b8fc455"/>`);
}

// A quiet night, with the figure placed in front by the page.
export function night(inside) {
  const stars = range(46).map((at) => { const x = (at * 83 + 17) % 300, y = (at * 47 + 11) % 170; return `<circle cx="${x}" cy="${y}" r="${at % 5 ? 1 : 1.900}" fill="${at % 3 ? "#ffffff" : "#ffe39a"}" opacity="${0.55 + (at % 4) * 0.12}"/>`; }).join("");
  return svg("0 0 300 270", `${stars}${glow(236, 52, 58, "#fff0bd")}<path fill="#fff3c9" d="M250 72a27 27 0 1 1-22-46 22 22 0 0 0 22 46Z"/>${range(48).map((at) => { const [a, b] = on(150, 156, 106, (at / 48) * Math.PI * 2), [c, d] = on(150, 156, at % 4 ? 112 : 117, (at / 48) * Math.PI * 2); return `<path d="M${a} ${b}L${c} ${d}" stroke="${at % 4 ? "#ffffff" : "#ffd34d"}" stroke-opacity="${at % 4 ? 0.65 : 1}" stroke-width="${at % 4 ? 2 : 3.200}" stroke-linecap="round"/>`; }).join("")}${glow(150, 160, 100, "#ffe9f5")}${inside}`);
}

export const rays = (inside, color = "#ffffff") => svg("0 0 300 270", `${glow(150, 150, 140, "#fff3e0")}${range(20).map((at) => { const [a, b] = on(150, 160, 116, (at - 9.5) * 0.17), [c, d] = on(150, 160, at % 2 ? 130 : 138, (at - 9.5) * 0.17); return `<path d="M${a} ${b}L${c} ${d}" stroke="${color}" stroke-opacity="0.8" stroke-width="3" stroke-linecap="round"/>`; }).join("")}${inside}`);

// A branch whose oldest leaf lets go.
export function branch() {
  return svg("0 0 300 270", `${glow(206, 96, 116)}<path d="M-6 40C70 34 130 58 176 108c20 22 40 32 66 34" stroke="#8a5a36" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M96 60c10-20 30-32 52-34M146 86c-6 24-22 40-44 48" stroke="#8a5a36" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${[[30, 38, 44, -28, "#3cb878"], [58, 42, 46, 160, "#58c98a"], [104, 50, 42, 24, "#2fa76b"], [148, 26, 46, 62, "#7ccf5e"], [126, 34, 36, -8, "#4fc286"], [102, 134, 44, 214, "#a9cf4c"], [128, 110, 36, 118, "#6cc56a"], [172, 104, 44, 34, "#cfd04a"], [204, 128, 40, 6, "#f0c33c"], [242, 142, 46, 96, "#ffb52e"]].map(([x, y, l, t, f]) => leaf(x, y, l, t, f)).join("")}
    <path d="M214 160c10 14-12 20-2 34" stroke="#ffffff" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" fill="none"/>${leaf(196, 238, 56, 58, "#ffc22e", "#c9720f")}<ellipse cx="216" cy="254" rx="34" ry="5" fill="#00000018"/>`);
}

// A blade of grass that holds one drop of dew.
export function dew() {
  const [defs, blade] = fade("line", [[0, "#9be36f"], [1, "#1f9a5e"]]);
  const [dropDefs, drop] = fade("round", [[0, "#ffffff"], [0.5, "#c9f1ff"], [1, "#5bbdf0"]], 'cx="0.35" cy="0.35" r="0.75"');
  return svg("0 0 300 270", `${defs}${dropDefs}${glow(196, 92, 110)}${[[60, 270, 20, 150], [92, 270, 86, 118], [222, 270, 262, 142], [252, 270, 236, 176], [30, 270, -4, 190]].map(([a, b, c, d]) => `<path fill="${blade}" opacity="0.75" d="M${a - 9} ${b}Q${a - 4} ${(b + d) / 2} ${c} ${d}Q${a + 10} ${(b + d) / 2} ${a + 9} ${b}Z"/>`).join("")}<path fill="${blade}" d="M136 270C132 180 140 96 206 62 168 104 160 180 158 270Z"/><path d="M147 262C146 180 154 118 196 74" stroke="#ffffff90" stroke-width="2" fill="none"/><path fill="${drop}" stroke="#ffffff" stroke-width="1.500" d="M206 62c3 16 18 24 18 41a18 18 0 0 1-36 0c0-17 15-25 18-41Z"/><path d="M197 100c0 6 3 10 7 12" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none"/>${spark(238, 76, 9, "#ffffff")}${spark(176, 60, 6, "#ffffff")}`);
}

// Two ways from one place: the bright one climbs, the dark one goes down.
export function twoWays() {
  const [defs, land] = fade("line", [[0, "#e9d6ff"], [1, "#b58be8"]]);
  const board = (points, fill, line) => `<path d="${points}" fill="${fill}" stroke="${line}" stroke-width="2.500" stroke-linejoin="round"/>`;
  return svg("0 0 300 270", `${defs}${glow(232, 62, 92)}<circle cx="232" cy="62" r="23" fill="#ffd766"/><path fill="${land}" d="M0 206c70-34 150-40 300-14v78H0Z"/><path fill="#fff1c9" d="M128 270c4-40 34-66 104-82l8 6c-46 20-66 44-68 76Z"/><path fill="#7d5aa6" d="M128 270c-6-34-34-54-104-64l-6 7c46 14 66 32 72 57Z"/>
    <path fill="#a86638" d="M143 70h14v176h-14Z"/><path fill="#c98a5b" d="M143 70h5v176h-5Z"/>${board("M136 84H238l22 23-22 23H136Z", "#ffc53d", "#f08c00")}${lotus(196, 124, 0.62)}${board("M164 142H72l-22 21 22 21h92Z", "#8d7aa0", "#6a5880")}<path d="M96 154l20 18m0-18-20 18" stroke="#ffffff" stroke-width="4.500" stroke-linecap="round"/><circle cx="150" cy="66" r="9" fill="#e83e8c"/>${spark(270, 118, 7)}${spark(186, 52, 6)}`);
}

// Sand that runs out grain by grain.
export function hourglass() {
  const [defs, sand] = fade("line", [[0, "#fff0a8"], [1, "#ff9d2e"]]);
  const [glassDefs, glass] = fade("line", [[0, "#ffffff", 0.75], [1, "#ffffff", 0.35]]);
  return svg("0 0 300 270", `${defs}${glassDefs}${glow(150, 134, 134)}${range(12).map((at) => { const [x, y] = on(150, 134, 126, (at / 12) * Math.PI * 2); return `<circle cx="${x}" cy="${y}" r="${at % 3 ? 3.5 : 6}" fill="#ffffff"/>`; }).join("")}
    <path fill="${glass}" stroke="#ffffff" stroke-width="3.500" d="M100 46h100c0 46-10 66-42 88 32 22 42 42 42 88H100c0-46 10-66 42-88-32-22-42-42-42-88Z"/><path fill="${sand}" d="M111 82c12-6 66-6 78 0-5 18-15 30-39 48-24-18-34-30-39-48ZM106 216c2-14 20-34 44-40 24 6 42 26 44 40Z"/><path d="M150 130v48" stroke="#ff9d2e" stroke-width="3" stroke-dasharray="4 4"/>
    <path stroke="#e83e8c" stroke-width="13" stroke-linecap="round" d="M88 40h124M88 228h124"/><path stroke="#ff9fc4" stroke-width="3" stroke-linecap="round" d="M88 37h118M88 225h118"/>${lotus(150, 32, 0.6)}${spark(68, 88, 7, "#ffffff")}${spark(236, 176, 7, "#ffffff")}`);
}

// Creatures of every kind in one ring.
export function living() {
  const place = (at) => on(150, 134, 92, (at / 6) * Math.PI * 2);
  const inside = [
    (x, y) => bird(x, y, 1.15, "#ffffff", "#ffc9de"), (x, y) => butterfly(x, y, 1.05, "#ff7fb2", "#ffd34d"),
    (x, y) => `<path fill="#ff9f43" d="M${x - 19} ${y}c10-13 25-13 33 0-8 13-23 13-33 0Zm32 0 12-9v18Z"/><circle cx="${x - 9}" cy="${y - 2}" r="2" fill="#3a2448"/>`,
    (x, y) => leaf(x, y + 22, 44, 0, "#37b673"),
    (x, y) => `<circle cx="${x + 5}" cy="${y - 3}" r="13" fill="#b98cff"/><path d="M${x + 5} ${y - 3}m-7 0a7 7 0 1 1 7 7" fill="none" stroke="#ffffff" stroke-width="2.500"/><path d="M${x - 20} ${y + 13}h38c0-6-8-6-14-5h-14c-1-8-2-10-4-13" fill="none" stroke="#ffc98a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
    (x, y) => `<ellipse cx="${x - 6}" cy="${y - 11}" rx="8" ry="11" fill="#ffffff" stroke="#c9e6ff" transform="rotate(-24 ${x - 6} ${y - 11})"/><ellipse cx="${x + 7}" cy="${y - 11}" rx="8" ry="11" fill="#ffffff" stroke="#c9e6ff" transform="rotate(20 ${x + 7} ${y - 11})"/><ellipse cx="${x}" cy="${y + 3}" rx="18" ry="11" fill="#ffc53d"/><path d="M${x - 6} ${y - 7}v20M${x + 3} ${y - 8}v21" stroke="#3a2448" stroke-width="4"/>`,
  ];
  return svg("0 0 300 270", `${glow(150, 134, 134)}<circle cx="150" cy="134" r="92" fill="none" stroke="#7fd39b" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round"/>${inside.map((paint, at) => { const [x, y] = place(at); return `<circle cx="${x}" cy="${y}" r="34" fill="#ffffff"/><circle cx="${x}" cy="${y}" r="31" fill="${["#cfefff", "#fff0f6", "#d5f3ff", "#e6fae0", "#f3ebff", "#fff7d8"][at]}"/>${paint(x, y)}`; }).join("")}${lotus(150, 156, 0.95)}`);
}

// Four petals for the four parts of the Sangh.
export const fourPetals = () => svg("0 0 200 200", range(4).map((at) => `<path fill="${["#e83e8c", "#f08c00", "#0f9f7a", "#7a4be8"][at]}" transform="rotate(${at * 90 + 45} 100 100)" d="M100 96C68 78 66 40 100 8c34 32 32 70 0 88Z"/>`).join("") + '<circle cx="100" cy="100" r="17" fill="#ffffff" stroke="#f3d9ea" stroke-width="2"/>' + lotus(100, 110, 0.34));

// Quiet corners for the plates.
export const corner = (color) => svg("0 0 60 60", `<path fill="none" stroke="${color}" stroke-width="1.200" stroke-linecap="round" d="M4 56V20C4 11 11 4 20 4h36M10 56V24c0-8 6-14 14-14h32"/>${leaf(14, 14, 17, 135, color, "#ffffff90")}${leaf(16, 22, 11, 175, color, "#ffffff90")}${leaf(22, 16, 11, 95, color, "#ffffff90")}`);
export const small = { lotus: (color = {}) => svg("-26 -54 52 58", lotus(0, 0, 1, color)), spark: (color) => svg("-10 -10 20 20", spark(0, 0, 9, color)) };

// One sign on the floor: six from here, nine from there.
export function twoSides(left, right) {
  const six = (x, y, size, turn, color) => `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" d="M9-21C-6-19-13-6-12 7a12 12 0 1 0 12-12c-6 0-10 3-12 8"/>`;
  const cloud = (x, y, tail, color) => `<path fill="${color}" d="M${x - 34} ${y - 40}h68a14 14 0 0 1 14 14v44a14 14 0 0 1-14 14${tail > 0 ? "h-38l-6 17-12-17h-12" : "h-12l-12 17-6-17h-38"}a14 14 0 0 1-14-14v-44a14 14 0 0 1 14-14Z"/>`;
  return svg("0 30 300 200", `${glow(150, 170, 96)}<ellipse cx="150" cy="196" rx="62" ry="24" fill="#ffffff"/><ellipse cx="150" cy="196" rx="62" ry="24" fill="none" stroke="#e2c2f5" stroke-width="2"/><g transform="translate(150 196) scale(1 .5)">${six(0, 0, 1.15, 90, "#8a2bb8")}</g>${cloud(56, 78, 4, "#ffe0ee")}${cloud(244, 78, -4, "#fff0cc")}${six(56, 69, 0.95, 0, "#e83e8c")}${six(244, 67, 0.95, 180, "#f08c00")}${left}${right}`);
}
