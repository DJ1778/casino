// BGM の音源と楽譜（ブラウザの Web Audio だけで鳴らすオリジナル曲）。
// ピコピコした矩形波は使わず、パッド・エレピ・マリンバ風の音・ベース・ドラムにリバーブとディレイをかける。

const R = -1;
export type Lead = "marimba" | "koto" | "steel" | "synth" | "brass" | "bell" | "flute";
export type Perc = "house" | "taiko" | "reggae" | "trap" | "latin";
type Track = {
  bpm: number;
  chords: number[][];  // 1小節ごとの和音（MIDI番号）
  bass: number[];      // 1小節ごとのベースの根音
  bassSteps: number[]; // 16分音符のどこでベースを鳴らすか
  stabs: number[];     // エレピのコードを刻む位置
  lead: number[];      // メロディ（16分音符ごと）
  arp: boolean;        // 和音の分散（フリースピン用）
  kick?: number[]; clap?: number[]; hat?: number[];
  voice: { lead: Lead; pad: number; keys: boolean; perc: Perc };
};

const HAND: Record<string, Track> = {
  // ゆったりしたトロピカルハウス：Cmaj7 → Am7 → Fmaj7 → G
  base: {
    bpm: 104,
    chords: [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 69]],
    bass: [36, 33, 29, 31],
    bassSteps: [0, 6, 8, 11, 14],
    stabs: [2, 7, 10, 14],
    arp: false,
    kick: [0, 4, 8, 12], clap: [4, 12], hat: [2, 6, 10, 14],
    voice: { lead: "marimba", pad: 0.4, keys: true, perc: "house" },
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
    voice: { lead: "marimba", pad: 1, keys: true, perc: "house" },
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
    voice: { lead: "koto", pad: 0.2, keys: false, perc: "taiko" },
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
    voice: { lead: "steel", pad: 0.3, keys: true, perc: "reggae" },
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
    voice: { lead: "synth", pad: 0.6, keys: false, perc: "trap" },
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


/** 音階とコード進行から、決まった乱数でメロディを組み立てる（同じ設定なら毎回同じ曲） */
function compose(o: { seed: number; bpm: number; chords: number[][]; scale: number[]; rhythms: number[][]; voice: Track["voice"]; arp?: boolean; stabs?: number[]; bassSteps?: number[] }): Track {
  let x = o.seed;
  const rnd = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  const lead: number[] = [];
  let idx = Math.floor(o.scale.length / 2);
  for (let bar = 0; bar < 8; bar++) {
    const chord = o.chords[bar % o.chords.length];
    const rhythm = o.rhythms[bar % o.rhythms.length];
    for (let i = 0; i < 16; i++) {
      if (!rhythm[i]) { lead.push(R); continue; }
      if (i % 4 === 0) {
        // 強拍はコードの音に寄せる
        const targets = o.scale.map((n, k) => [n, k] as const).filter(([n]) => chord.some((c) => (n - c) % 12 === 0));
        const near = targets.sort((a, b) => Math.abs(a[1] - idx) - Math.abs(b[1] - idx))[Math.floor(rnd() * Math.min(2, targets.length))];
        if (near) idx = near[1];
      } else idx = Math.max(0, Math.min(o.scale.length - 1, idx + [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)]));
      lead.push(o.scale[idx]);
    }
  }
  return {
    bpm: o.bpm, chords: o.chords, bass: o.chords.map((c) => c[0] - 24), bassSteps: o.bassSteps ?? [0, 6, 8, 11, 14],
    stabs: o.stabs ?? [2, 7, 10, 14], arp: !!o.arp, lead, voice: o.voice,
  };
}
const r16 = (s: string) => s.split("").map((c) => (c === "x" ? 1 : 0));

