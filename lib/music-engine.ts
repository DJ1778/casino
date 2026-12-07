// BGM の音源と楽譜（ブラウザの Web Audio だけで鳴らすオリジナル曲）。
// ピコピコした矩形波は使わず、パッド・エレピ・マリンバ風の音・ベース・ドラムにリバーブとディレイをかける。

const R = -1;
export type TrackName = "base" | "free" | "sushi" | "sea" | "heist";
type Track = {
  bpm: number;
  chords: number[][];  // 1小節ごとの和音（MIDI番号）
  bass: number[];      // 1小節ごとのベースの根音
  bassSteps: number[]; // 16分音符のどこでベースを鳴らすか
  stabs: number[];     // エレピのコードを刻む位置
  lead: number[];      // メロディ（16分音符ごと）
  arp: boolean;        // 和音の分散（フリースピン用）
  kick: number[]; clap: number[]; hat: number[];
};

export const TRACKS: Record<TrackName, Track> = {
  // ゆったりしたトロピカルハウス：Cmaj7 → Am7 → Fmaj7 → G
  base: {
    bpm: 104,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 69]],
    bass: [36, 33, 29, 31],
    bassSteps: [0, 6, 8, 11, 14],
    stabs: [2, 7, 10, 14],
    arp: false,
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14],
    lead: [
      76, R, R, 79, R, R, 76, R, 74, R, 72, R, 74, R, R, R,
      72, R, R, 76, R, R, 72, R, 69, R, 67, R, 69, R, R, R,
      69, R, R, 72, R, R, 77, R, 76, R, 74, R, 72, R, R, R,
      71, R, R, 74, R, R, 79, R, 77, R, 76, R, 74, R, 72, R,
      79, R, 76, R, 79, R, 81, R, 79, R, 76, R, 74, R, R, R,
      76, R, 72, R, 76, R, 79, R, 76, R, 72, R, 69, R, R, R,
      77, R, 76, R, 74, R, 72, R, 74, R, 76, R, 77, R, 79, R,
      79, R, R, R, 77, R, 76, R, 74, R, R, R, 72, R, R, R,
    ],
  },
  // フリースピン：テンポを上げた明るいハウス。Am → F → C → G、分散和音つき
  free: {
    bpm: 122,
    chords: [[57, 60, 64, 67], [53, 57, 60, 64], [60, 64, 67, 71], [55, 59, 62, 66]],
    bass: [33, 29, 36, 31],
    bassSteps: [2, 6, 10, 14],
    stabs: [0, 3, 6, 10, 12],
    arp: true,
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14],
    lead: [
      81, R, 79, R, 76, R, 79, R, 81, R, R, 84, R, R, 83, R,
      81, R, 79, R, 77, R, 76, R, 77, R, R, 81, R, R, 79, R,
      79, R, 76, R, 72, R, 76, R, 79, R, R, 84, R, R, 86, R,
      83, R, R, R, 79, R, R, R, 74, R, 77, R, 79, R, 83, R,
      84, R, 83, R, 81, R, 79, R, 81, R, R, 84, R, R, 88, R,
      86, R, 84, R, 81, R, 77, R, 81, R, R, 84, R, R, 81, R,
      79, R, 81, R, 84, R, 86, R, 88, R, R, 86, R, R, 84, R,
      83, R, 79, R, 83, R, 86, R, 91, R, R, R, 88, R, R, R,
    ],
  },
  // Sushi Cluster：和風の五音音階（D・E・G・A・B）、ゆったり
  sushi: {
    bpm: 96,
    chords: [[62, 66, 69, 74], [59, 62, 66, 71], [55, 59, 62, 67], [57, 61, 64, 69]],
    bass: [38, 35, 31, 33],
    bassSteps: [0, 7, 10],
    stabs: [4, 12],
    arp: false,
    kick: [0, 8], clap: [4, 12], hat: [2, 6, 10, 14],
    lead: [
      74, R, 76, R, 79, R, R, 81, R, R, 79, R, 76, R, R, R,
      71, R, 74, R, 76, R, R, 79, R, R, 76, R, 74, R, R, R,
      79, R, 81, R, 83, R, R, 86, R, R, 83, R, 81, R, 79, R,
      81, R, R, 79, R, R, 76, R, 74, R, 76, R, R, R, R, R,
      86, R, 83, R, 81, R, 83, R, 86, R, R, 88, R, R, 86, R,
      83, R, 81, R, 79, R, 81, R, 83, R, R, R, 79, R, R, R,
      79, R, 76, R, 74, R, 76, R, 79, R, 81, R, 83, R, R, R,
      81, R, 79, R, 76, R, 74, R, 76, R, R, R, 74, R, R, R,
    ],
  },
  // Deep Sea Haul：のんびりした裏打ちのリズム。Fmaj7 → Em7 → Dm7 → C
  sea: {
    bpm: 90,
    chords: [[65, 69, 72, 76], [64, 67, 71, 74], [62, 65, 69, 72], [60, 64, 67, 71]],
    bass: [41, 40, 38, 36],
    bassSteps: [0, 3, 8, 11],
    stabs: [2, 6, 10, 14],
    arp: false,
    kick: [0, 10], clap: [8], hat: [2, 6, 10, 14],
    lead: [
      77, R, R, 76, R, 72, R, R, 74, R, R, R, 72, R, R, R,
      76, R, R, 74, R, 71, R, R, 72, R, R, R, R, R, R, R,
      74, R, R, 72, R, 69, R, R, 72, R, 74, R, 77, R, R, R,
      76, R, R, R, 74, R, 72, R, 71, R, R, R, 72, R, R, R,
      81, R, R, 79, R, 77, R, R, 76, R, R, R, 74, R, R, R,
      79, R, R, 77, R, 76, R, R, 74, R, R, R, R, R, R, R,
      77, R, 76, R, 74, R, 72, R, 74, R, 76, R, 77, R, 79, R,
      76, R, R, R, 74, R, R, R, 72, R, R, R, R, R, R, R,
    ],
  },
  // Cyber Heist：暗めのシンセウェーブ。Am → F → C → E
  heist: {
    bpm: 112,
    chords: [[57, 60, 64, 69], [53, 57, 60, 65], [55, 60, 64, 67], [56, 59, 64, 68]],
    bass: [33, 29, 36, 28],
    bassSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    stabs: [6, 14],
    arp: true,
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14],
    lead: [
      69, R, R, R, 72, R, 71, R, 69, R, R, R, 64, R, R, R,
      65, R, R, R, 69, R, 67, R, 65, R, R, R, 60, R, R, R,
      67, R, R, R, 72, R, 71, R, 72, R, 74, R, 76, R, R, R,
      75, R, R, R, 71, R, R, R, 68, R, 71, R, 75, R, R, R,
      81, R, R, R, 79, R, 77, R, 76, R, R, R, 72, R, R, R,
      77, R, R, R, 76, R, 74, R, 72, R, R, R, 69, R, R, R,
      79, R, R, R, 76, R, 72, R, 76, R, 79, R, 84, R, R, R,
      83, R, R, R, 80, R, R, R, 76, R, R, R, 71, R, R, R,
    ],
  },
};

