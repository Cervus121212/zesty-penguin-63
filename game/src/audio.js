// All sound is synthesised with WebAudio — no audio files, no network.
// The context is created lazily on the first user gesture; in screenshot
// mode (no gesture yet) every call is a silent no-op.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** Resume after a gesture; safe to call any time. */
  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, sweepTo) {
    if (!ensure() || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
  }

  /** A kick: low thump, louder with more power (0..1). */
  function kick(power) {
    tone(150 + power * 60, 0.09, 'sine', 0.25 + power * 0.45, 55);
    noise(0.06, 0.12 + power * 0.2, 900);
  }

  /** A soft pass tap. */
  function pass() {
    tone(220, 0.06, 'sine', 0.18, 110);
  }

  /** Referee whistle: one blast, or two for full time. */
  function whistle(double) {
    tone(2350, 0.28, 'square', 0.12);
    tone(2480, 0.28, 'square', 0.07);
    if (double) {
      setTimeout(() => {
        tone(2350, 0.5, 'square', 0.12);
        tone(2480, 0.5, 'square', 0.07);
      }, 380);
    }
  }

  /** Crowd roar that swells then fades over ~2.5 s. */
  function cheer() {
    noise(2.4, 0.5, 700, 1400);
    noise(1.8, 0.3, 1100, 500);
  }

  /** Short crowd "oooh" when a shot flies just wide. */
  function groan() {
    noise(0.9, 0.22, 500, 260);
  }

  /** UI click. */
  function click() {
    tone(660, 0.05, 'triangle', 0.15);
  }

  /** Low ambient crowd bed during play; call once, it loops quietly. */
  function startCrowdBed() {
    if (!ensure() || crowdNodes) return;
    try {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.045;
      src.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(master);
      src.start();
      crowdNodes = src;
    } catch {
      crowdNodes = null;
    }
  }

  /** Raise the crowd bed briefly after a big moment (0..1). */
  function crowdSwell(amount) {
    if (!crowdGain || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(t);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
    crowdGain.gain.linearRampToValueAtTime(0.045 + amount * 0.12, t + 0.3);
    crowdGain.gain.linearRampToValueAtTime(0.045, t + 2.5);
  }

  return { unlock, kick, pass, whistle, cheer, groan, click, startCrowdBed, crowdSwell };
}
