// Gobble Run — The Great Turkey Escape.
// A one-button-and-duck runner: you are the turkey, it is the day before Thanksgiving, and the farmer
// is right behind you with a fork. Jump the ovens, hay bales, fences and haystack towers, duck the
// flying carving knives, and reach the Freedom Forest gate at 450 m. The run keeps speeding up,
// obstacles start arriving in pairs, knives start arriving in pairs too, a double-width long oven
// joins late, and every 100 m the farmer surges. Corn is worth more in a streak (eat several in a
// row for ×2 and ×3), a rare golden cob rides high on some jump arcs for +100, every clean 50 m
// stretch pays +60, and clearing an obstacle by a whisker pays a CLOSE! bonus — so the bravest,
// tidiest line is also the best-paid one.
//
//   Space / ↑ / W or click — jump, again in mid-air to flap (double jump)
//   ↓ / S (hold) — duck under knives, or dive faster when airborne
//   Enter — start / restart · M — mute
//
// The world is plain canvas and code-drawn sprites (draw.js) with synthesized sound (audio.js):
// no images, no audio files, no network.

import { GROUND, H, W, background, corn as drawCorn, farmer, fence, gate, goldenCorn, hay, haystack, knife, longOven, oven, turkey } from "./draw.js";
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
  S.golden = 0; // golden cobs eaten
  S.clean = 0; // clean-stretch bonuses earned
  S.nextCleanAt = 50 * PX_PER_M; // world x where the next clean 50 m bonus pays
  S.squash = 0; // seconds of landing squash left
  S.streak = 0; // corn eaten since the last bump — the multiplier climbs with it
  S.bestStreak = 0;
  S.nearMiss = 0; // obstacles cleared by a whisker
  S.dodged = 0;
  S.score = 0;
  S.popups = []; // floating score text {x, y, text, color, born}
  S.parts = []; // dust and corn-sparkle particles {x, y, vx, vy, born, life, color, r}
  S.banner = null; // milestone banner {text, sub, until}
  S.milestone = 0; // how many 100 m marks have been celebrated (and surged at)
  S.surge = 0; // seconds of extra farmer speed left after a milestone
  S.dust = 0; // seconds until the next running-dust puff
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
  longoven: { w: 104, h: 56, draw: longOven }, // the wide one: two stoves bolted together
  hay: { w: 60, h: 34, draw: hay },
  fence: { w: 56, h: 40, draw: fence },
  stack: { w: 58, h: 78, draw: haystack }, // the tall one: a committed jump, or jump + flap
  knife: { w: 66, h: 14, flyY: GROUND - 58, draw: null }, // drawn specially below
};

// Corn placement for one obstacle: an arc over a jumpable obstacle, a low row after a knife,
// or now and then a low row on open ground. Now and then the arc's apex cob is a golden one,
// riding higher than the rest: only a full, committed jump reaches it, and it pays +100.
function placeCorn(kind, wx) {
  const rng = S.rng;
  if (kind !== "knife" && rng() < 0.55) {
    const mid = wx + OBSTACLES[kind].w / 2;
    const goldenApex = rng() < 0.25;
    for (let i = -1; i <= 1; i++) {
      if (i === 0 && goldenApex) S.pickups.push({ wx: mid, y: GROUND - 140, taken: false, golden: true });
      else S.pickups.push({ wx: mid + i * 38, y: GROUND - 96 - (i === 0 ? 26 : 0), taken: false });
    }
  } else if (kind === "knife" && rng() < 0.6) {
    for (let i = 0; i < 4; i++) S.pickups.push({ wx: wx + 90 + i * 38, y: GROUND - 34, taken: false });
  } else if (rng() < 0.3) {
    for (let i = 0; i < 3; i++) S.pickups.push({ wx: wx + 150 + i * 38, y: GROUND - 34, taken: false });
  }
}

