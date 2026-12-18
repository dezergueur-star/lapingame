import Phaser from 'phaser';

// Sons 8 bits synthétisés (aucun fichier audio) et petite musique originale en boucle.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
try { muted = localStorage.getItem('lapingame-muet') === '1'; } catch { /* stockage indisponible */ }
let musicTimer: number | null = null;

export function initAudio(game: Phaser.Game) {
  const sm = game.sound as Phaser.Sound.WebAudioSoundManager;
  if (!('context' in sm)) return;
  ctx = sm.context;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  // Sur téléphone, le son ne démarre qu'après un premier toucher
  const unlock = () => { ctx?.resume(); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  window.addEventListener('touchend', unlock);
}

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('lapingame-muet', muted ? '1' : '0'); } catch { /* rien */ }
  if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.02);
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.15, slideTo?: number, when = 0) {
  if (!ctx || !master || ctx.state !== 'running') return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.2) {
  if (!ctx || !master || ctx.state !== 'running') return;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf; g.gain.value = vol;
  s.connect(g).connect(master);
  s.start();
}

export const sfx = {
  jump: () => tone(260, 0.18, 'square', 0.12, 620),
  stomp: () => { tone(180, 0.12, 'square', 0.15, 60); noise(0.08, 0.12); },
  hurt: () => { tone(400, 0.35, 'sawtooth', 0.12, 80); noise(0.15, 0.1); },
  splash: () => { noise(0.35, 0.25); tone(300, 0.25, 'triangle', 0.1, 90); },
  spell: () => tone(900, 0.15, 'triangle', 0.12, 1600),
  grab: () => tone(220, 0.08, 'square', 0.12, 330),
  throw: () => tone(500, 0.15, 'square', 0.1, 150),
  select: () => tone(660, 0.06, 'square', 0.1),
  confirm: () => { tone(523, 0.08, 'square', 0.1); tone(784, 0.12, 'square', 0.1, undefined, 0.08); },
  checkpoint: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.1, undefined, i * 0.07)),
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'square', 0.12, undefined, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, undefined, i * 0.2))
};

// Musique originale du marais : mélodie en la mineur, basse au triangle
const N: Record<string, number> = { A2: 110, C3: 131, D3: 147, E3: 165, F3: 175, G3: 196, A3: 220, C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659 };
const MELODY = ['A4', 'C5', 'E5', 'D5', 'C5', 'A4', '-', 'G4', 'A4', 'C5', 'D5', 'C5', 'A4', 'G4', 'E4', '-',
  'F4', 'A4', 'C5', 'A4', 'G4', 'E4', '-', 'D4', 'E4', 'G4', 'A4', 'B4', 'C5', 'B4', 'A4', '-'];
const BASS = ['A2', 'A2', 'E3', 'E3', 'F3', 'F3', 'G3', 'E3'];

export function startMusic() {
  stopMusic();
  let step = 0;
  const beat = 0.19;
  musicTimer = window.setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    const m = MELODY[step % MELODY.length];
    if (m !== '-') tone(N[m], beat * 0.9, 'square', 0.05);
    if (step % 4 === 0) tone(N[BASS[(step / 4) % BASS.length]], beat * 3.6, 'triangle', 0.12);
    step++;
  }, 190);
}

export function stopMusic() {
  if (musicTimer !== null) { clearInterval(musicTimer); musicTimer = null; }
}
