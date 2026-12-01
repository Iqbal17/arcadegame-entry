// All sound is synthesized with WebAudio oscillators — no audio files, no
// network. The context is created lazily on the first user gesture so audio
// init can never block play, and every call is a no-op while muted or before
// the context exists.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Call from any real user gesture (click / keydown). Safe to call often.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freqStart, freqEnd, seconds, type, volume) {
    if (this.muted || !this.ctx) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch {
      // Sound is garnish: never let a bleep break the game.
    }
  }

  // Catch pitch climbs with the combo so a hot streak sounds hot.
  catch(combo) {
    const base = 520 + Math.min(combo, 16) * 28;
    this.tone(base, base * 1.6, 0.12, 'sine', 0.16);
  }

  nearMiss() {
    this.tone(880, 1320, 0.07, 'triangle', 0.1);
  }

  hit() {
    this.tone(220, 55, 0.35, 'sawtooth', 0.22);
    this.tone(110, 40, 0.4, 'square', 0.1);
  }

  waveUp() {
    this.tone(440, 440, 0.09, 'sine', 0.14);
    setTimeout(() => this.tone(660, 660, 0.09, 'sine', 0.14), 90);
    setTimeout(() => this.tone(880, 880, 0.14, 'sine', 0.14), 180);
  }

  gameOver() {
    this.tone(392, 392, 0.18, 'triangle', 0.16);
    setTimeout(() => this.tone(311, 311, 0.18, 'triangle', 0.16), 170);
    setTimeout(() => this.tone(233, 180, 0.4, 'triangle', 0.16), 340);
  }

  click() {
    this.tone(700, 700, 0.05, 'sine', 0.08);
  }
}