function spawn() {
  const rng = S.rng;
  const distM = S.scroll / PX_PER_M;
  const roll = rng();
  // The mix hardens as the run goes on: haystacks join after 60 m, jumpable pairs after 110 m,
  // knife pairs after 200 m and the long double oven after 250 m.
  let kind;
  if (roll < 0.27) kind = "oven";
  else if (roll < 0.50) kind = "hay";
  else if (roll < 0.68) kind = "fence";
  else if (roll < 0.80) kind = distM > 60 ? "stack" : "knife";
  else if (roll < 0.88) kind = distM > 250 ? "longoven" : "knife";
  else kind = "knife";
  const wx = S.nextSpawn;
  S.items.push({ wx, kind, passed: false, hit: false });
  let advance = OBSTACLES[kind].w;
  let cornAt = wx; // where this spawn's corn is anchored
  if (kind === "knife" && distM > 200 && rng() < 0.4) {
    // A knife pair: a second blade close behind the first — stay low for both. The reward
    // row trails the second blade, so the corn waits until you are safely past the pair.
    const wx2 = wx + 300 + rng() * 60;
    S.items.push({ wx: wx2, kind: "knife", passed: false, hit: false });
    advance = wx2 + OBSTACLES.knife.w - wx;
    cornAt = wx2;
  } else if (kind !== "knife" && distM > 110 && rng() < 0.34) {
    // A pair: a second jumpable obstacle close behind the first — land in the gap and go again,
    // or flap straight over both.
    const kind2 = ["oven", "hay", "fence"][Math.floor(rng() * 3)];
    const wx2 = wx + OBSTACLES[kind].w + 240 + rng() * 70;
    S.items.push({ wx: wx2, kind: kind2, passed: false, hit: false });
    placeCorn(kind2, wx2);
    advance = wx2 + OBSTACLES[kind2].w - wx;
  }
  placeCorn(kind, cornAt);
  // The breathing room between obstacles shrinks the further the run gets.
  const tight = Math.min(200, distM * 0.55);
  S.nextSpawn = wx + advance + 380 - tight + rng() * 240;
}

// The corn multiplier a streak is worth right now: ×1, then ×2 from 3, ×3 from 6.
function streakMult() {
  return S.streak >= 6 ? 3 : S.streak >= 3 ? 2 : 1;
}

// Floating score text at a screen position, and a little burst of corn-gold sparkles.
function popup(x, y, text, color) {
  S.popups.push({ x, y, text, color, born: t });
}
function burst(x, y) {
  for (let i = 0; i < 7; i++) {
    const a = S.rng() * Math.PI * 2;
    const sp = 40 + S.rng() * 90;
    S.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, born: t, life: 0.45, color: "#f5c542", r: 2.5 });
  }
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
  S.streak = 0; // a bump breaks the corn streak
  S.nextCleanAt = S.scroll + 50 * PX_PER_M; // ... and restarts the clean stretch
  S.invuln = 1.1;
  S.slow = 0.8;
  popup(TURKEY_X + 6, S.y - 92, "OUCH!", "#c1272d");
  sfx.hit();
  if (S.hearts <= 0) return endRun("caught");
}

// The letter the run earns: an escape is graded on score, a capture on how far the turkey got.
function grade() {
  if (overKind === "escaped") {
    // Calibrated on autopilot escapes: a strong full run lands near 7,250 (one bump) to 8,060
    // (flawless) — the clean-stretch and golden-corn bonuses raised the ceiling from v2's 5,500.
    return S.score >= 6800 ? "S" : S.score >= 5800 ? "A" : S.score >= 4500 ? "B" : S.score >= 3200 ? "C" : "D";
  }
  const d = S.scroll / PX_PER_M;
  return d >= 380 ? "A" : d >= 300 ? "B" : d >= 200 ? "C" : d >= 100 ? "D" : "E";
}

