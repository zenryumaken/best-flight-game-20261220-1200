// LANTERN LINE — world data for The Drowned Meridian.
// 14 islands, 42 mail contracts, 3 night planes, 24 refits, 6 night fronts, 30 feats.
// Pure data + tiny deterministic helpers; no DOM, no network.

export const TITLE = 'LANTERN LINE';
export const SUBTITLE = 'Tow the Last Light Over the Drowned Meridian';
export const DEPTH_LINE = '14 Islands · 42 Mail Contracts · 3 Night Planes · 24 Refits · 6 Night Fronts';

// Island positions are world units on the night chart (x east, y north).
// The home island (Emberpost) starts lit; the other 13 lighthouses are dark.
export const ISLANDS = [
  { id: 'emberpost',  name: 'Emberpost',       x: 0,    y: 0,    r: 90,  hue: 36,  keeper: 'Old Tam',      note: 'the last post office above water' },
  { id: 'siltmere',   name: 'Siltmere',        x: 1984,  y: 768,  r: 70,  hue: 190, keeper: 'Wren',         note: 'reed roofs and drowned bells' },
  { id: 'gullspire',  name: 'Gullspire',       x: -1728, y: 1536,  r: 64,  hue: 210, keeper: 'Mother Ska',   note: 'a tower of gulls, no stairs' },
  { id: 'lowtide',    name: 'Lowtide Market',  x: 3776, y: -576, r: 96,  hue: 24,  keeper: 'the Fenwick twins', note: 'stalls that float at high water' },
  { id: 'velvetdeep', name: 'Velvetdeep',      x: -3584, y: -1024, r: 82, hue: 262, keeper: 'Noor',         note: 'black sand, violet surf' },
  { id: 'cinderay',   name: 'Cinderay',        x: 1088,  y: 3136,  r: 74,  hue: 14,  keeper: 'Bram',         note: 'a volcano that only smokes at night' },
  { id: 'paleharbor', name: 'Pale Harbor',     x: 4544, y: 2048,  r: 88,  hue: 200, keeper: 'Ilsa',         note: 'white boats, whiter fog' },
  { id: 'mothgarden', name: 'Mothgarden',      x: -3136, y: 2880,  r: 78,  hue: 130, keeper: 'Pell',         note: 'night flowers, moths like snow' },
  { id: 'drownedbell',name: 'Drowned Bell',    x: 256,   y: -2816, r: 68,  hue: 222, keeper: 'Sister Ansel', note: 'the bell rings under the waves' },
  { id: 'saltwidow',  name: 'Saltwidow Rock',  x: 3136,  y: 4096, r: 60,  hue: 330, keeper: 'Widow Marr',   note: 'one house, forty windows, all dark' },
  { id: 'emberfall',  name: 'Emberfall',       x: -4864, y: 832, r: 92,  hue: 28,  keeper: 'the Ash Brothers', note: 'sparks drift up from the reef' },
  { id: 'quietshoal', name: 'Quietshoal',      x: 1792,  y: -3968, r: 72, hue: 168, keeper: 'Hush',         note: 'nobody speaks above a whisper' },
  { id: 'lanternreef',name: 'Lantern Reef',    x: -1344, y: 4864, r: 84,  hue: 44,  keeper: 'Grandma Sol',  note: 'where the first sky-lantern was sewn' },
  { id: 'dawnwatch',  name: 'Dawnwatch',       x: 5376, y: 4544, r: 100, hue: 48,  keeper: 'Captain Yara', note: 'the far edge of the Meridian' },
];

const CARGO = [
  ['love letters', 'a sack of unsent love letters'],
  ['medicine', 'quinine and fever tea'],
  ['wedding cake', 'a three-tier wedding cake, still warm'],
  ['seed grain', 'seed grain for the spring terraces'],
  ['lamp oil', 'lamp oil in wax-sealed jars'],
  ['birthday candles', 'ninety birthday candles for Grandma Sol'],
  ['sheet music', 'sheet music for the harbor choir'],
  ['spare spectacles', 'spare spectacles for the lighthouse keepers'],
  ['hot soup', 'a cauldron of hot soup, lid tied down'],
  ['baby blankets', 'baby blankets knitted in the dark'],
  ['clock springs', 'clock springs for the tide clock'],
  ['paper kites', 'paper kites for the dawn festival'],
  ['ink and nibs', 'ink and nibs for the post office'],
  ['dried plums', 'dried plums from the high orchard'],
];