export const TRACKS = {
  "world-base": HAND.base,
  "world-free": HAND.free,
  "sushi-base": HAND.sushi,
  // 和風：琴と和太鼓、テンポを上げて祭りの雰囲気
  "sushi-free": compose({ seed: 11, bpm: 132, chords: [[62, 66, 69], [60, 64, 67], [59, 62, 66], [57, 62, 64]], scale: [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86],
    rhythms: [r16("x.x.x..xx.x.x..."), r16("x..xx.x.x.xxx...")], voice: { lead: "koto", pad: 0.5, keys: false, perc: "taiko" }, arp: true }),
  "sea-base": HAND.sea,
  // カリブ風：スチールドラムとラテンのリズム
  "sea-free": compose({ seed: 23, bpm: 118, chords: [[60, 64, 67], [65, 69, 72], [67, 71, 74], [60, 64, 67]], scale: [67, 69, 71, 72, 74, 76, 77, 79, 81, 84],
    rhythms: [r16("x.xx.x.xx.x.x.x."), r16("x..x..x.x.xx.x..")], voice: { lead: "steel", pad: 0.4, keys: true, perc: "latin" }, stabs: [2, 6, 10, 14] }),
  "heist-base": HAND.heist,
  // シンセウェーブ：速いアルペジオとトラップのビート
  "heist-free": compose({ seed: 37, bpm: 128, chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]], scale: [69, 71, 72, 74, 76, 77, 79, 81, 84],
    rhythms: [r16("x.x.x.x.x.x.xxx."), r16("xx..x.x.xx..x.x.")], voice: { lead: "synth", pad: 0.9, keys: false, perc: "trap" }, arp: true, bassSteps: [0, 2, 4, 6, 8, 10, 12, 14] }),
  // 中華風：ベルと竹笛、銅鑼のような低音
  "dragon-base": compose({ seed: 41, bpm: 98, chords: [[60, 64, 67], [57, 60, 64], [62, 67, 69], [55, 60, 64]], scale: [67, 69, 72, 74, 76, 79, 81, 84, 86],
    rhythms: [r16("x...x.x.x...x..."), r16("x.x...x.x.x.....")], voice: { lead: "bell", pad: 0.3, keys: false, perc: "taiko" }, stabs: [] }),
  "dragon-free": compose({ seed: 43, bpm: 126, chords: [[60, 64, 67], [62, 67, 69], [57, 60, 64], [55, 60, 64]], scale: [67, 69, 72, 74, 76, 79, 81, 84, 86, 88],
    rhythms: [r16("x.xx.x.xx.x.x.x."), r16("x.x.x.xxx.x.x...")], voice: { lead: "flute", pad: 0.6, keys: false, perc: "house" }, arp: true }),
  // 古代の神殿：金管と民族的な音階
  "temple-base": compose({ seed: 59, bpm: 104, chords: [[52, 56, 59], [53, 57, 60], [52, 56, 59], [50, 53, 57]], scale: [64, 65, 68, 69, 71, 72, 74, 76, 77, 80],
    rhythms: [r16("x..x..x.x...x.x."), r16("x...x.xxx.......")], voice: { lead: "brass", pad: 0.5, keys: false, perc: "latin" }, stabs: [] }),
  "temple-free": compose({ seed: 61, bpm: 130, chords: [[52, 56, 59], [53, 57, 60], [55, 59, 62], [52, 56, 59]], scale: [64, 65, 68, 69, 71, 72, 74, 76, 77, 80, 81],
    rhythms: [r16("x.x.x.xxx.x.x.x."), r16("xx.x.x.xx.x.xx..")], voice: { lead: "flute", pad: 0.9, keys: false, perc: "house" }, arp: true }),
  // ゲームショー：明るい金管とハウス
  "show": compose({ seed: 71, bpm: 120, chords: [[60, 64, 67], [65, 69, 72], [62, 65, 69], [67, 71, 74]], scale: [67, 69, 71, 72, 74, 76, 77, 79, 81, 84],
    rhythms: [r16("x.x.x..x..x.x..."), r16("x..x.x.x.x..x...")], voice: { lead: "brass", pad: 0.7, keys: true, perc: "house" } }),
  // スタジアム：手拍子とフルート、行進曲風
  "stadium": compose({ seed: 83, bpm: 124, chords: [[62, 66, 69], [67, 71, 74], [69, 73, 76], [62, 66, 69]], scale: [69, 71, 73, 74, 76, 78, 81, 83, 85, 86],
    rhythms: [r16("x.x.x.x.x...x..."), r16("x..xx..xx.x.x...")], voice: { lead: "brass", pad: 0.5, keys: false, perc: "latin" } }),
} satisfies Record<string, Track>;
export type TrackName = keyof typeof TRACKS;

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

