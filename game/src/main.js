// Lantern Tide — game state, input, the cast -> bite -> fight -> catch
// loop, log/shop panels, day clock and screenshot presets.

import { makeRng, SPECIES, RARITIES, rollSpecies, rollCatch, TACKLE } from './fish.js';
import { LakeAudio } from './audio.js';
import {
  W, H, HORIZON, DOCK, paletteAt, phaseName,
  drawSky, drawHills, drawWater, drawDockAndAngler, drawReeds,
  drawFish, drawBobber, drawLine, drawFightHud, drawPowerArc,
} from './render.js';

const $ = (id) => document.getElementById(id);
const canvas = $('lake'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const DAY_START = 5.5, DAY_END = 19.5, DAY_SECONDS = 330;
const CAST_MIN_X = 470, CAST_MAX_X = 1190;

const G = {
  seed: Number(params.get('seed')) || 7,
  rng: null, audio: new LakeAudio(),
  state: 'aim',           // aim | charging | casting | waiting | bite | fight | caught | dayend
  t: 0, hour: DAY_START, paused: false,
  coins: 40, caught: 0, dayWorth: 0, soldWorth: 0,
  creel: [],              // unsold catches {species, kg, cm, value, trophy}
  log: {},                // speciesId -> {count, bestKg}
  tackle: { rod: 0, line: 0, bait: 0, lantern: 0 },
  aimX: 880, power: 0, powerDir: 1,
  cast: null,             // {x, y, depth, t, fromX, fromY}
  bobber: null,           // {x, y, dip}
  shadows: [], ripples: [], particles: [], floaters: [],
  biteTimer: 0, nibbleAt: 0, biteWindow: 0, visitor: null,
  fight: null, lastCatch: null,
  bannerUntil: 0, reelSpin: 0, holding: false,
  panel: null,            // 'log' | 'shop' | null
};

function resetDay(seed) {
  G.seed = seed;
  G.rng = makeRng(seed * 7919 + 13);
  G.state = 'aim'; G.hour = DAY_START; G.paused = false;
  G.coins = 40; G.caught = 0; G.dayWorth = 0; G.soldWorth = 0;
  G.creel = []; G.log = {}; G.tackle = { rod: 0, line: 0, bait: 0, lantern: 0 };
  G.bobber = null; G.fight = null; G.shadows = []; G.ripples = []; G.particles = [];
  spawnAmbientShadows();
  $('dayend').classList.add('hidden');
  hidePanel(); hideCatch();
  syncHud();
  banner('🌅 A new dawn on Lantern Tide');
  setHint('Move mouse to aim · hold <b>Space / mouse</b> to charge, release to cast');
}
function spawnAmbientShadows() {
  G.shadows = [];
  for (let i = 0; i < 7; i++) {
    G.shadows.push({
      x: G.rng.range(520, 1180), y: G.rng.range(HORIZON + 42, H - 90),
      vx: G.rng.range(-14, 14) || 9, len: G.rng.range(46, 110),
      sp: SPECIES[G.rng.int(0, 5)], wag: G.rng.range(0, 6), curious: 0,
    });
  }
}

// ---------- HUD / panels ----------
function clockText() {
  const h = Math.floor(G.hour), m = Math.floor((G.hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function syncHud() {
  $('hud-clock').textContent = `${phaseName(G.hour)} · ${clockText()}`;
  $('hud-coins').textContent = `🪙 ${G.coins}`;
  $('hud-caught').textContent = `🎣 Caught ${G.caught}`;
  $('hud-gear').textContent =
    `Rod ${'I'.repeat(G.tackle.rod + 1)} · Line ${'I'.repeat(G.tackle.line + 1)} · Bait ${'I'.repeat(G.tackle.bait + 1)}`;
  $('hud-seed').textContent = G.seed;
  $('btn-mute').textContent = G.audio.muted ? '🔇 (M)' : '🔊 (M)';
}
function setHint(html) { $('hint').innerHTML = html; }
function banner(text, ms = 1900) {
  const b = $('banner');
  b.textContent = text; b.classList.remove('hidden'); b.style.opacity = 1;
  G.bannerUntil = performance.now() + ms;
}
function floater(x, y, text, color = '#ffd97a') {
  G.floaters.push({ x, y, text, color, born: G.t });
}
function splash(x, y, n = 22, power = 1) {
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x, y, vx: G.rng.range(-70, 70) * power, vy: G.rng.range(-190, -60) * power,
      r: G.rng.range(1.6, 4), born: G.t, life: G.rng.range(0.4, 0.85),
    });
  }
  G.ripples.push({ x, y: y + 4, r: 8, born: G.t, max: 64 * power });
  G.ripples.push({ x, y: y + 4, r: 3, born: G.t + 0.14, max: 42 * power });
}

function logHtml() {
  const rows = SPECIES.map((sp) => {
    const e = G.log[sp.id];
    const r = RARITIES[sp.rarity];
    if (!e) return `<div class="log-row locked"><span class="dot" style="background:${sp.body}"></span>
      <span class="nm">??? <small style="color:${r.color}">${r.label}</small></span>
      <span class="best">not yet caught</span></div>`;
    return `<div class="log-row"><span class="dot" style="background:${sp.body}"></span>
      <span class="nm">${sp.name} <small style="color:${r.color}">${r.label}</small></span>
      <span class="best">best ${e.bestKg.toFixed(2)} kg</span>
      <span class="ct">× ${e.count}</span></div>`;
  }).join('');
  const creelValue = G.creel.reduce((s, c) => s + c.value, 0);
  const kinds = Object.keys(G.log).length;
  return `${rows}
    <div class="totals">
      🎣 Caught today: <b>${G.caught}</b> (${kinds}/${SPECIES.length} species)<br>
      🧺 In the creel: <b>${G.creel.length} fish · 🪙 ${creelValue}</b><br>
      🪙 Sold today: <b>${G.soldWorth}</b> · Day's worth so far: <b>🪙 ${G.dayWorth}</b>
    </div>`;
}
function shopHtml() {
  const creelValue = G.creel.reduce((s, c) => s + c.value, 0);
  const rows = TACKLE.map((item) => {
    const tier = G.tackle[item.id];
    const next = tier + 1;
    const maxed = next >= item.tiers.length;
    const price = maxed ? null : item.prices[next];
    return `<div class="shop-row"><span style="font-size:24px">${item.icon}</span>
      <span class="info"><b>${item.tiers[tier]}</b> ${'★'.repeat(tier + 1)}${'☆'.repeat(3 - tier)}
      <small>${item.blurb}${maxed ? ' · finest there is' : ` · next: ${item.tiers[next]}`}</small></span>
      ${maxed ? '<span>MAX</span>' :
        `<button class="buy" data-buy="${item.id}" ${G.coins < price ? 'disabled' : ''}>🪙 ${price}</button>`}
    </div>`;
  }).join('');
  return `<div class="totals" style="margin:0 0 8px">🪙 Purse: <b>${G.coins}</b> ·
      🧺 Creel: <b>${G.creel.length} fish worth 🪙 ${creelValue}</b> ·
      Day's worth: <b>🪙 ${G.dayWorth}</b></div>
    <button class="big" id="sell-all" style="width:100%" ${G.creel.length ? '' : 'disabled'}>
      Sell the whole creel for 🪙 ${creelValue}</button>
    <div style="height:10px"></div>${rows}`;
}
function showPanel(which) {
  G.panel = which;
  $('side-panel').classList.remove('hidden');
  $('tab-log').classList.toggle('active', which === 'log');
  $('tab-shop').classList.toggle('active', which === 'shop');
  $('panel-body').innerHTML = which === 'log' ? logHtml() : shopHtml();
  const sell = $('sell-all');
  if (sell) sell.onclick = () => {
    const v = G.creel.reduce((s, c) => s + c.value, 0);
    if (!v) return;
    G.coins += v; G.soldWorth += v; G.creel = [];
    G.audio.coin(); banner(`🪙 Sold for ${v} coins`);
    syncHud(); showPanel('shop');
  };
  document.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.onclick = () => {
      const item = TACKLE.find((x) => x.id === btn.dataset.buy);
      const price = item.prices[G.tackle[item.id] + 1];
      if (G.coins < price) return;
      G.coins -= price; G.tackle[item.id]++;
      G.audio.buy();
      banner(`${item.icon} ${item.tiers[G.tackle[item.id]]}!`);
      syncHud(); showPanel('shop');
    };
  });
}
function hidePanel() { G.panel = null; $('side-panel').classList.add('hidden'); }