// 42 contracts: three per island (one outbound from Emberpost, two island-to-island hops),
// generated deterministically so the board is identical for every pilot.
export const CONTRACTS = (() => {
  const out = [];
  let n = 0;
  for (let i = 1; i < ISLANDS.length; i++) {
    const dest = ISLANDS[i];
    const hops = [ISLANDS[0], ISLANDS[(i + 4) % ISLANDS.length], ISLANDS[(i + 9) % ISLANDS.length]];
    for (let k = 0; k < 3; k++) {
      const from = hops[k] === dest ? ISLANDS[0] : hops[k];
      const dist = Math.hypot(dest.x - from.x, dest.y - from.y);
      const cargo = CARGO[(i * 3 + k) % CARGO.length];
      n++;
      out.push({
        id: 'C' + String(n).padStart(2, '0'),
        from: from.id, to: dest.id,
        cargo: cargo[0], cargoNote: cargo[1],
        mail: 3 + ((i * 7 + k * 5) % 14),
        stamps: Math.round(18 + dist / 26 + k * 9),
        rings: 3 + ((i + k) % 4),
        urgent: k === 2,
      });
    }
  }
  // 13 islands x 3 = 39; three grand tours to Dawnwatch and back make 42.
  const grand = [
    ['emberpost', 'dawnwatch', 'the Dawn Letters', 'one letter for every keeper on the Meridian', 41, 220, 7],
    ['lanternreef', 'dawnwatch', 'the First Flame', 'a coal from the first sky-lantern, still warm', 1, 260, 8],
    ['dawnwatch', 'emberpost', 'the Sunrise Post', 'the first post of the new morning', 28, 240, 7],
  ];
  for (const [from, to, cargo, cargoNote, mail, stamps, rings] of grand) {
    n++;
    out.push({ id: 'C' + String(n).padStart(2, '0'), from, to, cargo, cargoNote, mail, stamps, rings, urgent: true });
  }
  return out;
})();

export const PLANES = [
  { id: 'moth',    name: 'MOTH',    full: 'Moth — the postie',        speed: 118, turn: 1.55, climb: 46, charge: 100, hold: 16, cost: 0,
    blurb: 'Slow, kind, impossible to stall. Every keeper knows her engine by heart.' },
  { id: 'heron',   name: 'HERON',   full: 'Heron — the long-legged',  speed: 152, turn: 1.25, climb: 58, charge: 120, hold: 24, cost: 180,
    blurb: 'Long wings, longer legs, built for the far islands and heavy mail.' },
  { id: 'comet',   name: 'COMET',   full: 'Comet — the dawn racer',   speed: 196, turn: 1.05, climb: 74, charge: 90,  hold: 12, cost: 420,
    blurb: 'A racer with a mail sack. Beats the dawn or burns trying.' },
];

