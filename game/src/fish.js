// Lantern Tide — seeded RNG, species table, tackle catalogue.
// Everything gameplay-critical draws from one deterministic stream so a
// seed always produces the same lake, the same bites, the same fights.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => { // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + next() * (b - a),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

export const RARITIES = {
  common:    { label: 'COMMON',    color: '#c9d4dc', weight: 100 },
  uncommon:  { label: 'UNCOMMON',  color: '#8fd07a', weight: 46 },
  rare:      { label: 'RARE',      color: '#6fc3ff', weight: 20 },
  epic:      { label: 'EPIC',      color: '#c99aff', weight: 8 },
  legendary: { label: 'LEGENDARY', color: '#ffc94d', weight: 2.6 },
};

// body/belly/fin are canvas colours; pattern drives the markings painter.
// hours: [from,to] in day-clock hours when the species is most active.
// depth: 0 = hugs the dock, 1 = only far casts reach it.
export const SPECIES = [
  { id:'minnow', name:'Dawn Minnow', rarity:'common', body:'#b8c8cc', belly:'#eef4f2', fin:'#7e979e',
    pattern:'plain', kg:[0.08,0.4], cm:[9,18], coinsPerKg:26, fight:0.35, hours:[5,20], depth:0.05,
    note:'Silver as first light. The lake\'s small change.' },
  { id:'perch', name:'Reed Perch', rarity:'common', body:'#6f9e57', belly:'#e6e3b8', fin:'#c96a3a',
    pattern:'stripes', kg:[0.3,1.4], cm:[18,34], coinsPerKg:34, fight:0.55, hours:[6,19], depth:0.2,
    note:'Lives in the reeds and argues about it.' },
  { id:'koi', name:'Ember Koi', rarity:'uncommon', body:'#e8843c', belly:'#ffe3c2', fin:'#c2542a',
    pattern:'blotch', kg:[0.8,3.2], cm:[30,55], coinsPerKg:52, fight:0.8, hours:[7,18], depth:0.35,
    note:'A coal that learned to swim.' },
  { id:'trout', name:'Mist Trout', rarity:'uncommon', body:'#7fa8c9', belly:'#eaf2f8', fin:'#4d7396',
    pattern:'spots', kg:[0.6,2.6], cm:[28,52], coinsPerKg:58, fight:0.95, hours:[5,11], depth:0.45,
    note:'Only trusts the morning mist.' },
  { id:'catfish', name:'Lantern Catfish', rarity:'rare', body:'#4a4a72', belly:'#9a93b8', fin:'#33335a',
    pattern:'whiskers', kg:[1.8,6.5], cm:[45,88], coinsPerKg:74, fight:1.25, hours:[16,20], depth:0.55,
    note:'Carries its own little lamp. So do you, now.' },
  { id:'eel', name:'Velvet Eel', rarity:'rare', body:'#7a4a9e', belly:'#c9a8e0', fin:'#5a3480',
    pattern:'eel', kg:[0.9,3.8], cm:[55,105], coinsPerKg:82, fight:1.35, hours:[15,20], depth:0.6,
    note:'All ribbon, all spite.' },
  { id:'carp', name:'Sunscale Carp', rarity:'epic', body:'#e0a83a', belly:'#ffefc2', fin:'#b87a24',
    pattern:'scales', kg:[3,9], cm:[50,92], coinsPerKg:96, fight:1.6, hours:[9,17], depth:0.7,
    note:'Every scale keeps a bit of noon.' },
  { id:'sturgeon', name:'Moonfin Sturgeon', rarity:'epic', body:'#aab8c9', belly:'#f2f5fa', fin:'#77879e',
    pattern:'plates', kg:[4,13], cm:[70,130], coinsPerKg:108, fight:1.85, hours:[5,9], depth:0.8,
    note:'Older than the dock. Older than the village.' },
  { id:'salmon', name:'Aurora Salmon', rarity:'legendary', body:'#3fb8a6', belly:'#ffe0ec', fin:'#e06aa8',
    pattern:'aurora', kg:[2.5,7.5], cm:[55,98], coinsPerKg:170, fight:2.2, hours:[17,20], depth:0.85,
    note:'It swims in colours the sky only borrows.' },
  { id:'king', name:'Old King of the Lake', rarity:'legendary', body:'#b8433a', belly:'#ffd9a0', fin:'#8a2a24',
    pattern:'crown', kg:[8,22], cm:[95,165], coinsPerKg:210, fight:2.7, hours:[5,7], depth:0.92,
    note:'The crown fin is real. So is the temper.' },
];

// Weighted species roll. castDepth 0..1 (how far the bobber landed),
// hour = day clock, baitTier/lanternTier lift the rare weights.
export function rollSpecies(rng, { castDepth, hour, baitTier, lanternTier }) {
  const duskBoost = hour >= 16.5 ? 1 + lanternTier * 0.55 : 1;
  let total = 0;
  const weights = SPECIES.map((sp) => {
    let w = RARITIES[sp.rarity].weight;
    const depthGap = Math.abs(sp.depth - castDepth);
    w *= Math.max(0.06, 1.25 - depthGap * 1.7);           // right water matters
    const [h0, h1] = sp.hours;
    w *= (hour >= h0 && hour <= h1) ? 1.5 : 0.28;          // right hour matters
    if (sp.rarity !== 'common') w *= 1 + baitTier * 0.38;  // better bait
    if (sp.rarity === 'rare' || sp.rarity === 'epic' || sp.rarity === 'legendary') w *= duskBoost;
    total += w;
    return w;
  });
  let roll = rng.next() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollCatch(rng, sp) {
  // Skew toward small fish; the giants are earned, not given.
  const t = Math.pow(rng.next(), 1.6);
  const kg = sp.kg[0] + t * (sp.kg[1] - sp.kg[0]);
  const cm = sp.cm[0] + t * (sp.cm[1] - sp.cm[0]) * rng.range(0.94, 1.06);
  const trophy = t > 0.93;
  const value = Math.max(2, Math.round(kg * sp.coinsPerKg * (trophy ? 1.6 : 1)));
  return { species: sp, kg, cm, value, trophy, sizeT: t };
}

export const TACKLE = [
  { id:'rod', icon:'🎣', name:'Rod', tiers:['Willow Rod','Split-Cane Rod','Carbon Lantern Rod','Master\'s Rod'],
    prices:[0,120,340,780], blurb:'Longer casts, faster reeling.' },
  { id:'line', icon:'🧵', name:'Line', tiers:['Hemp Line','Braided Line','Silksteel Line','Dragonsilk Line'],
    prices:[0,90,260,620], blurb:'Forgives a hotter tension needle.' },
  { id:'bait', icon:'🪱', name:'Bait', tiers:['Bread Crumb','Garden Worms','Glow Grubs','Moonmoth Lure'],
    prices:[0,80,230,540], blurb:'Quicker bites, rarer visitors.' },
  { id:'lantern', icon:'🏮', name:'Lantern', tiers:['Tin Lantern','Paper Lantern','Glass Lantern','Aurora Lantern'],
    prices:[0,70,200,480], blurb:'Wakes rare fish as dusk falls.' },
];