export type Bus = { ctx: BaseAudioContext; dry: AudioNode; rev: AudioNode; delay: AudioNode; noise: AudioBuffer; master: GainNode };

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** 出力先 dest に向けたミキサー（リバーブ・ディレイ・コンプレッサー）を作る */
export function makeBus(ctx: BaseAudioContext, dest: AudioNode): Bus {
  const master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  master.connect(comp).connect(dest);
  const dry = ctx.createGain(); dry.connect(master);
  // リバーブ：減衰するノイズでインパルス応答を作る
  const conv = ctx.createConvolver();
  const len = Math.floor(ctx.sampleRate * 2.4);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
  }
  conv.buffer = ir;
  const revIn = ctx.createGain(); revIn.gain.value = 0.32;
  const revLp = ctx.createBiquadFilter(); revLp.type = "lowpass"; revLp.frequency.value = 5200;
  revIn.connect(conv).connect(revLp).connect(master);
  // ディレイ（付点8分）
  const delayIn = ctx.createGain(); delayIn.gain.value = 0.22;
  const dl = ctx.createDelay(1); dl.delayTime.value = 0.43;
  const fb = ctx.createGain(); fb.gain.value = 0.32;
  const dlp = ctx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 2600;
  delayIn.connect(dl).connect(dlp).connect(fb).connect(dl);
  dlp.connect(master); dlp.connect(revIn);
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.5), ctx.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return { ctx, dry, rev: revIn, delay: delayIn, noise, master };
}

function env(g: GainNode, t: number, peak: number, attack: number, decay: number, sustain = 0.0001, release = 0) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + attack + decay);
  if (release) g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay + release);
}
function send(b: Bus, node: AudioNode, rev: number, delay = 0) {
  node.connect(b.dry);
  if (rev) { const g = b.ctx.createGain(); g.gain.value = rev; node.connect(g).connect(b.rev); }
  if (delay) { const g = b.ctx.createGain(); g.gain.value = delay; node.connect(g).connect(b.delay); }
}

/** ふわっとしたパッド：少しずらした2本ののこぎり波をローパスで丸める */
function pad(b: Bus, notes: number[], t: number, dur: number, bright: number) {
  const out = b.ctx.createGain(); out.gain.value = 1;
  const lp = b.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900 + bright * 900; lp.Q.value = 0.5;
  const g = b.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.028, t + 0.5);
  g.gain.setValueAtTime(0.028, t + dur - 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
  for (const n of notes) for (const det of [-8, 7]) {
    const o = b.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + dur + 0.5);
  }
  lp.connect(g).connect(out);
  send(b, out, 0.6);
}

