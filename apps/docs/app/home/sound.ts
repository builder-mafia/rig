import { arrivals, type Beat } from './story';

// Gentle pitch bends and a short, rounded attack keep even the rush of
// notifications soft. All sources are local and stop at the end of their cue.
export function playCue(context: BaseAudioContext, beat: Beat, index: number) {
  const start = context.currentTime;
  function drop(
    delay: number,
    pitch: number,
    volume = 0.055,
    duration = 0.38,
    glide = 1.25,
  ) {
    const at = start + delay;
    const source = context.createOscillator();
    const gain = context.createGain();
    source.frequency.setValueAtTime(pitch * 0.78, at);
    source.frequency.exponentialRampToValueAtTime(pitch * glide, at + 0.065);
    source.frequency.exponentialRampToValueAtTime(
      pitch * glide * 0.94,
      at + duration,
    );
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.021);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(gain).connect(context.destination);
    source.start(at);
    source.stop(at + duration);
  }
  function air(length: number, from: number, to: number, volume: number) {
    const samples = context.createBuffer(
      1,
      Math.ceil(context.sampleRate * length),
      context.sampleRate,
    );
    const data = samples.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = samples;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = -5;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start);
  }
  function bubbles(pitches: number[], pace: number, volume = 0.034) {
    pitches.forEach((pitch, i) =>
      drop(i * pace, pitch, volume, 0.3, i % 2 === 0 ? 1.25 : 0.86),
    );
  }
  switch (beat) {
    case 'notify': {
      const pitch = [349, 392, 330][index];
      drop(0, pitch, 0.063, 0.52);
      drop(0.15, pitch * 1.32, 0.038, 0.55);
      break;
    }
    case 'check':
      drop(0.04, 196, 0.022);
      break;
    case 'reject':
      bubbles([262, 247, 294, 196], 0.13);
      break;
    case 'dismiss':
      air(0.4, 1050, 220, 0.078);
      drop(0, 190, 0.032, 0.32, 0.55);
      break;
    case 'overload':
      arrivals.forEach((delay, i) =>
        drop(delay, [294, 349, 440, 392, 523][i], 0.044, 0.48),
      );
      break;
    case 'rage':
      bubbles([262, 294, 330, 349, 294, 330, 392, 349, 392, 440], 0.106, 0.039);
      break;
    case 'why':
      bubbles([330, 294, 247, 262, 294, 392], 0.15);
      drop(1.4, 139, 0.05, 1.1, 1.5);
      break;
    case 'burst':
      air(1.27, 1400, 85, 0.28);
      drop(0, 188, 0.14, 1.18, 0.43);
      drop(0.06, 105, 0.09, 1.1, 0.45);
      bubbles([175, 147, 130], 0.175, 0.04);
      break;
    case 'scorched':
      drop(0.19, 247, 0.028, 0.67, 0.8);
      drop(0.49, 164, 0.023, 0.61, 0.7);
      break;
  }
}