// ---------- catch card ----------
function showCatch(c) {
  const r = RARITIES[c.species.rarity];
  $('catch-rarity').textContent = (c.trophy ? '★ TROPHY · ' : '') + r.label;
  $('catch-rarity').style.color = r.color;
  $('catch-name').textContent = c.species.name;
  $('catch-stats').textContent = `${c.kg.toFixed(2)} kg · ${Math.round(c.cm)} cm · fish #${G.caught} today`;
  $('catch-value').textContent = `Worth 🪙 ${c.value} — creel now holds ${G.creel.length}`;
  $('catch-note').textContent = c.species.note;
  $('catch-card').classList.remove('hidden');
  const art = $('catch-art').getContext('2d');
  art.clearRect(0, 0, 300, 150);
  const glow = art.createRadialGradient(150, 75, 6, 150, 75, 130);
  glow.addColorStop(0, r.color + '55'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  art.fillStyle = glow; art.fillRect(0, 0, 300, 150);
  drawFish(art, c.species, 150, 78, 150 + c.sizeT * 105, { wag: 1.2 });
}
function hideCatch() { $('catch-card').classList.add('hidden'); }

// ---------- core loop ----------
function castTargetY(x) { // farther casts land higher (deeper water reads up-screen)
  const f = (x - CAST_MIN_X) / (CAST_MAX_X - CAST_MIN_X);
  return H - 120 - f * (H - 120 - (HORIZON + 46));
}
function startCharge() {
  if (G.state !== 'aim' || G.panel) return;
  G.state = 'charging'; G.power = 0; G.powerDir = 1;
  setHint('Release to cast — farther reaches deeper, rarer water');
}
function releaseCast(tip) {
  if (G.state !== 'charging') return;
  const reach = 0.72 + G.tackle.rod * 0.12;
  const x = CAST_MIN_X + (G.aimX - CAST_MIN_X) * Math.min(1, G.power * reach + 0.18);
  const y = castTargetY(x);
  G.cast = { x, y, t: 0, fromX: tip.x, fromY: tip.y, depth: (x - CAST_MIN_X) / (CAST_MAX_X - CAST_MIN_X) };
  G.state = 'casting';
  G.audio.cast();
  setHint('…');
}
function landBobber() {
  G.bobber = { x: G.cast.x, y: G.cast.y, dip: 0 };
  G.state = 'waiting';
  splash(G.bobber.x, G.bobber.y, 16, 0.8);
  G.audio.splash(false);
  const bait = G.tackle.bait;
  G.biteTimer = G.rng.range(3.2, 7.5) / (1 + bait * 0.3);
  G.nibbleAt = G.biteTimer * G.rng.range(0.35, 0.6);
  G.visitor = null;
  for (const s of G.shadows) s.curious = G.rng.chance(0.55) ? G.rng.range(0.4, 1) : 0;
  setHint('Watch the bobber… small dips are nibbles. Strike on the <b>!</b>');
}
function beginBite() {
  G.state = 'bite';
  G.biteWindow = 0.95;
  G.visitor = rollSpecies(G.rng, {
    castDepth: G.cast.depth, hour: G.hour,
    baitTier: G.tackle.bait, lanternTier: G.tackle.lantern,
  });
  splash(G.bobber.x, G.bobber.y, 26, 1.1);
  G.audio.bite();
  banner('❗ BITE — strike!', 900);
  setHint('<b>Space / click NOW</b> to hook it!');
}
function strike() {
  if (G.state === 'waiting') { // struck at a nibble: spooked
    banner('💨 Too soon — it spooked!', 1400);
    G.audio.escape(); endCast();
    return;
  }
  if (G.state !== 'bite') return;
  const quality = G.biteWindow > 0.68 ? 'PERFECT' : G.biteWindow > 0.34 ? 'GOOD' : 'LATE';
  const sp = G.visitor;
  const sizeT = Math.pow(G.rng.next(), 1.5);
  G.fight = {
    species: sp, sizeT,
    distance: 7 + G.cast.depth * 13,
    tension: 34, stamina: 1 - (quality === 'PERFECT' ? 0.22 : quality === 'GOOD' ? 0.1 : 0),
    surgePhase: G.rng.range(0, 6.28), surgeRate: G.rng.range(0.7, 1.15) * (0.7 + sp.fight * 0.3),
    x: G.bobber.x, y: G.bobber.y + 16, leap: 0, leapAt: G.rng.range(1.2, 2.6),
    snapTimer: 0, slackTimer: 0, quality,
  };
  G.state = 'fight';
  G.audio.hook(quality === 'PERFECT');
  banner(quality === 'PERFECT' ? '✨ PERFECT HOOK!' : quality === 'GOOD' ? '🎣 Hooked!' : '😬 Barely hooked…', 1300);
  setHint('<b>Hold</b> to reel · <b>release</b> when it surges · keep the needle out of the red');
}
function endCast() {
  G.bobber = null; G.fight = null; G.visitor = null;
  if (G.state !== 'dayend') G.state = 'aim';
  setHint('Move mouse to aim · hold <b>Space / mouse</b> to charge, release to cast');
}
function landFish() {
  const c = rollCatch(G.rng, G.fight.species);
  // keep the size the fight promised
  c.sizeT = G.fight.sizeT;
  c.kg = c.species.kg[0] + c.sizeT * (c.species.kg[1] - c.species.kg[0]);
  c.cm = c.species.cm[0] + c.sizeT * (c.species.cm[1] - c.species.cm[0]);
  c.trophy = c.sizeT > 0.93;
  c.value = Math.max(2, Math.round(c.kg * c.species.coinsPerKg * (c.trophy ? 1.6 : 1)));
  G.caught++; G.dayWorth += c.value; G.creel.push(c); G.lastCatch = c;
  const e = G.log[c.species.id] || { count: 0, bestKg: 0 };
  e.count++; e.bestKg = Math.max(e.bestKg, c.kg);
  G.log[c.species.id] = e;
  splash(DOCK.endX + 60, DOCK.deckY + 26, 34, 1.3);
  G.audio.splash(true); G.audio.caught(c.species.rarity);
  floater(DOCK.endX + 90, DOCK.deckY - 90, `+🪙 ${c.value}`);
  G.state = 'caught';
  showCatch(c); syncHud();
  setHint('Press <b>Space</b> to keep it and cast again · <b>B</b> to sell & upgrade');
}
function updateFight(dt) {
  const f = G.fight, sp = f.species;
  f.surgePhase += dt * f.surgeRate * Math.PI;
  const surge = Math.max(0, Math.sin(f.surgePhase)) ** 2;      // 0..1 pull pulses
  const pull = sp.fight * (0.45 + surge * 1.15) * (0.55 + f.stamina * 0.65);
  const lineForgive = 1 + G.tackle.line * 0.22;
  if (G.holding) {
    f.tension += (pull * 26 + 15) * dt / lineForgive;
    const reelSpeed = (1.5 + G.tackle.rod * 0.55) * (1.25 - Math.min(1, f.tension / 100) * 0.75);
    f.distance -= reelSpeed * dt * (f.tension > 88 ? 0.25 : 1);
    f.stamina -= dt * (0.045 + pull * 0.02);
    G.reelSpin += dt * 14;
    if (G.rng.chance(dt * 9)) G.audio.reelClick();
    if (f.tension > 80 && G.rng.chance(dt * 3)) G.audio.creak();
  } else {
    f.tension -= 46 * dt;
    f.distance += pull * 0.85 * dt * (0.4 + f.stamina);
    f.stamina += dt * 0.012;
  }
  f.tension = Math.max(0, Math.min(100, f.tension));
  f.stamina = Math.max(0, Math.min(1, f.stamina));
  f.distance = Math.max(0, f.distance);
  // fish position rides the distance; leaps when it surges hard
  const fx = DOCK.endX + 70 + f.distance * 34;
  f.leapAt -= dt;
  if (f.leapAt <= 0 && surge > 0.55 && f.distance > 2.5) {
    f.leap = 1; f.leapAt = G.rng.range(1.6, 3.4) / (0.5 + sp.fight * 0.4);
    splash(fx, castTargetY(Math.min(fx, CAST_MAX_X)), 20, 1);
    G.audio.splash(false);
  }
  f.leap = Math.max(0, f.leap - dt * 1.5);
  const baseY = castTargetY(Math.min(fx, CAST_MAX_X)) + 14;
  f.x = fx;
  f.y = baseY - Math.sin(Math.min(1, f.leap) * Math.PI) * (54 + sp.fight * 22);
  f.angle = f.leap > 0 ? -0.7 + (1 - f.leap) * 1.3 : Math.sin(G.t * 3) * 0.12;
  if (f.tension >= 99) {
    f.snapTimer += dt;
    if (f.snapTimer > 0.55) {
      banner('💥 The line snapped!', 1800); G.audio.snap(); endCast(); return;
    }
  } else f.snapTimer = Math.max(0, f.snapTimer - dt * 2);
  if (f.tension < 7 && f.distance > 3) {
    f.slackTimer += dt;
    if (f.slackTimer > 2.6) {
      banner('🐟 It slipped the hook…', 1800); G.audio.escape(); endCast(); return;
    }
  } else f.slackTimer = Math.max(0, f.slackTimer - dt * 2);
  if (f.distance <= 0.4) landFish();
}
function endDay() {
  G.state = 'dayend'; G.bobber = null; G.fight = null;
  const creelValue = G.creel.reduce((s, c) => s + c.value, 0);
  const kinds = Object.keys(G.log).length;
  const best = Object.entries(G.log).sort((a, b) => b[1].bestKg - a[1].bestKg)[0];
  const bestName = best ? SPECIES.find((s) => s.id === best[0]).name : '—';
  $('dayend-body').innerHTML =
    `🎣 <b>${G.caught}</b> fish caught · ${kinds}/${SPECIES.length} species<br>` +
    `🧺 Creel worth 🪙 <b>${creelValue}</b> · sold 🪙 <b>${G.soldWorth}</b><br>` +
    `🏆 Biggest: <b>${bestName}</b>${best ? ` (${best[1].bestKg.toFixed(2)} kg)` : ''}<br>` +
    `🌇 The day was worth <b>🪙 ${G.dayWorth}</b>`;
  $('dayend').classList.remove('hidden');
  setHint('The lanterns are lit. Press <b>R</b> for another dawn.');
}

// ---------- update ----------
function update(dt) {
  G.t += dt;
  if (G.state !== 'dayend' && !SHOT) {
    G.hour += dt * (DAY_END - DAY_START) / DAY_SECONDS;
    if (G.hour >= DAY_END) { G.hour = DAY_END; endDay(); }
    if (Math.floor(G.t * 2) !== Math.floor((G.t - dt) * 2)) syncHud();
  }
  if (G.bannerUntil && performance.now() > G.bannerUntil) {
    $('banner').style.opacity = 0; G.bannerUntil = 0;
  }
  // ambient shadows wander; curious ones circle the bobber
  for (const s of G.shadows) {
    s.wag += dt * 6;
    if (G.bobber && s.curious > 0 && (G.state === 'waiting' || G.state === 'bite')) {
      const a = G.t * 0.9 * s.curious + s.len;
      const tx = G.bobber.x + Math.cos(a) * (54 + s.len * 0.4);
      const ty = G.bobber.y + 26 + Math.sin(a) * 20;
      s.vx = (tx - s.x) * dt * 2.2;
      s.x += (tx - s.x) * dt * 1.6; s.y += (ty - s.y) * dt * 1.6;
    } else {
      s.x += s.vx * dt;
      s.y += Math.sin(G.t * 0.8 + s.len) * 4 * dt;
      if (s.x < 430) s.vx = Math.abs(s.vx);
      if (s.x > 1230) s.vx = -Math.abs(s.vx);
    }
  }
  G.ripples = G.ripples.filter((r) => G.t - r.born < 1.6);
  G.particles = G.particles.filter((p) => G.t - p.born < p.life);
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; }
  G.floaters = G.floaters.filter((f) => G.t - f.born < 1.8);

  if (G.state === 'charging') {
    G.power += G.powerDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0.04) { G.power = 0.04; G.powerDir = 1; }
  } else if (G.state === 'casting') {
    G.cast.t += dt * 1.7;
    if (G.cast.t >= 1) landBobber();
  } else if (G.state === 'waiting') {
    G.biteTimer -= dt;
    G.bobber.dip = G.biteTimer < G.nibbleAt && G.biteTimer > G.nibbleAt - 0.5
      ? Math.sin((G.nibbleAt - G.biteTimer) * Math.PI * 4) * 5 : 0;
    if (Math.abs(G.biteTimer - G.nibbleAt) < dt) {
      G.audio.nibble();
      G.ripples.push({ x: G.bobber.x, y: G.bobber.y + 5, r: 6, born: G.t, max: 44 });
      setHint('A nibble… wait for the <b>!</b>');
    }
    if (G.biteTimer <= 0) beginBite();
  } else if (G.state === 'bite') {
    G.biteWindow -= dt;
    G.bobber.dip = 13;
    if (G.biteWindow <= 0) {
      banner('🐟 It took the bait and left…', 1700);
      G.audio.escape(); endCast();
    }
  } else if (G.state === 'fight') {
    updateFight(dt);
  }
}

