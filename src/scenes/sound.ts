import type { Scene, Sound } from 'phaser';
import { isMuted, loadVolume, MAX_VOLUME, saveMuted, saveVolume, type Volume } from '../save';
import type { Happening } from '../sim/level';

/** Starts after this many seconds, pitch in Hz, length in seconds, loudness, kind of sound, and the pitch it slides to. */
type Note = [at: number, pitch: number, length: number, volume: number, kind?: OscillatorType | 'noise', slideTo?: number];

/** Every sound is made from these notes as it plays, so there are no sound files to load. */
const SOUNDS = {
  // A bell: one clear tone with quieter, shorter ones above it.
  ready: [[0, 1568, 1.3, 0.2], [0, 3136, 0.7, 0.06], [0, 4327, 0.3, 0.04]],
  arrive: [[0, 1319, 0.5, 0.08], [0.11, 1047, 0.6, 0.08]],
  seat: [[0, 190, 0.14, 0.24, 'sine', 90], [0, 500, 0.09, 0.1, 'noise']],
  order: [[0, 2600, 0.05, 0.14, 'noise'], [0.07, 3000, 0.05, 0.14, 'noise'], [0.14, 880, 0.14, 0.11, 'triangle']],
  bake: [[0, 150, 0.2, 0.34, 'sine', 65], [0, 900, 0.07, 0.18, 'noise'], [0.1, 110, 0.14, 0.24, 'sine', 60]],
  pickUp: [[0, 440, 0.26, 0.17, 'triangle', 740]],
  frost: [[0, 700, 0.26, 0.24, 'noise', 2200], [0.04, 300, 0.2, 0.1, 'sine', 520]],
  serve: [[0, 2093, 0.22, 0.12], [0.05, 2794, 0.3, 0.1], [0, 180, 0.1, 0.2, 'sine', 100]],
  collect: [[0, 3500, 0.05, 0.16, 'noise'], [0.06, 1568, 0.5, 0.13], [0.13, 2093, 0.7, 0.15]],
  chain: [[0.12, 659, 0.2, 0.15, 'triangle'], [0.2, 988, 0.3, 0.13, 'triangle']],
  leave: [[0, 392, 0.2, 0.17, 'triangle'], [0.17, 330, 0.2, 0.17, 'triangle'], [0.34, 247, 0.45, 0.17, 'triangle', 220]],
  refuse: [[0, 208, 0.1, 0.15, 'triangle'], [0.12, 175, 0.16, 0.15, 'triangle']],
  bin: [[0, 420, 0.16, 0.26, 'noise', 200], [0.1, 240, 0.25, 0.14, 'triangle', 200]],
  cupcake: [[0, 1047, 0.14, 0.11], [0.07, 1319, 0.14, 0.11], [0.14, 1760, 0.35, 0.12]],
  case: [[0, 2349, 0.16, 0.1], [0, 3800, 0.03, 0.1, 'noise']],
  tap: [[0, 520, 0.07, 0.15, 'triangle', 380]],
  // These start late, so the last payment is heard first.
  win: [[0.4, 523, 0.2, 0.17, 'triangle'], [0.55, 659, 0.2, 0.17, 'triangle'], [0.7, 784, 0.2, 0.17, 'triangle'], [0.85, 1047, 0.8, 0.2, 'triangle'], [0.85, 659, 0.8, 0.1, 'triangle']],
  lose: [[0.4, 392, 0.28, 0.17, 'triangle'], [0.65, 349, 0.28, 0.17, 'triangle'], [0.9, 294, 0.7, 0.17, 'triangle']],
} satisfies Record<Happening | 'tap' | 'win' | 'lose', Note[]>;

/** A longer chain sounds higher, along a scale where every note fits. */
const CHAIN_SEMITONES = [0, 2, 4, 7, 9, 12];
const RAIN_VOLUME = 0.035;

let noise: AudioBuffer | undefined;
let rain: GainNode | undefined;

/** Very old browsers have no Web Audio. The game is then silent. */
const webAudio = ({ sound }: Scene) => ('context' in sound ? (sound as Sound.WebAudioSoundManager) : undefined);

function makeNoise(context: BaseAudioContext) {
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  return source;
}

export function play(scene: Scene, name: keyof typeof SOUNDS, chain = 2) {
  const audio = webAudio(scene);
  // Before the first tap browsers hold sound back, and would then play everything at once.
  if (audio?.context.state !== 'running') return;
  const higher = 2 ** (CHAIN_SEMITONES[Math.min(chain - 2, CHAIN_SEMITONES.length - 1)] / 12);
  const share = loadVolume('sounds') / MAX_VOLUME;
  if (!share) return;
  const { context, destination } = audio;
  const notes: Note[] = SOUNDS[name];
  for (const [at, pitch, length, volume, kind = 'sine', slideTo = pitch] of notes) {
    const start = context.currentTime + at;
    const end = start + length;
    const loudness = context.createGain();
    loudness.gain.setValueAtTime(0, start);
    loudness.gain.linearRampToValueAtTime(volume * share, start + 0.005);
    loudness.gain.exponentialRampToValueAtTime(0.0001, end);
    loudness.connect(destination);
    let source: AudioScheduledSourceNode;
    let frequency: AudioParam;
    if (kind === 'noise') {
      source = makeNoise(context);
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      frequency = filter.frequency;
      source.connect(filter).connect(loudness);
    } else {
      const tone = context.createOscillator();
      tone.type = kind;
      frequency = tone.frequency;
      source = tone;
      source.connect(loudness);
    }
    frequency.setValueAtTime(pitch * higher, start);
    frequency.exponentialRampToValueAtTime(slideTo * higher, end);
    source.start(start);
    source.stop(end);
  }
}

const rainGain = () => (RAIN_VOLUME * loadVolume('rain')) / MAX_VOLUME;

/** Soft rain under everything, from the first screen on. */
function startRain(scene: Scene) {
  const audio = webAudio(scene);
  if (!audio || rain) return;
  const { context, destination } = audio;
  const source = makeNoise(context);
  const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1100 });
  rain = new GainNode(context, { gain: rainGain() });
  source.connect(filter).connect(rain).connect(destination);
  source.start();
}

/** Turning a volume up or down also ends a mute, or the change could not be heard. */
export function setVolume(scene: Scene, volume: Volume, steps: number) {
  saveVolume(volume, steps);
  setMuted(scene, false);
  if (rain) rain.gain.value = rainGain();
}

function setMuted(scene: Scene, muted: boolean) {
  saveMuted(muted);
  scene.sound.mute = muted;
}

/** Turns all sound on or off, and remembers the choice. */
export function addSoundButton(scene: Scene, x: number, y: number) {
  const frame = () => (isMuted() ? 'sound-off' : 'sound-on');
  scene.sound.mute = isMuted();
  startRain(scene);
  const icon = scene.add.image(x, y, 'art', frame()).setInteractive({ useHandCursor: true });
  icon.on('pointerdown', () => {
    setMuted(scene, !isMuted());
    icon.setFrame(frame());
  });
  return icon;
}
