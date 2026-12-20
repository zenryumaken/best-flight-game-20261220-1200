// LANTERN LINE — canvas renderer. Every screen is a scene: the plane and its giant
// towed sky-lantern stay large in frame, the payoff is always in progress, and the
// numbers (islands lit, dawn clock, contract, stamps) are always filled in.

import { ISLANDS, CONTRACTS, PLANES, REFITS, islandById, contractById } from './data.js';
import { litCount, front, planeStats, makeRng } from './sim.js';

export const W = 1280, H = 800;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"SF Mono", Consolas, "Liberation Mono", monospace';
const CREAM = '#fff3d6', AMBER = '#ffb347', GOLD = '#ffd98a', INK = '#06121f';

const starRng = makeRng(987654);
const STARS = Array.from({ length: 340 }, () => ({
  x: starRng(), y: starRng() * 0.52, r: 0.6 + starRng() * 1.7, tw: starRng() * 6.28,
}));
const cloudRng = makeRng(13579);
const CLOUDS = Array.from({ length: 14 }, () => ({
  x: cloudRng(), y: 0.06 + cloudRng() * 0.3, s: 90 + cloudRng() * 220, v: 2 + cloudRng() * 5,
}));

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.save();
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = `rgba(4,14,28,${alpha})`; ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,110,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

function text(ctx, s, x, y, font, color = CREAM, align = 'left', shadow = true) {
  ctx.save();
  ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; }
  ctx.fillStyle = color; ctx.fillText(s, x, y);
  ctx.restore();
}

