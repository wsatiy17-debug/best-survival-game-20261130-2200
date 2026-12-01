// Every sound in Embervale is synthesised live with WebAudio — no audio
// files, no network. Short oscillators and filtered noise make the chop,
// the pickup, the growl, the bite and the fire's crackle.

/** A no-op sound board: used when audio is unavailable or muted. */
export function silentBoard() {
  const noop = () => {};
  return { swing: noop, chop: noop, pickup: noop, hit: noop, hurt: noop, eat: noop, build: noop, deny: noop, fell: noop, howl: noop, toggleMute: noop, muted: true };
}

/** The real sound board. Call resume() from a user gesture first. */
export function makeBoard() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.4;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol = 0.4, filterFreq = 1200, delay = 0) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  function startCrackle() {
    if (crackleTimer !== null || !ensure()) return;
    crackleTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      if (Math.random() < 0.6) noise(0.05 + Math.random() * 0.06, 0.05 + Math.random() * 0.08, 900 + Math.random() * 1600);
    }, 140);
  }

  return {
    resume() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      startCrackle();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.4;
      return muted;
    },
    swing() { tone(320, 0.09, 'triangle', 0.18, 140); },
    chop(kind) {
      if (kind === 'rock') { noise(0.08, 0.5, 700); tone(140, 0.08, 'square', 0.2, 70); }
      else if (kind === 'bush') { noise(0.12, 0.3, 2400); tone(520, 0.1, 'sine', 0.14, 700); }
      else { noise(0.07, 0.42, 1100); tone(190, 0.09, 'triangle', 0.28, 90); }
    },
    pickup() { tone(660, 0.09, 'sine', 0.3, 880); tone(990, 0.12, 'sine', 0.22, 1320, 0.07); },
    hit() { noise(0.1, 0.5, 500); tone(220, 0.12, 'sawtooth', 0.22, 90); },
    hurt() { tone(160, 0.25, 'sawtooth', 0.4, 60); noise(0.15, 0.3, 400); },
    eat() { tone(420, 0.07, 'sine', 0.3, 300); tone(500, 0.07, 'sine', 0.26, 340, 0.09); },
    build() { tone(392, 0.1, 'triangle', 0.3); tone(523, 0.12, 'triangle', 0.3, null, 0.09); tone(659, 0.16, 'triangle', 0.28, null, 0.18); },
    deny() { tone(180, 0.16, 'square', 0.16, 120); },
    fell() { tone(300, 0.3, 'sawtooth', 0.3, 50); noise(0.25, 0.3, 300); },
    howl() { tone(320, 0.9, 'sawtooth', 0.1, 520); tone(340, 0.9, 'sawtooth', 0.07, 540, 0.05); },
  };
}
