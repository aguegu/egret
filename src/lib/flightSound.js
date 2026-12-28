// What a flight sounds like: the engine and the wind, made live by Web Audio
// (the engine's note rises in a climb and falls in a dive, a propeller's beat
// on it; the wind is noise, louder and brighter in a bank), and the music, soft,
// softer still when not flying. After the owner's own for Schematik Skyflight.
const ENGINE_HZ = 72, CLIMB_HZ = 26, BANK_HZ = 8; // its note, level; more at full climb; in a bank
const PROP_HZ = 17; // the propeller's beat
const ENGINE = 0.05, WIND = 0.015, WIND_BANK = 0.06; // how loud
const WIND_HZ = 380, WIND_BANK_HZ = 1400;
const MUSIC_FLYING = 0.22, MUSIC_IDLE = 0.1, DIP = 0.6, DIP_S = 0.35; // under a chime
const FOLLOW_S = 0.08, FADE_S = 0.25;
const FULL_CLIMB = 18, FULL_BANK = 0.7; // m/s, rad: lib/flight.js's
const NOISE_S = 2;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// the numbers, from the flight; plain, so they can be tested
export function voices({ climb, roll }) {
  const up = clamp(climb / FULL_CLIMB, -1, 1), bank = clamp(Math.abs(roll) / FULL_BANK, 0, 1);
  return { engineHz: ENGINE_HZ + up * CLIMB_HZ + bank * BANK_HZ, windHz: WIND_HZ + bank * WIND_BANK_HZ, wind: WIND + bank * WIND_BANK };
}

export function createFlightSound(context, tune) {
  const gain = (value, to) => {
    const g = context.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const note = (type, hz, to) => {
    const o = context.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.connect(to);
    o.start();
    return o;
  };
  const engine = gain(0, context.destination), beat = gain(0.7, engine);
  const soft = context.createBiquadFilter();
  soft.type = 'lowpass';
  soft.frequency.value = 900;
  soft.connect(beat);
  const low = note('sawtooth', ENGINE_HZ, soft), high = note('triangle', ENGINE_HZ * 2, soft);
  note('sine', PROP_HZ, gain(0.3, beat.gain));

  const wind = gain(0, context.destination), band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 0.8;
  band.connect(wind);
  const noise = context.createBuffer(1, context.sampleRate * NOISE_S, context.sampleRate), data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const air = context.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  air.connect(band);
  air.start();

  // streamed, not unpacked whole: a phone's memory
  const music = gain(0, context.destination);
  context.createMediaElementSource(tune).connect(music);
  let loud = 0, stopping = 0;

  return {
    // each frame; flying: the plane moves; sound, music: switched on
    update(flight, { flying, sound, music: wanted }) {
      const t = context.currentTime, v = voices(flight), on = flying && sound, quick = on ? FOLLOW_S : FADE_S;
      low.frequency.setTargetAtTime(v.engineHz, t, FOLLOW_S);
      high.frequency.setTargetAtTime(v.engineHz * 2, t, FOLLOW_S);
      band.frequency.setTargetAtTime(v.windHz, t, FOLLOW_S);
      engine.gain.setTargetAtTime(on ? ENGINE : 0, t, quick);
      wind.gain.setTargetAtTime(on ? v.wind : 0, t, quick);
      const now = !wanted ? 0 : flying ? MUSIC_FLYING : MUSIC_IDLE;
      if (now === loud) return;
      loud = now;
      music.gain.cancelScheduledValues(t);
      music.gain.setTargetAtTime(now, t, FADE_S * 2);
    },
    // from a click, the first time: browsers ask for one
    playMusic(on) {
      clearTimeout(stopping);
      if (on) tune.play().catch(() => {}); // not to be had: the flight goes on without
      else stopping = setTimeout(() => tune.pause(), FADE_S * 4000);
    },
    dip() {
      const t = context.currentTime;
      music.gain.setTargetAtTime(loud * DIP, t, 0.03);
      music.gain.setTargetAtTime(loud, t + DIP_S, 0.15);
    },
  };
}