// ---------------------------------------------------------------- sky & sea
function drawSky(ctx, t, heading, dawnFrac = 0, moonless = false) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  if (dawnFrac > 0) {
    g.addColorStop(0, '#1c2a52'); g.addColorStop(0.45, '#5a3a63');
    g.addColorStop(0.78, '#c65f3d'); g.addColorStop(1, '#ffb347');
  } else {
    g.addColorStop(0, '#04101f'); g.addColorStop(0.55, '#0a2140'); g.addColorStop(1, '#173a5e');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.62 + 2);

  const par = ((heading * 180) % W + W) % W;
  for (const s of STARS) {
    const x = ((s.x * W - par) % W + W) % W;
    const a = (moonless ? 0.95 : 0.55) * (0.6 + 0.4 * Math.sin(t * 2 + s.tw)) * (1 - dawnFrac);
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(255,243,214,${a})`;
    ctx.beginPath(); ctx.arc(x, s.y * H, s.r, 0, 6.29); ctx.fill();
  }
  // Moon with halo (fades at dawn).
  if (dawnFrac < 0.7) {
    const mx = W * 0.84 - par * 0.12, my = 108;
    const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
    halo.addColorStop(0, `rgba(255,240,200,${0.5 * (1 - dawnFrac)})`);
    halo.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = halo; ctx.fillRect(mx - 140, my - 140, 280, 280);
    ctx.fillStyle = '#f7ead0';
    ctx.beginPath(); ctx.arc(mx, my, 34, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(210,190,150,0.55)';
    for (const [cx, cy, cr] of [[-10, -6, 7], [12, 10, 5], [4, -16, 4], [-16, 12, 4]]) {
      ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, 6.29); ctx.fill();
    }
  }
  // Drifting cloud silhouettes.
  ctx.fillStyle = dawnFrac > 0 ? 'rgba(60,30,60,0.22)' : 'rgba(16,38,66,0.38)';
  for (const c of CLOUDS) {
    const x = (((c.x * (W + 400) + t * c.v - par * 0.4) % (W + 400)) + W + 400) % (W + 400) - 200;
    const y = c.y * H;
    ctx.beginPath();
    ctx.ellipse(x, y, c.s, c.s * 0.16, 0, 0, 6.29);
    ctx.ellipse(x + c.s * 0.4, y + 8, c.s * 0.6, c.s * 0.12, 0, 0, 6.29);
    ctx.fill();
  }
}

function drawSea(ctx, t, horizon, dawnFrac = 0) {
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  if (dawnFrac > 0) {
    g.addColorStop(0, '#7a4a4a'); g.addColorStop(0.25, '#3d3a5e'); g.addColorStop(1, '#101c38');
  } else {
    g.addColorStop(0, '#14365a'); g.addColorStop(0.3, '#0b2440'); g.addColorStop(1, '#050f1e');
  }
  ctx.fillStyle = g; ctx.fillRect(0, horizon, W, H - horizon);
  // Moon / sun glitter path.
  const gx = dawnFrac > 0 ? W * 0.5 : W * 0.84;
  for (let i = 0; i < 46; i++) {
    const f = i / 46;
    const y = horizon + 8 + f * f * (H - horizon - 20);
    const wdt = 30 + f * 260;
    const off = Math.sin(t * 1.7 + i * 2.39) * (8 + f * 46);
    ctx.fillStyle = dawnFrac > 0
      ? `rgba(255,170,80,${0.34 - f * 0.2})` : `rgba(220,232,255,${0.22 - f * 0.13})`;
    ctx.fillRect(gx - wdt / 2 + off, y, wdt * (0.35 + 0.3 * Math.sin(i * 7.7 + t)), 2.2);
  }
  // Perspective wave flecks.
  ctx.fillStyle = 'rgba(160,200,240,0.16)';
  const rng = makeRng(4242);
  for (let i = 0; i < 130; i++) {
    const fx = rng(), fy = rng();
    const y = horizon + 14 + fy * fy * (H - horizon - 30);
    const x = ((fx * W + t * (6 + fy * 26)) % W);
    ctx.fillRect(x, y, 6 + fy * 34, 1.6);
  }
}

// ---------------------------------------------------------------- tow cable
// The signature connection, drawn to read in three seconds in a still frame:
// a thick glowing amber cable with real sag, pennant flags and lamp beads
// strung along it, hardpoint ring on the plane, crown ring on the lantern.
function quadPoint(x1, y1, cx, cy, x2, y2, f) {
  const g = 1 - f;
  return {
    x: g * g * x1 + 2 * g * f * cx + f * f * x2,
    y: g * g * y1 + 2 * g * f * cy + f * f * y2,
    dx: 2 * g * (cx - x1) + 2 * f * (x2 - cx),
    dy: 2 * g * (cy - y1) + 2 * f * (y2 - cy),
  };
}

export function drawTowCable(ctx, x1, y1, x2, y2, t, sag = 58) {
  const cx = (x1 + x2) / 2, cy = Math.max(y1, y2) + sag;
  ctx.save();
  ctx.lineCap = 'round';
  // Outer glow, amber core, cream heart — three passes so it survives JPEG.
  for (const [w, style, blur] of [
    [15, 'rgba(255,150,50,0.34)', 18],
    [7.5, '#ffb347', 10],
    [2.6, '#fff3d6', 0],
  ]) {
    ctx.strokeStyle = style; ctx.lineWidth = w;
    ctx.shadowColor = 'rgba(255,170,70,0.9)'; ctx.shadowBlur = blur;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // Pennant flags + lamp beads strung along the cable.
  const flags = ['#c63c2a', '#ffd98a', '#2a7a8c', '#ffb347'];
  const n = Math.max(5, Math.round(Math.hypot(x2 - x1, y2 - y1) / 34));
  for (let i = 1; i < n; i++) {
    const f = i / n;
    const p = quadPoint(x1, y1, cx, cy, x2, y2, f);
    const ang = Math.atan2(p.dy, p.dx);
    const sway = Math.sin(t * 3.1 + i * 1.6) * 3;
    if (i % 2 === 0) {
      // Lamp bead.
      ctx.fillStyle = 'rgba(255,190,90,0.35)';
      ctx.beginPath(); ctx.arc(p.x, p.y + 7, 11, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffe9b8';
      ctx.beginPath(); ctx.arc(p.x, p.y + 7, 4.6, 0, 6.29); ctx.fill();
    } else {
      // Pennant hanging below the cable (screen-space, so it always droops
      // downward whichever way the cable runs), trailing with the airflow.
      void ang;
      ctx.fillStyle = flags[i % flags.length];
      ctx.beginPath();
      ctx.moveTo(p.x - 10, p.y + 2); ctx.lineTo(p.x + 10, p.y + 2);
      ctx.lineTo(p.x + sway - 5, p.y + 26);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(60,30,10,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
  }
  // Hardpoint + crown rings.
  for (const [rx, ry] of [[x1, y1], [x2, y2]]) {
    ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 4;
    ctx.shadowColor = 'rgba(255,170,70,0.9)'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(rx, ry, 8, 0, 6.29); ctx.stroke();
  }
  ctx.restore();
}

// The flown route painted across the sea: a dotted amber trail sweeping away
// behind the lantern, plus its shimmering reflection column on the water.
export function drawLightTrail(ctx, lanternX, lanternY, r, t, base = 0.42, drop = 64) {
  ctx.save();
  // Reflection shimmer directly under the lantern.
  for (let i = 0; i < 15; i++) {
    const f = i / 15;
    const y = lanternY + r * 0.92 + 8 + f * 118;
    if (y > H - 96) break;
    const w = r * (0.95 - f * 0.45) * (0.72 + 0.28 * Math.sin(t * 3.4 + i * 2.2));
    ctx.fillStyle = `rgba(255,${165 + Math.floor(40 * (1 - f))},80,${0.5 - f * 0.34})`;
    ctx.fillRect(lanternX - w / 2 + Math.sin(t * 2.1 + i * 1.9) * 9, y, w, 4.2 - f * 1.6);
  }
  // Dotted route trail: bright beads shrinking toward the dark behind us,
  // joined by a faint painted line so the eye follows the whole route.
  const pts = [];
  for (let i = 0; i <= 34; i++) {
    const f = i / 34;
    pts.push({
      x: lanternX - r * 0.35 - f * (lanternX + 130),
      y: lanternY + r * base + Math.sin(f * 5.0 + 0.6) * 24 + f * drop,
      f,
    });
  }
  ctx.strokeStyle = 'rgba(255,170,80,0.30)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.stroke();
  for (const p of pts) {
    if (p.x < -16 || p.y > H - 92) continue;
    const rad = 9.5 * (1 - p.f * 0.72) * (1 + Math.sin(t * 4 + p.f * 22) * 0.14);
    ctx.fillStyle = `rgba(255,160,60,${0.34 * (1 - p.f)})`;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rad * 2.1, rad * 0.95, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = `rgba(255,224,160,${0.95 - p.f * 0.62})`;
    ctx.shadowColor = 'rgba(255,180,80,0.95)'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.2, rad * 0.52), 0, 6.29); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

// Foreground depth for the flight scene: near island silhouettes with lit
// windows at the bottom corners, mail boats carrying lanterns, and extra
// amber reflection streaks so the lower sea is a place, not a void.
function drawForegroundSea(ctx, t) {
  ctx.save();
  // Extra reflection streaks across the lower sea.
  const rng = makeRng(90210);
  for (let i = 0; i < 64; i++) {
    const x = rng() * W, y = 520 + rng() * 180, w = 24 + rng() * 90;
    ctx.fillStyle = rng() > 0.45
      ? `rgba(255,178,84,${0.10 + rng() * 0.20})`
      : `rgba(170,205,245,${0.10 + rng() * 0.16})`;
    ctx.fillRect(x + Math.sin(t * 1.8 + i * 2.7) * 7, y, w, 2.6);
  }
  // Mail boats with stern lanterns.
  for (const [bx, by, bs, flip] of [[936, 646, 1, 1], [566, 664, 0.8, -1]]) {
    ctx.save(); ctx.translate(bx, by); ctx.scale(bs * flip, bs);
    // Reflection.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = `rgba(255,178,84,${0.34 - i * 0.05})`;
      ctx.fillRect(-34 + Math.sin(t * 2.6 + i * 2.1) * 6, 14 + i * 7, 68 - i * 8, 3);
    }
    ctx.fillStyle = '#0d2036';
    ctx.beginPath();
    ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.lineTo(40, 17); ctx.lineTo(-40, 17);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,110,0.65)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(58, 0); ctx.stroke();
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-6, -52); ctx.stroke();
    ctx.fillStyle = 'rgba(243,229,195,0.92)';
    ctx.beginPath(); ctx.moveTo(-3, -50); ctx.lineTo(34, -6); ctx.lineTo(-3, -6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c63c2a'; ctx.fillRect(-3, -50, 37, 7);
    // Stern lantern.
    const lx = -50, ly = -20 + Math.sin(t * 2.2 + bx) * 2;
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(lx, ly - 8); ctx.stroke();
    ctx.fillStyle = 'rgba(255,180,80,0.4)';
    ctx.beginPath(); ctx.arc(lx, ly, 19, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.ellipse(lx, ly, 7.5, 9.5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c63c2a'; ctx.fillRect(lx - 7.5, ly - 3, 15, 6);
    // Cabin window.
    ctx.fillStyle = '#ffcd6e'; ctx.fillRect(12, -13, 15, 11);
    ctx.restore();
  }
  // Near island silhouettes, bottom corners (bases slide behind the HUD).
  for (const [ix, peak, iw, lamp] of [[36, 604, 300, false], [1236, 618, 330, true]]) {
    const grad = ctx.createLinearGradient(0, peak, 0, H);
    grad.addColorStop(0, '#12283c'); grad.addColorStop(1, '#050f1e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ix - iw, H);
    ctx.quadraticCurveTo(ix - iw * 0.55, peak + 26, ix - iw * 0.16, peak);
    ctx.quadraticCurveTo(ix + iw * 0.28, peak - 8, ix + iw * 0.62, peak + 34);
    ctx.quadraticCurveTo(ix + iw * 0.9, peak + 62, ix + iw, H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,110,0.28)'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ix - iw * 0.55, peak + 26);
    ctx.quadraticCurveTo(ix - iw * 0.16, peak, ix + iw * 0.28, peak - 8);
    ctx.quadraticCurveTo(ix + iw * 0.62, peak + 34, ix + iw * 0.9, peak + 62);
    ctx.stroke();
    // Lit village windows climbing the slope.
    const wrng = makeRng(ix * 13 + 5);
    for (let i = 0; i < 26; i++) {
      const f = wrng();
      const wx = ix + (f - 0.42) * iw * 1.25;
      const wy = peak + 16 + wrng() * 74 - Math.abs(f - 0.42) * 30;
      ctx.fillStyle = `rgba(255,205,110,${0.65 + wrng() * 0.35})`;
      ctx.fillRect(wx, wy, 4.6, 6);
    }
    if (lamp) {
      // Foreground lighthouse, lamp burning, beam sweeping the corner.
      const lx = ix - 66, ly = peak + 6;
      ctx.fillStyle = '#f2e4c8';
      ctx.beginPath();
      ctx.moveTo(lx - 11, ly); ctx.lineTo(lx - 7, ly - 74);
      ctx.lineTo(lx + 7, ly - 74); ctx.lineTo(lx + 11, ly);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c63c2a';
      ctx.fillRect(lx - 9.5, ly - 26, 19, 12); ctx.fillRect(lx - 8, ly - 54, 16, 11);
      const beam = ctx.createLinearGradient(lx, ly - 80, lx - 330, ly - 118);
      beam.addColorStop(0, 'rgba(255,226,160,0.42)');
      beam.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx, ly - 80); ctx.lineTo(lx - 330, ly - 142); ctx.lineTo(lx - 330, ly - 88);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,110,0.45)';
      ctx.beginPath(); ctx.arc(lx, ly - 80, 30, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff8e0';
      ctx.beginPath(); ctx.arc(lx, ly - 80, 8, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- the lantern
export function drawLantern(ctx, x, y, r, t, glow = 1) {
  ctx.save();
  // Halo.
  const halo = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.6);
  halo.addColorStop(0, `rgba(255,180,80,${0.55 * glow})`);
  halo.addColorStop(0.4, `rgba(255,140,50,${0.22 * glow})`);
  halo.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 2.7, y - r * 2.7, r * 5.4, r * 5.4);

  // Paper body: a ribbed, slightly squashed sphere of warm light.
  const body = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r * 1.05);
  body.addColorStop(0, '#fff6d8'); body.addColorStop(0.35, '#ffd98a');
  body.addColorStop(0.72, '#ff9e45'); body.addColorStop(1, '#e06a1e');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.92, 0, 0, 6.29); ctx.fill();

  // Ribs.
  ctx.strokeStyle = 'rgba(160,70,20,0.5)'; ctx.lineWidth = Math.max(1.4, r * 0.014);
  for (let i = -4; i <= 4; i++) {
    const f = i / 4.6;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(r * Math.cos(f * 1.35)) + 1, r * 0.92, 0, 0, 6.29);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y + i * r * 0.34, r * Math.sqrt(Math.max(0.05, 1 - (i * 0.37) ** 2)), r * 0.1, 0, 0, Math.PI);
    ctx.stroke();
  }
  // Painted band with a bold glyph-like mark (original design, not a character).
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.92, 0, 0, 6.29); ctx.clip();
  ctx.fillStyle = 'rgba(150,40,30,0.88)';
  ctx.fillRect(x - r, y - r * 0.2, r * 2, r * 0.4);
  ctx.fillStyle = '#ffe9b8';
  ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = r * 0.045;
  ctx.beginPath(); ctx.arc(x, y, r * 0.17, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2;
    const rad = i % 2 === 0 ? r * 0.15 : r * 0.055;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // Caps + tassels.
  ctx.fillStyle = '#7a2d18';
  rr(ctx, x - r * 0.3, y - r * 1.0, r * 0.6, r * 0.14, r * 0.05); ctx.fill();
  rr(ctx, x - r * 0.26, y + r * 0.87, r * 0.52, r * 0.13, r * 0.05); ctx.fill();
  ctx.strokeStyle = '#c63c2a'; ctx.lineWidth = Math.max(1.6, r * 0.02);
  for (let i = -3; i <= 3; i++) {
    const sway = Math.sin(t * 2.2 + i) * r * 0.05;
    ctx.beginPath();
    ctx.moveTo(x + i * r * 0.09, y + r * 0.99);
    ctx.quadraticCurveTo(x + i * r * 0.11 + sway, y + r * 1.18, x + i * r * 0.12 + sway * 1.6, y + r * 1.34);
    ctx.stroke();
  }
  // Flame heart.
  const flick = 1 + Math.sin(t * 11) * 0.08;
  const flame = ctx.createRadialGradient(x, y + r * 0.1, 2, x, y + r * 0.1, r * 0.42 * flick);
  flame.addColorStop(0, 'rgba(255,255,240,0.95)');
  flame.addColorStop(0.5, 'rgba(255,200,90,0.55)');
  flame.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 0.4 * flick, r * 0.5 * flick, 0, 0, 6.29); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- the plane
export function drawPlane(ctx, x, y, s, bank, pitch, planeId, t, grounded = false) {
  const paint = planeId === 'comet' ? '#c63c2a' : planeId === 'heron' ? '#2a7a8c' : '#d98a2b';
  const cream = '#f7ead0';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(bank * 0.55 - pitch * 0.35);
  ctx.scale(s, s);

  // Far wing.
  ctx.fillStyle = 'rgba(20,34,54,0.9)';
  ctx.beginPath();
  ctx.moveTo(-6, -8); ctx.lineTo(-118, -64); ctx.lineTo(-96, -78); ctx.lineTo(26, -26);
  ctx.closePath(); ctx.fill();

  // Fuselage (nose +x).
  const body = ctx.createLinearGradient(0, -34, 0, 34);
  body.addColorStop(0, cream); body.addColorStop(0.45, paint); body.addColorStop(1, '#5e3418');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(168, 2);
  ctx.quadraticCurveTo(150, -26, 92, -30);
  ctx.quadraticCurveTo(10, -36, -96, -22);
  ctx.quadraticCurveTo(-168, -12, -178, 0);
  ctx.quadraticCurveTo(-168, 14, -96, 24);
  ctx.quadraticCurveTo(20, 38, 104, 30);
  ctx.quadraticCurveTo(156, 24, 168, 2);
  ctx.fill();
  // Belly stripe + mail roundel.
  ctx.fillStyle = 'rgba(255,243,214,0.92)';
  ctx.fillRect(-150, 12, 300, 7);
  ctx.beginPath(); ctx.arc(-52, -2, 21, 0, 6.29); ctx.fillStyle = '#fff3d6'; ctx.fill();
  ctx.beginPath(); ctx.arc(-52, -2, 15, 0, 6.29); ctx.fillStyle = paint; ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(-52, -2, 7, 9, 0, 0, 6.29); ctx.fill(); // tiny lantern mark

  // Cockpit with pilot silhouette.
  ctx.fillStyle = '#bfe3f2';
  ctx.beginPath(); ctx.ellipse(66, -30, 34, 17, -0.08, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,45,0.8)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#22344c';
  ctx.beginPath(); ctx.arc(58, -34, 9, 0, 6.29); ctx.fill();           // head
  ctx.fillRect(46, -34, 26, 12);                                        // shoulders
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 4;                       // scarf streaming
  ctx.beginPath(); ctx.moveTo(50, -38);
  ctx.quadraticCurveTo(14, -48 + Math.sin(t * 9) * 5, -26, -40 + Math.sin(t * 9 + 1) * 7);
  ctx.stroke();

  // Near wing (big, toward viewer) with struts.
  const wing = ctx.createLinearGradient(0, 0, 0, 130);
  wing.addColorStop(0, paint); wing.addColorStop(1, '#6e3c16');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(38, 8); ctx.lineTo(-64, 128); ctx.lineTo(-108, 118); ctx.lineTo(-34, -4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,214,0.75)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(30, 12); ctx.lineTo(-78, 116); ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(-70, 96, 15, 20, 0.7, 0, 6.29); ctx.fill();
  ctx.fillStyle = paint;
  ctx.beginPath(); ctx.ellipse(-70, 96, 9, 13, 0.7, 0, 6.29); ctx.fill();

  // Tail.
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-150, -6); ctx.lineTo(-196, -62); ctx.lineTo(-168, -66); ctx.lineTo(-118, -18);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-148, 8); ctx.lineTo(-204, 44); ctx.lineTo(-176, 52); ctx.lineTo(-116, 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.ellipse(-172, -44, 8, 13, 0.5, 0, 6.29); ctx.fill();

  // Propeller: blur disc in flight; at rest in the hangar the two blades and
  // their faint disc stay plainly visible so the nose never looks bald.
  ctx.save();
  ctx.translate(172, 2);
  ctx.fillStyle = grounded ? 'rgba(230,240,250,0.10)' : 'rgba(230,240,250,0.20)';
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 76, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = grounded ? 'rgba(240,248,255,0.38)' : 'rgba(240,248,255,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 76, 0, 0, 6.29); ctx.stroke();
  ctx.rotate(grounded ? -0.62 : t * 40);
  for (const dir of [1, -1]) {
    ctx.fillStyle = grounded ? '#4a3220' : 'rgba(60,40,24,0.75)';
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.quadraticCurveTo(-8, dir * 42, -3, dir * 74);
    ctx.quadraticCurveTo(4, dir * 76, 6, dir * 40);
    ctx.quadraticCurveTo(6, dir * 14, 5, 0);
    ctx.closePath(); ctx.fill();
    if (grounded) { // cream blade tips
      ctx.fillStyle = '#f7ead0';
      ctx.beginPath();
      ctx.moveTo(-3.4, dir * 60); ctx.lineTo(-3, dir * 74);
      ctx.quadraticCurveTo(4, dir * 76, 5.4, dir * 60);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#8c2f1e';
  ctx.beginPath(); ctx.ellipse(170, 2, 16, 13, 0, 0, 6.29); ctx.fill();

  // Mail sacks slung under the belly.
  for (const [sx, sy] of [[-6, 44], [38, 40]]) {
    ctx.fillStyle = '#a87c4a';
    ctx.beginPath(); ctx.ellipse(sx, sy, 21, 17, 0.15, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#6e4c22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 8, sy - 14); ctx.lineTo(sx - 4, sy - 26); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(sx - 9, sy - 5, 18, 11);
    ctx.strokeStyle = '#b03a2a'; ctx.lineWidth = 1.6; ctx.strokeRect(sx - 9, sy - 5, 18, 11);
  }
  // Nav lights.
  const blink = (Math.sin(t * 6) > 0.4) ? 1 : 0.25;
  ctx.fillStyle = `rgba(255,70,60,${blink})`;
  ctx.beginPath(); ctx.arc(-104, 120, 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(90,255,160,0.9)';
  ctx.beginPath(); ctx.arc(-96, -76, 5, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,0.95)';
  ctx.beginPath(); ctx.arc(-196, 0, 5, 0, 6.29); ctx.fill();

  if (grounded) {
    ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(30, 34); ctx.lineTo(16, 84); ctx.moveTo(-38, 34); ctx.lineTo(-46, 84); ctx.stroke();
    for (const wx of [16, -46]) {
      ctx.fillStyle = '#1a1410';
      ctx.beginPath(); ctx.arc(wx, 92, 19, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath(); ctx.arc(wx, 92, 8, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- islands
function drawIslandShape(ctx, sx, sy, scale, isl, lit, t, burst = 0) {
  const rw = isl.r * scale * 3.0, rh = Math.max(6, isl.r * scale * 0.55);
  // Reflection shimmer.
  if (lit) {
    for (let i = 0; i < 9; i++) {
      const yy = sy + 6 + i * (7 + scale * 9);
      const ww = rw * (0.5 - i * 0.04) * (0.8 + 0.25 * Math.sin(t * 3 + i * 1.7 + isl.x));
      ctx.fillStyle = `rgba(255,178,84,${0.30 - i * 0.03})`;
      ctx.fillRect(sx - ww / 2 + Math.sin(t * 2 + i) * 5, yy, ww, 3);
    }
  }
  // Landmass.
  const land = ctx.createLinearGradient(0, sy - rh * 2.2, 0, sy + rh);
  land.addColorStop(0, lit ? '#2c4a3e' : '#16283e');
  land.addColorStop(1, '#0a1826');
  ctx.fillStyle = land;
  ctx.beginPath();
  ctx.moveTo(sx - rw, sy);
  ctx.quadraticCurveTo(sx - rw * 0.55, sy - rh * 2.1, sx - rw * 0.12, sy - rh * 1.7);
  ctx.quadraticCurveTo(sx + rw * 0.4, sy - rh * 2.4, sx + rw * 0.78, sy - rh * 0.9);
  ctx.quadraticCurveTo(sx + rw * 1.02, sy - rh * 0.25, sx + rw, sy);
  ctx.closePath(); ctx.fill();
  // Village windows.
  const rng = makeRng(isl.x * 31 + isl.y * 17 + 7);
  for (let i = 0; i < 16; i++) {
    const wx = sx + (rng() - 0.5) * rw * 1.5;
    const wy = sy - rh * (0.25 + rng() * 1.1);
    ctx.fillStyle = lit ? `rgba(255,205,110,${0.75 + rng() * 0.25})` : 'rgba(120,150,190,0.20)';
    const s = Math.max(1.6, scale * 5);
    ctx.fillRect(wx, wy, s, s * 1.25);
  }
  // Lighthouse.
  const lh = Math.max(16, 185 * scale);
  const lw = Math.max(5, 40 * scale);
  const lx = sx + rw * 0.16, ly = sy - rh * 1.55;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lx - lw / 2, ly); ctx.lineTo(lx - lw * 0.32, ly - lh);
  ctx.lineTo(lx + lw * 0.32, ly - lh); ctx.lineTo(lx + lw / 2, ly);
  ctx.closePath(); ctx.clip();
  ctx.fillStyle = lit ? '#f2e4c8' : '#42536b'; ctx.fillRect(lx - lw, ly - lh, lw * 2, lh);
  ctx.fillStyle = lit ? '#c63c2a' : '#2c3a4e';
  for (let i = 0; i < 3; i++) ctx.fillRect(lx - lw, ly - lh * (0.24 + i * 0.27), lw * 2, lh * 0.13);
  ctx.restore();
  // Lamp room.
  const lampY = ly - lh;
  ctx.fillStyle = '#22344c';
  ctx.fillRect(lx - lw * 0.42, lampY - lw * 0.72, lw * 0.84, lw * 0.72);
  ctx.beginPath();
  ctx.moveTo(lx - lw * 0.55, lampY - lw * 0.72);
  ctx.lineTo(lx, lampY - lw * 1.3); ctx.lineTo(lx + lw * 0.55, lampY - lw * 0.72);
  ctx.closePath(); ctx.fillStyle = '#8c2f1e'; ctx.fill();
  if (lit || burst > 0) {
    const glowR = lw * (2.6 + burst * 7);
    const halo = ctx.createRadialGradient(lx, lampY - lw * 0.36, 2, lx, lampY - lw * 0.36, glowR);
    halo.addColorStop(0, `rgba(255,240,200,${0.95})`);
    halo.addColorStop(0.35, `rgba(255,190,90,${0.55 + burst * 0.3})`);
    halo.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(lx - glowR, lampY - lw * 0.36 - glowR, glowR * 2, glowR * 2);
    ctx.fillStyle = '#fff8e0';
    ctx.beginPath(); ctx.arc(lx, lampY - lw * 0.36, Math.max(2.5, lw * 0.3), 0, 6.29); ctx.fill();
    // Rotating beams.
    const beamLen = Math.max(110, 640 * scale);
    for (const dir of [0, Math.PI]) {
      const ang = dir + Math.sin(t * 0.55 + isl.x * 0.01) * 0.34;
      const bx = lx + Math.cos(ang) * beamLen, by = lampY - lw * 0.36 + Math.sin(ang) * beamLen * 0.22;
      const grad = ctx.createLinearGradient(lx, lampY, bx, by);
      grad.addColorStop(0, `rgba(255,226,160,${0.34 + burst * 0.26})`);
      grad.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(lx, lampY - lw * 0.36);
      ctx.lineTo(bx, by - beamLen * 0.075);
      ctx.lineTo(bx, by + beamLen * 0.075);
      ctx.closePath(); ctx.fill();
    }
    if (burst > 0) {
      // Relight burst: sparks + shockwave ring.
      ctx.strokeStyle = `rgba(255,220,150,${0.85 * burst})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(lx, lampY - lw * 0.36, (1.15 - burst) * 240 + 30, 0, 6.29); ctx.stroke();
      const srng = makeRng(777);
      for (let i = 0; i < 42; i++) {
        const a = srng() * 6.29, d = (1.1 - burst) * (60 + srng() * 260);
        ctx.fillStyle = `rgba(255,${190 + Math.floor(srng() * 50)},110,${burst})`;
        ctx.beginPath();
        ctx.arc(lx + Math.cos(a) * d, lampY - lw * 0.36 + Math.sin(a) * d * 0.8, 2.4 + srng() * 3, 0, 6.29);
        ctx.fill();
      }
    }
  }
  return { lampX: lx, lampY: lampY - lw * 0.36 };
}