function endRun(kind) {
  overKind = kind;
  screen = "over";
  S.overAt = t;
  best = Math.max(best, Math.floor(S.score));
  if (kind === "caught") sfx.caught(); else sfx.escaped();
  status.textContent = kind === "caught"
    ? `Caught! Score ${Math.floor(S.score)}, distance ${Math.floor(S.scroll / PX_PER_M)} metres, grade ${grade()}. Press Enter to run again.`
    : `Escaped to the Freedom Forest! Score ${Math.floor(S.score)}, grade ${grade()}. Press Enter to run again.`;
}

function startRun() {
  reset((Math.random() * 1e9) >>> 0);
  screen = "play";
  sfx.click();
  status.textContent = "Running! Space to jump, down arrow to duck.";
}

const MILESTONES = [100, 200, 300, 400];

function step(dt) {
  t += dt;
  if (screen !== "play") return;
  // The run keeps speeding up: a gentle 270 px/s at the barn door, 480 px/s near the gate.
  S.speed = 270 + Math.min(210, (S.scroll / PX_PER_M) * 0.5);
  const speedMul = S.slow > 0 ? 0.55 : 1;
  S.scroll += S.speed * speedMul * dt;
  S.slow = Math.max(0, S.slow - dt);
  S.invuln = Math.max(0, S.invuln - dt);
  const distM = S.scroll / PX_PER_M;

  // Every 100 m is a little ceremony: a banner, a fanfare — and the farmer surges for 3 seconds.
  if (S.milestone < MILESTONES.length && distM >= MILESTONES[S.milestone]) {
    const m = MILESTONES[S.milestone];
    S.milestone += 1;
    S.surge = 3;
    S.banner = {
      text: `${m} m!`,
      sub: m === 400 ? "The gate is in sight — don't look back!" : "The farmer surges — keep moving!",
      until: t + 1.6,
    };
    sfx.milestone();
  }
  S.surge = Math.max(0, S.surge - dt);
  S.squash = Math.max(0, S.squash - dt);

  // Every clean 50 m — no bump since the last one paid — is worth +60: the scoreboard rewards
  // the tidy runner, not just the fast one.
  if (S.scroll >= S.nextCleanAt) {
    S.clean += 1;
    S.score += 60;
    S.nextCleanAt += 50 * PX_PER_M;
    popup(TURKEY_X + 10, S.y - 112, "CLEAN +60", "#177245");
    sfx.clean();
  }

  // Turkey vertical physics, with a puff of dust on landing.
  const wasAir = S.y < GROUND;
  if (S.y < GROUND || S.vy < 0) {
    S.vy += GRAVITY * (S.duckHeld ? 2.6 : 1) * dt;
    S.y += S.vy * dt;
    if (S.y >= GROUND) {
      S.y = GROUND; S.vy = 0; S.jumps = 0;
      if (wasAir) {
        S.squash = 0.13; // a brief squash on touchdown
        for (let i = 0; i < 4; i++) {
          S.parts.push({ x: TURKEY_X - 14 + i * 9, y: GROUND - 2, vx: -30 - S.rng() * 50, vy: -16 - S.rng() * 26, born: t, life: 0.35, color: "rgba(160,125,70,0.8)", r: 3 });
        }
      }
    }
  }
  // Running dust kicked up behind the turkey.
  if (S.y >= GROUND) {
    S.dust -= dt;
    if (S.dust <= 0) {
      S.dust = 0.09;
      S.parts.push({ x: TURKEY_X - 24, y: GROUND - 2, vx: -60 - S.rng() * 40, vy: -20 - S.rng() * 30, born: t, life: 0.4, color: "rgba(160,125,70,0.7)", r: 3 });
    }
  }

  // The farmer always closes in — faster while he surges; corn and clean dodges buy the lead back.
  S.gap -= (S.surge > 0 ? 10 : 5.5) * dt;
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
    const overlap = myR > l && myL < r;
    if (overlap && !(box.bot > top && box.top < bot)) {
      // Alongside the turkey without touching it: remember the smallest vertical gap — skimming
      // over a fence or ducking under a knife is what the CLOSE! bonus is paid on.
      const gapV = box.bot <= top ? top - box.bot : box.top - bot;
      it.minClear = Math.min(it.minClear ?? Infinity, gapV);
    }
    if (!it.passed && r < myL) {
      it.passed = true;
      S.dodged += 1;
      S.score += 10;
      S.gap = Math.min(330, S.gap + 5);
      if (it.minClear !== undefined && it.minClear < 34) {
        S.nearMiss += 1;
        S.score += 15;
        popup(TURKEY_X + 10, S.y - 96, "CLOSE! +15", "#c1272d");
        sfx.nearMiss();
      }
    }
    if (overlap && box.bot > top && box.top < bot) {
      it.hit = true;
      hit();
      if (screen !== "play") return;
    }
  }
  S.items = S.items.filter((it) => it.wx - S.scroll > -160);

  // Corn pickups: each one extends the streak, and the streak sets the price. A golden cob
  // pays a flat +100 and buys back more of the lead, but it still counts toward the streak.
  for (const p of S.pickups) {
    if (p.taken) continue;
    const dx = p.wx - turkeyWX;
    const dy = p.y - (S.y - 30);
    if (Math.abs(dx) < 40 && Math.abs(dy) < 44) {
      p.taken = true;
      S.corn += 1;
      S.streak += 1;
      S.bestStreak = Math.max(S.bestStreak, S.streak);
      if (p.golden) {
        S.golden += 1;
        S.score += 100;
        S.gap = Math.min(330, S.gap + 30);
        popup(p.wx - S.scroll, p.y - 30, "GOLDEN +100", "#b8860b");
        burst(p.wx - S.scroll, p.y);
        burst(p.wx - S.scroll, p.y);
        sfx.golden();
      } else {
        const pts = 25 * streakMult();
        S.score += pts;
        S.gap = Math.min(330, S.gap + 22);
        popup(p.wx - S.scroll, p.y - 28, streakMult() > 1 ? `+${pts} ×${streakMult()}` : `+${pts}`, "#a8740a");
        burst(p.wx - S.scroll, p.y);
        sfx.corn(S.streak);
      }
    }
  }
  S.pickups = S.pickups.filter((p) => !p.taken && p.wx - S.scroll > -80);

  // Retire spent popups and particles.
  S.popups = S.popups.filter((p) => t - p.born < 0.9);
  S.parts = S.parts.filter((p) => t - p.born < p.life);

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
  // the corn streak, once it is worth money
  if (S.streak >= 2) pill(404, 56, 150, "STREAK", `${S.streak} · ×${streakMult()}`);
  ctx.fillStyle = "#ffffff";
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(isMuted() ? "M: sound off" : "M: sound on", W - 16, H - 12);
  // progress track along the bottom: how much farm is left, and the gate at the end of it
  const px = 16, pw = W - 32, py = H - 32;
  ctx.fillStyle = "rgba(23,19,14,0.5)";
  ctx.beginPath();
  ctx.roundRect(px, py, pw, 8, 4);
  ctx.fill();
  ctx.fillStyle = "#e8a33d";
  ctx.beginPath();
  ctx.roundRect(px, py, pw * Math.min(1, S.scroll / PX_PER_M / GOAL_M), 8, 4);
  ctx.fill();
  ctx.fillStyle = "#177245";
  ctx.fillRect(px + pw - 4, py - 3, 4, 14);
}

