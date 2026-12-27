// RUNAVAR — áudio original, sintetizado na hora (Web Audio). Nenhum arquivo de som externo.
// SFX.play(nome) toca um efeito; SFX.music(regiao) troca a trilha ambiente.
// Cada região tem uma escala, um timbre e um andamento próprios: vila (calorosa), campo (aberta),
// caverna/masmorra (grave e lenta), deserto, gelo, selva e cinza.
(function () {
const RV = (globalThis.RV = globalThis.RV || {});
let ctx = null, master = null, sfxBus = null, musBus = null, noiseBuf = null;
const opts = { sfx: 0.6, music: 0.35 };
try { Object.assign(opts, JSON.parse(localStorage.getItem('rv_audio') || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem('rv_audio', JSON.stringify(opts)); } catch (e) {} };

function init() {
  if (ctx) return ctx; const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = opts.sfx; sfxBus.connect(master);
  musBus = ctx.createGain(); musBus.gain.value = opts.music * 0.5; musBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}
// navegadores só liberam áudio depois de um gesto do jogador
['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, () => { if (init() && ctx.state === 'suspended') ctx.resume(); if (pending) { const r = pending; pending = null; SFX.music(r); } }, { passive: true }));

const tone = (f, t0, dur, type, vol, bus, slide) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.02, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g); g.connect(bus || sfxBus); o.start(t0); o.stop(t0 + dur + 0.02); };
const noise = (t0, dur, freq, q, vol, type) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02); };

const LIB = {
  swing: (t) => noise(t, 0.12, 2400, 1.2, 0.35, 'bandpass'),
  bow: (t) => { tone(220, t, 0.08, 'triangle', 0.25, null, 2.2); noise(t + 0.03, 0.1, 3800, 2, 0.15); },
  wand: (t) => { tone(880, t, 0.18, 'sine', 0.12, null, 1.6); tone(1320, t + 0.03, 0.16, 'sine', 0.06, null, 1.4); },
  hit: (t) => { noise(t, 0.08, 900, 0.8, 0.5, 'lowpass'); tone(140, t, 0.08, 'square', 0.08, null, 0.6); },
  hurt: (t) => { tone(200, t, 0.16, 'sawtooth', 0.12, null, 0.5); noise(t, 0.1, 600, 1, 0.25, 'lowpass'); },
  spell: (t) => { [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.04, 0.25, 'triangle', 0.08, null, 1.02)); noise(t, 0.3, 5000, 3, 0.05); },
  fire: (t) => { noise(t, 0.35, 700, 0.6, 0.4, 'lowpass'); tone(110, t, 0.3, 'sawtooth', 0.05, null, 0.7); },
  ice: (t) => { [1568, 2093, 1760].forEach((f, i) => tone(f, t + i * 0.03, 0.2, 'sine', 0.06)); },
  heal: (t) => { [392, 494, 587, 784].forEach((f, i) => tone(f, t + i * 0.07, 0.35, 'sine', 0.08)); },
  warn: (t) => { tone(740, t, 0.09, 'square', 0.06); tone(740, t + 0.14, 0.09, 'square', 0.06); },
  loot: (t) => { tone(988, t, 0.07, 'triangle', 0.1); tone(1319, t + 0.06, 0.12, 'triangle', 0.1); },
  coin: (t) => { tone(1568, t, 0.05, 'square', 0.05); tone(2093, t + 0.05, 0.12, 'square', 0.05); },
  level: (t) => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 'triangle', 0.1)); },
  death: (t) => { [392, 330, 262, 196].forEach((f, i) => tone(f, t + i * 0.18, 0.5, 'sawtooth', 0.06, null, 0.98)); },
  stairs: (t) => { [0, 0.12, 0.24].forEach((d, i) => noise(t + d, 0.07, 500 - i * 80, 1.5, 0.3)); },
  click: (t) => tone(1200, t, 0.03, 'square', 0.03),
  quest: (t) => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.08, 0.3, 'triangle', 0.08)); },
};
let lastAt = {};
const SFX = {
  opts,
  play(name, vol) { if (!opts.sfx || !LIB[name]) return; if (!init() || ctx.state !== 'running') return; const now = ctx.currentTime; if (lastAt[name] && now - lastAt[name] < 0.05) return; lastAt[name] = now; LIB[name](now + 0.005); },
  set(k, v) { opts[k] = v; save(); if (!ctx) return; if (k === 'sfx') sfxBus.gain.value = v; if (k === 'music') { musBus.gain.value = v * 0.5; if (!v) stopMusic(); else if (curRegion) { const r = curRegion; curRegion = null; SFX.music(r); } } },
  music(region) { if (region === curRegion) return; if (!ctx || ctx.state !== 'running') { pending = region; return; } curRegion = region; stopMusic(); if (opts.music && THEMES[region]) startMusic(THEMES[region]); },
};
let pending = null, curRegion = null, musTimer = null, musNodes = [];

