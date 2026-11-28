// All of Gobble Run's art, drawn in code on the canvas: the turkey, the farmer, the oven, the flying
// carving knife, the hay bale, the fence, the corn and the autumn farm behind them. Nothing is an image
// file, so the game loads instantly and every sprite is its own.

export const W = 960;
export const H = 540;
export const GROUND = 452; // y of the ground line the turkey runs on

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, x, y, r, color) {
  ellipse(ctx, x, y, r, r, color);
}

// --- The turkey: round brown body, fanned tail, red wattle, running legs. `run` is the run-cycle phase,
// `duck` squashes it low, `flap` spreads its wings (the double jump), and `squash` (1 = normal) is the
// landing squash-and-stretch: below 1 for a few frames after touchdown. Drawn facing right, feet at (x, y).
export function turkey(ctx, x, y, run, duck, flap, squash = 1) {
  const sy = duck ? 0.62 : squash;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + (1 - sy) * 0.55, sy);
  // tail feathers, fanned behind
  const feathers = ["#b3541e", "#d97706", "#92400e", "#ea580c", "#b45309"];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.72 + i * 0.14);
    ctx.save();
    ctx.translate(-16, -34);
    ctx.rotate(a + Math.PI / 2);
    ellipse(ctx, 0, -20, 8, 22, feathers[i]);
    ellipse(ctx, 0, -30, 4.5, 8, "#fbbf24");
    ctx.restore();
  }
  // legs
  ctx.strokeStyle = "#e8a33d";
  ctx.lineWidth = 4;
  const l1 = Math.sin(run) * 10;
  const l2 = Math.sin(run + Math.PI) * 10;
  ctx.beginPath();
  ctx.moveTo(-4, -14); ctx.lineTo(-4 + l1, 0);
  ctx.moveTo(8, -14); ctx.lineTo(8 + l2, 0);
  ctx.stroke();
  // body
  ellipse(ctx, 0, -30, 27, 21, "#8d5524");
  ellipse(ctx, 3, -26, 20, 14, "#a9713a");
  // wing
  ctx.save();
  ctx.translate(0, -32);
  ctx.rotate(flap ? -0.9 : Math.sin(run) * 0.12);
  ellipse(ctx, -2, 4, 16, 9, "#6f4218");
  ctx.restore();
  // neck and head
  ellipse(ctx, 24, -48, 10, 13, "#a9713a");
  circle(ctx, 30, -58, 10, "#c98a4b");
  // beak
  ctx.fillStyle = "#f59e0b";
  ctx.beginPath();
  ctx.moveTo(38, -60); ctx.lineTo(50, -56); ctx.lineTo(38, -52);
  ctx.closePath(); ctx.fill();
  // wattle
  ellipse(ctx, 34, -48, 4, 7, "#dc2626");
  // eye
  circle(ctx, 33, -61, 2.4, "#17130e");
  ctx.restore();
}

// --- The farmer: overalls, plaid shirt, straw hat, holding a big fork, legs pumping. Feet at (x, y).
export function farmer(ctx, x, y, run) {
  ctx.save();
  ctx.translate(x, y);
  // legs (overalls) with boots
  ctx.strokeStyle = "#1d4ed8";
  ctx.lineWidth = 7;
  const l1 = Math.sin(run) * 12;
  const l2 = Math.sin(run + Math.PI) * 12;
  ctx.beginPath();
  ctx.moveTo(-3, -34); ctx.lineTo(-3 + l1, -2);
  ctx.moveTo(7, -34); ctx.lineTo(7 + l2, -2);
  ctx.stroke();
  rect(ctx, -8 + l1, -5, 12, 5, "#3f2d20");
  rect(ctx, 2 + l2, -5, 12, 5, "#3f2d20");
  // torso: plaid shirt + overall bib
  rect(ctx, -13, -66, 30, 34, "#b91c1c");
  rect(ctx, -13, -58, 30, 4, "#7f1d1d");
  rect(ctx, -6, -66, 18, 26, "#2563eb");
  // arm swinging forward, holding the fork
  ctx.strokeStyle = "#b91c1c";
  ctx.lineWidth = 6;
  const swing = Math.sin(run) * 8;
  ctx.beginPath();
  ctx.moveTo(12, -60); ctx.lineTo(30, -48 + swing);
  ctx.stroke();
  ctx.strokeStyle = "#9ca3af";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, -48 + swing); ctx.lineTo(46, -58 + swing);
  ctx.moveTo(46, -58 + swing); ctx.lineTo(46, -68 + swing);
  ctx.moveTo(46, -58 + swing); ctx.lineTo(52, -64 + swing);
  ctx.moveTo(46, -58 + swing); ctx.lineTo(40, -66 + swing);
  ctx.stroke();
  // head + straw hat
  circle(ctx, 2, -76, 11, "#f2c094");
  ellipse(ctx, 2, -84, 19, 5, "#e8a33d");
  rect(ctx, -7, -95, 18, 9, "#f0b429");
  ctx.restore();
}