function drawWorld() {
  background(ctx, S.scroll, t);
  // the freedom gate near the goal
  const gateX = GOAL_M * PX_PER_M - S.scroll;
  if (gateX < W + 40 && gateX > -220) gate(ctx, gateX);
  for (const p of S.pickups) {
    const sx = p.wx - S.scroll;
    if (sx > -40 && sx < W + 40) {
      if (p.golden) goldenCorn(ctx, sx, p.y, t + p.wx * 0.01);
      else drawCorn(ctx, sx, p.y, t + p.wx * 0.01);
    }
  }
  for (const it of S.items) {
    const sx = it.wx - S.scroll;
    if (sx < -120 || sx > W + 120 || it.hit) continue;
    if (it.kind === "knife") knife(ctx, sx + 34, OBSTACLES.knife.flyY, t * 6 + it.wx);
    else OBSTACLES[it.kind].draw(ctx, sx + OBSTACLES[it.kind].w / 2, GROUND);
  }
  // the farmer, closing in from the left — with speed lines while he surges
  const farmerX = TURKEY_X - S.gap;
  if (farmerX > -70) farmer(ctx, farmerX, GROUND, S.scroll * 0.09);
  if (S.surge > 0 && farmerX > -70) {
    ctx.strokeStyle = "rgba(193,39,45,0.65)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const ly = GROUND - 26 - i * 17;
      ctx.beginPath();
      ctx.moveTo(farmerX - 18, ly);
      ctx.lineTo(farmerX - 48 - (i % 2) * 12, ly);
      ctx.stroke();
    }
  }
  // speed streaks behind the turkey once the run is truly motoring
  if (screen === "play" && S.speed > 390) {
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ly = GROUND - 18 - i * 22 - ((t * 7 + i * 13) % 5);
      ctx.beginPath();
      ctx.moveTo(TURKEY_X - 52, ly);
      ctx.lineTo(TURKEY_X - 52 - (26 + ((i * 37) % 30)), ly);
      ctx.stroke();
    }
  }
  // the turkey (blinking while invulnerable, squashing briefly on landing)
  const blink = S.invuln > 0 && Math.floor(t * 14) % 2 === 0;
  if (!blink) {
    const ducking = S.duckHeld && S.y >= GROUND;
    turkey(ctx, TURKEY_X, S.y, S.scroll * 0.085, ducking, S.jumps === 2 && S.y < GROUND, 1 - 0.18 * (S.squash / 0.13));
  }
  // particles: running dust, landing puffs, corn sparkles
  for (const p of S.parts) {
    const age = t - p.born;
    if (age > p.life) continue;
    ctx.globalAlpha = 1 - age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * age, p.y + p.vy * age + 150 * age * age, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // floating score text, rising and fading
  ctx.textAlign = "center";
  for (const p of S.popups) {
    const age = t - p.born;
    if (age > 0.9) continue;
    ctx.globalAlpha = age < 0.6 ? 1 : 1 - (age - 0.6) / 0.3;
    ctx.fillStyle = p.color;
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(p.text, p.x, p.y - age * 34);
  }
  ctx.globalAlpha = 1;
  // the farmer is close enough to grab: the edges of the world close in, pulsing red
  if (screen === "play" && S.gap < 105) {
    const a = ((105 - S.gap) / 105) * (0.20 + 0.07 * Math.sin(t * 9));
    ctx.fillStyle = `rgba(193,39,45,${a.toFixed(3)})`;
    ctx.fillRect(0, 0, W, 22);
    ctx.fillRect(0, H - 22, W, 22);
    ctx.fillRect(0, 0, 22, H);
    ctx.fillRect(W - 22, 0, 22, H);
  }
  drawHUD();
  // the milestone banner, big and brief
  if (S.banner && t < S.banner.until) {
    ctx.globalAlpha = Math.min(1, (S.banner.until - t) / 0.4);
    ctx.textAlign = "center";
    ctx.fillStyle = "#b3402f";
    ctx.font = "900 54px system-ui, sans-serif";
    ctx.fillText(S.banner.text, W / 2, 152);
    ctx.fillStyle = "#453f35";
    ctx.font = "600 17px system-ui, sans-serif";
    ctx.fillText(S.banner.sub, W / 2, 180);
    ctx.globalAlpha = 1;
  }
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
  panel(620, 396);
  ctx.fillStyle = "#b3402f";
  ctx.font = "900 64px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GOBBLE RUN", W / 2, 156);
  ctx.fillStyle = "#453f35";
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.fillText("The Great Turkey Escape", W / 2, 188);
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillText("Thanksgiving is tomorrow. The farmer has a fork, a hot oven", W / 2, 230);
  ctx.fillText("and 450 metres of farmyard. You have wings. Run.", W / 2, 254);
  ctx.fillStyle = "#17130e";
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillText("SPACE / ↑ — jump · jump again to flap · ↓ — duck the knives", W / 2, 290);
  ctx.fillText("Chain corn for streak bonuses up to ×3 · golden corn pays +100", W / 2, 314);
  ctx.fillText("Clean 50 m stretches pay +60. Every 100 m the farmer surges.", W / 2, 338);
  ctx.fillStyle = "#c1272d";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 110, 358, 220, 48, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 19px system-ui, sans-serif";
  ctx.fillText("START RUNNING", W / 2, 389);
  if (best > 0) {
    ctx.fillStyle = "#6f6a61";
    ctx.font = "14px system-ui, sans-serif";
    ctx.fillText(`Best score so far: ${best}`, W / 2, 440);
  }
}

