// Lantern Tide — canvas painter for the lake, the dock, the angler and
// every fish. One fixed 1280x720 stage; the palette walks dawn -> dusk.

export const W = 1280, H = 720, HORIZON = 428;
export const DOCK = { deckY: 562, endX: 348 };
export const ANGLER = { x: 252, feetY: DOCK.deckY };

const STOPS = [ // hour, skyTop, skyMid, skyLow, waterTop, waterDeep, hillFar, hillNear, sun
  [5.5,  '#2c3a6e', '#7a5a8e', '#f2a56b', '#5a6ea8', '#232c52', '#4a4a78', '#2e3358', '#ffb36b'],
  [8,    '#4a90c9', '#9fd0e8', '#ffe3b0', '#4f93b8', '#1f4d6e', '#6a8a9e', '#3d5c52', '#fff0b8'],
  [12,   '#3d8fd1', '#a8dcf2', '#eaf7ff', '#3f9dbd', '#175a7a', '#7aa3a8', '#47755e', '#fffbe0'],
  [16.5, '#4a6ea8', '#d9906a', '#ffc478', '#4a7ea3', '#1e4266', '#6a5a72', '#374a4a', '#ffcf7a'],
  [19.5, '#232048', '#6e4470', '#e8785a', '#3a4a7e', '#161c3d', '#3a3462', '#22264a', '#ff9a5a'],
];
function hexRgb(h) { return [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]; }
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`;
}
export function paletteAt(hour) {
  const h = Math.min(19.5, Math.max(5.5, hour));
  let i = 0;
  while (i < STOPS.length - 2 && h > STOPS[i+1][0]) i++;
  const a = STOPS[i], b = STOPS[i+1];
  const t = (h - a[0]) / (b[0] - a[0]);
  const keys = ['skyTop','skyMid','skyLow','waterTop','waterDeep','hillFar','hillNear','sun'];
  const pal = { sunT: (h - 5.5) / 14 };
  keys.forEach((k, j) => { pal[k] = mix(a[j+1], b[j+1], t); });
  pal.dusk = Math.max(0, (h - 16.5) / 3);
  pal.dawnGlow = Math.max(0, 1 - Math.abs(h - 6.2) / 2.2);
  return pal;
}
export function phaseName(hour) {
  if (hour < 7.5) return '🌅 Dawn';
  if (hour < 11) return '☀️ Morning';
  if (hour < 15) return '🌤️ Midday';
  if (hour < 17.5) return '🌇 Golden hour';
  return '🏮 Dusk';
}

// Deterministic scenery scatter (trees, stars, reeds) — same lake every load.
function scatter(seed, n) {
  let s = seed >>> 0; const out = [];
  for (let i = 0; i < n; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    out.push(s / 4294967296);
  }
  return out;
}
const STARS = scatter(41, 140), PINES_FAR = scatter(97, 90), PINES_NEAR = scatter(53, 60), REEDS = scatter(71, 80);

function pine(ctx, x, baseY, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 1.5, baseY - h * 0.18, 3, h * 0.18);
  for (let i = 0; i < 3; i++) {
    const w = h * (0.42 - i * 0.11), y = baseY - h * (0.14 + i * 0.26);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x, y - h * 0.36);
    ctx.closePath(); ctx.fill();
  }
}

export function drawSky(ctx, pal, t) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, pal.skyTop); g.addColorStop(0.55, pal.skyMid); g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 2);
  // fading stars at the day's edges
  const starA = Math.max(pal.dusk, pal.dawnGlow * 0.7) * 0.85;
  if (starA > 0.03) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = starA * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i)));
      ctx.fillRect(STARS[i*2] * W, STARS[i*2+1] * 240, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun on its arc + halo
  const sx = 180 + pal.sunT * 920, sy = 400 - Math.sin(pal.sunT * Math.PI) * 300;
  const halo = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
  halo.addColorStop(0, pal.sun); halo.addColorStop(0.25, 'rgba(255,190,110,.45)');
  halo.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = halo; ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.arc(sx, sy, 27, 0, Math.PI * 2); ctx.fill();
  // drifting clouds
  ctx.fillStyle = 'rgba(255,244,230,.55)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 263 + t * (4 + i)) % (W + 320)) - 160;
    const cy = 56 + (i % 3) * 52, s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy + 5, 52 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 6, 46 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // birds heading home
  ctx.strokeStyle = 'rgba(30,30,55,.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 310 + t * 26) % (W + 200)) - 100;
    const by = 96 + i * 26 + Math.sin(t * 2 + i) * 5;
    const flap = Math.sin(t * 9 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
  return { sx, sy };
}

export function drawHills(ctx, pal) {
  const ridge = (base, amp, seedOff, color) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, HORIZON);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.004 + seedOff)) * amp
                     - Math.sin(x * 0.011 + seedOff * 2) * amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, HORIZON); ctx.closePath(); ctx.fill();
  };
  ridge(428, 150, 1.3, pal.hillFar);
  for (let i = 0; i < 45; i++) {
    const x = PINES_FAR[i*2] * W;
    const y = 428 - Math.abs(Math.sin(x * 0.004 + 1.3)) * 150 - Math.sin(x * 0.011 + 2.6) * 52;
    pine(ctx, x, y + 14, 26 + PINES_FAR[i*2+1] * 26, pal.hillFar);
  }
  ridge(432, 84, 4.1, pal.hillNear);
  for (let i = 0; i < 30; i++) {
    const x = PINES_NEAR[i*2] * W;
    const y = 432 - Math.abs(Math.sin(x * 0.004 + 4.1)) * 84 - Math.sin(x * 0.011 + 8.2) * 29;
    pine(ctx, x, y + 16, 34 + PINES_NEAR[i*2+1] * 38, pal.hillNear);
  }
}

export function drawWater(ctx, pal, t, sunX) {
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, pal.waterTop); g.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, H - HORIZON);
  // sun glitter column
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 8 + i * 6.4;
    const spread = 26 + i * 3.4;
    const wob = Math.sin(t * 2.2 + i * 1.9) * spread * 0.55;
    const w = spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 2.7 + t * 1.3)));
    ctx.fillStyle = `rgba(255,205,130,${0.34 - i * 0.005})`;
    ctx.fillRect(sunX + wob - w / 2, y, w, 2.6);
  }
  // long wave strokes
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const y = HORIZON + 16 + i * 8.6;
    const x = ((i * 197 + t * (9 + (i % 5) * 3)) % (W + 240)) - 120;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + (i % 4) * 0.022})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 34, y - 3, x + 72, y); ctx.stroke();
  }
  // lily pads with one shy flower
  const pads = [[1052, 622, 30], [1118, 648, 22], [985, 656, 18], [1165, 606, 16]];
  for (const [x, y, r] of pads) {
    ctx.fillStyle = '#2e6b4a';
    ctx.beginPath(); ctx.ellipse(x, y + Math.sin(t + x) * 1.6, r, r * 0.34, 0, 0.4, Math.PI * 2 - 0.4);
    ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - 2, r * 0.45, r * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffb7d5';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(1052 + Math.cos(a) * 7, 614 + Math.sin(a) * 3.4, 7, 4.4, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(1052, 614, 4, 0, Math.PI * 2); ctx.fill();
}

export function drawDockAndAngler(ctx, pal, t, pose) {
  // reflection smudge under the dock
  ctx.fillStyle = 'rgba(10,14,34,.35)';
  ctx.fillRect(0, DOCK.deckY + 26, DOCK.endX + 30, 90);
  // posts
  ctx.fillStyle = '#4a3421';
  for (const x of [36, 150, 262, 332]) ctx.fillRect(x, DOCK.deckY, 15, 118);
  ctx.fillStyle = 'rgba(255,255,255,.1)';
  for (const x of [36, 150, 262, 332]) ctx.fillRect(x, DOCK.deckY + 96, 15, 4);
  // deck planks
  for (let i = 0; i < 9; i++) {
    const x = i * 40;
    ctx.fillStyle = i % 2 ? '#7a5636' : '#86603c';
    ctx.fillRect(x, DOCK.deckY, 38, 17);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, DOCK.deckY + 14, 38, 3);
    ctx.fillStyle = 'rgba(255,220,170,.16)'; ctx.fillRect(x, DOCK.deckY, 38, 2.5);
  }
  ctx.fillStyle = '#5d4026'; ctx.fillRect(0, DOCK.deckY + 17, DOCK.endX, 10);
  // crate + bucket of bait + spare rod
  ctx.fillStyle = '#8a6238'; ctx.fillRect(56, DOCK.deckY - 42, 46, 42);
  ctx.strokeStyle = '#5d4026'; ctx.lineWidth = 3; ctx.strokeRect(56, DOCK.deckY - 42, 46, 42);
  ctx.beginPath(); ctx.moveTo(56, DOCK.deckY - 42); ctx.lineTo(102, DOCK.deckY);
  ctx.moveTo(102, DOCK.deckY - 42); ctx.lineTo(56, DOCK.deckY); ctx.stroke();
  ctx.fillStyle = '#9aa4ae';
  ctx.beginPath(); ctx.moveTo(122, DOCK.deckY - 26); ctx.lineTo(154, DOCK.deckY - 26);
  ctx.lineTo(149, DOCK.deckY); ctx.lineTo(127, DOCK.deckY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4a2f'; ctx.beginPath();
  ctx.ellipse(138, DOCK.deckY - 26, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  // lantern posts (glow grows with dusk + lantern tier)
  const glow = 0.25 + pal.dusk * 0.75 + (pose.lanternTier || 0) * 0.14;
  for (const [lx, ly] of [[24, DOCK.deckY - 118], [330, DOCK.deckY - 104]]) {
    ctx.fillStyle = '#3d2a18'; ctx.fillRect(lx - 3, ly, 6, DOCK.deckY - ly);
    const flick = 0.9 + Math.sin(t * 11 + lx) * 0.1;
    const halo = ctx.createRadialGradient(lx, ly - 12, 2, lx, ly - 12, 74 * glow * flick);
    halo.addColorStop(0, `rgba(255,196,96,${0.75 * glow})`);
    halo.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(lx - 80, ly - 92, 160, 160);
    ctx.fillStyle = '#2e2013'; ctx.fillRect(lx - 10, ly - 26, 20, 5);
    ctx.fillStyle = '#ffca7a'; ctx.fillRect(lx - 8, ly - 21, 16, 19);
    ctx.fillStyle = '#fff3cf'; ctx.fillRect(lx - 4, ly - 17, 8, 11);
    ctx.strokeStyle = '#2e2013'; ctx.lineWidth = 2; ctx.strokeRect(lx - 8, ly - 21, 16, 19);
    // lantern light on the water
    ctx.fillStyle = `rgba(255,190,100,${0.16 * glow})`;
    ctx.beginPath(); ctx.ellipse(lx + 26, DOCK.deckY + 62, 52, 9, 0, 0, Math.PI * 2); ctx.fill();
  }

  // ---- the angler ----
  const ax = ANGLER.x, fy = ANGLER.feetY;
  const lean = pose.lean || 0, bob = Math.sin(t * 1.6) * 1.6;
  const hipY = fy - 62 + bob, shY = fy - 112 + bob, headY = fy - 136 + bob;
  ctx.lineCap = 'round';
  // legs + boots
  ctx.strokeStyle = '#33415e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(ax - 4, hipY); ctx.lineTo(ax - 14, fy - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 6, hipY); ctx.lineTo(ax + 20, fy - 4); ctx.stroke();
  ctx.fillStyle = '#2a1d12';
  ctx.fillRect(ax - 24, fy - 7, 22, 7); ctx.fillRect(ax + 12, fy - 7, 24, 7);
  // coat
  ctx.fillStyle = '#b8563a';
  ctx.beginPath();
  ctx.moveTo(ax - 17 + lean, hipY + 14); ctx.lineTo(ax - 14 + lean, shY);
  ctx.quadraticCurveTo(ax + lean, shY - 8, ax + 16 + lean, shY);
  ctx.lineTo(ax + 19 + lean, hipY + 14);
  ctx.quadraticCurveTo(ax + lean, hipY + 22, ax - 17 + lean, hipY + 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8f3f28'; ctx.fillRect(ax - 16 + lean, hipY + 2, 34, 6); // belt
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(ax + 1 + lean, hipY + 2, 7, 6);   // buckle
  // scarf fluttering
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(ax + 2 + lean, shY + 4);
  ctx.quadraticCurveTo(ax - 26, shY + 10 + Math.sin(t * 3.4) * 5,
                       ax - 40, shY + 26 + Math.sin(t * 3.4 + 1) * 7);
  ctx.stroke();
  // head + straw hat
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(ax + 3 + lean, headY, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4026';
  ctx.beginPath(); ctx.arc(ax + 12 + lean, headY - 1, 2.1, 0, Math.PI * 2); ctx.fill(); // eye
  ctx.fillStyle = '#e3b95c';
  ctx.beginPath(); ctx.ellipse(ax + 3 + lean, headY - 9, 27, 6.5, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(ax + 2 + lean, headY - 15, 14, 9, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b8563a'; ctx.fillRect(ax - 12 + lean, headY - 13, 28, 4.5);

  // ---- rod: quadratic bend toward the line's pull ----
  const handX = ax + 30 + lean, handY = shY + 26;
  const rodLen = 196, ang = pose.rodAngle;
  const tipX = handX + Math.cos(ang) * rodLen, tipY = handY + Math.sin(ang) * rodLen;
  const bend = pose.rodBend || 0;
  const midX = handX + Math.cos(ang) * rodLen * 0.55;
  const midY = handY + Math.sin(ang) * rodLen * 0.55 + bend * 46;
  const endX = tipX, endY = tipY + bend * 88;
  // arms to the grip
  ctx.strokeStyle = '#a34c30'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(ax + 12 + lean, shY + 8); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 8 + lean, shY + 14); ctx.lineTo(handX - 14, handY + 10); ctx.stroke();
  ctx.fillStyle = '#e8b08a';
  ctx.beginPath(); ctx.arc(handX, handY, 6, 0, Math.PI * 2); ctx.fill();
  // reel
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.arc(handX - 6, handY + 13, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5c22'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(handX - 6, handY + 13, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(handX - 6, handY + 13);
  ctx.lineTo(handX - 6 + Math.cos(pose.reelSpin || 0) * 11, handY + 13 + Math.sin(pose.reelSpin || 0) * 11);
  ctx.stroke();
  // rod blank + guides
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(handX - Math.cos(ang) * 26, handY - Math.sin(ang) * 26 + 8);
  ctx.quadraticCurveTo(midX, midY, endX, endY); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,230,190,.75)'; ctx.lineWidth = 1.6;
  for (const f of [0.35, 0.58, 0.8, 1]) {
    const px = (1-f)*(1-f)*handX + 2*(1-f)*f*midX + f*f*endX;
    const py = (1-f)*(1-f)*handY + 2*(1-f)*f*midY + f*f*endY;
    ctx.beginPath(); ctx.arc(px, py + 3, 3, 0, Math.PI * 2); ctx.stroke();
  }
  return { tipX: endX, tipY: endY, handX, handY };
}

export function drawReeds(ctx, t) {
  ctx.lineCap = 'round';
  const clump = (x0, n, tall, color) => {
    for (let i = 0; i < n; i++) {
      const r = REEDS[(i * 7 + Math.floor(x0)) % REEDS.length];
      const x = x0 + (r - 0.5) * 90;
      const h = tall * (0.65 + r * 0.6);
      const sway = Math.sin(t * 1.3 + x * 0.05) * 7;
      ctx.strokeStyle = color; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(x, H + 6);
      ctx.quadraticCurveTo(x + sway * 0.4, H - h * 0.6, x + sway, H - h);
      ctx.stroke();
      if (r > 0.62) { // cattail head
        ctx.fillStyle = '#6e4a2f';
        ctx.beginPath(); ctx.ellipse(x + sway, H - h + 12, 4.4, 15, sway * 0.02, 0, Math.PI * 2); ctx.fill();
      }
    }
  };
  clump(1205, 16, 168, 'rgba(24,52,40,.92)');
  clump(60, 10, 120, 'rgba(24,52,40,.85)');
}

// One fish, drawn facing +x, centred on (x,y). len = nose-to-tail px.
export function drawFish(ctx, sp, x, y, len, { flip = false, angle = 0, wag = 0, shadow = false, alpha = 1 } = {}) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle); ctx.scale(flip ? -1 : 1, 1);
  ctx.globalAlpha = alpha;
  const L = len, Hh = len * (sp.pattern === 'eel' ? 0.16 : 0.34);
  const wagY = Math.sin(wag) * L * 0.07;
  const body = shadow ? 'rgba(12,22,44,.55)' : sp.body;
  const belly = shadow ? 'rgba(12,22,44,.4)' : sp.belly;
  const fin = shadow ? 'rgba(12,22,44,.55)' : sp.fin;
  // tail
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.36, 0);
  ctx.quadraticCurveTo(-L * 0.58, -Hh * 0.85 + wagY, -L * 0.62, -Hh * 0.95 + wagY);
  ctx.quadraticCurveTo(-L * 0.5, wagY * 0.6, -L * 0.62, Hh * 0.95 + wagY);
  ctx.quadraticCurveTo(-L * 0.56, Hh * 0.7 + wagY, -L * 0.36, 0);
  ctx.closePath(); ctx.fill();
  // dorsal + pectoral fins
  ctx.beginPath();
  ctx.moveTo(-L * 0.14, -Hh * 0.42);
  ctx.quadraticCurveTo(L * 0.02, -Hh * (sp.pattern === 'crown' ? 1.25 : 0.85), L * 0.2, -Hh * 0.4);
  ctx.quadraticCurveTo(L * 0.02, -Hh * 0.3, -L * 0.14, -Hh * 0.42);
  ctx.closePath(); ctx.fill();
  // body
  const bg = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  bg.addColorStop(0, body); bg.addColorStop(0.62, body); bg.addColorStop(1, belly);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, wagY * 0.35);
  ctx.quadraticCurveTo(-L * 0.1, -Hh * 0.58, L * 0.24, -Hh * 0.44);
  ctx.quadraticCurveTo(L * 0.5, -Hh * 0.18, L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.5, Hh * 0.2, L * 0.24, Hh * 0.44);
  ctx.quadraticCurveTo(-L * 0.1, Hh * 0.56, -L * 0.42, wagY * 0.35);
  ctx.closePath(); ctx.fill();
  if (!shadow) {
    ctx.save(); ctx.clip();
    if (sp.pattern === 'stripes') {
      ctx.fillStyle = 'rgba(30,60,34,.5)';
      for (let i = 0; i < 5; i++) ctx.fillRect(-L * 0.3 + i * L * 0.15, -Hh / 2, L * 0.055, Hh);
    } else if (sp.pattern === 'spots') {
      ctx.fillStyle = 'rgba(40,70,100,.55)';
      for (let i = 0; i < 14; i++) {
        const px = -L * 0.34 + ((i * 37) % 70) / 100 * L, py = -Hh * 0.32 + ((i * 53) % 60) / 100 * Hh;
        ctx.beginPath(); ctx.arc(px, py, L * 0.022, 0, Math.PI * 2); ctx.fill();
      }
    } else if (sp.pattern === 'blotch') {
      ctx.fillStyle = 'rgba(255,246,230,.85)';
      for (const [px, py, r] of [[-0.2,-0.1,0.13],[0.05,0.12,0.1],[0.28,-0.14,0.08]]) {
        ctx.beginPath(); ctx.ellipse(px * L, py * Hh * 2, r * L, r * L * 0.62, 0.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (sp.pattern === 'scales' || sp.pattern === 'plates') {
      ctx.strokeStyle = sp.pattern === 'scales' ? 'rgba(140,90,20,.55)' : 'rgba(90,110,140,.6)';
      ctx.lineWidth = 1.8;
      for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) {
        ctx.beginPath();
        ctx.arc(-L * 0.34 + col * L * 0.12 + (row % 2) * L * 0.06, -Hh * 0.3 + row * Hh * 0.2, L * 0.062, 0, Math.PI);
        ctx.stroke();
      }
    } else if (sp.pattern === 'aurora') {
      const ag = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
      ag.addColorStop(0, 'rgba(80,255,190,.55)'); ag.addColorStop(0.5, 'rgba(120,140,255,.5)');
      ag.addColorStop(1, 'rgba(255,120,200,.55)');
      ctx.fillStyle = ag; ctx.fillRect(-L / 2, -Hh / 2, L, Hh);
    } else if (sp.pattern === 'crown') {
      ctx.fillStyle = 'rgba(255,205,90,.8)';
      ctx.fillRect(-L * 0.36, -Hh * 0.08, L * 0.8, Hh * 0.16);
    }
    // gill curve + sheen
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(L * 0.3, 0, Hh * 0.42, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.28)';
    ctx.beginPath(); ctx.ellipse(-L * 0.02, -Hh * 0.3, L * 0.3, Hh * 0.13, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // pectoral fin over the body
    ctx.fillStyle = fin; ctx.globalAlpha = alpha * 0.9;
    ctx.beginPath();
    ctx.moveTo(L * 0.16, Hh * 0.16);
    ctx.quadraticCurveTo(L * 0.02, Hh * 0.62, -L * 0.06, Hh * 0.6);
    ctx.quadraticCurveTo(L * 0.06, Hh * 0.3, L * 0.16, Hh * 0.16);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = alpha;
    if (sp.pattern === 'whiskers') {
      ctx.strokeStyle = sp.belly; ctx.lineWidth = 2.2;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(L * 0.48, s * Hh * 0.1);
        ctx.quadraticCurveTo(L * 0.66, s * Hh * 0.34, L * 0.6, s * Hh * 0.62); ctx.stroke();
      }
      // its own little lamp
      const lg = ctx.createRadialGradient(L * 0.62, -Hh * 0.72, 1, L * 0.62, -Hh * 0.72, L * 0.16);
      lg.addColorStop(0, 'rgba(255,230,160,.95)'); lg.addColorStop(1, 'rgba(255,200,100,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(L * 0.62 - L * 0.16, -Hh * 0.72 - L * 0.16, L * 0.32, L * 0.32);
      ctx.strokeStyle = sp.fin; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(L * 0.34, -Hh * 0.4);
      ctx.quadraticCurveTo(L * 0.55, -Hh * 0.85, L * 0.62, -Hh * 0.72); ctx.stroke();
    }
    // eye + mouth
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(L * 0.38, -Hh * 0.14, L * 0.038, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202e';
    ctx.beginPath(); ctx.arc(L * 0.395, -Hh * 0.14, L * 0.02, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,32,46,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(L * 0.5, Hh * 0.08, L * 0.035, 0.4, 2.2); ctx.stroke();
  }
  ctx.restore();
}

export function drawBobber(ctx, x, y, t, dip = 0) {
  const bobY = y + Math.sin(t * 2.6 + x * 0.02) * 2.4 + dip;
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(x, y + 5, 15 + Math.sin(t * 3) * 2.5, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e8452e';
  ctx.beginPath(); ctx.arc(x, bobY, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6ea';
  ctx.beginPath(); ctx.arc(x, bobY, 8.5, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,20,.7)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, bobY, 8.5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#3d2a18'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x, bobY - 8); ctx.lineTo(x, bobY - 17); ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(x, bobY - 18.5, 3.2, 0, Math.PI * 2); ctx.fill();
  return bobY - 18;
}

export function drawLine(ctx, x0, y0, x1, y1, sag) {
  ctx.strokeStyle = 'rgba(245,248,255,.88)'; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag, x1, y1);
  ctx.stroke();
}

// Tension gauge + fish stamina + distance, bottom centre during a fight.
export function drawFightHud(ctx, fight) {
  const x = W / 2 - 230, y = H - 86, w = 460;
  ctx.fillStyle = 'rgba(14,18,36,.78)';
  ctx.beginPath(); ctx.roundRect(x - 18, y - 34, w + 36, 96, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(`⚔️ ${fight.species.name} · ${fight.distance.toFixed(1)} m`, x, y - 12);
  ctx.textAlign = 'right'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = fight.tension > 82 ? '#ff7a5c' : '#d9c9a8';
  ctx.fillText(fight.tension > 82 ? '⚠️ LINE SCREAMING!' : fight.tension < 12 ? '⚠️ TOO SLACK!' : 'hold = reel · release = ease', x + w, y - 12);
  // tension track with safe zone
  const ty = y + 2;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#5a7ea8'); grad.addColorStop(0.22, '#7fae56');
  grad.addColorStop(0.68, '#e8c24a'); grad.addColorStop(0.86, '#e06a3a'); grad.addColorStop(1, '#d63a2a');
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.roundRect(x, ty, w, 16, 8); ctx.fill();
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, ty, Math.max(14, w * fight.tension / 100), 16, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.4;
  const nx = x + w * fight.tension / 100;
  ctx.beginPath(); ctx.moveTo(nx, ty - 5); ctx.lineTo(nx, ty + 21); ctx.stroke();
  // stamina
  ctx.fillStyle = '#b9a888'; ctx.font = '14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Fish stamina', x, ty + 40);
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  ctx.beginPath(); ctx.roundRect(x + 104, ty + 29, w - 104, 11, 5); ctx.fill();
  ctx.fillStyle = '#6fc3ff';
  ctx.beginPath(); ctx.roundRect(x + 104, ty + 29, Math.max(8, (w - 104) * fight.stamina), 11, 5); ctx.fill();
  ctx.textAlign = 'left';
}

export function drawPowerArc(ctx, fromX, fromY, angle, power, targetX, targetY) {
  // dotted trajectory preview
  ctx.fillStyle = 'rgba(255,243,214,.85)';
  for (let i = 1; i <= 14; i++) {
    const f = i / 14;
    const px = fromX + (targetX - fromX) * f;
    const py = fromY + (targetY - fromY) * f - Math.sin(f * Math.PI) * (90 + power * 130);
    ctx.beginPath(); ctx.arc(px, py, 3.4 - f * 1.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,217,122,.9)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.ellipse(targetX, targetY, 26, 8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(targetX, targetY, 13, 4.4, 0, 0, Math.PI * 2); ctx.stroke();
  // power bar by the angler
  const bx = 392, by = 470, bh = 150;
  ctx.fillStyle = 'rgba(14,18,36,.75)';
  ctx.beginPath(); ctx.roundRect(bx - 8, by - 30, 40, bh + 44, 10); ctx.fill();
  const grad = ctx.createLinearGradient(0, by + bh, 0, by);
  grad.addColorStop(0, '#7fae56'); grad.addColorStop(0.65, '#e8c24a'); grad.addColorStop(1, '#e06a3a');
  ctx.fillStyle = 'rgba(255,255,255,.15)';
  ctx.beginPath(); ctx.roundRect(bx, by, 24, bh, 7); ctx.fill();
  ctx.fillStyle = grad;
  const ph = bh * power;
  ctx.beginPath(); ctx.roundRect(bx, by + bh - ph, 24, Math.max(10, ph), 7); ctx.fill();
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('CAST', bx + 12, by - 12);
  ctx.fillText(`${Math.round(power * 100)}%`, bx + 12, by + bh + 22);
  ctx.textAlign = 'left';
}