/** 琴：弾いた瞬間に少し高い音から落ちる */
function koto(b: Bus, n: number, t: number, vol: number) {
  const o = b.ctx.createOscillator(), o2 = b.ctx.createOscillator(), lp = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  o.type = "triangle"; o2.type = "sine";
  o.frequency.setValueAtTime(hz(n + 0.6), t); o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.05);
  o2.frequency.value = hz(n) * 2;
  lp.type = "lowpass"; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + 0.6);
  const g2 = b.ctx.createGain(); g2.gain.value = 0.3;
  o.connect(lp); o2.connect(g2).connect(lp);
  env(g, t, vol, 0.003, 0.9);
  lp.connect(g); send(b, g, 0.45, 0.3);
  o.start(t); o2.start(t); o.stop(t + 1); o2.stop(t + 1);
}
/** スチールドラム：倍音のある金属的な丸い音 */
function steel(b: Bus, n: number, t: number, vol: number) {
  const out = b.ctx.createGain();
  [[1, 1, 0.9], [2.01, 0.45, 0.5], [3.98, 0.18, 0.25]].forEach(([r, a, d]) => {
    const o = b.ctx.createOscillator(), g = b.ctx.createGain();
    o.type = "sine"; o.frequency.value = hz(n) * r;
    env(g, t, vol * a, 0.004, d);
    o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
  });
  send(b, out, 0.35, 0.3);
}
/** シンセリード：2本ののこぎり波をフィルターで丸める */
function synth(b: Bus, n: number, t: number, vol: number) {
  const lp = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  lp.type = "lowpass"; lp.Q.value = 4; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.3);
  for (const d of [-10, 10]) { const o = b.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + 0.45); }
  env(g, t, vol * 0.6, 0.008, 0.38);
  lp.connect(g); send(b, g, 0.3, 0.45);
}
/** 金管：ふくらむように開くフィルター */
function brass(b: Bus, n: number, t: number, vol: number) {
  const lp = b.ctx.createBiquadFilter(), g = b.ctx.createGain();
  lp.type = "lowpass"; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(2400, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1100, t + 0.4);
  for (const d of [-6, 6]) { const o = b.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + 0.55); }
  env(g, t, vol * 0.55, 0.03, 0.45);
  lp.connect(g); send(b, g, 0.35);
}
/** ベル：FM合成のきらきらした音 */
function bell(b: Bus, n: number, t: number, vol: number) {
  const car = b.ctx.createOscillator(), mod = b.ctx.createOscillator(), mg = b.ctx.createGain(), g = b.ctx.createGain();
  car.frequency.value = hz(n); mod.frequency.value = hz(n) * 3.5;
  mg.gain.setValueAtTime(hz(n) * 2.5, t); mg.gain.exponentialRampToValueAtTime(hz(n) * 0.05, t + 1.2);
  mod.connect(mg).connect(car.frequency);
  env(g, t, vol * 0.8, 0.003, 1.4);
  car.connect(g); send(b, g, 0.55, 0.3);
  car.start(t); mod.start(t); car.stop(t + 1.5); mod.stop(t + 1.5);
}
/** フルート：息の音が少し混ざった、ゆらぎのある音 */
function flute(b: Bus, n: number, t: number, vol: number) {
  const o = b.ctx.createOscillator(), lfo = b.ctx.createOscillator(), lg = b.ctx.createGain(), g = b.ctx.createGain();
  o.type = "sine"; o.frequency.value = hz(n);
  lfo.frequency.value = 5.5; lg.gain.value = hz(n) * 0.006; lfo.connect(lg).connect(o.frequency);
  env(g, t, vol * 0.9, 0.05, 0.42);
  o.connect(g); send(b, g, 0.45, 0.25);
  o.start(t); lfo.start(t); o.stop(t + 0.5); lfo.stop(t + 0.5);
  noiseHit(b, t, "bandpass", hz(n) * 2, vol * 0.15, 0.08, 0.2);
}
/** 和太鼓・銅鑼のような低い打楽器 */
function taiko(b: Bus, t: number, vol: number) {
  const o = b.ctx.createOscillator(), g = b.ctx.createGain();
  o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.35);
  env(g, t, 0.5 * vol, 0.004, 0.5);
  o.connect(g); send(b, g, 0.3);
  o.start(t); o.stop(t + 0.55);
  noiseHit(b, t, "lowpass", 600, 0.25 * vol, 0.08, 0.2);
}
/** コンガのような高めの太鼓 */
function conga(b: Bus, t: number, f: number, vol: number) {
  const o = b.ctx.createOscillator(), g = b.ctx.createGain();
  o.frequency.setValueAtTime(f * 1.3, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
  env(g, t, 0.22 * vol, 0.002, 0.18);
  o.connect(g); send(b, g, 0.2); o.start(t); o.stop(t + 0.22);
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
  const tr: Track = TRACKS[name];
  const v = tr.voice;
  const s16 = 60 / tr.bpm / 4;
  const bar = Math.floor(step / 16) % tr.chords.length;
  const i = step % 16;
  const chord = tr.chords[bar];
  const fast = tr.bpm >= 120;
  if (i === 0 && v.pad > 0) pad(b, chord, t, s16 * 16, v.pad);
  if (v.keys && tr.stabs.includes(i)) keys(b, chord.map((n) => n + 12).slice(0, 3), t, fast ? 0.045 : 0.035);
  if (tr.bassSteps.includes(i)) bass(b, tr.bass[bar] + (!fast && i === 11 ? 12 : 0), t, s16 * (fast ? 1.6 : 2.2));
  if (tr.arp && i % 2 === 1) (v.lead === "synth" ? synth : v.lead === "koto" ? koto : pluck)(b, chord[(i >> 1) % chord.length] + 12, t, 0.05);
  const m = tr.lead[step % tr.lead.length];
  if (m !== R) {
    const vol = 0.12;
    switch (v.lead) {
      case "marimba": marimba(b, m, t, vol, 0.6); break;
      case "koto": koto(b, m, t, vol * 1.1); break;
      case "steel": steel(b, m, t, vol); break;
      case "synth": synth(b, m, t, vol); break;
      case "brass": brass(b, m, t, vol); break;
      case "bell": bell(b, m, t, vol); break;
      case "flute": flute(b, m, t, vol); break;
    }
  }
  // リズム
  switch (v.perc) {
    case "house":
      if (i % 4 === 0) kick(b, t, i === 4 || i === 12 ? 0.8 : 1);
      if (i === 4 || i === 12) clap(b, t);
      if (i % 4 === 2) noiseHit(b, t, "highpass", 8000, 0.07, 0.05, 0.1);
      noiseHit(b, t, "highpass", 10000, i % 2 ? 0.035 : 0.02, 0.03, 0);
      break;
    case "taiko":
      if ([0, 6, 8, 11].includes(i)) taiko(b, t, i === 0 ? 1 : 0.7);
      if (i === 4 || i === 12) noiseHit(b, t, "bandpass", 3500, 0.12, 0.03, 0.2);
      if (fast && i % 2 === 0) noiseHit(b, t, "highpass", 9000, 0.03, 0.03, 0);
      break;
    case "reggae":
      if (i === 8) kick(b, t, 1);
      if (i === 4 || i === 12) noiseHit(b, t, "bandpass", 2500, 0.14, 0.04, 0.3);
      if (i % 2 === 0) noiseHit(b, t, "highpass", 8000, 0.045, 0.04, 0.05);
      break;
    case "trap":
      if ([0, 7, 10].includes(i)) kick(b, t, 1);
      if (i === 8) clap(b, t);
      noiseHit(b, t, "highpass", 9000, (i % 4 === 0 ? 0.06 : 0.035), 0.025, 0);
      if (step % 64 >= 60) noiseHit(b, t + s16 / 2, "highpass", 9000, 0.03, 0.02, 0);
      break;
    case "latin":
      if (i === 0 || i === 8) kick(b, t, 0.9);
      if ([3, 6, 10, 14].includes(i)) conga(b, t, i === 6 || i === 14 ? 200 : 280, 1);
      if (i === 12) clap(b, t);
      noiseHit(b, t, "highpass", 10000, i % 2 ? 0.04 : 0.025, 0.03, 0);
      break;
  }
}

export const stepSeconds = (name: TrackName) => 60 / (TRACKS[name] as Track).bpm / 4;