// ---------------------------------------------------------------- HUD
function dawnClock(state) {
  const total = 780;
  const frac = Math.max(0, Math.min(1, 1 - state.nightLeft / total));
  const mins = Math.max(0, Math.floor(state.nightLeft / 60));
  const secs = Math.max(0, Math.floor(state.nightLeft % 60));
  return { frac, label: 'DAWN IN ' + mins + ':' + String(secs).padStart(2, '0') };
}

function drawHud(ctx, state, t) {
  const p = state.plane;
  const stats = planeStats(state);
  const lit = litCount(state);
  // Instruments, top-left.
  panel(ctx, 22, 20, 352, 96);
  const hdg = p ? Math.round(((p.heading * 180 / Math.PI) % 360 + 360) % 360) : 0;
  const items = [
    ['ALT', p ? String(Math.round(p.alt * 3)) + ' ft' : '—'],
    ['SPD', p ? String(Math.round(p.speed * 0.62)) + ' kt' : '—'],
    ['HDG', String(hdg).padStart(3, '0') + '°'],
  ];
  items.forEach(([k, v], i) => {
    const x = 42 + i * 116;
    text(ctx, k, x, 44, `700 15px ${SANS}`, '#9fc3e8');
    text(ctx, v, x, 82, `700 26px ${MONO}`, CREAM);
  });
  // Islands lit, top-center — the campaign score, huge.
  panel(ctx, W / 2 - 190, 16, 380, 104, 0.62);
  text(ctx, 'ISLANDS LIT', W / 2, 42, `700 16px ${SANS}`, '#9fc3e8', 'center');
  text(ctx, lit + ' / 14', W / 2, 80, `700 44px ${SERIF}`, GOLD, 'center');
  ISLANDS.forEach((isl, i) => {
    const x = W / 2 - 13 * 13 + i * 26;
    ctx.fillStyle = state.lit[isl.id] ? AMBER : 'rgba(140,170,210,0.35)';
    ctx.beginPath(); ctx.arc(x, 108, 5, 0, 6.29); ctx.fill();
    if (state.lit[isl.id]) {
      ctx.fillStyle = 'rgba(255,180,80,0.35)';
      ctx.beginPath(); ctx.arc(x, 108, 10, 0, 6.29); ctx.fill();
    }
  });
  // Dawn clock + front, top-right.
  panel(ctx, W - 342, 20, 320, 96);
  const dc = dawnClock(state);
  text(ctx, dc.label, W - 322, 48, `700 27px ${MONO}`, dc.frac > 0.85 ? '#ff9e6a' : CREAM);
  // Night progress bar with a travelling moon-to-sun dot.
  rr(ctx, W - 322, 72, 210, 12, 6);
  ctx.fillStyle = 'rgba(20,40,70,0.9)'; ctx.fill();
  const ng = ctx.createLinearGradient(W - 322, 0, W - 112, 0);
  ng.addColorStop(0, '#7fb2e8'); ng.addColorStop(1, '#ffb347');
  rr(ctx, W - 322, 72, Math.max(12, 210 * dc.frac), 12, 6);
  ctx.fillStyle = ng; ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(W - 322 + 210 * dc.frac, 78, 8, 0, 6.29); ctx.fill();
  text(ctx, front(state).name.toUpperCase(), W - 42, 78, `700 15px ${SANS}`, '#9fc3e8', 'right');

  // Lantern charge, bottom-left.
  if (p) {
    panel(ctx, 22, H - 92, 330, 70);
    drawLantern(ctx, 58, H - 57, 19, t, 0.8);
    text(ctx, 'LANTERN LIGHT', 92, H - 74, `700 14px ${SANS}`, '#9fc3e8');
    const f = Math.max(0, p.charge / stats.chargeMax);
    rr(ctx, 92, H - 60, 238, 18, 9);
    ctx.fillStyle = 'rgba(20,40,70,0.9)'; ctx.fill();
    const cg = ctx.createLinearGradient(92, 0, 330, 0);
    cg.addColorStop(0, '#e06a1e'); cg.addColorStop(1, '#ffd98a');
    rr(ctx, 92, H - 60, Math.max(18, 238 * f), 18, 9);
    ctx.fillStyle = cg; ctx.fill();
    text(ctx, Math.round(p.charge) + ' / ' + stats.chargeMax, 211, H - 50, `700 15px ${MONO}`, INK, 'center', false);
  }
  // Stamps + score, bottom-right.
  panel(ctx, W - 300, H - 92, 278, 70);
  text(ctx, '✉ ' + state.stamps + ' STAMPS', W - 278, H - 70, `700 23px ${MONO}`, GOLD);
  text(ctx, 'SCORE ' + state.score.toLocaleString('en-US') + ' · FEATS ' + state.feats.length + '/30',
    W - 278, H - 40, `700 15px ${SANS}`, '#cfe4f7');
}