// ---------- draw ----------
let lastTip = { x: 470, y: 400 };
function draw() {
  const pal = paletteAt(G.hour);
  const { sx } = drawSky(ctx, pal, G.t);
  drawHills(ctx, pal);
  drawWater(ctx, pal, G.t, sx);
  // underwater shadows
  for (const s of G.shadows) {
    if (G.state === 'fight' && Math.abs(s.x - G.fight.x) < 60) continue;
    drawFish(ctx, s.sp, s.x, s.y, s.len, { flip: s.vx < 0, wag: s.wag, shadow: true, alpha: 0.8 });
  }
  // pose from state
  const pose = { rodAngle: -0.62, rodBend: 0, lean: 0, lanternTier: G.tackle.lantern, reelSpin: G.reelSpin };
  if (G.state === 'aim') pose.rodAngle = -0.62 + Math.sin(G.t * 1.4) * 0.02;
  if (G.state === 'charging') { pose.rodAngle = -0.62 - G.power * 0.55; pose.lean = -G.power * 7; }
  if (G.state === 'casting') pose.rodAngle = -1.15 + Math.min(1, G.cast.t * 2.4) * 0.75;
  if (G.state === 'waiting' || G.state === 'bite') { pose.rodAngle = -0.42; pose.rodBend = 0.06; }
  if (G.state === 'fight') {
    pose.rodAngle = -0.55 - G.fight.tension / 100 * 0.3;
    pose.rodBend = 0.15 + G.fight.tension / 100 * 0.75;
    pose.lean = G.fight.tension / 100 * 9;
  }
  if (G.state === 'caught') { pose.rodAngle = -1.25; pose.rodBend = 0.1; }
  const rod = drawDockAndAngler(ctx, pal, G.t, pose);
  lastTip = { x: rod.tipX, y: rod.tipY };

  if (G.state === 'aim' || G.state === 'charging') {
    const power = G.state === 'charging' ? G.power : 0.55;
    const reach = 0.72 + G.tackle.rod * 0.12;
    const tx = CAST_MIN_X + (G.aimX - CAST_MIN_X) * Math.min(1, power * reach + 0.18);
    drawPowerArc(ctx, rod.tipX, rod.tipY, pose.rodAngle, power, tx, castTargetY(tx));
    drawBobber(ctx, rod.tipX + 4, rod.tipY + 26 + Math.sin(G.t * 2.2) * 3, G.t);
    drawLine(ctx, rod.tipX, rod.tipY, rod.tipX + 4, rod.tipY + 10, 6);
  }
  if (G.state === 'casting') {
    const f = Math.min(1, G.cast.t);
    const x = G.cast.fromX + (G.cast.x - G.cast.fromX) * f;
    const y = G.cast.fromY + (G.cast.y - G.cast.fromY) * f - Math.sin(f * Math.PI) * 190;
    drawLine(ctx, rod.tipX, rod.tipY, x, y - 14, 26 * (1 - f));
    drawBobber(ctx, x, y, G.t);
  }
  if (G.bobber && (G.state === 'waiting' || G.state === 'bite')) {
    const topY = drawBobber(ctx, G.bobber.x, G.bobber.y, G.t, G.bobber.dip);
    drawLine(ctx, rod.tipX, rod.tipY, G.bobber.x, topY, G.state === 'bite' ? 4 : 34);
    if (G.state === 'bite') {
      ctx.font = 'bold 52px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd94d';
      ctx.strokeStyle = 'rgba(90,40,0,.85)'; ctx.lineWidth = 6;
      const by = G.bobber.y - 58 + Math.sin(G.t * 14) * 4;
      ctx.strokeText('!', G.bobber.x, by); ctx.fillText('!', G.bobber.x, by);
      ctx.textAlign = 'left';
    }
  }
  if (G.state === 'fight' && G.fight) {
    const f = G.fight;
    const len = 74 + f.sizeT * 130 + f.species.fight * 16;
    if (f.leap <= 0.02) { // submerged silhouette + wake
      drawFish(ctx, f.species, f.x, f.y + 8, len, { flip: true, wag: G.t * 9, shadow: true });
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y - 8, len * 0.42, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(f.x, f.y - 8, len * 0.26, 5, 0, 0, Math.PI * 2); ctx.stroke();
    } else {
      drawFish(ctx, f.species, f.x, f.y, len, { flip: true, angle: f.angle || -0.4, wag: G.t * 11 });
      // spray trail
      ctx.fillStyle = 'rgba(240,250,255,.8)';
      for (let i = 0; i < 12; i++) {
        const px = f.x + Math.sin(i * 2.4 + G.t * 6) * len * 0.3;
        const py = f.y + 22 + (i % 4) * 13;
        ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    }
    drawLine(ctx, rod.tipX, rod.tipY, f.x - len * 0.5, f.y - 2, Math.max(2, 30 - f.tension * 0.3));
    drawFightHud(ctx, f);
  }
  if (G.state === 'caught' && G.lastCatch) {
    const c = G.lastCatch;
    drawFish(ctx, c.species, DOCK.endX + 96, DOCK.deckY - 66 + Math.sin(G.t * 5) * 5,
      96 + c.sizeT * 92, { flip: true, angle: 0.5 + Math.sin(G.t * 5) * 0.14, wag: G.t * 10 });
    drawLine(ctx, rod.tipX, rod.tipY, DOCK.endX + 60, DOCK.deckY - 84, 8);
  }
  // ripples + spray + floaters
  for (const r of G.ripples) {
    const age = G.t - r.born; if (age < 0) continue;
    const f = age / 1.6;
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - f)})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r + (r.max - r.r) * f, (r.r + (r.max - r.r) * f) * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240,250,255,.9)';
  for (const p of G.particles) {
    ctx.globalAlpha = 1 - (G.t - p.born) / p.life;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'center';
  for (const f of G.floaters) {
    const age = G.t - f.born;
    ctx.globalAlpha = 1 - age / 1.8;
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(60,35,0,.8)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y - age * 44);
    ctx.fillText(f.text, f.x, f.y - age * 44);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  drawReeds(ctx, G.t);
  if (G.paused) {
    ctx.fillStyle = 'rgba(10,12,28,.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('⏸ Paused', W / 2, H / 2);
    ctx.font = '20px Georgia, serif';
    ctx.fillText('Press P to keep fishing', W / 2, H / 2 + 42);
    ctx.textAlign = 'left';
  }
}