// One row of the end-screen breakdown: a small label, a bold value right-aligned to its column.
function statRow(x, y, label, value, valueRight) {
  ctx.fillStyle = "#8a8378";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(label, x, y);
  ctx.fillStyle = "#17130e";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(value, valueRight, y);
}

function drawOver() {
  drawWorld();
  panel(600, 400);
  ctx.textAlign = "center";
  if (overKind === "escaped") {
    ctx.fillStyle = "#177245";
    ctx.font = "900 52px system-ui, sans-serif";
    ctx.fillText("ESCAPED!", W / 2, 148);
    ctx.fillStyle = "#453f35";
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillText("You made it to the Freedom Forest. No dinner table for you —", W / 2, 184);
    ctx.fillText("the farmer is having lentils this year.", W / 2, 208);
  } else {
    ctx.fillStyle = "#b3402f";
    ctx.font = "900 52px system-ui, sans-serif";
    ctx.fillText("CAUGHT!", W / 2, 148);
    ctx.fillStyle = "#453f35";
    ctx.font = "17px system-ui, sans-serif";
    ctx.fillText(S.hearts <= 0 ? "Three bumps too many — the farmer finally got his hands on you."
      : "The farmer closed the gap and grabbed you by the tail feathers.", W / 2, 184);
    ctx.fillText("The oven is already warm. It was a good run.", W / 2, 208);
  }
  // the run, itemised: what was scored, how it was scored, and the grade it earned
  const lx = W / 2 - 252, lv = W / 2 - 28, rx = W / 2 + 36, rv = W / 2 + 252;
  statRow(lx, 244, "SCORE", String(Math.floor(S.score)), lv);
  statRow(rx, 244, "GRADE", grade(), rv);
  statRow(lx, 274, "DISTANCE", `${Math.floor(S.scroll / PX_PER_M)} m`, lv);
  statRow(rx, 274, "CORN", `${S.corn} · best streak ${S.bestStreak}`, rv);
  statRow(lx, 304, "DODGED", String(S.dodged), lv);
  statRow(rx, 304, "CLOSE CALLS", String(S.nearMiss), rv);
  statRow(lx, 334, "GOLDEN CORN", String(S.golden), lv);
  statRow(rx, 334, "CLEAN BONUSES", `${S.clean} · +${S.clean * 60}`, rv);
  ctx.fillStyle = "#c1272d";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 100, 356, 200, 44, 12);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RUN AGAIN", W / 2, 384);
  ctx.fillStyle = "#6f6a61";
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillText(best > Math.floor(S.score) ? `Click or press Enter · Best score so far: ${best}` : "Click or press Enter", W / 2, 428);
  ctx.textAlign = "left";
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
  state: () => ({
    screen, score: Math.floor(S.score), distM: Math.floor(S.scroll / PX_PER_M), hearts: S.hearts, gap: Math.round(S.gap),
    corn: S.corn, golden: S.golden, clean: S.clean, streak: S.streak, bestStreak: S.bestStreak, nearMiss: S.nearMiss, dodged: S.dodged,
    milestone: S.milestone, surge: S.surge > 0, grade: screen === "over" ? grade() : null,
  }),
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