// --- The oven: a black stove with a fire window and a chimney, wide and low. Feet at (x, y).
export function oven(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  rect(ctx, -30, -56, 60, 56, "#26262b");
  rect(ctx, -30, -56, 60, 8, "#3a3a41");
  rect(ctx, 18, -78, 8, 24, "#3a3a41");
  // fire window
  rect(ctx, -18, -42, 36, 26, "#7c2d12");
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(-12, -16); ctx.quadraticCurveTo(-8, -32, -2, -18); ctx.quadraticCurveTo(2, -30, 6, -18);
  ctx.quadraticCurveTo(10, -28, 13, -16); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.moveTo(-6, -16); ctx.quadraticCurveTo(-2, -25, 2, -17); ctx.quadraticCurveTo(6, -24, 8, -16); ctx.closePath(); ctx.fill();
  // dials
  circle(ctx, -14, -51, 3, "#d1d5db");
  circle(ctx, 0, -51, 3, "#d1d5db");
  circle(ctx, 14, -51, 3, "#d1d5db");
  ctx.restore();
}

// --- The long oven: two stoves bolted together, twice the fire to clear — a jump plus a flap, or a
// perfectly timed full jump. Feet at (x, y), spanning 104 px.
export function longOven(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  rect(ctx, -52, -56, 104, 56, "#26262b");
  rect(ctx, -52, -56, 104, 8, "#3a3a41");
  rect(ctx, 36, -78, 8, 24, "#3a3a41");
  // two fire windows
  for (const cx of [-26, 26]) {
    rect(ctx, cx - 18, -42, 36, 26, "#7c2d12");
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.moveTo(cx - 12, -16); ctx.quadraticCurveTo(cx - 8, -32, cx - 2, -18); ctx.quadraticCurveTo(cx + 2, -30, cx + 6, -18);
    ctx.quadraticCurveTo(cx + 10, -28, cx + 13, -16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(cx - 6, -16); ctx.quadraticCurveTo(cx - 2, -25, cx + 2, -17); ctx.quadraticCurveTo(cx + 6, -24, cx + 8, -16); ctx.closePath(); ctx.fill();
  }
  // a seam down the middle and a row of dials
  rect(ctx, -1, -56, 2, 56, "#17171a");
  circle(ctx, -14, -51, 3, "#d1d5db");
  circle(ctx, 0, -51, 3, "#d1d5db");
  circle(ctx, 14, -51, 3, "#d1d5db");
  ctx.restore();
}

// --- The carving knife, flying point-first at head height. Nose at (x, y), pointing left (it flies at you).
export function knife(ctx, x, y, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(spin) * 0.15);
  // blade
  ctx.fillStyle = "#d7dde6";
  ctx.beginPath();
  ctx.moveTo(-34, 0); ctx.lineTo(-6, -7); ctx.lineTo(14, -6); ctx.lineTo(14, 3); ctx.lineTo(-8, 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#9aa5b1";
  ctx.fillRect(-8, 3, 22, 2.5);
  // handle
  rect(ctx, 14, -5, 18, 9, "#7c4a21");
  circle(ctx, 19, 0, 1.8, "#d7dde6");
  circle(ctx, 27, 0, 1.8, "#d7dde6");
  ctx.restore();
}

// --- A hay bale: a golden cylinder lying on the ground. Feet at (x, y).
export function hay(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ellipse(ctx, 0, -17, 30, 17, "#d9a441");
  ellipse(ctx, 0, -17, 21, 11, "#e7ba54");
  ellipse(ctx, 0, -17, 12, 6.5, "#f0cd77");
  ctx.strokeStyle = "#b9822e";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -17, 30, 17, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// --- A haystack: three bales roped into a tower, the tall jump. Feet at (x, y).
export function haystack(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  const bale = (cx, cy, rx, ry) => {
    ellipse(ctx, cx, cy, rx, ry, "#d9a441");
    ellipse(ctx, cx, cy, rx * 0.7, ry * 0.62, "#e7ba54");
    ellipse(ctx, cx, cy, rx * 0.4, ry * 0.36, "#f0cd77");
  };
  bale(0, -15, 29, 15);
  bale(-2, -43, 25, 14);
  bale(0, -68, 18, 11);
  // rope bands holding the stack together
  ctx.strokeStyle = "#b9822e";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-14, -79); ctx.lineTo(-12, -2);
  ctx.moveTo(14, -79); ctx.lineTo(12, -2);
  ctx.stroke();
  ctx.restore();
}

// --- A fence section to hop: two posts and two rails. Feet at (x, y).
export function fence(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  rect(ctx, -24, -40, 6, 40, "#8a5a2b");
  rect(ctx, 18, -40, 6, 40, "#8a5a2b");
  rect(ctx, -28, -34, 56, 6, "#a06a35");
  rect(ctx, -28, -18, 56, 6, "#a06a35");
  ctx.restore();
}

// --- A corn cob pickup, bobbing. Centre at (x, y).
export function corn(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3) * 3);
  ctx.rotate(0.5);
  ellipse(ctx, 0, 0, 7, 15, "#f5c542");
  ctx.strokeStyle = "#d9a41e";
  ctx.lineWidth = 1;
  for (let i = -9; i <= 9; i += 6) {
    ctx.beginPath(); ctx.moveTo(-6, i); ctx.lineTo(6, i); ctx.stroke();
  }
  // husk
  ctx.fillStyle = "#5da24a";
  ctx.beginPath();
  ctx.moveTo(-6, 8); ctx.quadraticCurveTo(-14, 20, -4, 16); ctx.quadraticCurveTo(-2, 10, -1, 6);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, 8); ctx.quadraticCurveTo(14, 20, 4, 16); ctx.quadraticCurveTo(2, 10, 1, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// --- A golden corn cob: the rare one, riding high on a jump arc — bigger, glowing, worth +100.
// Centre at (x, y), bobbing and pulsing.
export function goldenCorn(ctx, x, y, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3) * 3);
  // halo
  circle(ctx, 0, 0, 25 + Math.sin(t * 5) * 3, "rgba(255,217,59,0.20)");
  circle(ctx, 0, 0, 17 + Math.sin(t * 5) * 2, "rgba(255,217,59,0.25)");
  ctx.rotate(0.5);
  ellipse(ctx, 0, 0, 10, 21, "#ffd93b");
  ctx.strokeStyle = "#d9a41e";
  ctx.lineWidth = 1.2;
  for (let i = -13; i <= 13; i += 6.5) {
    ctx.beginPath(); ctx.moveTo(-8, i); ctx.lineTo(8, i); ctx.stroke();
  }
  // husk
  ctx.fillStyle = "#6fbf57";
  ctx.beginPath();
  ctx.moveTo(-8, 10); ctx.quadraticCurveTo(-18, 26, -5, 21); ctx.quadraticCurveTo(-3, 13, -1, 8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, 10); ctx.quadraticCurveTo(18, 26, 5, 21); ctx.quadraticCurveTo(3, 13, 1, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // sparkles
  ctx.fillStyle = "#fff3b0";
  for (let i = 0; i < 3; i++) {
    const a = t * 2.4 + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * 24, sy = y + Math.sin(a) * 18;
    ctx.fillRect(sx - 1, sy - 4, 2, 8);
    ctx.fillRect(sx - 4, sy - 1, 8, 2);
  }
}

