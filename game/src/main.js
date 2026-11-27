// Gobble Run — The Great Turkey Escape.
// A one-button-and-duck runner: you are the turkey, it is the day before Thanksgiving, and the farmer
// is right behind you with a fork. Jump the ovens, hay bales and fences, duck the flying carving
// knives, grab corn to keep your legs (and your lead), and reach the Freedom Forest gate at 450 m.
//
//   Space / ↑ / W or click — jump, again in mid-air to flap (double jump)
//   ↓ / S (hold) — duck under knives, or dive faster when airborne
//   Enter — start / restart · M — mute
//
// The world is plain canvas and code-drawn sprites (draw.js) with synthesized sound (audio.js):
// no images, no audio files, no network.

import { GROUND, H, W, background, corn as drawCorn, farmer, fence, gate, hay, knife, oven, turkey } from "./draw.js";
import { isMuted, sfx, toggleMute } from "./audio.js";

const GOAL_M = 450; // metres to the Freedom Forest gate
const PX_PER_M = 50;
const TURKEY_X = 230;
const GRAVITY = 2100;
const JUMP_V = 830;
const FLAP_V = 720;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const status = document.getElementById("status");

// A seeded random, reset each run, so a run is a run (and screenshots are reproducible).
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let screen = "title"; // title | play | over
let overKind = "caught";
let best = 0;
let t = 0; // seconds, for animation phases

const S = {}; // run state
function reset(seed) {
  S.rng = mulberry32(seed);
  S.scroll = 0; // world pixels travelled
  S.speed = 270;
  S.y = GROUND; // turkey feet
  S.vy = 0;
  S.jumps = 0;
  S.duckHeld = false;
  S.hearts = 3;
  S.gap = 300; // pixels between the farmer and the turkey
  S.corn = 0;
  S.dodged = 0;
  S.score = 0;
  S.invuln = 0; // seconds of grace after a hit
  S.slow = 0; // seconds of stumble after a hit
  S.items = []; // obstacles {wx, kind, passed, hit}
  S.pickups = []; // corn {wx, y, taken}
  S.nextSpawn = 700; // world x of the next obstacle
  S.overAt = 0;
}
reset(20261127);

const OBSTACLES = {
  oven: { w: 60, h: 56, draw: oven },
  hay: { w: 60, h: 34, draw: hay },
  fence: { w: 56, h: 40, draw: fence },
  knife: { w: 66, h: 14, flyY: GROUND - 58, draw: null }, // drawn specially below
};

function spawn() {
  const rng = S.rng;
  const roll = rng();
  const kind = roll < 0.30 ? "oven" : roll < 0.55 ? "hay" : roll < 0.78 ? "fence" : "knife";
  const wx = S.nextSpawn;
  S.items.push({ wx, kind, passed: false, hit: false });
  // Sometimes a corn arc over a jumpable obstacle, or a low row after a knife.
  if (kind !== "knife" && rng() < 0.55) {
    const mid = wx + OBSTACLES[kind].w / 2;
    for (let i = -1; i <= 1; i++) {
      S.pickups.push({ wx: mid + i * 38, y: GROUND - 96 - (i === 0 ? 26 : 0), taken: false });
    }
  } else if (kind === "knife" && rng() < 0.6) {
    for (let i = 0; i < 4; i++) S.pickups.push({ wx: wx + 90 + i * 38, y: GROUND - 34, taken: false });
  } else if (rng() < 0.3) {
    for (let i = 0; i < 3; i++) S.pickups.push({ wx: wx + 150 + i * 38, y: GROUND - 34, taken: false });
  }
  const tight = Math.min(120, S.scroll / PX_PER_M * 0.25);
  S.nextSpawn = wx + OBSTACLES[kind].w + 330 - tight + rng() * 230;
}

function turkeyBox() {
  const ducking = S.duckHeld && S.y >= GROUND;
  const h = ducking ? 38 : 62;
  return { l: TURKEY_X - 22, r: TURKEY_X + 28, top: S.y - h, bot: S.y - 4 };
}

