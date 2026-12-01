// Keyboard + mouse input, translated into game coordinates. The canvas is a
// fixed 1280x800 logical surface letterboxed by CSS, so pointer positions are
// mapped back through the canvas bounding rect.
import { VIEW } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = { x: VIEW.W / 2, y: VIEW.H / 2, down: false, movedAt: -10 };
    this._clicks = [];
    this._pressed = new Set(); // keys pressed since last poll (edge-triggered)
    this._now = 0;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this._pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (e) => {
      const p = this._toGame(e);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.movedAt = this._now;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const p = this._toGame(e);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.down = true;
      this.pointer.movedAt = this._now;
      this._clicks.push({ x: p.x, y: p.y });
    });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
  }

  _toGame(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * VIEW.W,
      y: ((e.clientY - r.top) / r.height) * VIEW.H,
    };
  }

  // Advance the input clock (called once per frame with the frame time).
  tick(now) { this._now = now; }

  held(code) { return this.keys.has(code); }

  // True only on the frame the key went down.
  pressed(code) { return this._pressed.has(code); }

  // Drain click events queued since the last frame.
  takeClicks() {
    const out = this._clicks;
    this._clicks = [];
    return out;
  }

  endFrame() { this._pressed.clear(); }

  // Steering: arrows/WASD as a unit vector, plus the pointer target when the
  // mouse moved recently (mouse wins when it is fresh, keys win otherwise).
  steerVector() {
    let x = 0;
    let y = 0;
    if (this.held('ArrowLeft') || this.held('KeyA')) x -= 1;
    if (this.held('ArrowRight') || this.held('KeyD')) x += 1;
    if (this.held('ArrowUp') || this.held('KeyW')) y -= 1;
    if (this.held('ArrowDown') || this.held('KeyS')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len, fromMouse: false };
    }
    return { x: 0, y: 0, fromMouse: false };
  }

  mouseFresh(seconds = 2.5) {
    return this._now - this.pointer.movedAt < seconds;
  }
}