// --- The background: autumn sky, sun, clouds, a barn and silo, a tree line, fence posts and the field.
// `scroll` is the world distance in pixels; each layer moves at its own rate.
export function background(ctx, scroll, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#8ec9e8");
  sky.addColorStop(0.7, "#cfe8f5");
  sky.addColorStop(1, "#f7e3bd");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND);
  // sun
  circle(ctx, 852, 74, 30, "#ffd93b");
  circle(ctx, 852, 74, 38, "rgba(255,217,59,0.25)");
  // clouds (far layer)
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 263 - scroll * 0.08) % (W + 240) + W + 240) % (W + 240) - 120;
    const cy = 46 + (i % 3) * 34;
    ellipse(ctx, cx, cy, 34, 13, "rgba(255,255,255,0.9)");
    ellipse(ctx, cx + 24, cy + 3, 24, 10, "rgba(255,255,255,0.9)");
  }
  // barn + silo (mid layer)
  const bx = ((700 - scroll * 0.25) % (W + 420) + W + 420) % (W + 420) - 260;
  rect(ctx, bx, GROUND - 118, 120, 118, "#b3402f");
  ctx.fillStyle = "#8c2f23";
  ctx.beginPath();
  ctx.moveTo(bx - 8, GROUND - 118); ctx.lineTo(bx + 60, GROUND - 158); ctx.lineTo(bx + 128, GROUND - 118); ctx.closePath(); ctx.fill();
  rect(ctx, bx + 42, GROUND - 62, 36, 62, "#7c2d12");
  rect(ctx, bx + 132, GROUND - 138, 30, 138, "#c7ccd4");
  ellipse(ctx, bx + 147, GROUND - 138, 15, 8, "#9aa5b1");
  // tree line (mid layer): autumn blobs on trunks
  for (let i = 0; i < 9; i++) {
    const tx = ((i * 151 - scroll * 0.4) % (W + 160) + W + 160) % (W + 160) - 80;
    const s = 0.8 + (i % 4) * 0.14;
    rect(ctx, tx - 3, GROUND - 52 * s, 6, 52 * s, "#6f4218");
    const cols = ["#d97706", "#ea580c", "#b3541e", "#e8a33d"];
    circle(ctx, tx, GROUND - 66 * s, 22 * s, cols[i % 4]);
    circle(ctx, tx - 15 * s, GROUND - 54 * s, 15 * s, cols[(i + 1) % 4]);
    circle(ctx, tx + 15 * s, GROUND - 54 * s, 15 * s, cols[(i + 2) % 4]);
  }
  // ground
  ctx.fillStyle = "#79a84b";
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#67953d";
  ctx.fillRect(0, GROUND, W, 8);
  // dirt track the turkey runs on
  ctx.fillStyle = "#c9a35f";
  ctx.fillRect(0, GROUND + 26, W, 30);
  ctx.fillStyle = "rgba(0,0,0,0.06)";
  for (let i = 0; i < 12; i++) {
    const dx = ((i * 97 - scroll) % (W + 60) + W + 60) % (W + 60) - 30;
    ctx.fillRect(dx, GROUND + 34 + (i % 3) * 6, 22, 3);
  }
  // grass tufts (near layer)
  ctx.strokeStyle = "#5c8a37";
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const gx = ((i * 71 - scroll * 1.0) % (W + 40) + W + 40) % (W + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(gx, GROUND + 20); ctx.lineTo(gx - 3, GROUND + 10);
    ctx.moveTo(gx + 4, GROUND + 20); ctx.lineTo(gx + 5, GROUND + 9);
    ctx.stroke();
  }
}

// The freedom gate at the end of the run: two posts and a banner, forest behind. Left edge at (x, ...).
export function gate(ctx, x) {
  rect(ctx, x, GROUND - 170, 10, 170, "#6f4218");
  rect(ctx, x + 150, GROUND - 170, 10, 170, "#6f4218");
  ctx.fillStyle = "#177245";
  ctx.fillRect(x - 6, GROUND - 178, 172, 30);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FREEDOM FOREST", x + 80, GROUND - 157);
  // dark green trees behind the gate
  for (let i = 0; i < 4; i++) {
    const tx = x + 22 + i * 38;
    ctx.fillStyle = "#14532d";
    ctx.beginPath();
    ctx.moveTo(tx, GROUND - 60); ctx.lineTo(tx + 16, GROUND - 118); ctx.lineTo(tx + 32, GROUND - 60); ctx.closePath(); ctx.fill();
  }
}
