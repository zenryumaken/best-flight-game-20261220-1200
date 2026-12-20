// LANTERN LINE — deterministic simulation core.
// No DOM, no Math.random, no Date: the same seed + inputs always fly the same night.
// The browser shell (main.js) and the headless test (tools/sim-test.mjs) share this file.

import { ISLANDS, CONTRACTS, PLANES, REFITS, FRONTS, FEATS, islandById, contractById } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const NIGHT_SECONDS = 780; // one full night, hangar time included
const RELIGHT_BASE_RANGE = 340;
const RELIGHT_BASE_COST = 34;
const DELIVER_RANGE = 300;
const DELIVER_MAX_ALT = 420;

export function planeStats(state) {
  const plane = PLANES.find((p) => p.id === state.planeId) || PLANES[0];
  const fx = { speed: 0, turn: 0, climb: 0, chargeMax: 0, regen: 0, relightRange: 0,
    relightCost: 0, swing: 0, ringCharge: 0, ringRadius: 0, stampBonus: 0, dawnBonus: 0 };
  for (const id of state.refits) {
    const r = REFITS.find((x) => x.id === id);
    if (!r) continue;
    for (const k of Object.keys(fx)) if (r.fx[k]) fx[k] += r.fx[k];
  }
  return {
    plane,
    speed: plane.speed + fx.speed,
    turn: plane.turn + fx.turn,
    climb: plane.climb + fx.climb,
    chargeMax: plane.charge + fx.chargeMax,
    regen: fx.regen,
    relightRange: RELIGHT_BASE_RANGE + fx.relightRange,
    relightCost: Math.max(6, RELIGHT_BASE_COST + fx.relightCost),
    swingFactor: Math.max(0.15, 1 + fx.swing),
    ringCharge: 16 + fx.ringCharge,
    ringRadius: 120 + fx.ringRadius,
    stampBonus: fx.stampBonus,
    dawnBonus: fx.dawnBonus,
  };
}

export function createCampaign(seed = 20261220) {
  const rng = makeRng(seed);
  const state = {
    seed, rng,
    phase: 'hangar', // hangar | flight | dawn
    t: 0, nightLeft: NIGHT_SECONDS,
    stamps: 60, score: 0,
    planeId: 'moth', planesOwned: ['moth'], refits: [],
    lit: { emberpost: true },
    done: {}, mailDelivered: 0, ringsThreaded: 0, ringsMissed: 0,
    pulses: 0, farthestPulse: 0, dimmed: false,
    feats: [], frontIdx: 0, frontT: 0,
    contractId: null, banner: '', bannerT: 0,
    plane: null, rings: [], trail: [],
    result: null,
  };
  return state;
}

export const litCount = (state) => ISLANDS.filter((i) => state.lit[i.id]).length;
export const front = (state) => FRONTS[state.frontIdx % FRONTS.length];

function earn(state, feat) {
  if (FEATS.includes(feat) && !state.feats.includes(feat)) {
    state.feats.push(feat);
    state.score += 250;
    state.banner = 'FEAT — ' + feat;
    state.bannerT = 3;
  }
}

function checkFeats(state) {
  const lit = litCount(state);
  if (lit >= 2) earn(state, 'First Light');
  if (lit >= 3) earn(state, 'Three Islands Lit');
  if (lit >= 7) earn(state, 'Half the Meridian');
  if (lit >= 9) earn(state, 'Nine of Fourteen');
  if (lit >= 14) earn(state, 'Every Light Burning');
  const done = Object.keys(state.done).length;
  if (done >= 1) earn(state, 'First Delivery');
  if (done >= 10) earn(state, 'Ten Contracts');
  if (done >= 20) earn(state, 'Twenty Contracts');
  if (done >= 42) earn(state, 'All Forty-Two');
  if (state.ringsThreaded >= 10) earn(state, 'Ring Runner (10 rings)');
  if (state.ringsThreaded >= 30) earn(state, 'Ring Runner (30 rings)');
  if (state.ringsThreaded >= 60) earn(state, 'Ring Runner (60 rings)');
  if (state.farthestPulse > 420) earn(state, 'Pulse from Afar');
  if (state.planesOwned.includes('heron')) earn(state, 'Heron Earned');
  if (state.planesOwned.includes('comet')) earn(state, 'Comet Earned');
  if (state.refits.length >= 6) earn(state, 'Six Refits Fitted');
  if (state.refits.length >= 12) earn(state, 'Twelve Refits Fitted');
  if (state.refits.length >= 24) earn(state, 'Every Refit Fitted');
}