/** エレピ（FM合成）：やわらかいベル系のコード */
function keys(b: Bus, notes: number[], t: number, vol: number) {
  for (const n of notes) {
    const car = b.ctx.createOscillator(), mod = b.ctx.createOscillator(), mg = b.ctx.createGain(), g = b.ctx.createGain();
    car.type = "sine"; mod.type = "sine";
    car.frequency.value = hz(n); mod.frequency.value = hz(n) * 2;
    mg.gain.setValueAtTime(hz(n) * 1.6, t); mg.gain.exponentialRampToValueAtTime(hz(n) * 0.1, t + 0.5);
    mod.connect(mg).connect(car.frequency);
    env(g, t, vol, 0.006, 0.9);
    car.connect(g); send(b, g, 0.35);
    car.start(t); mod.start(t); car.stop(t + 1.1); mod.stop(t + 1.1);
  }
}

/** マリンバ風のメロディ：基音＋4倍音が素早く減衰 */
function marimba(b: Bus, n: number, t: number, vol: number, delay: number) {
  const o1 = b.ctx.createOscillator(), o2 = b.ctx.createOscillator(), g1 = b.ctx.createGain(), g2 = b.ctx.createGain(), out = b.ctx.createGain();
  o1.type = "sine"; o2.type = "sine";
  o1.frequency.value = hz(n); o2.frequency.value = hz(n) * 4;
  env(g1, t, vol, 0.004, 0.55); env(g2, t, vol * 0.35, 0.002, 0.07);
  o1.connect(g1).connect(out); o2.connect(g2).connect(out);
  send(b, out, 0.4, delay);
  o1.start(t); o2.start(t); o1.stop(t + 0.7); o2.stop(t + 0.15);
}

/** プラック（分散和音用）：三角波をフィルターで弾いた感じに */
function pluck(b: Bus, n: number, t: number, vol: number) {
  const o = b.ctx.createOscillator(), lp = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  o.type = "triangle"; o.frequency.value = hz(n);
  lp.type = "lowpass"; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.18);
  env(g, t, vol, 0.003, 0.22);
  o.connect(lp).connect(g); send(b, g, 0.3, 0.25);
  o.start(t); o.stop(t + 0.3);
}

function bass(b: Bus, n: number, t: number, len: number) {
  const sub = b.ctx.createOscillator(), saw = b.ctx.createOscillator(), lp = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  sub.type = "sine"; saw.type = "sawtooth";
  sub.frequency.value = hz(n); saw.frequency.value = hz(n);
  lp.type = "lowpass"; lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(220, t + len);
  const sg = b.ctx.createGain(); sg.gain.value = 0.35;
  saw.connect(sg).connect(lp); sub.connect(lp);
  env(g, t, 0.16, 0.008, len, 0.0001);
  lp.connect(g); send(b, g, 0);
  sub.start(t); saw.start(t); sub.stop(t + len + 0.05); saw.stop(t + len + 0.05);
}

function kick(b: Bus, t: number, vol: number) {
  const o = b.ctx.createOscillator(), g = b.ctx.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  env(g, t, 0.55 * vol, 0.002, 0.28);
  o.connect(g); send(b, g, 0);
  o.start(t); o.stop(t + 0.32);
}
function noiseHit(b: Bus, t: number, type: BiquadFilterType, freq: number, vol: number, len: number, rev: number) {
  const s = b.ctx.createBufferSource(), f = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  s.buffer = b.noise; f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
  env(g, t, vol, 0.002, len);
  s.connect(f).connect(g); send(b, g, rev);
  s.start(t, Math.random() * 0.3); s.stop(t + len + 0.05);
}
function clap(b: Bus, t: number) {
  [0, 0.012, 0.024].forEach((d, i) => noiseHit(b, t + d, "bandpass", 1500, i === 2 ? 0.22 : 0.12, i === 2 ? 0.18 : 0.02, 0.5));
}

/** 16分音符1つ分を鳴らす（step は曲の頭からの通し番号） */
export function scheduleStep(b: Bus, name: TrackName, step: number, t: number) {
  const tr = TRACKS[name];
  const s16 = 60 / tr.bpm / 4;
  const bar = Math.floor(step / 16) % tr.chords.length;
  const i = step % 16;
  const chord = tr.chords[bar];
  if (i === 0) pad(b, chord, t, s16 * 16, name === "free" ? 1 : 0.4);
  if (tr.stabs.includes(i)) keys(b, chord.map((n) => n + 12).slice(0, 3), t, name === "free" ? 0.045 : 0.035);
  if (tr.bassSteps.includes(i)) bass(b, tr.bass[bar] + (name === "base" && i === 11 ? 12 : 0), t, s16 * (name === "free" ? 1.6 : 2.2));
  if (tr.arp && i % 2 === 1) pluck(b, chord[(i >> 1) % chord.length] + 12, t, 0.05);
  const m = tr.lead[step % tr.lead.length];
  if (m !== R) marimba(b, m, t, name === "free" ? 0.11 : 0.12, 0.6);
  if (tr.kick.includes(i)) kick(b, t, name === "base" && (i === 4 || i === 12) ? 0.75 : 1);
  if (tr.clap.includes(i)) clap(b, t);
  if (tr.hat.includes(i)) noiseHit(b, t, "highpass", 8000, 0.07, 0.05, 0.1);
  noiseHit(b, t, "highpass", 10000, i % 2 ? 0.035 : 0.02, 0.03, 0); // シェイカー
}

export const stepSeconds = (name: TrackName) => 60 / TRACKS[name].bpm / 4;
