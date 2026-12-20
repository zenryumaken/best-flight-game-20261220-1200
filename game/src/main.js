// LANTERN LINE — browser shell: input, state machine, audio, screenshot staging.
// The simulation itself lives in sim.js (deterministic, headless-testable).

import { ISLANDS, CONTRACTS, PLANES, REFITS, islandById } from './data.js';
import {
  createCampaign, startContract, stepFlight, stepHangar, returnToHangar,
  buyRefit, buyPlane, finishNight, litCount, planeStats,
} from './sim.js';
import { renderFlight, renderHangar, renderDawn, W, H } from './render.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 20261220);

let state = createCampaign(seed);
let selectedIdx = 0;
let tGlobal = 0;
const keys = {};
let mouse = { x: W / 2, y: H / 2, down: false, active: false };
let deliveredAt = 0;

// ---------------------------------------------------------------- audio
let audio = null;
function ensureAudio() {
  if (audio || shot) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const master = ac.createGain(); master.gain.value = 0.16; master.connect(ac.destination);
    // Engine hum: two detuned saws through a lowpass, pitch follows throttle.
    const osc1 = ac.createOscillator(); osc1.type = 'sawtooth'; osc1.frequency.value = 62;
    const osc2 = ac.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 31;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    const eg = ac.createGain(); eg.gain.value = 0.0;
    osc1.connect(lp); osc2.connect(lp); lp.connect(eg); eg.connect(master);
    osc1.start(); osc2.start();
    audio = { ac, master, osc1, osc2, eg };
  } catch (e) { audio = null; }
}
function chime(freqs, dur = 0.5, vol = 0.5) {
  if (!audio) return;
  const { ac, master } = audio;
  freqs.forEach((f, i) => {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const g = ac.createGain();
    const t0 = ac.currentTime + i * 0.09;
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  });
}