function drawBanner(ctx, state) {
  if (!state.banner || state.bannerT <= 0) return;
  const a = Math.min(1, state.bannerT);
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = `700 30px ${SERIF}`;
  const w = ctx.measureText(state.banner).width + 64;
  panel(ctx, W / 2 - w / 2, 140, w, 56, 0.72);
  text(ctx, state.banner, W / 2, 169, `700 30px ${SERIF}`, GOLD, 'center');
  ctx.restore();
}

// ---------------------------------------------------------------- flight scene
export function renderFlight(ctx, state, t, opts = {}) {
  const p = state.plane;
  const horizon = 356 + (p ? (260 - p.alt) * 0.10 : 0);
  const f = front(state);
  drawSky(ctx, t, p ? p.heading : 0, 0, f.id === 'moonless');
  drawSea(ctx, t, horizon);

  const contract = state.contractId ? contractById(state.contractId) : null;
  const dest = contract ? islandById(contract.to) : null;
  const project = (wx, wy) => {
    const dx = wx - p.x, dy = wy - p.y;
    const fwd = dx * Math.cos(p.heading) + dy * Math.sin(p.heading);
    const right = dx * Math.sin(p.heading) - dy * Math.cos(p.heading);
    if (fwd < 24) return null;
    const scale = 720 / (fwd + 210);
    return {
      x: W / 2 + right * scale * 0.62,
      y: horizon + 30000 / (fwd + 210) + (260 - p.alt) * 0.10,
      scale, fwd,
    };
  };

  // Painted light trail on the sea: glowing dotted route, bead by bead.
  for (const tp of state.trail) {
    if (tp.a <= 0) continue;
    const pr = project(tp.x, tp.y);
    if (!pr) continue;
    ctx.fillStyle = `rgba(255,160,60,${0.40 * tp.a})`;
    ctx.beginPath();
    ctx.ellipse(pr.x, pr.y, 34 * pr.scale + 4, 8 * pr.scale + 2, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = `rgba(255,226,165,${0.9 * tp.a})`;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, Math.max(2, 7 * pr.scale), 0, 6.29);
    ctx.fill();
  }

  // Islands far-to-near.
  const placed = ISLANDS.map((isl) => ({ isl, pr: project(isl.x, isl.y) }))
    .filter((o) => o.pr && o.pr.x > -420 && o.pr.x < W + 420)
    .sort((a, b) => b.pr.fwd - a.pr.fwd);
  const lampPos = {};
  for (const { isl, pr } of placed) {
    const burst = opts.burstIsland === isl.id ? (opts.burst ?? 0.7) : 0;
    lampPos[isl.id] = drawIslandShape(ctx, pr.x, pr.y, pr.scale, isl,
      !!state.lit[isl.id] || burst > 0, t, burst);
    if (pr.fwd < 2600 && pr.scale > 0.16 && opts.burstIsland !== isl.id) {
      const shownLit = state.lit[isl.id] || opts.burstIsland === isl.id;
      text(ctx, isl.name.toUpperCase() + (shownLit ? ' ✦' : ' — DARK'),
        pr.x, pr.y + 30 * pr.scale + 16, `700 ${Math.max(13, 21 * pr.scale)}px ${SANS}`,
        shownLit ? GOLD : '#8fb0d4', 'center');
    }
  }

  // Beacon rings ahead.
  for (const ring of state.rings) {
    if (ring.got || ring.passed) continue;
    const pr = project(ring.x, ring.y);
    if (!pr) continue;
    const ry = horizon + 64 - (ring.alt - p.alt) * pr.scale * 0.55;
    const rad = Math.min(92, Math.max(14, 105 * pr.scale));
    const pulse = 1 + Math.sin(t * 4) * 0.05;
    ctx.save();
    ctx.shadowColor = 'rgba(255,180,80,0.9)'; ctx.shadowBlur = 26;
    ctx.strokeStyle = AMBER; ctx.lineWidth = Math.max(3, 9 * pr.scale);
    ctx.beginPath(); ctx.ellipse(pr.x, ry, rad * 0.62 * pulse, rad * pulse, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = Math.max(1.5, 3.5 * pr.scale);
    ctx.beginPath(); ctx.ellipse(pr.x, ry, rad * 0.62 * pulse, rad * pulse, 0, 0, 6.29); ctx.stroke();
    ctx.restore();
    if (rad > 42) text(ctx, 'RING', pr.x, ry - rad - 14, `700 ${Math.max(12, 17 * pr.scale)}px ${SANS}`, GOLD, 'center');
  }

  // Destination marker.
  if (dest && lampPos[dest.id] && !opts.payoff) {
    const lp = lampPos[dest.id];
    const d = Math.round(Math.hypot(p.x - dest.x, p.y - dest.y));
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(lp.lampX, lp.lampY - 54 + Math.sin(t * 3) * 5);
    ctx.lineTo(lp.lampX - 13, lp.lampY - 80 + Math.sin(t * 3) * 5);
    ctx.lineTo(lp.lampX + 13, lp.lampY - 80 + Math.sin(t * 3) * 5);
    ctx.closePath(); ctx.fill();
    text(ctx, dest.name.toUpperCase() + ' · ' + d + ' PACES', lp.lampX, Math.max(216, lp.lampY - 98),
      `700 19px ${SANS}`, GOLD, 'center');
  }

  // Foreground depth (near islands, mail boats) under the action.
  if (!opts.payoff) drawForegroundSea(ctx, t);

  // ---- the signature: giant lantern on its tow cable, plane banking beside it.
  // Default geometry keeps the whole lantern (tassels included) clear of the
  // bottom HUD; staged shots may pin lanternX/lanternY for exact composition.
  const planeX = opts.planeX ?? 712, planeY = opts.planeY ?? 428;
  const planeS = opts.planeScale ?? 1.04;
  const lanternR = opts.lanternR ?? 130;
  const swing = p ? p.swing : 0.4;
  const lanternX = opts.lanternX ?? (planeX - 392 + swing * 120);
  const lanternY = opts.lanternY ?? (planeY + 104 + Math.abs(swing) * 22 + Math.sin(t * 1.6) * 6);

  // Flown route painted across the sea + lantern reflection shimmer.
  drawLightTrail(ctx, lanternX, lanternY, lanternR, t);

  // Beam from lantern to the target lighthouse: an explicit translucent cone
  // (wide halo cone + bright inner cone + core) ending in a starburst, so the
  // relight action reads instantly (strong on the relight moment).
  const beamTarget = opts.beamIsland ? lampPos[opts.beamIsland]
    : (dest && !state.lit[dest.id] ? lampPos[dest.id] : null);
  const beamStrength = opts.beam ?? (beamTarget ? 0.30 : 0);
  if (beamTarget && beamStrength > 0) {
    const sx = lanternX + lanternR * 0.42, sy = lanternY - lanternR * 0.18;
    const tx = beamTarget.lampX, ty = beamTarget.lampY;
    const dx = tx - sx, dy = ty - sy, len = Math.hypot(dx, dy) || 1;
    const px = -dy / len, py = dx / len; // perpendicular
    for (const [srcHalf, dstHalf, a0, a1] of [
      [lanternR * 0.62, 96, 0.34, 0.16],
      [lanternR * 0.34, 52, 0.62, 0.34],
      [lanternR * 0.13, 20, 0.9, 0.55],
    ]) {
      const grad = ctx.createLinearGradient(sx, sy, tx, ty);
      grad.addColorStop(0, `rgba(255,232,175,${a0 * beamStrength})`);
      grad.addColorStop(1, `rgba(255,190,90,${a1 * beamStrength})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx + px * srcHalf * beamStrength, sy + py * srcHalf * beamStrength);
      ctx.lineTo(tx + px * dstHalf * beamStrength, ty + py * dstHalf * beamStrength);
      ctx.lineTo(tx - px * dstHalf * beamStrength, ty - py * dstHalf * beamStrength);
      ctx.lineTo(sx - px * srcHalf * beamStrength, sy - py * srcHalf * beamStrength);
      ctx.closePath(); ctx.fill();
    }
    // Bright core line + source orb.
    ctx.save();
    ctx.strokeStyle = `rgba(255,246,220,${0.85 * beamStrength})`;
    ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255,200,110,0.95)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = `rgba(255,240,205,${0.9 * beamStrength})`;
    ctx.beginPath(); ctx.arc(sx, sy, 13 + 7 * beamStrength, 0, 6.29); ctx.fill();
    // Starburst where the beam strikes the lamp.
    ctx.strokeStyle = `rgba(255,232,175,${0.9 * beamStrength})`;
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + t * 0.7;
      const r0 = 16, r1 = 44 + 30 * beamStrength + Math.sin(t * 6 + i * 2.4) * 8;
      ctx.beginPath();
      ctx.moveTo(tx + Math.cos(a) * r0, ty + Math.sin(a) * r0);
      ctx.lineTo(tx + Math.cos(a) * r1, ty + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Tow cable (thick, glowing, pennanted; plane tail hardpoint -> lantern crown).
  const crownX = lanternX + lanternR * 0.16, crownY = lanternY - lanternR * 0.96;
  drawTowCable(ctx, planeX - 192 * planeS, planeY - 4, crownX, crownY, t, 52);
  // Bridle lines from the crown ring down to the lantern rim.
  ctx.strokeStyle = 'rgba(255,205,130,0.95)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  for (const f2 of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.moveTo(crownX, crownY);
    ctx.lineTo(lanternX + f2 * lanternR, lanternY - lanternR * 0.84);
    ctx.stroke();
  }

  drawLantern(ctx, lanternX, lanternY, lanternR, t, 1);
  drawPlane(ctx, planeX, planeY, planeS, p ? p.bank : 0.5, p ? p.pitch : 0.1, state.planeId, t);
  // Payoff text last, so the banking wing never eats the number.
  if (opts.payoff && beamTarget) {
    text(ctx, opts.payoff, beamTarget.lampX + 136, beamTarget.lampY + 138,
      `700 34px ${SERIF}`, GOLD, 'center');
  }

  // Front weather.
  if (f.id === 'squall') {
    ctx.strokeStyle = 'rgba(190,220,250,0.4)'; ctx.lineWidth = 2;
    const rng = makeRng(31337);
    for (let i = 0; i < 90; i++) {
      const x = (rng() * W + t * 520) % W, y = (rng() * H + t * 700) % H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14, y + 30); ctx.stroke();
    }
  }
  if (f.id === 'ember') {
    const rng = makeRng(2718);
    for (let i = 0; i < 70; i++) {
      const x = (rng() * W + t * 60) % W, y = (rng() * H - t * 26 % H + H) % H;
      ctx.fillStyle = `rgba(255,${150 + Math.floor(rng() * 70)},70,${0.5 + rng() * 0.5})`;
      ctx.beginPath(); ctx.arc(x, y, 1.8 + rng() * 2.6, 0, 6.29); ctx.fill();
    }
  }
  if (f.fog > 0) {
    const fog = ctx.createLinearGradient(0, horizon - 190, 0, horizon + 170);
    fog.addColorStop(0, 'rgba(200,218,240,0)');
    fog.addColorStop(0.55, `rgba(200,218,240,${f.fog * 0.55})`);
    fog.addColorStop(1, 'rgba(200,218,240,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, horizon - 190, W, 360);
  }

  drawHud(ctx, state, t);
  drawBanner(ctx, state);

  // Contract strip along the bottom centre.
  if (contract && dest) {
    panel(ctx, W / 2 - 330, H - 86, 660, 64, 0.66);
    text(ctx, contract.id + ' · ' + contract.cargo.toUpperCase() + ' → ' + dest.name.toUpperCase(),
      W / 2, H - 64, `700 23px ${SERIF}`, CREAM, 'center');
    text(ctx, contract.mail + ' letters · ' + contract.stamps + ' stamps · ' +
      (state.lit[dest.id] ? 'deliver low with SPACE' : 'relight the lighthouse with SPACE, then deliver'),
      W / 2, H - 36, `600 16px ${SANS}`, '#cfe4f7', 'center');
  }
  return { lanternX, lanternY, planeX, planeY, lampPos };
}

// ---------------------------------------------------------------- hangar scene
export function renderHangar(ctx, state, t, ui = {}) {
  drawSky(ctx, t, 0.4);
  drawSea(ctx, t, 470);
  // Distant lit islands through the open hangar doors.
  const spots = [[90, 486, 0.34], [300, 470, 0.26], [1080, 478, 0.3], [1220, 492, 0.4]];
  spots.forEach(([x, y, s], i) => {
    const isl = ISLANDS[i * 3 + 1];
    drawIslandShape(ctx, x, y, s, isl, !!state.lit[isl.id], t);
  });

  // Hangar arch silhouette framing the scene.
  ctx.fillStyle = 'rgba(5,12,24,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(0, H);
  ctx.moveTo(70, H);
  ctx.lineTo(70, 300);
  ctx.quadraticCurveTo(W / 2, -60, W - 70, 300);
  ctx.lineTo(W - 70, H);
  ctx.closePath();
  ctx.fill('evenodd');
  ctx.strokeStyle = 'rgba(255,190,110,0.5)'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(70, H); ctx.lineTo(70, 300);
  ctx.quadraticCurveTo(W / 2, -60, W - 70, 300); ctx.lineTo(W - 70, H);
  ctx.stroke();
  // Ribs + string lights.
  ctx.strokeStyle = 'rgba(120,90,60,0.55)'; ctx.lineWidth = 7;
  for (const f of [0.18, 0.38, 0.62, 0.82]) {
    const x = 70 + (W - 140) * f;
    ctx.beginPath(); ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x, 190 - Math.sin(f * Math.PI) * 120, W / 2 + (f - 0.5) * 300, 60);
    ctx.stroke();
  }
  for (let i = 0; i <= 26; i++) {
    const f = i / 26;
    const x = 110 + (W - 220) * f;
    const y = 196 - Math.sin(f * Math.PI) * 118 + Math.sin(f * 40) * 4;
    const glow = 0.65 + 0.35 * Math.sin(t * 3 + i * 1.7);
    ctx.fillStyle = `rgba(255,196,100,${glow})`;
    ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = `rgba(255,170,80,${0.22 * glow})`;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 6.29); ctx.fill();
  }
  // Floor.
  const floor = ctx.createLinearGradient(0, 610, 0, H);
  floor.addColorStop(0, '#2c2118'); floor.addColorStop(1, '#140d08');
  ctx.fillStyle = floor; ctx.fillRect(70, 612, W - 140, H - 612);
  ctx.strokeStyle = 'rgba(255,200,130,0.16)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.moveTo(70, 630 + i * 22); ctx.lineTo(W - 70, 630 + i * 22); ctx.stroke();
  }

  // The plane + giant lantern, big in the hangar, tow cable rigged and ready.
  const planeX = 464, planeY = 532;
  drawLantern(ctx, 196, 548, 100, t, 0.95);
  drawTowCable(ctx, planeX - 196, planeY - 4, 212, 450, t, 58);
  ctx.strokeStyle = 'rgba(255,205,130,0.95)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const f2 of [-0.55, 0, 0.55]) {
    ctx.beginPath(); ctx.moveTo(212, 450);
    ctx.lineTo(196 + f2 * 100, 548 - 84); ctx.stroke();
  }
  drawPlane(ctx, planeX, planeY, 1.02, 0, 0, state.planeId, t, true);
  // Mail sacks being loaded: a laden trolley under the belly, one sack hoisted
  // on a rope toward the hold, a stack waiting beside the crates.
  const sack = (sx, sy, ss, rot = 0) => {
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(rot); ctx.scale(ss, ss);
    ctx.fillStyle = '#b98a52';
    ctx.beginPath(); ctx.ellipse(0, 0, 27, 22, 0.12, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#6e4c22'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -18); ctx.quadraticCurveTo(0, -30, 10, -19); ctx.stroke();
    ctx.fillStyle = '#fff3d6'; ctx.fillRect(-12, -7, 24, 14);
    ctx.strokeStyle = '#b03a2a'; ctx.lineWidth = 2; ctx.strokeRect(-12, -7, 24, 14);
    ctx.beginPath(); ctx.moveTo(-12, -7); ctx.lineTo(0, 2); ctx.lineTo(12, -7); ctx.stroke();
    ctx.restore();
  };
  // Hoist rope + sack rising to the belly hold.
  ctx.strokeStyle = 'rgba(255,220,170,0.9)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(486, 560); ctx.lineTo(506, 600); ctx.stroke();
  sack(510, 624, 1.05, -0.1);
  // Trolley with sacks.
  ctx.fillStyle = '#4c351d'; ctx.fillRect(430, 676, 168, 12);
  ctx.strokeStyle = '#6e4c22'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(598, 682); ctx.lineTo(636, 656); ctx.stroke();
  for (const wx of [458, 570]) {
    ctx.fillStyle = '#1a1410';
    ctx.beginPath(); ctx.arc(wx, 700, 14, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath(); ctx.arc(wx, 700, 6, 0, 6.29); ctx.fill();
  }
  sack(466, 656, 1.0, 0.08); sack(548, 654, 1.08, -0.06);
  // Waiting stack by the crates.
  sack(356, 688, 1.0, -0.08); sack(398, 692, 0.92, 0.1); sack(378, 656, 0.9, 0.04);
  // Mail crates + sacks.
  for (const [cx, cy, cw] of [[110, 656, 92], [222, 668, 76], [648, 662, 84]]) {
    ctx.fillStyle = '#7a5836'; ctx.fillRect(cx, cy, cw, 58);
    ctx.strokeStyle = '#4c351d'; ctx.lineWidth = 3; ctx.strokeRect(cx, cy, cw, 58);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy + 58);
    ctx.moveTo(cx + cw, cy); ctx.lineTo(cx, cy + 58); ctx.stroke();
    text(ctx, 'MAIL', cx + cw / 2, cy + 29, `700 17px ${SANS}`, '#ffe9b8', 'center');
  }

  // Title block.
  text(ctx, 'LANTERN LINE', 96, 128, `700 58px ${SERIF}`, CREAM);
  text(ctx, 'Tow the Last Light Over the Drowned Meridian', 98, 170, `italic 600 23px ${SERIF}`, GOLD);
  text(ctx, '14 Islands · 42 Mail Contracts · 3 Night Planes · 24 Refits · 6 Night Fronts',
    98, 202, `700 17px ${SANS}`, '#cfe4f7');

  // Campaign numbers.
  const lit = litCount(state);
  const dc = dawnClock(state);
  panel(ctx, 92, 226, 470, 74, 0.66);
  text(ctx, 'ISLANDS LIT ' + lit + '/14', 114, 252, `700 27px ${SERIF}`, GOLD);
  text(ctx, dc.label + ' · ✉ ' + state.stamps + ' stamps · ' + Object.keys(state.done).length + '/42 contracts flown',
    114, 284, `700 16px ${SANS}`, '#cfe4f7');
  ISLANDS.forEach((isl, i) => {
    const x = 470 + (i % 7) * 15, y = 240 + Math.floor(i / 7) * 22;
    ctx.fillStyle = state.lit[isl.id] ? AMBER : 'rgba(140,170,210,0.4)';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, 6.29); ctx.fill();
  });

  // Contract board (right): real contracts, real numbers.
  const boardX = 756, boardY = 118, boardW = 428;
  ctx.fillStyle = '#3a2817';
  rr(ctx, boardX - 10, boardY - 44, boardW + 20, 452, 14); ctx.fill();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '✉  TONIGHT’S MAIL CONTRACTS', boardX + boardW / 2, boardY - 18,
    `700 22px ${SERIF}`, GOLD, 'center');
  const open = CONTRACTS.filter((c) => !state.done[c.id]);
  const shown = (ui.contracts || open).slice(0, 5);
  shown.forEach((c, i) => {
    const y = boardY + i * 74;
    const dest = islandById(c.to);
    const selected = ui.selected === c.id;
    rr(ctx, boardX, y, boardW, 64, 9);
    ctx.fillStyle = selected ? '#6e4a1e' : '#f3e5c3'; ctx.fill();
    ctx.strokeStyle = selected ? GOLD : '#a87c4a'; ctx.lineWidth = selected ? 3.5 : 1.6; ctx.stroke();
    const ink = selected ? CREAM : '#3a2817';
    text(ctx, c.id + '  ' + islandById(c.from).name + ' → ' + dest.name, boardX + 16, y + 20,
      `700 19px ${SERIF}`, ink, 'left', false);
    text(ctx, c.cargo + ' · ' + c.mail + ' letters · ' + c.rings + ' rings' +
      (state.lit[c.to] ? '' : ' · lighthouse DARK'), boardX + 16, y + 45,
      `600 15px ${SANS}`, selected ? '#ffe9b8' : '#6e4c22', 'left', false);
    text(ctx, c.stamps + ' ✉', boardX + boardW - 16, y + 32, `700 24px ${MONO}`,
      selected ? GOLD : '#8c2f1e', 'right', false);
    if (c.urgent) text(ctx, 'URGENT', boardX + boardW - 16, y + 13, `700 11px ${SANS}`, '#c63c2a', 'right', false);
  });
  text(ctx, '↑↓ choose · ENTER fly · click a contract', boardX + boardW / 2, boardY + 392,
    `600 15px ${SANS}`, '#cfe4f7', 'center');

  // Refit shelf + plane choice (bottom band, integrated into the scene).
  panel(ctx, 92, 724, 1096, 64, 0.78);
  const plane = PLANES.find((p) => p.id === state.planeId);
  text(ctx, 'PLANE: ' + plane.full.toUpperCase() + '  (TAB to change)', 112, 746,
    `700 17px ${SANS}`, GOLD);
  const nextRefits = REFITS.filter((r) => !state.refits.includes(r.id)).slice(0, 3);
  text(ctx, 'REFITS FITTED ' + state.refits.length + '/24 · next: ' +
    nextRefits.map((r) => r.name + ' ' + r.cost + ' stamps').join(' · ') + '  (R to fit)',
    112, 772, `600 15px ${SANS}`, '#cfe4f7');
  drawBanner(ctx, state);
  return { boardX, boardY, boardW, shown };
}

// ---------------------------------------------------------------- dawn finale
export function renderDawn(ctx, state, t) {
  const horizon = 470;
  drawSky(ctx, t, 0.2, 0.85);
  // Rising sun.
  const sunX = W * 0.68, sunY = horizon - 26;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 420);
  halo.addColorStop(0, 'rgba(255,214,140,0.85)');
  halo.addColorStop(0.4, 'rgba(255,160,80,0.35)');
  halo.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - 430, sunY - 430, 860, 860);
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath(); ctx.arc(sunX, sunY, 58, 0, 6.29); ctx.fill();
  drawSea(ctx, t, horizon, 0.85);

  // All fourteen islands across the horizon, every lighthouse burning.
  ISLANDS.forEach((isl, i) => {
    const f = i / (ISLANDS.length - 1);
    const x = 60 + f * (W - 120);
    const y = horizon + 26 + Math.sin(i * 2.3) * 16 + (i % 3) * 12;
    const s = 0.30 + (i % 4) * 0.055;
    drawIslandShape(ctx, x, y, s, isl, !!state.lit[isl.id], t);
    if (i % 2 === 0) {
      text(ctx, isl.name.toUpperCase(), x, y + 44, '700 12px ' + SANS,
        state.lit[isl.id] ? GOLD : '#8fb0d4', 'center');
    }
  });

  // Lantern festival: dozens of small lanterns rising into the dawn.
  const rng = makeRng(60606);
  for (let i = 0; i < 64; i++) {
    const fx = rng(), fy = rng(), fs = 5 + rng() * 13;
    const x = fx * W + Math.sin(t * 0.7 + i * 2.1) * 16;
    const y = 160 + fy * 330 - ((t * 9 + i * 37) % 60);
    drawLantern(ctx, x, y, fs, t + i, 0.55);
  }

  // The plane + giant lantern, home at dawn, pennanted tow cable plain to see
  // against the sunrise; dotted light trail + reflection across the water.
  const planeX = 788, planeY = 318;
  drawLightTrail(ctx, 392, 424, 118, t, 0.58, 96);
  drawTowCable(ctx, planeX - 202, planeY - 4, 392 + 19, 424 - 113, t, 56);
  ctx.strokeStyle = 'rgba(255,205,130,0.95)'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
  for (const f2 of [-0.55, 0, 0.55]) {
    ctx.beginPath(); ctx.moveTo(411, 311);
    ctx.lineTo(392 + f2 * 118, 424 - 99); ctx.stroke();
  }
  drawLantern(ctx, 392, 424, 118, t, 1);
  drawPlane(ctx, planeX, planeY, 1.05, 0.22, 0.08, state.planeId, t);

  const r = state.result || { lit: litCount(state), mail: state.mailDelivered,
    contracts: Object.keys(state.done).length, rings: state.ringsThreaded,
    feats: state.feats.length, score: state.score, won: litCount(state) === 14 };
  text(ctx, r.won ? 'DAWN — EVERY LIGHT BURNING' : 'DAWN OVER THE DROWNED MERIDIAN',
    W / 2, 74, `700 54px ${SERIF}`, CREAM, 'center');
  text(ctx, r.won
    ? 'Fourteen lighthouses answer the sunrise. The mail got through.'
    : r.lit + ' of 14 lighthouses lit — the dark ones wait for tomorrow night.',
    W / 2, 118, `italic 600 23px ${SERIF}`, GOLD, 'center');

  panel(ctx, W / 2 - 470, H - 168, 940, 132, 0.78);
  const stats = [
    ['ISLANDS LIT', r.lit + ' / 14'],
    ['LETTERS DELIVERED', String(r.mail)],
    ['CONTRACTS FLOWN', r.contracts + ' / 42'],
    ['RINGS THREADED', String(r.rings)],
    ['FEATS', r.feats + ' / 30'],
    ['SCORE', r.score.toLocaleString('en-US')],
  ];
  stats.forEach(([k, v], i) => {
    const x = W / 2 - 392 + i * 157;
    text(ctx, k, x, H - 132, `700 13px ${SANS}`, '#9fc3e8', 'center');
    text(ctx, v, x, H - 94, `700 34px ${SERIF}`, GOLD, 'center');
  });
  text(ctx, 'ENTER — fly another night', W / 2, H - 52, `700 17px ${SANS}`, '#cfe4f7', 'center');
}
