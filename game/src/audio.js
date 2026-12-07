// Lumen Drift — sound: everything synthesised, nothing loaded.
// One file, one job: a tiny WebAudio kit — thrust hum, scan ping, discovery
// chime and alarm — built from oscillators, so the game needs no audio files.

/** Lazily built on the first user gesture; silent until then, and in shots. */
export function createAudio() {
  let context = null;
  let thrustGain = null;
  let thrustOsc = null;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      thrustGain = context.createGain();
      thrustGain.gain.value = 0;
      thrustOsc = context.createOscillator();
      thrustOsc.type = 'sawtooth';
      thrustOsc.frequency.value = 52;
      const oscGain = context.createGain();
      oscGain.gain.value = 0.5;
      thrustOsc.connect(oscGain).connect(thrustGain);
      noise.connect(filter).connect(thrustGain);
      thrustGain.connect(context.destination);
      noise.start();
      thrustOsc.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function blip(frequency, duration, type, volume, when = 0) {
    if (!context) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    setThrust(on) {
      if (!context || !thrustGain) return;
      thrustGain.gain.setTargetAtTime(on ? 0.06 : 0, context.currentTime, 0.08);
    },
    scanPing() {
      blip(880, 0.25, 'sine', 0.08);
      blip(1320, 0.3, 'sine', 0.05, 0.07);
    },
    discovered() {
      blip(523, 0.35, 'triangle', 0.12);
      blip(659, 0.35, 'triangle', 0.12, 0.09);
      blip(784, 0.5, 'triangle', 0.14, 0.18);
      blip(1046, 0.6, 'sine', 0.1, 0.27);
    },
    hit() {
      blip(140, 0.3, 'square', 0.12);
      blip(90, 0.4, 'sawtooth', 0.1, 0.05);
    },
    alarm() {
      blip(220, 0.22, 'square', 0.07);
      blip(220, 0.22, 'square', 0.07, 0.28);
    },
  };
}