// ---------------------------------------------------------------- input
addEventListener('keydown', (e) => {
  ensureAudio();
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  if (shot) return;
  if (state.phase === 'hangar') hangarKey(e.code);
  else if (state.phase === 'dawn' && (e.code === 'Enter' || e.code === 'Space')) {
    state = createCampaign(seed + Math.floor(tGlobal));
    selectedIdx = 0;
  } else if (state.phase === 'flight' && e.code === 'KeyH' && state.plane && state.plane.delivered) {
    returnToHangar(state);
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointermove', (e) => { mouse = { ...mouse, ...canvasPos(e), active: true }; });
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  mouse = { ...mouse, ...canvasPos(e), down: true, active: true };
  if (shot) return;
  if (state.phase === 'hangar') {
    const open = CONTRACTS.filter((c) => !state.done[c.id]);
    for (let i = 0; i < Math.min(5, open.length); i++) {
      const y = 118 + i * 74;
      if (mouse.x > 756 && mouse.x < 1184 && mouse.y > y && mouse.y < y + 64) {
        selectedIdx = i;
        startContract(state, open[i].id);
        chime([523, 784], 0.4, 0.35);
        break;
      }
    }
  }
});
addEventListener('pointerup', () => { mouse.down = false; });

function hangarKey(code) {
  const open = CONTRACTS.filter((c) => !state.done[c.id]);
  if (!open.length) { finishNight(state); return; }
  if (code === 'ArrowDown' || code === 'KeyS') selectedIdx = (selectedIdx + 1) % Math.min(5, open.length);
  else if (code === 'ArrowUp' || code === 'KeyW') {
    selectedIdx = (selectedIdx - 1 + Math.min(5, open.length)) % Math.min(5, open.length);
  } else if (code === 'Enter' || code === 'Space') {
    if (startContract(state, open[selectedIdx].id)) chime([523, 784], 0.4, 0.35);
  } else if (code === 'Tab') {
    const owned = PLANES.filter((p) => state.planesOwned.includes(p.id));
    const i = owned.findIndex((p) => p.id === state.planeId);
    state.planeId = owned[(i + 1) % owned.length].id;
    state.banner = 'PLANE — ' + PLANES.find((p) => p.id === state.planeId).full.toUpperCase();
    state.bannerT = 2.4;
  } else if (code === 'KeyR') {
    const next = REFITS.find((r) => !state.refits.includes(r.id) && state.stamps >= r.cost);
    if (next && buyRefit(state, next.id)) {
      state.banner = 'REFIT FITTED — ' + next.name.toUpperCase() + ' (' + next.blurb + ')';
      state.bannerT = 3;
      chime([659, 880, 1046], 0.5, 0.4);
    } else {
      state.banner = 'NO AFFORDABLE REFIT — DELIVER MORE MAIL';
      state.bannerT = 2.2;
    }
  } else if (code === 'KeyP') {
    const next = PLANES.find((p) => !state.planesOwned.includes(p.id));
    if (next && buyPlane(state, next.id)) {
      state.banner = 'NEW PLANE — ' + next.full.toUpperCase();
      state.bannerT = 3.2;
      chime([392, 587, 784, 1046], 0.7, 0.45);
    } else if (next) {
      state.banner = next.full.toUpperCase() + ' COSTS ' + next.cost + ' STAMPS';
      state.bannerT = 2.4;
    }
  }
}

function flightInput() {
  let turn = 0, pitch = 0, throttle = 0;
  if (keys.ArrowLeft || keys.KeyA) turn -= 1;
  if (keys.ArrowRight || keys.KeyD) turn += 1;
  if (keys.ArrowUp || keys.KeyW) pitch += 1;
  if (keys.ArrowDown || keys.KeyS) pitch -= 1;
  if (keys.ShiftLeft || keys.ShiftRight || keys.Equal) throttle += 1;
  if (keys.ControlLeft || keys.Minus) throttle -= 1;
  if (mouse.active && turn === 0 && pitch === 0) {
    turn = Math.max(-1, Math.min(1, (mouse.x - W / 2) / 380));
    pitch = Math.max(-1, Math.min(1, (H / 2 - mouse.y) / 300));
  }
  return { turn, pitch, throttle, action: !!(keys.Space || keys.KeyE || mouse.down) };
}

// ---------------------------------------------------------------- screenshot staging
// Deterministic staged states (?shot=cover|flight|hangar|dawn) rendered by the real
// game code — the same scenes a player reaches, frozen at the signature moment.
function stageShot(name) {
  const s = createCampaign(20261220);
  const litIds = ['emberpost', 'siltmere', 'gullspire', 'lowtide', 'velvetdeep',
    'cinderay', 'paleharbor', 'mothgarden', 'drownedbell'];
  if (name === 'cover') {
    // Banking hard toward Saltwidow Rock, beam striking its dark lighthouse:
    // the ninth light bursting on, route trail painted across the sea.
    for (const id of litIds) s.lit[id] = true;
    s.stamps = 486; s.score = 18450; s.mailDelivered = 132;
    s.feats = ['First Light', 'Three Islands Lit', 'Half the Meridian', 'Nine of Fourteen', 'First Delivery'];
    s.nightLeft = 402; s.frontIdx = 4; // Ember Drift
    startContract(s, 'C25'); // Emberpost -> Saltwidow Rock
    const dest = islandById('saltwidow');
    s.plane.x = dest.x - 850; s.plane.y = dest.y - 60;
    s.plane.heading = 0.42;
    s.plane.alt = 318; s.plane.speed = 132; s.plane.bank = 0.82; s.plane.pitch = 0.18;
    s.plane.swing = 0.55; s.plane.charge = 88;
    s.banner = ''; s.bannerT = 0;
    for (let i = 0; i < 90; i++) {
      const f = i / 90;
      s.trail.push({
        x: s.plane.x - 60 - f * 1500 + Math.sin(f * 5.2) * 130,
        y: s.plane.y - 20 - f * 420 + Math.cos(f * 4.1) * 90,
        a: 1 - f * 0.75,
      });
    }
    s.rings = s.rings.map((r, i) => ({ ...r, got: i < 2 }));
    return { state: s, opts: { burstIsland: 'saltwidow', burst: 0.75, beamIsland: 'saltwidow',
      beam: 1, lanternR: 134, lanternX: 348, lanternY: 530,
      planeX: 764, planeY: 424, planeScale: 1.06,
      payoff: '+500 · SALTWIDOW RELIT!' }, coverTitle: true };
  }
  if (name === 'flight') {
    for (const id of litIds) s.lit[id] = true;
    s.lit.saltwidow = true; s.lit.quietshoal = true;
    s.stamps = 612; s.score = 24980; s.mailDelivered = 186;
    s.feats = new Array(11).fill('x');
    s.nightLeft = 318; s.frontIdx = 0;
    startContract(s, 'C16'); // Emberpost -> Pale Harbor, over the lit heart of the Meridian
    const dest = islandById('paleharbor');
    s.plane.x = 900; s.plane.y = -1500;
    s.plane.heading = 0.85;
    s.plane.alt = 386; s.plane.speed = 158; s.plane.bank = -0.34; s.plane.pitch = 0.06;
    s.plane.swing = -0.3; s.plane.charge = 96;
    s.banner = 'RING THREADED  +16 LIGHT';
    s.bannerT = 2;
    // Rings strung ahead toward Pale Harbor (plane-relative: ahead / right / alt).
    const ch = Math.cos(s.plane.heading), sh = Math.sin(s.plane.heading);
    s.rings = [[430, 300, 372], [950, 170, 396], [1600, -60, 420], [2400, 90, 444]]
      .map(([ahead, right, alt]) => ({
        x: s.plane.x + ahead * ch + right * sh,
        y: s.plane.y + ahead * sh - right * ch,
        alt, got: false, passed: false,
      }));
    for (let i = 0; i < 80; i++) {
      const f = i / 80;
      s.trail.push({ x: s.plane.x - 60 - f * 1300, y: s.plane.y - 24 - f * 430, a: 1 - f * 0.7 });
    }
    return { state: s, opts: { lanternR: 126, lanternX: 296, lanternY: 530,
      planeX: 688, planeY: 432, planeScale: 1.02 } };
  }
  if (name === 'hangar') {
    for (const id of litIds) s.lit[id] = true;
    s.lit.saltwidow = true;
    s.stamps = 734; s.score = 21340; s.mailDelivered = 164;
    s.nightLeft = 386;
    s.refits = ['wick1', 'wick2', 'lens1', 'wing1', 'wing2', 'tow1', 'ring1', 'hold1'];
    s.planesOwned = ['moth', 'heron']; s.planeId = 'heron';
    for (const c of CONTRACTS.slice(0, 17)) s.done[c.id] = true;
    const shown = CONTRACTS.filter((c) => !s.done[c.id]).slice(0, 5);
    return { state: s, hangarUi: { contracts: shown, selected: shown[1] ? shown[1].id : null } };
  }
  // dawn
  for (const isl of ISLANDS) s.lit[isl.id] = true;
  s.stamps = 1284; s.mailDelivered = 318; s.ringsThreaded = 47;
  s.feats = new Array(19).fill('x');
  s.nightLeft = 96;
  for (const c of CONTRACTS.slice(0, 31)) s.done[c.id] = true;
  s.score = 48260;
  finishNight(s);
  s.result = { lit: 14, mail: 318, contracts: 31, rings: 47, feats: 19, score: 48260, won: true };
  return { state: s };
}

function drawCoverTitle(ctx2) {
  ctx2.save();
  ctx2.textAlign = 'left'; ctx2.textBaseline = 'middle';
  ctx2.shadowColor = 'rgba(0,0,0,0.85)'; ctx2.shadowBlur = 14; ctx2.shadowOffsetY = 4;
  ctx2.font = '700 92px Georgia, "Times New Roman", serif';
  ctx2.fillStyle = '#fff3d6';
  ctx2.fillText('LANTERN LINE', 44, 196);
  ctx2.font = 'italic 600 30px Georgia, "Times New Roman", serif';
  ctx2.fillStyle = '#ffd98a';
  ctx2.fillText('Tow the Last Light Over the Drowned Meridian', 48, 252);
  ctx2.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx2.fillStyle = '#cfe4f7';
  ctx2.fillText('14 Islands · 42 Mail Contracts · 3 Night Planes · 24 Refits · 6 Night Fronts', 48, 290);
  ctx2.restore();
}

// ---------------------------------------------------------------- main loop
if (shot) document.getElementById('help').style.display = 'none';
let staged = null;
if (shot) {
  staged = stageShot(shot);
  state = staged.state;
}

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tGlobal += dt;

  if (staged) {
    // Frozen signature moment; only the living details (flame, beams, water) move.
    const t = 12.4 + Math.sin(tGlobal * 0.5) * 0.35;
    if (shot === 'hangar') renderHangar(ctx, state, t, staged.hangarUi || {});
    else if (shot === 'dawn') renderDawn(ctx, state, t);
    else {
      renderFlight(ctx, state, t, staged.opts || {});
      if (staged.coverTitle) drawCoverTitle(ctx);
    }
    return;
  }

  acc += dt;
  while (acc >= STEP) {
    acc -= STEP;
    if (state.phase === 'flight') {
      const before = state.plane && state.plane.delivered;
      const litBefore = litCount(state);
      stepFlight(state, flightInput(), STEP);
      if (!before && state.plane && state.plane.delivered) {
        deliveredAt = tGlobal;
        chime([784, 1046, 1318], 0.6, 0.45);
      }
      if (litCount(state) > litBefore) chime([523, 784, 1046, 1568], 0.9, 0.55);
      if (state.plane && state.plane.delivered && tGlobal - deliveredAt > 3.2) returnToHangar(state);
    } else if (state.phase === 'hangar') {
      stepHangar(state, STEP);
    }
  }

  if (audio) {
    const flying = state.phase === 'flight' && state.plane;
    const target = flying ? 0.05 + state.plane.speed / 4000 : 0.0;
    audio.eg.gain.setTargetAtTime(target, audio.ac.currentTime, 0.2);
    if (flying) {
      audio.osc1.frequency.setTargetAtTime(48 + state.plane.speed * 0.32, audio.ac.currentTime, 0.2);
      audio.osc2.frequency.setTargetAtTime(24 + state.plane.speed * 0.16, audio.ac.currentTime, 0.2);
    }
  }

  if (state.phase === 'hangar') {
    const open = CONTRACTS.filter((c) => !state.done[c.id]);
    renderHangar(ctx, state, tGlobal, {
      contracts: open.slice(0, 5),
      selected: open[selectedIdx] ? open[selectedIdx].id : null,
    });
  } else if (state.phase === 'dawn') {
    renderDawn(ctx, state, tGlobal);
  } else {
    renderFlight(ctx, state, tGlobal, {});
  }
}
requestAnimationFrame(frame);

// Exposed for debugging / automated checks.
window.__lantern = { get state() { return state; }, litCount, planeStats };
