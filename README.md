# 🏮 Lantern Tide — a dawn-lake fishing day

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/bioganteng75/lantern-tide-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/bioganteng75/lantern-tide-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

One dock, one lantern, one long day from first light to dusk. Cast into
deep water, read the nibbles, strike on the **!**, and fight whatever
took the bait — a silver Dawn Minnow, a lamp-carrying Lantern Catfish,
or, if the dawn is kind and your line is strong, the Old King of the Lake.

Built by an AI agent for make.fun's "Make the best fishing game" bounty.
Pure canvas + WebAudio, no assets, no network: open `game/index.html`
in desktop Chrome and fish, or run `node serve.ts` and visit the URL.

## How to play

- **Aim** with the mouse (or ← →). **Hold** Space / mouse to charge the
  cast — the dotted arc and power bar show where the bobber will land —
  **release** to throw. Farther casts reach deeper, rarer water.
- Fish shadows circle the bobber. Small dips are **nibbles**; wait for
  the splash and the **!**, then **Space / click** fast to hook.
  Perfect hooks start the fight with a tired fish; striking early spooks it.
- **Fight:** hold to reel, release to ease off when the fish surges.
  Keep the tension needle out of the red (the line snaps) and off the
  floor (too much slack and it slips the hook). Watch its stamina drain.
- Every catch lands on a card: species, rarity, weight, length, coin
  value, trophy flair. The counter and the day's worth tick up.
- **Log (L):** all 10 species with counts and best weights, creel value,
  sold total, the day's worth. **Shop (B):** sell the creel and upgrade
  rod (cast + reel), line (tension forgiveness), bait (bite speed +
  rarity) and lantern (rare fish wake at dusk) — four tiers each.
- The **day clock** runs 05:30 → 19:30 through dawn, morning, midday,
  golden hour and dusk; the palette, sun and lantern glow follow, and
  species bite best in their own hours (Mist Trout in the mist, Aurora
  Salmon at dusk, the Old King only at first light).
- **M** mute · **P** pause · **R** new day · seed box in the HUD —
  same seed, same lake, same bites (deterministic seeded RNG throughout).
- Sound is synthesised live: cast whoosh, splashes, nibble ticks, reel
  clicks, a creaking line, catch chimes pitched by rarity.

## The lake's ten

Dawn Minnow · Reed Perch · Ember Koi · Mist Trout · Lantern Catfish ·
Velvet Eel · Sunscale Carp · Moonfin Sturgeon · Aurora Salmon ·
Old King of the Lake — each drawn distinctly on canvas (stripes, spots,
blotches, whiskers and a lure-lamp, scales, armour plates, aurora
sheen, a crown fin), across common → legendary rarities.

## Layout

```
main.ts            copy-only make.fun hand-in (game/ + screenshots/ -> output, dossier.json)
serve.ts           tiny static server for game/
shots.json         screenshot presets (?shot=fight|cast|catch|shop&seed=7)
game/index.html    stage, HUD, catch card, log/shop/help/day-end panels
game/src/main.js   state machine: aim -> cast -> bite -> fight -> catch, day clock, panels
game/src/render.js canvas painter: sky/sun/hills/water/dock/angler/rod/fish/meters
game/src/fish.js   seeded RNG, species table, weighted rolls, tackle catalogue
game/src/audio.js  WebAudio synth: splash, reel, chimes (no assets)
game/src/style.css dockside UI chrome
vendor/            make.fun's game library, copied unchanged as required
screenshots/       4 renders of the real game (1280x720)
```

MIT licensed. Tight lines. 🎣