// ---------- input ----------
function press() {
  G.audio.wake();
  if (G.panel || !$('help').classList.contains('hidden')) return;
  G.holding = true;
  if (G.state === 'aim') startCharge();
  else if (G.state === 'waiting' || G.state === 'bite') strike();
  else if (G.state === 'caught') { hideCatch(); endCast(); }
  else if (G.state === 'dayend') resetDay(G.seed);
}
function release() {
  G.holding = false;
  if (G.state === 'charging') releaseCast(lastTip);
}
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); press(); });
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W;
  if (G.state === 'aim' || G.state === 'charging') {
    G.aimX = Math.max(CAST_MIN_X, Math.min(CAST_MAX_X, x));
  }
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); press(); }
  else if (k === 'arrowleft') G.aimX = Math.max(CAST_MIN_X, G.aimX - 46);
  else if (k === 'arrowright') G.aimX = Math.min(CAST_MAX_X, G.aimX + 46);
  else if (k === 'l') G.panel === 'log' ? hidePanel() : showPanel('log');
  else if (k === 'b') G.panel === 'shop' ? hidePanel() : showPanel('shop');
  else if (k === 'm') { G.audio.muted = !G.audio.muted; syncHud(); }
  else if (k === 'r') resetDay(G.seed);
  else if (k === 'p') G.paused = !G.paused;
  else if (k === 'escape') { hidePanel(); $('help').classList.add('hidden'); }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') release();
});
$('btn-log').onclick = () => G.panel === 'log' ? hidePanel() : showPanel('log');
$('btn-shop').onclick = () => G.panel === 'shop' ? hidePanel() : showPanel('shop');
$('btn-mute').onclick = () => { G.audio.wake(); G.audio.muted = !G.audio.muted; syncHud(); };
$('btn-help').onclick = () => $('help').classList.remove('hidden');
$('help-close').onclick = () => $('help').classList.add('hidden');
$('tab-log').onclick = () => showPanel('log');
$('tab-shop').onclick = () => showPanel('shop');
$('panel-close').onclick = hidePanel;
$('catch-keep').onclick = () => { hideCatch(); endCast(); };
$('dayend-restart').onclick = () => resetDay(G.seed);
$('seed-apply').onclick = () => {
  const v = parseInt($('seed-input').value, 10);
  if (Number.isFinite(v)) resetDay(v);
};