export function buyRefit(state, refitId) {
  const r = REFITS.find((x) => x.id === refitId);
  if (!r || state.refits.includes(refitId) || state.stamps < r.cost) return false;
  state.stamps -= r.cost;
  state.refits.push(refitId);
  if (r.fx.dawnBonus) state.nightLeft += r.fx.dawnBonus;
  checkFeats(state);
  return true;
}

export function buyPlane(state, planeId) {
  const p = PLANES.find((x) => x.id === planeId);
  if (!p || state.planesOwned.includes(planeId) || state.stamps < p.cost) return false;
  state.stamps -= p.cost;
  state.planesOwned.push(planeId);
  state.planeId = planeId;
  checkFeats(state);
  return true;
}

export function availableContracts(state) {
  return CONTRACTS.filter((c) => !state.done[c.id]);
}

// Beacon rings are strung along the route so threading them refills the lantern.
function layRings(state, contract) {
  const a = islandById(contract.from), b = islandById(contract.to);
  const rings = [];
  for (let i = 1; i <= contract.rings; i++) {
    const f = i / (contract.rings + 1);
    const bend = Math.sin(f * Math.PI) * 160 * (state.rng() > 0.5 ? 1 : -1);
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    rings.push({
      x: a.x + dx * f + (-dy / len) * bend,
      y: a.y + dy * f + (dx / len) * bend,
      alt: 240 + state.rng() * 160,
      got: false, passed: false,
    });
  }
  return rings;
}

export function startContract(state, contractId) {
  const c = contractById(contractId);
  if (!c || state.done[c.id]) return false;
  const from = islandById(c.from);
  const to = islandById(c.to);
  const stats = planeStats(state);
  state.contractId = c.id;
  state.phase = 'flight';
  state.plane = {
    x: from.x, y: from.y, alt: 260,
    heading: Math.atan2(to.y - from.y, to.x - from.x),
    speed: stats.speed * 0.8, bank: 0, pitch: 0,
    charge: stats.chargeMax, swing: 0, swingV: 0,
    delivered: false, relitHere: false,
  };
  state.rings = layRings(state, c);
  state.trail = [];
  state.banner = c.id + ' — ' + c.cargo + ' to ' + to.name;
  state.bannerT = 4;
  return true;
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const distTo = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// One fixed simulation step. input: {turn:-1..1, pitch:-1..1, throttle:-1..1, action:bool}
export function stepFlight(state, input, dt) {
  if (state.phase !== 'flight' || !state.plane) return state;
  const stats = planeStats(state);
  const p = state.plane;
  const c = contractById(state.contractId);
  const dest = islandById(c.to);
  const f = front(state);

  advanceClock(state, dt);

  p.heading += input.turn * stats.turn * dt;
  p.bank += ((input.turn * 0.9) - p.bank) * Math.min(1, dt * 5);
  p.pitch += ((input.pitch * 0.55) - p.pitch) * Math.min(1, dt * 4);
  const targetSpeed = stats.speed * (0.72 + 0.45 * Math.max(0, Math.min(1, 0.5 + input.throttle * 0.5)));
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 1.6);
  p.alt = Math.max(60, Math.min(720, p.alt + input.pitch * stats.climb * dt));

  // Night-front wind pushes the plane and worries the lantern on its tow line.
  const gust = Math.sin(state.t * 0.9 + state.frontIdx * 2.1) * f.gust;
  const windX = f.wind + gust * 0.4, windY = gust * 0.55;
  p.x += (Math.cos(p.heading) * p.speed + windX) * dt;
  p.y += (Math.sin(p.heading) * p.speed + windY) * dt;

  // Lantern pendulum: driven by banking, damped, calmed by tow-line refits.
  const swingAcc = (-p.swing * 2.4 - p.swingV * 0.9 - input.turn * 1.7) * stats.swingFactor;
  p.swingV += swingAcc * dt;
  p.swing = Math.max(-1.15, Math.min(1.15, p.swing + p.swingV * dt));

  p.charge = Math.min(stats.chargeMax, p.charge + stats.regen * dt);
  if (p.charge <= 1) state.dimmed = true;

  // Trail of painted light behind the lantern.
  state.trail.push({ x: p.x - Math.cos(p.heading) * 60, y: p.y - Math.sin(p.heading) * 60, a: 1 });
  if (state.trail.length > 240) state.trail.shift();
  for (const t of state.trail) t.a -= dt * 0.05;

  // Beacon rings.
  for (const ring of state.rings) {
    if (ring.got || ring.passed) continue;
    const d = distTo(p, ring);
    if (d < stats.ringRadius && Math.abs(p.alt - ring.alt) < 150) {
      ring.got = true;
      state.ringsThreaded++;
      p.charge = Math.min(stats.chargeMax, p.charge + stats.ringCharge);
      state.score += 60;
      state.banner = 'RING THREADED  +' + stats.ringCharge + ' LIGHT';
      state.bannerT = 1.6;
    } else if (d < stats.ringRadius * 0.7 && Math.abs(p.alt - ring.alt) >= 150) {
      ring.passed = true;
      state.ringsMissed++;
    }
  }

  if (input.action) tryAction(state, stats, dest);
  if (state.bannerT > 0) state.bannerT -= dt;
  checkFeats(state);
  return state;
}

