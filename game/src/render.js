// Everything the player sees: the meadow, the pond, the trees and rocks,
// Pip and the gloom wolves, the campfire's glow, the night falling over
// it all, and the HUD that says how Pip is doing. One canvas, 1280x720.

import { VIEW, WORLD, PALETTE, FONT, DAY_SECONDS, DAY_BANDS } from './config.js';
import { dayTimeOf, dayNumberOf, darknessOf, isNight, inPond, SCREEN_TITLE, SCREEN_OVER } from './world.js';
import { RECIPES, ITEM_NAMES } from './crafting.js';

/** The camera: the 1280x720 window of the world centred on Pip. */
export function cameraFor(state) {
  const p = state.player;
  let x = p.x - VIEW.width / 2;
  let y = p.y - VIEW.height / 2;
  x = Math.max(0, Math.min(WORLD.width - VIEW.width, x));
  y = Math.max(0, Math.min(WORLD.height - VIEW.height, y));
  if (state.shake > 0) {
    x += (Math.random() - 0.5) * state.shake;
    y += (Math.random() - 0.5) * state.shake;
  }
  return { x, y };
}

/** Draw the whole frame for `state` onto `ctx`. */
export function render(ctx, state) {
  const cam = cameraFor(state);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, state, cam);
  drawPond(ctx, state, cam);
  drawResources(ctx, state, cam);
  drawStructures(ctx, state, cam);
  drawWolves(ctx, state, cam);
  drawPlayer(ctx, state, cam);
  drawParticles(ctx, state, cam);
  drawFloaters(ctx, state, cam);
  drawNight(ctx, state, cam);
  drawRain(ctx, state, cam);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (state.screen === SCREEN_OVER) drawGameOver(ctx, state);
  else drawHud(ctx, state);
  if (state.paused && state.screen === 'play') drawPaused(ctx);
}

/** Checkerboard grass with dry patches, so the meadow reads at a glance. */
function drawGround(ctx, state, cam) {
  const tile = 52;
  const x0 = Math.max(0, Math.floor(cam.x / tile));
  const y0 = Math.max(0, Math.floor(cam.y / tile));
  const x1 = Math.min(WORLD.width / tile, Math.ceil((cam.x + VIEW.width) / tile));
  const y1 = Math.min(WORLD.height / tile, Math.ceil((cam.y + VIEW.height) / tile));
  for (let ty = y0; ty < y1; ty += 1) {
    for (let tx = x0; tx < x1; tx += 1) {
      const dry = (tx * 7 + ty * 13) % 11 === 0;
      ctx.fillStyle = (tx + ty) % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      if (dry) ctx.fillStyle = PALETTE.grassDry;
      ctx.fillRect(tx * tile - cam.x, ty * tile - cam.y, tile + 1, tile + 1);
    }
  }
  for (const f of state.flowers) {
    const sx = f.x - cam.x;
    const sy = f.y - cam.y;
    if (sx < -10 || sy < -10 || sx > VIEW.width + 10 || sy > VIEW.height + 10) continue;
    ctx.fillStyle = f.hue;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e6b34';
    ctx.fillRect(sx - 0.5, sy + 2, 1.5, 5);
  }
}

