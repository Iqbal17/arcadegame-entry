// Ember Harvest — everything drawn: the starfield, entities, particles,
// HUD and screens. It reads the world and never mutates it.
import { VIEW, COLORS, LIVES } from './config.js';
import { STATES } from './world.js';

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-11, -4, -6, -12, 0, -6);
  ctx.bezierCurveTo(6, -12, 11, -4, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff4d6d' : 'rgba(255,77,109,0.18)';
  ctx.fill();
  ctx.restore();
}

function drawEmber(ctx, e, time) {
  const pulse = 1 + Math.sin(time * 5 + e.phase) * 0.12;
  const glow = ctx.createRadialGradient(e.x, e.y, 1, e.x, e.y, e.r * 3.2 * pulse);
  glow.addColorStop(0, 'rgba(255,181,46,0.55)');
  glow.addColorStop(1, 'rgba(255,181,46,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r * 3.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.emberCore;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r * 0.62 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.emberGlow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r * pulse, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMote(ctx, m) {
  const glow = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, m.r * 2.8);
  glow.addColorStop(0, 'rgba(255,59,92,0.4)');
  glow.addColorStop(1, 'rgba(255,59,92,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r * 2.8, 0, Math.PI * 2);
  ctx.fill();
  // Spiked void rock: a 10-point star that spins, so it reads as danger.
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate(m.angle);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? m.r * 1.15 : m.r * 0.62;
    const a = (i / 10) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#3d0a1a';
  ctx.fill();
  ctx.strokeStyle = COLORS.moteCore;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = COLORS.moteCore;
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawShip(ctx, p, invuln, time) {
  if (invuln > 0 && Math.floor(time * 12) % 2 === 0) return; // blink while invulnerable
  // Engine trail.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = COLORS.shipGlow;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < p.trail.length; i++) {
    const t = p.trail[i];
    if (i === 0) ctx.moveTo(t.x, t.y);
    else ctx.lineTo(t.x, t.y);
  }
  ctx.stroke();
  ctx.restore();

  const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 64);
  glow.addColorStop(0, 'rgba(47,168,255,0.35)');
  glow.addColorStop(1, 'rgba(47,168,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 64, 0, Math.PI * 2);
  ctx.fill();

  // The lantern-ship: a sleek dart with a glowing heart.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-16, -15);
  ctx.lineTo(-9, 0);
  ctx.lineTo(-16, 15);
  ctx.closePath();
  ctx.fillStyle = COLORS.shipBody;
  ctx.fill();
  ctx.strokeStyle = '#eafcff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff6c9';
  ctx.beginPath();
  ctx.arc(4, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, w, muted) {
  // Top bar: lives left, score centre, wave right — always on screen.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('LIVES', 28, 34);
  for (let i = 0; i < LIVES; i++) heart(ctx, 52 + i * 34, 56, 15, i < w.lives);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('SCORE', VIEW.W / 2, 34);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(String(w.score), VIEW.W / 2, 74);
  if (w.combo >= 4) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(`COMBO x${w.multiplier()}  (${w.combo} in a row)`, VIEW.W / 2, 100);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WAVE', VIEW.W - 28, 34);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText(String(w.wave), VIEW.W - 28, 74);

  // Mute button, bottom-right corner.
  ctx.textAlign = 'center';
  ctx.fillStyle = muted ? COLORS.hudDim : COLORS.hudText;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(muted ? 'SOUND: OFF  (M)' : 'SOUND: ON  (M)', VIEW.W - 92, VIEW.H - 22);
}

function drawTitle(ctx, w, time) {
  ctx.fillStyle = 'rgba(4,5,20,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 84px system-ui, sans-serif';
  ctx.fillText('EMBER HARVEST', VIEW.W / 2, 300);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('Catch the golden embers. Dodge the crimson void-motes.', VIEW.W / 2, 352);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD or mouse to fly  •  4 catches in a row raise your combo', VIEW.W / 2, 396);
  ctx.fillText('A missed ember breaks the combo  •  A close shave with a mote pays a NEAR MISS bonus', VIEW.W / 2, 426);
  ctx.fillText('3 lives  •  Every 12 embers the wave climbs and the drift gets faster', VIEW.W / 2, 456);
  const blink = Math.floor(time * 1.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '700 28px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS SPACE TO BEGIN', VIEW.W / 2, 540);
  }
  if (w.best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`BEST  ${w.best}`, VIEW.W / 2, 590);
  }
}

function drawGameOver(ctx, w) {
  ctx.fillStyle = 'rgba(8,4,12,0.72)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = '800 76px system-ui, sans-serif';
  ctx.fillText('GAME OVER', VIEW.W / 2, 300);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText(w.deathReason || 'The harvest is over', VIEW.W / 2, 348);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW.W / 2, 420);
  ctx.fillStyle = COLORS.gold;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText(String(w.score), VIEW.W / 2, 488);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`Reached wave ${w.wave}  •  Best ${w.best}`, VIEW.W / 2, 536);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.W / 2, 620);
}

export function render(ctx, w, time, muted) {
  ctx.save();
  if (w.shake > 0) {
    ctx.translate((Math.random() - 0.5) * w.shake, (Math.random() - 0.5) * w.shake);
  }
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.H);
  bg.addColorStop(0, COLORS.bgTop);
  bg.addColorStop(1, COLORS.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(-20, -20, VIEW.W + 40, VIEW.H + 40);

  for (const s of w.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(s.tw));
    ctx.fillStyle = `rgba(220,228,255,${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const e of w.embers) drawEmber(ctx, e, time);
  for (const m of w.motes) drawMote(ctx, m);
  for (const pt of w.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pp of w.popups) {
    ctx.globalAlpha = Math.min(1, pp.life / 0.5);
    ctx.fillStyle = pp.color;
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;

  if (w.state !== STATES.OVER) drawShip(ctx, w.player, w.invuln, time);
  drawHud(ctx, w, muted);

  if (w.state === STATES.PLAY && w.waveBanner > 0) {
    ctx.globalAlpha = Math.min(1, w.waveBanner);
    ctx.fillStyle = COLORS.gold;
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WAVE ${w.wave}`, VIEW.W / 2, 300);
    ctx.globalAlpha = 1;
  }
  if (w.state === STATES.TITLE) drawTitle(ctx, w, time);
  if (w.state === STATES.OVER) drawGameOver(ctx, w);

  if (w.state === STATES.PLAY) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Arrows / WASD or mouse — catch embers, dodge motes — R restart, M mute', 28, VIEW.H - 22);
  }
  ctx.restore();
}