function hit() {
  if (S.invuln > 0) return;
  S.hearts -= 1;
  S.gap -= 85;
  S.invuln = 1.1;
  S.slow = 0.8;
  sfx.hit();
  if (S.hearts <= 0) return endRun("caught");
}

function endRun(kind) {
  overKind = kind;
  screen = "over";
  S.overAt = t;
  best = Math.max(best, Math.floor(S.score));
  if (kind === "caught") sfx.caught(); else sfx.escaped();
  status.textContent = kind === "caught"
    ? `Caught! Score ${Math.floor(S.score)}, distance ${Math.floor(S.scroll / PX_PER_M)} metres. Press Enter to run again.`
    : `Escaped to the Freedom Forest! Score ${Math.floor(S.score)}. Press Enter to run again.`;
}

function startRun() {
  reset((Math.random() * 1e9) >>> 0);
  screen = "play";
  sfx.click();
  status.textContent = "Running! Space to jump, down arrow to duck.";
}

function step(dt) {
  t += dt;
  if (screen !== "play") return;
  const distM = S.scroll / PX_PER_M;
  S.speed = 270 + Math.min(160, distM * 0.36);
  const speedMul = S.slow > 0 ? 0.55 : 1;
  S.scroll += S.speed * speedMul * dt;
  S.slow = Math.max(0, S.slow - dt);
  S.invuln = Math.max(0, S.invuln - dt);

  // Turkey vertical physics.
  if (S.y < GROUND || S.vy < 0) {
    S.vy += GRAVITY * (S.duckHeld ? 2.6 : 1) * dt;
    S.y += S.vy * dt;
    if (S.y >= GROUND) { S.y = GROUND; S.vy = 0; S.jumps = 0; }
  }

  // The farmer always closes in; corn and clean dodges buy the lead back.
  S.gap -= 5.5 * dt;
  if (S.gap < 46) return endRun("caught");

  // Spawning ahead of the view.
  while (S.nextSpawn < S.scroll + W + 260) spawn();

  const box = turkeyBox();
  const turkeyWX = S.scroll + TURKEY_X;

  // Obstacles: collisions and clean passes.
  for (const it of S.items) {
    const o = OBSTACLES[it.kind];
    const sx = it.wx - S.scroll;
    if (sx < -120 || it.hit) continue;
    let l, r, top, bot;
    if (it.kind === "knife") {
      l = it.wx - 34; r = it.wx + 32; top = o.flyY - 7; bot = o.flyY + 7;
    } else {
      l = it.wx; r = it.wx + o.w; top = GROUND - o.h; bot = GROUND;
    }
    const myL = turkeyWX - 22, myR = turkeyWX + 28;
    if (!it.passed && r < myL) {
      it.passed = true;
      S.dodged += 1;
      S.score += 10;
      S.gap = Math.min(330, S.gap + 5);
    }
    if (myR > l && myL < r && box.bot > top && box.top < bot) {
      it.hit = true;
      hit();
      if (screen !== "play") return;
    }
  }
  S.items = S.items.filter((it) => it.wx - S.scroll > -160);

  // Corn pickups.
  for (const p of S.pickups) {
    if (p.taken) continue;
    const dx = p.wx - turkeyWX;
    const dy = p.y - (S.y - 30);
    if (Math.abs(dx) < 40 && Math.abs(dy) < 44) {
      p.taken = true;
      S.corn += 1;
      S.score += 25;
      S.gap = Math.min(330, S.gap + 22);
      sfx.corn();
    }
  }
  S.pickups = S.pickups.filter((p) => !p.taken && p.wx - S.scroll > -80);

  S.score += (S.speed * speedMul * dt / PX_PER_M) * 2;

  // The gate: cross it and the turkey is free.
  if (S.scroll / PX_PER_M >= GOAL_M) endRun("escaped");
}