// Space / click: relight a dark lighthouse in range, else deliver the mail.
export function tryAction(state, stats = planeStats(state), dest = null) {
  const p = state.plane;
  if (!p || state.phase !== 'flight') return 'none';
  const c = contractById(state.contractId);
  dest = dest || islandById(c.to);

  // Nearest dark lighthouse within pulse range (any island, not just the destination).
  let best = null, bestD = Infinity;
  for (const isl of ISLANDS) {
    if (state.lit[isl.id]) continue;
    const d = distTo(p, isl);
    if (d < bestD) { bestD = d; best = isl; }
  }
  if (best && bestD <= stats.relightRange) {
    if (p.charge < stats.relightCost) {
      state.banner = 'LANTERN TOO DIM — THREAD A RING';
      state.bannerT = 2;
      return 'dim';
    }
    p.charge -= stats.relightCost;
    state.lit[best.id] = true;
    state.pulses++;
    state.farthestPulse = Math.max(state.farthestPulse, bestD);
    state.score += 500;
    state.banner = best.name.toUpperCase() + ' RELIT — ' + litCount(state) + '/14';
    state.bannerT = 3.2;
    if (best.id === dest.id) p.relitHere = true;
    checkFeats(state);
    return 'relit';
  }

  const dDest = distTo(p, dest);
  if (dDest <= DELIVER_RANGE && p.alt <= DELIVER_MAX_ALT && !p.delivered) {
    if (!state.lit[dest.id]) {
      state.banner = dest.name.toUpperCase() + ' IS DARK — RELIGHT IT FIRST (SPACE)';
      state.bannerT = 2.4;
      return 'dark';
    }
    p.delivered = true;
    state.done[c.id] = true;
    state.mailDelivered += c.mail;
    const earned = Math.round(c.stamps * (1 + stats.stampBonus));
    state.stamps += earned;
    state.score += earned * 4 + c.mail * 10;
    state.banner = 'DELIVERED — ' + c.mail + ' LETTERS · +' + earned + ' STAMPS';
    state.bannerT = 3.4;
    if (c.cargo === 'wedding cake') earn(state, 'Wedding Cake, On Time');
    if (c.cargo === 'hot soup') earn(state, 'Soup, Still Hot');
    if (c.id === 'C40') earn(state, 'The Dawn Letters Delivered');
    if (state.ringsMissed === 0 && state.rings.length > 0 && state.rings.every((r) => r.got)) {
      earn(state, 'Perfect Route (no missed ring)');
    }
    checkFeats(state);
    return 'delivered';
  }
  state.banner = 'NOTHING IN RANGE — ' + dest.name.toUpperCase() + ' ' + Math.round(dDest) + ' PACES';
  state.bannerT = 1.4;
  return 'none';
}