function drawPond(ctx, state, cam) {
  const pond = state.pond;
  const sx = pond.x - cam.x;
  const sy = pond.y - cam.y;
  ctx.fillStyle = PALETTE.pondDeep;
  ctx.beginPath();
  ctx.ellipse(sx, sy, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.pond;
  ctx.beginPath();
  ctx.ellipse(sx, sy, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const yy = sy - pond.ry / 2 + i * pond.ry / 3 + Math.sin(state.time * 1.4 + i * 2) * 4;
    ctx.beginPath();
    ctx.ellipse(sx, yy, pond.rx * 0.45, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawResources(ctx, state, cam) {
  for (const r of state.resources) {
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    if (sx < -80 || sy < -110 || sx > VIEW.width + 80 || sy > VIEW.height + 80) continue;
    const wobble = r.shake ? Math.sin(state.time * 40) * 3 * r.shake : Math.sin(state.time * 0.9 + r.sway) * 1.5;
    if (r.shake) r.shake = Math.max(0, r.shake - 0.016);
    ctx.save();
    ctx.translate(sx + wobble, sy);
    if (r.kind === 'tree') drawTree(ctx, r);
    else if (r.kind === 'rock') drawRock(ctx);
    else if (r.kind === 'bush') drawBush(ctx);
    else drawGrassTuft(ctx);
    ctx.restore();
    if (r.hp < (r.kind === 'tree' ? 3 : r.kind === 'rock' ? 4 : r.kind === 'bush' ? 2 : 1)) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(sx - 16, sy - 58, 32, 5);
      ctx.fillStyle = '#f2c94c';
      const max = r.kind === 'tree' ? 3 : r.kind === 'rock' ? 4 : r.kind === 'bush' ? 2 : 1;
      ctx.fillRect(sx - 16, sy - 58, 32 * (r.hp / max), 5);
    }
  }
}

function drawTree(ctx, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(-5, -16, 10, 20);
  if (r.variant === 'pine') {
    ctx.fillStyle = PALETTE.pineDark;
    ctx.beginPath();
    ctx.moveTo(0, -78);
    ctx.lineTo(-30, -18);
    ctx.lineTo(30, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.pine;
    ctx.beginPath();
    ctx.moveTo(0, -66);
    ctx.lineTo(-24, -14);
    ctx.lineTo(24, -14);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.oak;
    ctx.beginPath();
    ctx.arc(-16, -34, 18, 0, Math.PI * 2);
    ctx.arc(16, -34, 18, 0, Math.PI * 2);
    ctx.arc(0, -48, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.oakLight;
    ctx.beginPath();
    ctx.arc(-8, -44, 13, 0, Math.PI * 2);
    ctx.arc(12, -38, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(-24, 6);
  ctx.lineTo(-14, -20);
  ctx.lineTo(6, -26);
  ctx.lineTo(24, -6);
  ctx.lineTo(18, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(-18, 2);
  ctx.lineTo(-10, -16);
  ctx.lineTo(6, -20);
  ctx.lineTo(16, -4);
  ctx.lineTo(10, 2);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.berryBush;
  ctx.beginPath();
  ctx.arc(-12, -8, 13, 0, Math.PI * 2);
  ctx.arc(10, -10, 14, 0, Math.PI * 2);
  ctx.arc(0, -18, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.berry;
  for (const [bx, by] of [[-14, -12], [8, -16], [2, -6], [16, -6]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrassTuft(ctx) {
  ctx.strokeStyle = '#7fae4e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const dx of [-8, -3, 2, 7]) {
    ctx.moveTo(dx, 4);
    ctx.quadraticCurveTo(dx + 2, -8, dx + 5, -14);
  }
  ctx.stroke();
}

function drawStructures(ctx, state, cam) {
  for (const s of state.structures) {
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    if (sx < -120 || sy < -120 || sx > VIEW.width + 120 || sy > VIEW.height + 120) continue;
    if (s.kind === 'campfire') drawCampfire(ctx, s, sx, sy, state);
    else if (s.kind === 'shelter') drawShelter(ctx, sx, sy);
    else if (s.kind === 'spikes') drawSpikes(ctx, s, sx, sy);
  }
}

function drawCampfire(ctx, s, sx, sy, state) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d4a33';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 20, sy + 4);
  ctx.lineTo(sx + 20, sy + 4);
  ctx.moveTo(sx - 18, sy + 10);
  ctx.lineTo(sx + 18, sy - 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.rock;
  for (const [dx, dy] of [[-26, 6], [26, 6], [-16, 12], [16, 12], [0, 14]]) {
    ctx.beginPath();
    ctx.arc(sx + dx, sy + dy, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const f = s.flicker ?? 1;
  const h = (26 + Math.sin(state.time * 9) * 5) * f;
  ctx.fillStyle = PALETTE.fireOuter;
  ctx.beginPath();
  ctx.moveTo(sx, sy - h - 6);
  ctx.quadraticCurveTo(sx + 13, sy - h / 2, sx + 8, sy + 2);
  ctx.quadraticCurveTo(sx, sy + 8, sx - 8, sy + 2);
  ctx.quadraticCurveTo(sx - 13, sy - h / 2, sx, sy - h - 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(sx, sy - h * 0.7);
  ctx.quadraticCurveTo(sx + 8, sy - h * 0.3, sx + 4, sy + 2);
  ctx.quadraticCurveTo(sx, sy + 5, sx - 4, sy + 2);
  ctx.quadraticCurveTo(sx - 8, sy - h * 0.3, sx, sy - h * 0.7);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(sx, sy - 2, 5 * f, 0, Math.PI * 2);
  ctx.fill();
}

function drawShelter(ctx, sx, sy) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 52, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b98a4e';
  ctx.beginPath();
  ctx.moveTo(sx - 48, sy + 10);
  ctx.lineTo(sx, sy - 46);
  ctx.lineTo(sx + 48, sy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6b3a';
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy + 10);
  ctx.lineTo(sx, sy - 26);
  ctx.lineTo(sx + 16, sy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx - 48, sy + 10);
  ctx.lineTo(sx, sy - 46);
  ctx.lineTo(sx + 48, sy + 10);
  ctx.stroke();
  ctx.fillStyle = '#f2c94c';
  ctx.fillRect(sx - 2, sy - 34, 4, 10);
}

function drawSpikes(ctx, s, sx, sy) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 6, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = s.broken ? '#7a6a55' : '#d8cfae';
  for (const [dx, dy] of [[-14, 0], [0, -6], [14, 0], [-7, 6], [7, 6]]) {
    ctx.beginPath();
    ctx.moveTo(sx + dx - 5, sy + dy + 8);
    ctx.lineTo(sx + dx, sy + dy - 14);
    ctx.lineTo(sx + dx + 5, sy + dy + 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWolves(ctx, state, cam) {
  const night = isNight(state);
  for (const w of state.wolves) {
    const sx = w.x - cam.x;
    const sy = w.y - cam.y;
    if (sx < -70 || sy < -70 || sx > VIEW.width + 70 || sy > VIEW.height + 70) continue;
    const bob = Math.sin(w.walkPhase) * 2;
    const dir = w.faceX;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = w.hurtFlash > 0 ? '#8a4a4a' : PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(sx, sy + bob, 30, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout, tail.
    ctx.beginPath();
    ctx.arc(sx + dir * 28, sy - 6 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(sx + dir * 20, sy - 16 + bob);
    ctx.lineTo(sx + dir * 24, sy - 28 + bob);
    ctx.lineTo(sx + dir * 30, sy - 15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - dir * 30, sy + bob);
    ctx.quadraticCurveTo(sx - dir * 48, sy - 8 + bob, sx - dir * 44, sy + 8 + bob);
    ctx.lineTo(sx - dir * 30, sy + 6 + bob);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 4;
    const step = Math.sin(w.walkPhase) * 5;
    ctx.beginPath();
    ctx.moveTo(sx - 16, sy + 8);
    ctx.lineTo(sx - 16 + step, sy + 16);
    ctx.moveTo(sx + 16, sy + 8);
    ctx.lineTo(sx + 16 - step, sy + 16);
    ctx.stroke();
    // Eyes glow in the dark; red when it is about to bite.
    const eyeColor = w.state === 'stalk' && Math.hypot(w.x - state.player.x, w.y - state.player.y) < 90 ? '#ff5a3c' : PALETTE.wolfEye;
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(sx + dir * 32, sy - 9 + bob, night ? 3.2 : 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (w.hp < WOLF_HP_MAX) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(sx - 20, sy - 40, 40, 5);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(sx - 20, sy - 40, 40 * (w.hp / WOLF_HP_MAX), 5);
    }
    if (w.state === 'circle') {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('…', sx, sy - 46);
    }
  }
}

const WOLF_HP_MAX = 100;

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(state.time * 2) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 14, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#a04a4a' : PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 22 - bob);
  ctx.quadraticCurveTo(sx + 16, sy - 6, sx + 14, sy + 12);
  ctx.lineTo(sx - 14, sy + 12);
  ctx.quadraticCurveTo(sx - 16, sy - 6, sx, sy - 22 - bob);
  ctx.fill();
  ctx.fillStyle = '#2e5d40';
  ctx.fillRect(sx - 14, sy + 8, 28, 4);
  // Head and straw hat.
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(sx, sy - 28 - bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.playerHat;
  ctx.beginPath();
  ctx.ellipse(sx, sy - 34 - bob, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx, sy - 36 - bob, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#8a6b3a';
  ctx.fillRect(sx - 9, sy - 37 - bob, 18, 2.5);
  // Axe, mid-swing when swinging.
  const swingT = p.swing > 0 ? 1 - p.swing / 0.38 : 0;
  const armA = -0.6 + swingT * 2.2;
  const ax = sx + Math.cos(armA) * 22 * p.faceX;
  const ay = sy - 8 - bob + Math.sin(armA) * 12;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx + p.faceX * 8, sy - 6 - bob);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#b9b9c0';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax + p.faceX * 12, ay - 6);
  ctx.lineTo(ax + p.faceX * 10, ay + 6);
  ctx.closePath();
  ctx.fill();
  // Torch flame in the other hand.
  if (p.torch) {
    const tx = sx - p.faceX * 14;
    const ty = sy - 10 - bob;
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 10);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 12 - Math.sin(state.time * 11) * 2);
    ctx.quadraticCurveTo(tx + 6, ty - 4, tx, ty + 2);
    ctx.quadraticCurveTo(tx - 6, ty - 4, tx, ty - 12 - Math.sin(state.time * 11) * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, state, cam) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state, cam) {
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

/** Night falls as a dark wash; firelight and torchlight push it back. */
function drawNight(ctx, state, cam) {
  const dark = darknessOf(state);
  if (dark <= 0.02) return;
  ctx.fillStyle = `rgba(10, 18, 48, ${dark * 0.78})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.globalCompositeOperation = 'lighter';
  const lights = [];
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit) lights.push({ x: s.x - cam.x, y: s.y - cam.y, r: 300 * (s.flicker ?? 1) });
  }
  if (state.player.torch) lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: 190 });
  lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: 130 });
  for (const l of lights) {
    const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    g.addColorStop(0, 'rgba(255, 190, 90, 0.34)');
    g.addColorStop(0.55, 'rgba(255, 150, 60, 0.14)');
    g.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Stars, only when it is properly dark.
  if (dark > 0.5) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(dark - 0.5) * 1.4})`;
    for (let i = 0; i < 40; i += 1) {
      const sx = (i * 137.5 + 40) % VIEW.width;
      const sy = (i * 89.3 + 30) % 200;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawRain(ctx, state, cam) {
  const rain = state.weather.rain;
  if (rain < 0.05) return;
  ctx.strokeStyle = `rgba(180, 200, 230, ${0.25 + rain * 0.3})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < Math.floor(rain * 90); i += 1) {
    const sx = (i * 173.3 + state.time * 320) % (VIEW.width + 40) - 20;
    const sy = (i * 97.7 + state.time * 520) % (VIEW.height + 40) - 20;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 6, sy + 16);
  }
  ctx.stroke();
  for (const c of state.clouds) {
    ctx.fillStyle = `rgba(90, 100, 120, ${0.25 + rain * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(c.x - cam.x, c.y - cam.y - 60, c.size, c.size * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD ----

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = PALETTE.barTrack;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * Math.max(0, Math.min(1, frac))), h, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h / 2 + 4);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.ceil(value)), x + w - 6, y + h / 2 + 4);
}

function drawHud(ctx, state) {
  const p = state.player;
  const day = dayNumberOf(state);
  const t = dayTimeOf(state);
  const band = t < DAY_BANDS.dawnEnd ? 'Dawn' : t < DAY_BANDS.dayEnd ? 'Day' : t < DAY_BANDS.duskEnd ? 'Dusk' : t < DAY_BANDS.nightEnd ? 'Night' : 'Dawn';
  // Day + clock.
  panel(ctx, 14, 12, 208, 66);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 24px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${day}`, 28, 40);
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(band + (state.weather.rain > 0.3 ? ' · rain' : ''), 28, 62);
  // Sun / moon dial.
  const cx = 196;
  const cy = 46;
  ctx.strokeStyle = 'rgba(242,234,216,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 18, Math.PI, 0);
  ctx.stroke();
  const frac = t / DAY_SECONDS;
  const a = Math.PI + frac * Math.PI;
  const bx = cx + Math.cos(a) * 18;
  const by = cy - Math.sin(a) * 18;
  ctx.fillStyle = band === 'Night' ? '#e8ecff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(bx, by, 7, 0, Math.PI * 2);
  ctx.fill();
  // Vitals.
  panel(ctx, VIEW.width - 254, 12, 240, 86);
  bar(ctx, VIEW.width - 242, 22, 216, 18, p.hp / 100, PALETTE.barHealth, '♥ Health', p.hp);
  bar(ctx, VIEW.width - 242, 46, 216, 18, p.hunger / 100, PALETTE.barHunger, '🍖 Hunger', p.hunger);
  bar(ctx, VIEW.width - 242, 70, 216, 18, p.warmth / 100, PALETTE.barWarmth, '🔥 Warmth', p.warmth);
  // Inventory.
  panel(ctx, 14, VIEW.height - 66, 300, 52);
  ctx.font = 'bold 12px ' + FONT;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.textAlign = 'left';
  ctx.fillText('PACK  (Q: eat a berry)', 26, VIEW.height - 48);
  const items = [['wood', '🪵'], ['stone', '🪨'], ['berry', '🫐'], ['fiber', '🌿']];
  items.forEach(([item, icon], i) => {
    const x = 26 + i * 72;
    ctx.font = '18px ' + FONT;
    ctx.fillText(icon, x, VIEW.height - 24);
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`×${state.inv[item]}`, x + 24, VIEW.height - 24);
  });
  // Build bar.
  const bw = 118;
  panel(ctx, VIEW.width - 14 - RECIPES.length * (bw + 8) + 8, VIEW.height - 66, RECIPES.length * (bw + 8), 52);
  RECIPES.forEach((r, i) => {
    const x = VIEW.width - 14 - (RECIPES.length - i) * (bw + 8) + 8;
    const afford = Object.entries(r.cost).every(([item, n]) => state.inv[item] >= n);
    ctx.globalAlpha = afford ? 1 : 0.55;
    ctx.fillStyle = afford ? '#f2c94c' : PALETTE.hudMuted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(`[${r.key}] ${r.name}`, x + 8, VIEW.height - 46);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '12px ' + FONT;
    ctx.fillText(Object.entries(r.cost).map(([item, n]) => `${n} ${ITEM_NAMES[item].toLowerCase()}`).join(' + '), x + 8, VIEW.height - 28);
    ctx.globalAlpha = 1;
  });
  // Toasts.
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px ' + FONT;
  state.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.min(1, toast.life);
    ctx.fillStyle = 'rgba(16, 22, 18, 0.72)';
    const w = ctx.measureText(toast.text).width + 28;
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - w / 2, 92 + i * 34, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#f2ead8';
    ctx.fillText(toast.text, VIEW.width / 2, 92 + i * 34 + 18);
  });
  ctx.globalAlpha = 1;
  // Nearest target hint.
  const hint = nearestHint(state);
  if (hint) {
    ctx.font = 'bold 14px ' + FONT;
    ctx.fillStyle = 'rgba(242, 234, 216, 0.9)';
    ctx.fillText(hint, VIEW.width / 2, VIEW.height - 78);
  }
  // Controls, small.
  ctx.font = '12px ' + FONT;
  ctx.fillStyle = 'rgba(242, 234, 216, 0.65)';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Click: chop / fight · Q eat · 1–4 build · P pause · M sound', VIEW.width - 16, VIEW.height - 76);
  // Wolf warning.
  const near = state.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 420);
  if (near) {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('⚠ GLOOM WOLF NEAR — stay by the fire!', VIEW.width / 2, 140);
  }
}

function nearestHint(state) {
  const p = state.player;
  let best = null;
  let bestD = 130;
  for (const r of state.resources) {
    const d = Math.hypot(r.x - p.x, r.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  if (!best) return null;
  const names = { tree: 'Chop the tree (click)', rock: 'Mine the rock (click)', bush: 'Pick the berries (click)', grass: 'Cut the grass (click)' };
  return names[best.kind];
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c94c';
  ctx.font = 'bold 84px ' + FONT;
  ctx.fillText('EMBERVALE', VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 26px ' + FONT;
  ctx.fillText('Survive the Long Night', VIEW.width / 2, 252);
  ctx.font = '17px ' + FONT;
  ctx.fillStyle = '#d8e0c8';
  const lines = [
    'You are Pip, a wanderer with an axe and an empty pack.',
    'Gather wood, stone, berries and fiber by day.',
    'Build a campfire and a shelter before dark —',
    'when the gloom wolves come out to hunt.',
    'Eat berries when hunger bites. Survive as many days as you can.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 310 + i * 28));
  ctx.fillStyle = '#f2c94c';
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 500);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = '15px ' + FONT;
  ctx.fillText('WASD move · Click chop / fight · Q eat a berry · 1–4 build · P pause', VIEW.width / 2, 536);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`Best run so far: survived to day ${state.best}`, VIEW.width / 2, 572);
  }
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(10, 6, 8, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8c7a';
  ctx.font = 'bold 54px ' + FONT;
  ctx.fillText("Pip didn't make it…", VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px ' + FONT;
  ctx.fillText(state.overReason, VIEW.width / 2, 286);
  const s = state.stats;
  ctx.font = '18px ' + FONT;
  ctx.fillText(`Days survived: ${dayNumberOf(state)}   ·   Gathered: ${s.gathered}   ·   Built: ${s.built}   ·   Wolves felled: ${s.wolvesFelled}`, VIEW.width / 2, 340);
  ctx.fillStyle = '#f2c94c';
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillText('Press R to try again', VIEW.width / 2, 410);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 14, 10, 0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 40px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('Paused — press P to carry on', VIEW.width / 2, VIEW.height / 2);
}