function jump() {
  if (screen === "title") return startRun();
  if (screen === "over") {
    if (t - S.overAt > 0.6) startRun();
    return;
  }
  if (S.y >= GROUND) {
    S.vy = -JUMP_V;
    S.jumps = 1;
    sfx.jump();
  } else if (S.jumps === 1) {
    S.vy = -FLAP_V;
    S.jumps = 2;
    sfx.flap();
  }
}

// ---------- Drawing ----------

function pill(x, y, w, label, value) {
  ctx.fillStyle = "rgba(23,19,14,0.72)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 34, 9);
  ctx.fill();
  ctx.fillStyle = "#f7e3bd";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x + 12, y + 21);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 17px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(value, x + w - 12, y + 22);
}

function drawHUD() {
  pill(16, 14, 168, "SCORE", String(Math.floor(S.score)));
  pill(196, 14, 196, "DISTANCE", `${Math.floor(S.scroll / PX_PER_M)} / ${GOAL_M} m`);
  pill(404, 14, 128, "CORN", String(S.corn));
  // hearts
  ctx.font = "21px system-ui, sans-serif";
  ctx.textAlign = "left";
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < S.hearts ? "#e0245e" : "rgba(23,19,14,0.3)";
    ctx.fillText("♥", 548 + i * 26, 38);
  }
  // farmer meter
  const mx = 640, mw = 304;
  ctx.fillStyle = "rgba(23,19,14,0.72)";
  ctx.beginPath();
  ctx.roundRect(mx, 14, mw, 34, 9);
  ctx.fill();
  ctx.fillStyle = "#f7e3bd";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.fillText("FARMER", mx + 12, 35);
  const frac = Math.max(0, Math.min(1, (S.gap - 46) / (330 - 46)));
  ctx.fillStyle = frac < 0.25 ? "#e0245e" : "#e8a33d";
  ctx.beginPath();
  ctx.roundRect(mx + 76, 23, (mw - 88) * frac, 16, 6);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(isMuted() ? "M: sound off" : "M: sound on", W - 16, H - 12);
}

function drawWorld() {
  background(ctx, S.scroll, t);
  // the freedom gate near the goal
  const gateX = GOAL_M * PX_PER_M - S.scroll;
  if (gateX < W + 40 && gateX > -220) gate(ctx, gateX);
  for (const p of S.pickups) {
    const sx = p.wx - S.scroll;
    if (sx > -40 && sx < W + 40) drawCorn(ctx, sx, p.y, t + p.wx * 0.01);
  }
  for (const it of S.items) {
    const sx = it.wx - S.scroll;
    if (sx < -120 || sx > W + 120 || it.hit) continue;
    if (it.kind === "knife") knife(ctx, sx + 34, OBSTACLES.knife.flyY, t * 6 + it.wx);
    else OBSTACLES[it.kind].draw(ctx, sx + OBSTACLES[it.kind].w / 2, GROUND);
  }
  // the farmer, closing in from the left
  const farmerX = TURKEY_X - S.gap;
  if (farmerX > -70) farmer(ctx, farmerX, GROUND, S.scroll * 0.09);
  // the turkey (blinking while invulnerable)
  const blink = S.invuln > 0 && Math.floor(t * 14) % 2 === 0;
  if (!blink) {
    const ducking = S.duckHeld && S.y >= GROUND;
    turkey(ctx, TURKEY_X, S.y, S.scroll * 0.085, ducking, S.jumps === 2 && S.y < GROUND);
  }
  drawHUD();
}