export function returnToHangar(state) {
  if (state.phase !== 'flight') return;
  state.phase = 'hangar';
  state.contractId = null;
  state.plane = null;
  state.rings = [];
}

function advanceClock(state, dt) {
  state.t += dt;
  state.nightLeft -= dt;
  state.frontT += dt;
  if (state.frontT > 240) { // a new front every four minutes of night
    state.frontT = 0;
    state.frontIdx = (state.frontIdx + 1) % FRONTS.length;
    const f = front(state);
    state.banner = 'NIGHT FRONT — ' + f.name.toUpperCase() + ': ' + f.blurb;
    state.bannerT = 3.4;
    if (f.id === 'squall') earn(state, 'Threaded the Squall');
    if (f.id === 'moonless') earn(state, 'Flew the Moonless Hour');
    if (f.id === 'ember') earn(state, 'Ember Drift Rider');
  }
  if (state.nightLeft <= 0 && state.phase !== 'dawn') finishNight(state);
}

export function stepHangar(state, dt) {
  if (state.phase !== 'hangar') return state;
  advanceClock(state, dt * 0.35); // hangar time is cheaper than flight time
  if (state.bannerT > 0) state.bannerT -= dt;
  return state;
}

export function finishNight(state) {
  state.phase = 'dawn';
  const lit = litCount(state);
  if (lit === 14) {
    earn(state, 'Keeper of the Meridian');
    if (!state.dimmed) earn(state, 'Lantern Never Dimmed');
    if (state.nightLeft > NIGHT_SECONDS / 2) earn(state, 'Half the Night to Spare');
    else if (state.nightLeft > 0 && state.nightLeft < 90) earn(state, 'Last-Minute Light');
    if (state.nightLeft > 0) earn(state, 'Home Before Dawn');
  }
  state.score += lit * 1000 + state.mailDelivered * 25 + state.feats.length * 100;
  state.result = {
    lit, mail: state.mailDelivered,
    contracts: Object.keys(state.done).length,
    rings: state.ringsThreaded, feats: state.feats.length,
    score: state.score, won: lit === 14,
  };
  return state.result;
}

// A competent autopilot used by the headless test (and the attract/demo mode):
// steer to the next unthreaded ring, then the destination; pulse, deliver, come home.
export function autopilotInput(state) {
  const p = state.plane;
  if (!p) return { turn: 0, pitch: 0, throttle: 0, action: false };
  const c = contractById(state.contractId);
  const dest = islandById(c.to);
  const stats = planeStats(state);

  let target = dest, targetAlt = 260;
  const nextRing = state.rings.find((r) => !r.got && !r.passed);
  if (nextRing && distTo(p, nextRing) > 40) { target = nextRing; targetAlt = nextRing.alt; }

  const want = Math.atan2(target.y - p.y, target.x - p.x);
  const err = wrapAngle(want - p.heading);
  const turn = Math.max(-1, Math.min(1, err * 2.2));
  const pitch = Math.max(-1, Math.min(1, (targetAlt - p.alt) / 120));

  let action = false;
  const dDest = distTo(p, dest);
  const darkNear = ISLANDS.some((i) => !state.lit[i.id] && distTo(p, i) <= stats.relightRange * 0.92);
  if (darkNear && p.charge >= stats.relightCost) action = true;
  else if (!p.delivered && state.lit[dest.id] && dDest <= DELIVER_RANGE * 0.8 && p.alt <= DELIVER_MAX_ALT) action = true;

  return { turn, pitch, throttle: 0.6, action };
}

// Fly one whole contract under autopilot; returns seconds flown.
export function flyContractAutopilot(state, maxSeconds = 240) {
  const dt = 1 / 30;
  let flown = 0;
  while (state.phase === 'flight' && flown < maxSeconds) {
    stepFlight(state, autopilotInput(state), dt);
    flown += dt;
    if (state.plane && state.plane.delivered) break;
  }
  return flown;
}