// ---------- screenshot presets (deterministic, rich states) ----------
function seedDemoCatch(sp, kg, value) {
  const c = { species: sp, kg, cm: sp.cm[0] + 0.7 * (sp.cm[1] - sp.cm[0]), value, trophy: false, sizeT: 0.7 };
  G.creel.push(c);
  const e = G.log[sp.id] || { count: 0, bestKg: 0 };
  e.count++; e.bestKg = Math.max(e.bestKg, kg); G.log[sp.id] = e;
  G.caught++; G.dayWorth += value;
  return c;
}
function applyShot(name) {
  G.t = 12.4;
  if (name === 'fight') {
    G.hour = 17.1; G.coins = 342;
    seedDemoCatch(SPECIES[1], 1.1, 37); seedDemoCatch(SPECIES[2], 2.4, 125);
    seedDemoCatch(SPECIES[3], 1.9, 110); seedDemoCatch(SPECIES[0], 0.3, 8);
    seedDemoCatch(SPECIES[4], 4.6, 340); seedDemoCatch(SPECIES[1], 0.9, 31);
    seedDemoCatch(SPECIES[5], 2.2, 180);
    G.soldWorth = 489; G.dayWorth = 831;
    G.tackle = { rod: 1, line: 1, bait: 1, lantern: 1 };
    G.state = 'fight'; G.holding = true;
    G.fight = { species: SPECIES[9], sizeT: 0.86, distance: 13.5, tension: 74, stamina: 0.46,
      surgePhase: 1, surgeRate: 1, x: 905, y: 468, leap: 0.72, leapAt: 9,
      snapTimer: 0, slackTimer: 0, quality: 'PERFECT', angle: -0.42 };
    G.bobber = null;
    banner('✨ PERFECT HOOK!', 60000);
    setHint('<b>Hold</b> to reel · <b>release</b> when it surges · keep the needle out of the red');
  } else if (name === 'cast') {
    G.hour = 6.15; G.coins = 128;
    seedDemoCatch(SPECIES[1], 1.0, 34); seedDemoCatch(SPECIES[0], 0.25, 7);
    seedDemoCatch(SPECIES[3], 1.6, 93);
    G.state = 'waiting';
    G.cast = { x: 905, y: castTargetY(905), depth: 0.6 };
    G.bobber = { x: 905, y: castTargetY(905), dip: 6 };
    G.shadows.forEach((s, i) => {
      const a = i * 1.05;
      s.x = 905 + Math.cos(a) * (78 + (i % 3) * 34);
      s.y = G.bobber.y + 34 + Math.sin(a) * 26;
      s.len = 74 + (i % 3) * 26; s.curious = 0;
    });
    G.ripples.push({ x: 905, y: G.bobber.y + 5, r: 20, born: G.t - 0.5, max: 70 });
    G.ripples.push({ x: 905, y: G.bobber.y + 5, r: 8, born: G.t - 0.2, max: 46 });
    banner('', 1); $('banner').classList.add('hidden');
    setHint('A nibble… wait for the <b>!</b> — then strike fast');
  } else if (name === 'catch') {
    G.hour = 10.4; G.coins = 266;
    seedDemoCatch(SPECIES[1], 1.2, 41); seedDemoCatch(SPECIES[2], 2.1, 109);
    seedDemoCatch(SPECIES[3], 2.0, 116); seedDemoCatch(SPECIES[0], 0.3, 8);
    seedDemoCatch(SPECIES[4], 3.9, 289); seedDemoCatch(SPECIES[5], 1.8, 148);
    seedDemoCatch(SPECIES[1], 0.8, 27);
    const c = seedDemoCatch(SPECIES[6], 6.84, 657);
    c.trophy = false;
    G.lastCatch = c; G.state = 'caught';
    showCatch(c);
    banner('', 1); $('banner').classList.add('hidden');
    setHint('Press <b>Space</b> to keep it and cast again · <b>B</b> to sell & upgrade');
  } else if (name === 'shop') {
    G.hour = 18.35; G.coins = 512;
    seedDemoCatch(SPECIES[1], 1.24, 42); seedDemoCatch(SPECIES[2], 2.6, 135);
    seedDemoCatch(SPECIES[3], 2.2, 128); seedDemoCatch(SPECIES[0], 0.34, 9);
    seedDemoCatch(SPECIES[4], 5.1, 377); seedDemoCatch(SPECIES[5], 2.4, 197);
    seedDemoCatch(SPECIES[6], 5.4, 518); seedDemoCatch(SPECIES[1], 0.95, 32);
    seedDemoCatch(SPECIES[7], 7.9, 853);
    G.soldWorth = 640; G.dayWorth = 2931;
    G.tackle = { rod: 1, line: 1, bait: 2, lantern: 1 };
    G.state = 'aim'; G.aimX = 940; G.power = 0.62;
    showPanel('shop');
    banner('', 1); $('banner').classList.add('hidden');
    setHint('Sell the creel, upgrade the tackle, chase the Old King at dawn');
  }
  syncHud();
}

// ---------- boot ----------
resetDay(G.seed);
if (SHOT) applyShot(SHOT);
let last = performance.now(), frames = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!G.paused && !SHOT) update(dt);
  else if (SHOT) { G.t += dt * 0.12; } // near-frozen tableau, gentle shimmer
  draw();
  frames++;
  if (SHOT && frames >= 4) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