// trilhas ambiente: pedal grave + tema composto da região (shared em MELODIAS)
const THEMES = {
  town:    { root: 196, scale: [0, 2, 4, 7, 9, 12, 14], bpm: 84, wave: 'triangle', pad: 'sine', density: 0.55 },
  outdoor: { root: 220, scale: [0, 2, 5, 7, 9, 12], bpm: 76, wave: 'sine', pad: 'triangle', density: 0.4 },
  cave:    { root: 98, scale: [0, 1, 5, 7, 8, 12], bpm: 52, wave: 'sine', pad: 'sawtooth', density: 0.25 },
  dungeon: { root: 110, scale: [0, 3, 5, 6, 7, 10, 12], bpm: 58, wave: 'triangle', pad: 'sawtooth', density: 0.3 },
  desert:  { root: 207, scale: [0, 1, 4, 5, 7, 8, 11, 12], bpm: 70, wave: 'triangle', pad: 'sine', density: 0.45 },
  ice:     { root: 262, scale: [0, 2, 3, 7, 10, 12, 14], bpm: 60, wave: 'sine', pad: 'sine', density: 0.3 },
  jungle:  { root: 185, scale: [0, 3, 5, 7, 10, 12], bpm: 92, wave: 'square', pad: 'triangle', density: 0.5 },
  ash:     { root: 87, scale: [0, 1, 3, 6, 7, 10, 12], bpm: 56, wave: 'sawtooth', pad: 'sawtooth', density: 0.28 },
};
// temas compostos (graus da escala da região; null = pausa; o número é a duração em tempos). Tocam em laço,
// com variação leve de oitava na segunda volta para não cansar.
const MELODIAS = {
  town:    { mel: [[0, 1], [2, 1], [4, 2], [5, 1], [4, 1], [2, 2], [0, 1], [2, 1], [4, 1], [6, 1], [5, 4], [4, 1], [2, 1], [0, 2], [1, 1], [2, 1], [0, 4]], bass: [0, 3, 4, 0] },
  outdoor: { mel: [[0, 2], [4, 1], [5, 1], [4, 2], [2, 2], [3, 1], [4, 1], [2, 2], [0, 2], [null, 1], [5, 1], [4, 1], [3, 1], [2, 4]], bass: [0, 2, 3, 0] },
  cave:    { mel: [[0, 3], [null, 1], [1, 2], [0, 2], [null, 2], [3, 3], [2, 1], [0, 4], [null, 4]], bass: [0, 0, 3, 0] },
  dungeon: { mel: [[0, 2], [2, 1], [3, 1], [2, 2], [1, 2], [0, 2], [null, 1], [4, 1], [3, 2], [2, 2], [0, 4]], bass: [0, 3, 1, 0] },
  desert:  { mel: [[0, 1], [1, 1], [3, 2], [4, 1], [3, 1], [1, 2], [0, 1], [1, 1], [3, 1], [5, 1], [4, 4]], bass: [0, 0, 3, 4] },
  ice:     { mel: [[4, 2], [3, 1], [2, 1], [3, 2], [null, 2], [2, 2], [1, 1], [0, 1], [1, 4], [null, 2]], bass: [0, 3, 2, 0] },
  jungle:  { mel: [[0, 1], [0, 1], [2, 1], [3, 1], [2, 1], [0, 1], [4, 2], [3, 1], [2, 1], [0, 2], [null, 2]], bass: [0, 2, 0, 3] },
  ash:     { mel: [[0, 3], [1, 1], [0, 2], [null, 2], [4, 2], [3, 2], [1, 4], [null, 4]], bass: [0, 1, 0, 3] },
};
function stopMusic() { clearInterval(musTimer); musTimer = null; musNodes.forEach((n) => { try { n.stop(); } catch (e) {} }); musNodes = []; }
function startMusic(th) {
  const pad = ctx.createOscillator(), pg = ctx.createGain(), lp = ctx.createBiquadFilter(); pad.type = th.pad; pad.frequency.value = th.root / 2; lp.type = 'lowpass'; lp.frequency.value = 420; pg.gain.value = 0.05;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.025; lfo.connect(lg); lg.connect(pg.gain);
  pad.connect(lp); lp.connect(pg); pg.connect(musBus); pad.start(); lfo.start(); musNodes.push(pad, lfo);
  const comp = MELODIAS[curRegion]; let step = 0, deg = 0, ni = 0, wait = 0, loop = 0; const beat = 60 / th.bpm;
  musTimer = setInterval(() => { if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime + 0.05; step++;
    if (step % 8 === 1) { const b = comp ? comp.bass[(step >> 3) % comp.bass.length] : [0, 3, 4, 0][(step >> 3) % 4]; tone(th.root / 2 * Math.pow(2, th.scale[b % th.scale.length] / 12), t, beat * 7, th.pad, 0.035, musBus); }
    if (comp) { if (wait > 0) { wait--; return; } const [d, len] = comp.mel[ni]; ni = (ni + 1) % comp.mel.length; if (ni === 0) loop++; wait = len - 1;
      if (d != null) { const oct = loop % 2 && d < 3 ? 2 : 1; tone(th.root * oct * Math.pow(2, th.scale[d % th.scale.length] / 12), t, beat * len * 0.92, th.wave, 0.05, musBus); } return; }
    if (Math.random() < th.density) { deg = Math.max(0, Math.min(th.scale.length - 1, deg + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)])); const f = th.root * Math.pow(2, th.scale[deg] / 12); tone(f, t, beat * (Math.random() < 0.3 ? 2 : 1) * 0.95, th.wave, 0.045, musBus); }
  }, beat * 1000);
}
// região de cada mapa a partir do tipo e do chão
RV.musicOf = (def) => { if (!def) return 'outdoor'; if (def.kind === 'town') return 'town'; if (def.kind === 'cave') return def.base === 'ash' ? 'ash' : 'cave'; if (def.kind === 'dungeon' || def.kind === 'throne' || def.evento) return 'dungeon';
  return { sand: 'desert', snow: 'ice', ice: 'ice', jungle: 'jungle', ash: 'ash', void: 'ash' }[def.base] || 'outdoor'; };
globalThis.SFX = SFX;
})();