// 24 refits: four ladders of six. Each has a real, simulated effect.
export const REFITS = [
  // Lantern ladder — light charge and relight strength
  { id: 'wick1', cat: 'Lantern', name: 'Trimmed Wick',        cost: 40,  fx: { chargeMax: 15 },        blurb: '+15 lantern charge' },
  { id: 'wick2', cat: 'Lantern', name: 'Double Wick',         cost: 80,  fx: { chargeMax: 25 },        blurb: '+25 lantern charge' },
  { id: 'wick3', cat: 'Lantern', name: 'Beeswax Reservoir',   cost: 130, fx: { chargeMax: 40, regen: 0.6 }, blurb: '+40 charge, slow self-relight' },
  { id: 'lens1', cat: 'Lantern', name: 'Polished Lens',       cost: 90,  fx: { relightRange: 60 },     blurb: 'relight from 60 paces farther' },
  { id: 'lens2', cat: 'Lantern', name: 'Fresnel Crown',       cost: 170, fx: { relightRange: 110, relightCost: -12 }, blurb: 'farther relight, cheaper pulse' },
  { id: 'lens3', cat: 'Lantern', name: 'Heart of the Lantern',cost: 280, fx: { relightCost: -20, regen: 1.2 }, blurb: 'pulses cost far less, lantern breathes' },
  // Airframe ladder — speed, turn, climb
  { id: 'wing1', cat: 'Airframe', name: 'Waxed Canvas',       cost: 50,  fx: { speed: 8 },             blurb: '+8 cruise speed' },
  { id: 'wing2', cat: 'Airframe', name: 'Longer Spars',       cost: 100, fx: { turn: 0.18 },           blurb: 'tighter turns' },
  { id: 'wing3', cat: 'Airframe', name: 'Feathered Ailerons', cost: 160, fx: { turn: 0.22, speed: 6 }, blurb: 'tighter turns, +6 speed' },
  { id: 'prop1', cat: 'Airframe', name: 'Carved Propeller',   cost: 110, fx: { speed: 12, climb: 8 },  blurb: '+12 speed, +8 climb' },
  { id: 'prop2', cat: 'Airframe', name: 'Twin-Screw Rig',     cost: 220, fx: { speed: 18, climb: 12 }, blurb: '+18 speed, +12 climb' },
  { id: 'prop3', cat: 'Airframe', name: 'Dawn-Chaser Engine', cost: 340, fx: { speed: 26, climb: 16 }, blurb: 'outrun the sunrise itself' },
  // Tow ladder — lantern swing control and ring reward
  { id: 'tow1', cat: 'Tow Line', name: 'Braided Tow Line',    cost: 45,  fx: { swing: -0.25 },         blurb: 'lantern swings 25% less' },
  { id: 'tow2', cat: 'Tow Line', name: 'Counterweight Tail',  cost: 95,  fx: { swing: -0.3 },          blurb: 'lantern swings 30% less' },
  { id: 'tow3', cat: 'Tow Line', name: 'Gyroscopic Bridle',   cost: 180, fx: { swing: -0.45, ringCharge: 8 }, blurb: 'steady lantern, rings give more' },
  { id: 'ring1', cat: 'Tow Line', name: 'Beacon Charm',       cost: 70,  fx: { ringCharge: 10 },       blurb: 'rings restore +10 charge' },
  { id: 'ring2', cat: 'Tow Line', name: 'Ring Magnet',        cost: 140, fx: { ringRadius: 26 },       blurb: 'rings catch you from farther' },
  { id: 'ring3', cat: 'Tow Line', name: 'Meridian Compass',    cost: 240, fx: { ringCharge: 14, ringRadius: 20 }, blurb: 'rings pull light from the dark' },
  // Hold ladder — mail, stamps, dawn time
  { id: 'hold1', cat: 'Mail Hold', name: 'Extra Mail Sacks',  cost: 55,  fx: { stampBonus: 0.15 },     blurb: '+15% stamps on delivery' },
  { id: 'hold2', cat: 'Mail Hold', name: 'Insulated Hold',    cost: 105, fx: { stampBonus: 0.2 },      blurb: '+20% stamps on delivery' },
  { id: 'hold3', cat: 'Mail Hold', name: 'The Postmaster’s Seal', cost: 200, fx: { stampBonus: 0.35 }, blurb: '+35% stamps on delivery' },
  { id: 'time1', cat: 'Mail Hold', name: 'Keeper’s Thermos',  cost: 85,  fx: { dawnBonus: 45 },        blurb: 'the night lasts 45s longer' },
  { id: 'time2', cat: 'Mail Hold', name: 'Borrowed Midnight', cost: 175, fx: { dawnBonus: 75 },        blurb: 'the night lasts 75s longer' },
  { id: 'time3', cat: 'Mail Hold', name: 'An Hour, Folded',   cost: 300, fx: { dawnBonus: 120 },       blurb: 'an extra folded hour of night' },
];

// 6 night fronts that roll across the Meridian as the campaign clock runs.
export const FRONTS = [
  { id: 'calm',    name: 'Glass Calm',    wind: 0,   gust: 0,    fog: 0,    blurb: 'the sea holds its breath' },
  { id: 'fog',     name: 'Pale Fog',      wind: 6,   gust: 4,    fog: 0.55, blurb: 'lighthouses become rumours' },
  { id: 'squall',  name: 'Salt Squall',   wind: 26,  gust: 30,   fog: 0.15, blurb: 'rain like thrown gravel' },
  { id: 'moonless',name: 'Moonless Hour', wind: 10,  gust: 6,    fog: 0.3,  blurb: 'even the stars look away' },
  { id: 'ember',   name: 'Ember Drift',   wind: -14, gust: 10,   fog: 0,    blurb: 'sparks from Emberfall ride the wind' },
  { id: 'dawnwind',name: 'Dawn Wind',     wind: 18,  gust: 14,   fog: 0.1,  blurb: 'the east is waking up' },
];

// 30 feats — earned in flight, shown at dawn.
export const FEATS = [
  'First Light', 'Three Islands Lit', 'Half the Meridian', 'Nine of Fourteen', 'Every Light Burning',
  'First Delivery', 'Ten Contracts', 'Twenty Contracts', 'All Forty-Two', 'The Dawn Letters Delivered',
  'Ring Runner (10 rings)', 'Ring Runner (30 rings)', 'Ring Runner (60 rings)', 'Perfect Route (no missed ring)',
  'Lantern Never Dimmed', 'Pulse from Afar', 'Threaded the Squall', 'Flew the Moonless Hour',
  'Ember Drift Rider', 'Home Before Dawn', 'Half the Night to Spare', 'Last-Minute Light',
  'Heron Earned', 'Comet Earned', 'Six Refits Fitted', 'Twelve Refits Fitted', 'Every Refit Fitted',
  'Wedding Cake, On Time', 'Soup, Still Hot', 'Keeper of the Meridian',
];

export const islandById = (id) => ISLANDS.find((i) => i.id === id);
export const contractById = (id) => CONTRACTS.find((c) => c.id === id);