function panel(w, h) {
  ctx.fillStyle = "rgba(23,19,14,0.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fffaf1";
  ctx.beginPath();
  ctx.roundRect((W - w) / 2, (H - h) / 2, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "#e8a33d";
  ctx.lineWidth = 4;
  ctx.stroke();
}

function drawTitle() {
  background(ctx, t * 30, t);
  turkey(ctx, 330, GROUND, t * 7, false, false);
  farmer(ctx, 130, GROUND, t * 7);
  panel(620, 356);
  ctx.fillStyle = "#b3402f";
  ctx.font = "900 64px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GOBBLE RUN", W / 2, 168);
  ctx.fillStyle = "#453f35";
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.fillText("The Great Turkey Escape", W / 2, 200);
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("Thanksgiving is tomorrow. The farmer has a fork, a hot oven", W / 2, 244);
  ctx.fillText("and 450 metres of farmyard. You have wings. Run.", W / 2, 268);
  ctx.fillStyle = "#17130e";
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("SPACE / ↑ — jump · jump again to flap · ↓ — duck the knives", W / 2, 308);
  ctx.fillText("Eat corn to stay ahead. Reach the Freedom Forest gate to win.", W / 2, 332);
  ctx.fillStyle = "#c1272d";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 110, 356, 220, 48, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px system-ui, sans-serif";
  ctx.fillText("START RUNNING", W / 2, 387);
  if (best > 0) {
    ctx.fillStyle = "#6f6a61";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(`Best score so far: ${best}`, W / 2, 434);
  }
}

function drawOver() {
  drawWorld();
  panel(560, 320);
  ctx.textAlign = "center";
  if (overKind === "escaped") {
    ctx.fillStyle = "#177245";
    ctx.font = "900 52px system-ui, sans-serif";
    ctx.fillText("ESCAPED!", W / 2, 196);
    ctx.fillStyle = "#453f35";
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillText("You made it to the Freedom Forest. No dinner table for you —", W / 2, 234);
    ctx.fillText("the farmer is having lentils this year.", W / 2, 258);
  } else {
    ctx.fillStyle = "#b3402f";
    ctx.font = "900 52px system-ui, sans-serif";
    ctx.fillText("CAUGHT!", W / 2, 196);
    ctx.fillStyle = "#453f35";
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillText(S.hearts <= 0 ? "Three bumps too many — the farmer finally got his hands on you."
      : "The farmer closed the gap and grabbed you by the tail feathers.", W / 2, 234);
    ctx.fillText("The oven is already warm. It was a good run.", W / 2, 258);
  }
  ctx.fillStyle = "#17130e";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText(`Score ${Math.floor(S.score)} · Distance ${Math.floor(S.scroll / PX_PER_M)} m · Corn ${S.corn} · Dodged ${S.dodged}`, W / 2, 300);
  ctx.fillStyle = "#c1272d";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 100, 326, 200, 46, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillText("RUN AGAIN", W / 2, 356);
  ctx.fillStyle = "#6f6a61";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText("Click or press Enter", W / 2, 396);
}

function draw() {
  if (screen === "title") drawTitle();
  else if (screen === "play") drawWorld();
  else drawOver();
}

// ---------- Loop and input ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  step(dt);
  draw();
  window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") jump();
  else if (e.code === "ArrowDown" || e.code === "KeyS") S.duckHeld = true;
  else if (e.code === "Enter") {
    if (screen === "title") startRun();
    else if (screen === "over" && t - S.overAt > 0.6) startRun();
  } else if (e.code === "KeyM") toggleMute();
});
window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowDown" || e.code === "KeyS") S.duckHeld = false;
});
canvas.addEventListener("pointerdown", () => jump());

// Hooks for the screenshot script: start a run, read the state, and drive the turkey with the
// same jump and duck the keyboard gives a player, so a screenshot session is a real played run.
window.__turkey = {
  start: startRun,
  jump,
  setDuck(b) { S.duckHeld = b; },
  state: () => ({ screen, score: Math.floor(S.score), distM: Math.floor(S.scroll / PX_PER_M), hearts: S.hearts, gap: Math.round(S.gap) }),
  debug: () => ({
    screen,
    y: S.y,
    vy: S.vy,
    jumps: S.jumps,
    duckHeld: S.duckHeld,
    items: S.items.filter((it) => !it.hit).map((it) => ({ dx: it.wx - S.scroll - TURKEY_X, kind: it.kind })),
  }),
  setDistance(m) { S.scroll = m * PX_PER_M; S.nextSpawn = Math.max(S.nextSpawn, S.scroll + 500); },
  forceOver(kind) { if (screen === "play") endRun(kind); },
};
window.__shotReady = false;
