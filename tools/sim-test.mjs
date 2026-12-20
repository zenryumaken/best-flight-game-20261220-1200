// LANTERN LINE — headless simulation test.
// Flies whole campaigns with the built-in autopilot and checks the mechanics:
// relighting, delivery, rings, refits, night fronts, dawn win/lose, determinism.
// Run: node tools/sim-test.mjs

import { ISLANDS, CONTRACTS, PLANES, REFITS, FRONTS, FEATS } from '../game/src/data.js';
import {
  createCampaign, startContract, stepFlight, stepHangar, returnToHangar,
  buyRefit, buyPlane, flyContractAutopilot, litCount, planeStats, finishNight,
} from '../game/src/sim.js';

let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log('  ok  ' + name + (detail ? ' — ' + detail : '')); }
  else { failed++; console.log('FAIL  ' + name + (detail ? ' — ' + detail : '')); }
}

console.log('LANTERN LINE sim-test');

// ---- content depth -------------------------------------------------------
check('14 islands', ISLANDS.length === 14);
check('42 contracts', CONTRACTS.length === 42);
check('3 planes', PLANES.length === 3);
check('24 refits', REFITS.length === 24);
check('6 night fronts', FRONTS.length === 6);
check('30 feats', FEATS.length === 30);
check('every contract endpoint exists',
  CONTRACTS.every((c) => ISLANDS.some((i) => i.id === c.from) && ISLANDS.some((i) => i.id === c.to)));

// ---- one contract end to end ---------------------------------------------
{
  const s = createCampaign(42);
  check('starts in hangar, 1 island lit', s.phase === 'hangar' && litCount(s) === 1);
  check('start C01 (Emberpost -> Siltmere)', startContract(s, 'C01'));
  const flown = flyContractAutopilot(s, 300);
  check('autopilot delivered C01', s.plane.delivered === true, flown.toFixed(1) + 's flown');
  check('Siltmere relit en route', s.lit.siltmere === true);
  check('mail counted', s.mailDelivered > 0, s.mailDelivered + ' letters');
  check('stamps earned', s.stamps > 60, s.stamps + ' stamps');
  check('rings threaded', s.ringsThreaded >= 1, s.ringsThreaded + ' rings');
  returnToHangar(s);
  check('back in hangar', s.phase === 'hangar');
}

// ---- refits have real effects --------------------------------------------
{
  const s = createCampaign(7);
  const before = planeStats(s);
  s.stamps = 5000;
  for (const id of ['wick1', 'wick2', 'lens1', 'prop1', 'tow1', 'ring1', 'hold1', 'time1']) {
    check('buy refit ' + id, buyRefit(s, id));
  }
  const after = planeStats(s);
  check('chargeMax grew', after.chargeMax > before.chargeMax, before.chargeMax + ' -> ' + after.chargeMax);
  check('speed grew', after.speed > before.speed, before.speed + ' -> ' + after.speed);
  check('relight range grew', after.relightRange > before.relightRange);
  check('swing calmed', after.swingFactor < before.swingFactor, after.swingFactor.toFixed(2));
  check('ring charge grew', after.ringCharge > before.ringCharge);
  check('stamp bonus applied', after.stampBonus > 0);
  check('dawn bonus added night', s.nightLeft > 780, Math.round(s.nightLeft) + 's left');
  check('cannot rebuy a refit', buyRefit(s, 'wick1') === false);
  check('buy Heron', buyPlane(s, 'heron') && s.planeId === 'heron');
  check('Heron faster than Moth', planeStats(s).speed > before.speed);
}

// ---- night fronts push the plane -----------------------------------------
{
  const mk = (frontIdx) => {
    const s = createCampaign(99);
    startContract(s, 'C40');
    s.frontIdx = frontIdx; s.frontT = 0;
    const x0 = s.plane.x, y0 = s.plane.y;
    for (let i = 0; i < 30 * 20; i++) {
      stepFlight(s, { turn: 0, pitch: 0, throttle: 0, action: false }, 1 / 30);
    }
    return Math.hypot(s.plane.x - x0, s.plane.y - y0);
  };
  const calm = mk(0), squall = mk(2);
  check('squall displaces flight vs calm', Math.abs(squall - calm) > 60,
    'calm ' + Math.round(calm) + ' vs squall ' + Math.round(squall) + ' paces in 20s');
}

// ---- full campaign: relight the whole Meridian before dawn ---------------
function playCampaign(seed, spendy) {
  const s = createCampaign(seed);
  let guard = 0;
  while (s.phase !== 'dawn' && guard++ < 200) {
    if (spendy) {
      // Fit every affordable refit, then upgrade the plane when possible.
      for (const r of REFITS) if (!s.refits.includes(r.id)) buyRefit(s, r.id);
      for (const p of PLANES) if (!s.planesOwned.includes(p.id)) buyPlane(s, p.id);
    }
    // Prefer contracts to still-dark islands, shortest first.
    const open = CONTRACTS.filter((c) => !s.done[c.id])
      .sort((a, b) => (s.lit[a.to] ? 1 : 0) - (s.lit[b.to] ? 1 : 0) || a.stamps - b.stamps);
    if (!open.length) { finishNight(s); break; }
    if (!startContract(s, open[0].id)) break;
    flyContractAutopilot(s, 360);
    if (s.phase === 'flight') returnToHangar(s);
    if (litCount(s) === 14 && Object.keys(s.done).length >= 13) { finishNight(s); break; }
  }
  return s;
}
{
  const s = playCampaign(20261220, true);
  const r = s.result;
  check('campaign reaches dawn', s.phase === 'dawn');
  check('all 14 islands lit before dawn', r.lit === 14, r.lit + '/14, ' + Math.round(s.nightLeft) + 's of night to spare');
  check('campaign won', r.won === true);
  check('mail delivered at scale', r.mail >= 80, r.mail + ' letters in ' + r.contracts + ' contracts');
  check('feats earned', r.feats >= 8, r.feats + '/30 feats');
  check('score positive', r.score > 10000, r.score.toLocaleString('en-US'));
  console.log('  campaign: ' + r.contracts + ' contracts, ' + r.rings + ' rings, ' +
    s.refits.length + '/24 refits, plane ' + s.planeId + ', feats [' + s.feats.join(', ') + ']');
}

// ---- losing: idle in the hangar until dawn --------------------------------
{
  const s = createCampaign(5);
  let guard = 0;
  while (s.phase !== 'dawn' && guard++ < 200000) stepHangar(s, 1);
  check('idle night ends at dawn', s.phase === 'dawn');
  check('idle night is lost (1/14 lit)', s.result.won === false && s.result.lit === 1);
}

// ---- determinism ----------------------------------------------------------
{
  const a = playCampaign(777, true);
  const b = playCampaign(777, true);
  check('same seed -> identical result',
    JSON.stringify(a.result) === JSON.stringify(b.result) && a.stamps === b.stamps,
    'score ' + a.result.score);
  const c = playCampaign(778, true);
  check('different seed still wins', c.result.lit === 14);
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
