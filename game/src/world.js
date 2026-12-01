// Ember Harvest — the world: entities, spawning, movement, collisions and
// scoring. It knows nothing about drawing or sound; it reports events and the
// renderer + main turn them into sights and bleeps.
import { VIEW, PLAYER, EMBER, MOTE, WAVES, COMBO, LIVES, COLORS } from './config.js';
import { makeRng } from './rng.js';

export const STATES = { TITLE: 'title', PLAY: 'play', OVER: 'over' };

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export class World {
  constructor(seed) {
    this.rng = makeRng(seed);
    this.state = STATES.TITLE;
    this.time = 0;
    this.score = 0;
    this.best = 0;
    this.lives = LIVES;
    this.wave = 1;
    this.caught = 0;
    this.combo = 0;          // catches since the last miss
    this.embers = [];
    this.motes = [];
    this.particles = [];
    this.popups = [];
    this.stars = [];
    this.shake = 0;
    this.deathReason = '';
    this.waveBanner = 0;     // seconds left to show "WAVE n"
    this.emberTimer = 0;
    this.moteTimer = 0;
    this.invuln = 0;
    this.player = {
      x: PLAYER.START_X, y: PLAYER.START_Y,
      vx: 0, vy: 0, angle: -Math.PI / 2, trail: [],
    };
    this.events = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: this.rng.range(0, VIEW.W), y: this.rng.range(0, VIEW.H),
        r: this.rng.range(0.6, 2.2), tw: this.rng.range(0, Math.PI * 2),
        speed: this.rng.range(0.4, 1.6),
      });
    }
  }

  multiplier() {
    return Math.min(1 + Math.floor(this.combo / COMBO.PER_STEP), COMBO.MAX_MULTIPLIER);
  }

  waveSpeed() { return 1 + (this.wave - 1) * WAVES.SPEED_STEP; }

  startGame() {
    this.state = STATES.PLAY;
    this.score = 0;
    this.lives = LIVES;
    this.wave = 1;
    this.caught = 0;
    this.combo = 0;
    this.embers = [];
    this.motes = [];
    this.particles = [];
    this.popups = [];
    this.deathReason = '';
    this.waveBanner = 1.6;
    this.emberTimer = 0.4;
    this.moteTimer = 1.6;
    this.invuln = 0;
    this.shake = 0;
    this.player.x = PLAYER.START_X;
    this.player.y = PLAYER.START_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.trail = [];
    this.events.push({ type: 'start' });
  }

  toGameOver(reason) {
    this.state = STATES.OVER;
    this.deathReason = reason;
    if (this.score > this.best) this.best = this.score;
    this.events.push({ type: 'gameover' });
  }

  spawnEmber() {
    const edge = this.rng.pick(['top', 'left', 'right']);
    const speed = this.rng.range(EMBER.MIN_SPEED, EMBER.MAX_SPEED) * this.waveSpeed();
    let x, y, vx, vy;
    if (edge === 'top') {
      x = this.rng.range(40, VIEW.W - 40); y = -20;
      vx = this.rng.range(-30, 30); vy = speed;
    } else if (edge === 'left') {
      x = -20; y = this.rng.range(120, VIEW.H - 60);
      vx = speed; vy = this.rng.range(-20, 40);
    } else {
      x = VIEW.W + 20; y = this.rng.range(120, VIEW.H - 60);
      vx = -speed; vy = this.rng.range(-20, 40);
    }
    this.embers.push({
      x, y, vx, vy, r: EMBER.RADIUS,
      phase: this.rng.range(0, Math.PI * 2),
      wobble: this.rng.range(18, 46),
    });
  }

  spawnMote() {
    if (this.motes.length >= WAVES.MAX_MOTES) return;
    const edge = this.rng.pick(['top', 'left', 'right', 'bottom']);
    const speed = this.rng.range(MOTE.MIN_SPEED, MOTE.MAX_SPEED) * this.waveSpeed();
    let x, y, vx, vy;
    if (edge === 'top') { x = this.rng.range(40, VIEW.W - 40); y = -24; vx = this.rng.range(-40, 40); vy = speed; }
    else if (edge === 'bottom') { x = this.rng.range(40, VIEW.W - 40); y = VIEW.H + 24; vx = this.rng.range(-40, 40); vy = -speed; }
    else if (edge === 'left') { x = -24; y = this.rng.range(120, VIEW.H - 40); vx = speed; vy = this.rng.range(-40, 40); }
    else { x = VIEW.W + 24; y = this.rng.range(120, VIEW.H - 40); vx = -speed; vy = this.rng.range(-40, 40); }
    this.motes.push({
      x, y, vx, vy, r: MOTE.RADIUS,
      spin: this.rng.range(-1.6, 1.6), angle: this.rng.range(0, Math.PI * 2),
      nearMissed: false,
    });
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const s = this.rng.range(speed * 0.3, speed);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: this.rng.range(0.35, 0.8), maxLife: 0.8,
        r: this.rng.range(2, 5), color,
      });
    }
  }

  popup(x, y, text, color) {
    this.popups.push({ x, y, text, color, life: 1.1 });
  }

  loseLife(reason) {
    this.lives -= 1;
    this.combo = 0;
    this.invuln = PLAYER.INVULN_SECONDS;
    this.shake = 14;
    this.burst(this.player.x, this.player.y, COLORS.moteCore, 26, 320);
    this.events.push({ type: 'hit' });
    if (this.lives <= 0) this.toGameOver(reason);
  }

  update(dt, input) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.waveBanner > 0) this.waveBanner -= dt;
    if (this.invuln > 0) this.invuln -= dt;

    for (const s of this.stars) {
      s.tw += dt * s.speed;
      s.y += dt * 4 * s.speed;
      if (s.y > VIEW.H + 2) { s.y = -2; s.x = this.rng.range(0, VIEW.W); }
    }
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.98; p.vy *= 0.98;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.popups) { p.y -= 34 * dt; p.life -= dt; }
    this.popups = this.popups.filter((p) => p.life > 0);

    if (this.state !== STATES.PLAY) {
      // Title screen ambience: golden embers drift across behind the menu so
      // the title feels alive even before the first game starts.
      if (this.state === STATES.TITLE) {
        this.emberTimer -= dt;
        if (this.emberTimer <= 0 && this.embers.length < 6) {
          this.spawnEmber();
          this.emberTimer = 1.1;
        }
        for (const e of this.embers) {
          e.phase += dt * 2.2;
          e.x += (e.vx + Math.cos(e.phase) * e.wobble) * dt;
          e.y += e.vy * dt;
        }
        this.embers = this.embers.filter(
          (e) => e.x > -40 && e.x < VIEW.W + 40 && e.y > -40 && e.y < VIEW.H + 40,
        );
      }
      return;
    }

    // --- player movement: keys accelerate, fresh mouse pulls the ship ---
    const p = this.player;
    const steer = input.steerVector();
    if (steer.x !== 0 || steer.y !== 0) {
      p.vx += steer.x * PLAYER.ACCEL * dt;
      p.vy += steer.y * PLAYER.ACCEL * dt;
    } else if (input.mouseFresh()) {
      const dx = input.pointer.x - p.x;
      const dy = input.pointer.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        p.vx += (dx / d) * PLAYER.MOUSE_PULL * d * dt * 2.2;
        p.vy += (dy / d) * PLAYER.MOUSE_PULL * d * dt * 2.2;
      }
    }
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.MAX_SPEED) { p.vx = (p.vx / sp) * PLAYER.MAX_SPEED; p.vy = (p.vy / sp) * PLAYER.MAX_SPEED; }
    p.vx *= Math.pow(0.12, dt); // drag: release the keys and the ship glides to a stop
    p.vy *= Math.pow(0.12, dt);
    p.x = clamp(p.x + p.vx * dt, 24, VIEW.W - 24);
    p.y = clamp(p.y + p.vy * dt, 96, VIEW.H - 24);
    if (sp > 40) p.angle = Math.atan2(p.vy, p.vx);
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 14) p.trail.shift();

    // --- spawning, faster and denser as waves climb ---
    this.emberTimer -= dt;
    if (this.emberTimer <= 0) {
      this.spawnEmber();
      this.emberTimer = Math.max(
        WAVES.EMBER_INTERVAL_MIN,
        WAVES.EMBER_INTERVAL_START - (this.wave - 1) * WAVES.EMBER_INTERVAL_STEP,
      ) * this.rng.range(0.8, 1.2);
    }
    this.moteTimer -= dt;
    if (this.moteTimer <= 0) {
      this.spawnMote();
      this.moteTimer = Math.max(
        WAVES.MOTE_INTERVAL_MIN,
        WAVES.MOTE_INTERVAL_START - (this.wave - 1) * WAVES.MOTE_INTERVAL_STEP,
      ) * this.rng.range(0.85, 1.15);
    }

    // --- embers drift, wobble, get caught or slip away ---
    for (const e of this.embers) {
      e.phase += dt * 2.2;
      e.x += (e.vx + Math.cos(e.phase) * e.wobble) * dt;
      e.y += e.vy * dt;
    }
    const keptEmbers = [];
    for (const e of this.embers) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < EMBER.CATCH_RADIUS + e.r) {
        this.combo += 1;
        this.caught += 1;
        const gained = EMBER.BASE_POINTS * this.multiplier();
        this.score += gained;
        this.burst(e.x, e.y, COLORS.emberGlow, 12, 200);
        this.popup(e.x, e.y - 18, `+${gained}`, COLORS.gold);
        this.events.push({ type: 'catch', combo: this.combo });
        const newWave = 1 + Math.floor(this.caught / WAVES.EMBERS_PER_WAVE);
        if (newWave > this.wave) {
          this.wave = newWave;
          this.waveBanner = 1.8;
          this.events.push({ type: 'wave', wave: this.wave });
        }
        continue;
      }
      const out = e.x < -40 || e.x > VIEW.W + 40 || e.y < -40 || e.y > VIEW.H + 40;
      if (out) {
        if (this.combo >= COMBO.PER_STEP) this.popup(p.x, p.y - 46, 'COMBO LOST', COLORS.hudDim);
        this.combo = 0; // a missed ember breaks the streak — risk lives in the drift
        continue;
      }
      keptEmbers.push(e);
    }
    this.embers = keptEmbers;

    // --- motes drift; a touch costs a life, a close shave pays a bonus ---
    for (const m of this.motes) {
      m.angle += m.spin * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (!m.nearMissed && d < MOTE.NEAR_MISS_RADIUS + m.r && d >= MOTE.HIT_RADIUS) {
        m.nearMissed = true;
        const bonus = MOTE.NEAR_MISS_POINTS * this.wave;
        this.score += bonus;
        this.popup(m.x, m.y - 24, `NEAR MISS +${bonus}`, COLORS.shipBody);
        this.events.push({ type: 'nearmiss' });
      }
      if (this.invuln <= 0 && d < MOTE.HIT_RADIUS) {
        this.loseLife('Caught by a void mote');
        break;
      }
    }
    this.motes = this.motes.filter((m) => m.x > -60 && m.x < VIEW.W + 60 && m.y > -60 && m.y < VIEW.H + 60);
  }

  // ---- deterministic screenshot scenes: same seed, same picture, every load ----
  setupShot(kind, seed) {
    this.rng = makeRng(seed);
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: this.rng.range(0, VIEW.W), y: this.rng.range(0, VIEW.H),
        r: this.rng.range(0.6, 2.2), tw: this.rng.range(0, Math.PI * 2),
        speed: this.rng.range(0.4, 1.6),
      });
    }
    if (kind === 'start') {
      this.state = STATES.TITLE;
      this.score = 0; this.lives = LIVES; this.wave = 1; this.combo = 0;
      this.player.x = 640; this.player.y = 560; this.player.angle = -Math.PI / 2;
      this.embers = [
        { x: 300, y: 300, vx: 0, vy: 40, r: 13, phase: 0.4, wobble: 30 },
        { x: 900, y: 240, vx: 0, vy: 55, r: 13, phase: 1.9, wobble: 26 },
        { x: 1050, y: 420, vx: 0, vy: 45, r: 13, phase: 3.1, wobble: 34 },
        { x: 180, y: 470, vx: 0, vy: 50, r: 13, phase: 2.4, wobble: 28 },
      ];
      this.motes = [
        { x: 1080, y: 180, vx: 0, vy: 30, r: 17, spin: 0.8, angle: 0.5, nearMissed: false },
        { x: 220, y: 180, vx: 0, vy: 26, r: 17, spin: -1.1, angle: 2.2, nearMissed: false },
      ];
    } else if (kind === 'play') {
      this.state = STATES.PLAY;
      this.score = 1250; this.lives = 2; this.wave = 3; this.combo = 12; this.caught = 26;
      this.player.x = 640; this.player.y = 520; this.player.angle = -0.5;
      this.player.vx = 180; this.player.vy = -60;
      this.player.trail = [
        { x: 560, y: 545 }, { x: 580, y: 538 }, { x: 600, y: 530 }, { x: 620, y: 525 },
      ];
      this.embers = [
        { x: 700, y: 430, vx: 0, vy: 60, r: 13, phase: 0.8, wobble: 30 },
        { x: 560, y: 380, vx: 0, vy: 70, r: 13, phase: 2.1, wobble: 26 },
        { x: 830, y: 300, vx: 0, vy: 55, r: 13, phase: 1.2, wobble: 34 },
        { x: 420, y: 250, vx: 0, vy: 65, r: 13, phase: 2.9, wobble: 28 },
        { x: 980, y: 480, vx: 0, vy: 50, r: 13, phase: 0.2, wobble: 30 },
      ];
      this.motes = [
        { x: 760, y: 590, vx: 0, vy: 40, r: 17, spin: 0.9, angle: 0.4, nearMissed: true },
        { x: 500, y: 620, vx: 0, vy: 36, r: 17, spin: -1.2, angle: 1.8, nearMissed: false },
        { x: 900, y: 180, vx: 0, vy: 44, r: 17, spin: 1.4, angle: 2.8, nearMissed: false },
      ];
      this.particles = [
        { x: 690, y: 445, vx: 40, vy: -30, life: 0.5, maxLife: 0.8, r: 3, color: COLORS.emberGlow },
        { x: 705, y: 460, vx: -50, vy: 20, life: 0.4, maxLife: 0.8, r: 4, color: COLORS.emberGlow },
      ];
      this.popups = [
        { x: 700, y: 400, text: '+400', color: COLORS.gold, life: 0.9 },
        { x: 760, y: 560, text: 'NEAR MISS +75', color: COLORS.shipBody, life: 0.8 },
      ];
    } else { // 'end' or 'over': the game-over screen with a final score
      this.state = STATES.OVER;
      this.score = 2840; this.best = 2840; this.lives = 0; this.wave = 5; this.combo = 0;
      this.deathReason = 'Caught by a void mote';
      this.player.x = 640; this.player.y = 520;
      this.embers = [
        { x: 320, y: 260, vx: 0, vy: 50, r: 13, phase: 0.6, wobble: 30 },
        { x: 960, y: 300, vx: 0, vy: 55, r: 13, phase: 2.2, wobble: 28 },
      ];
      this.motes = [
        { x: 880, y: 660, vx: 0, vy: 30, r: 17, spin: 1.0, angle: 0.7, nearMissed: false },
      ];
      this.particles = [
        { x: 640, y: 520, vx: 60, vy: -40, life: 0.5, maxLife: 0.8, r: 4, color: COLORS.moteCore },
        { x: 640, y: 520, vx: -70, vy: 30, life: 0.4, maxLife: 0.8, r: 3, color: COLORS.moteCore },
      ];
    }
  }
}
