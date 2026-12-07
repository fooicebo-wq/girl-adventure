// ============================================================
// Q妹救爸記 3D 日系動漫追尾進化版 — 音效、配樂、預錄童音、語音辨識
// ============================================================

export const IN_APP_BROWSER = /(Line\/|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|; wv\))/i.test(navigator.userAgent || '');
export const AUTO_JUMP = /[?&]auto=1/.test(location.search);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export const Store = {
    get(k, d) {
        try {
            const v = localStorage.getItem('qgirl3d.' + k);
            return v === null ? d : JSON.parse(v);
        } catch (e) { return d; }
    },
    set(k, v) {
        try { localStorage.setItem('qgirl3d.' + k, JSON.stringify(v)); } catch (e) {}
    }
};

export const WEAPON_TYPES = {
    NORMAL: { id: 'NORMAL', name: '神奇水壺 (普通)', short: '神奇水壺', icon: '💧', dress: '#5B9BF0', stripe: '#E8F4FF', bottle: '#FF5E97', hex: 0x5B9BF0, bottleHex: 0xFF5E97, glowHex: 0x4CC9F0 },
    FIRE: { id: 'FIRE', name: '烈焰火球 (Flame Burst)', short: '烈焰火球', icon: '🔥', dress: '#E63946', stripe: '#FFE66D', bottle: '#F77F00', hex: 0xE63946, bottleHex: 0xF77F00, glowHex: 0xFF6B35 },
    ICE: { id: 'ICE', name: '冰晶飛輪 (Ice Cutter)', short: '冰晶飛輪', icon: '❄️', dress: '#00B4D8', stripe: '#E0FBFC', bottle: '#90E0EF', hex: 0x00B4D8, bottleHex: 0x90E0EF, glowHex: 0x90E0EF },
    THUNDER: { id: 'THUNDER', name: '雷光擴散 (Spark Thunder)', short: '雷光擴散', icon: '⚡', dress: '#F4A261', stripe: '#FFE66D', bottle: '#E76F51', hex: 0xF4A261, bottleHex: 0xFFE66D, glowHex: 0xFFD400 }
};

export const EQUIP = {
    BOOTS: { icon: '🥾', name: '疾風靴', desc: '跑更快、二段跳更高', col: '#FF8A3D', hex: 0xFF8A3D },
    ARMOR: { icon: '🛡️', name: '守護護甲', desc: '每次受傷少 1 點', col: '#4CC9F0', hex: 0x4CC9F0 },
    GLOVES: { icon: '🧤', name: '蓄力手套', desc: '集氣速度變快', col: '#FF5E97', hex: 0xFF5E97 },
    HELMET: { icon: '⛑️', name: '勇氣頭盔', desc: '血量上限 +4、受傷後無敵更久', col: '#FFD166', hex: 0xFFD166 },
    tank: { icon: '🔋', name: '能量罐', desc: 'HP 歸零時會自動復活（最多存 3 個）', col: '#5EEAD4', hex: 0x5EEAD4 }
};

export const DIFFS = {
    EASY: { key: 'EASY', name: '簡單', icon: '🟢', tip: 'Boss 血量剩一半、攻擊變弱，Q妹血量上限 +8', bossHp: 0.55, bossDmg: 0.55, bossFast: 0.4, foeHp: 0.7, foeDmg: 0.55, hpBonus: 8 },
    NORMAL: { key: 'NORMAL', name: '普通', icon: '🟡', tip: '標準冒險難度', bossHp: 1, bossDmg: 1, bossFast: 1, foeHp: 1, foeDmg: 1, hpBonus: 0 },
    HARD: { key: 'HARD', name: '困難', icon: '🔴', tip: 'Boss 更硬更痛、招式更快，小怪也變強', bossHp: 1.35, bossDmg: 1.3, bossFast: 1.5, foeHp: 1.25, foeDmg: 1.3, hpBonus: 0 }
};

let _diffKey = 'NORMAL';
let _diff = DIFFS.NORMAL;
export function getDiffKey() { return _diffKey; }
export function getDiff() { return _diff; }
export function setDiff(k) {
    if (!DIFFS[k]) k = 'NORMAL';
    _diffKey = k;
    _diff = DIFFS[k];
    Store.set('diff', k);
}
setDiff(Store.get('diff', 'NORMAL'));

// ---------- 配樂資料（延續原版 12 首熱血曲目） ----------
const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11]
};
const RHYTHMS = [
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]],
    [[0, 4], [4, 2], [6, 2], [8, 4], [12, 2], [14, 2]],
    [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]],
    [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
    [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]],
    [[0, 6], [6, 2], [8, 6], [14, 2]]
];
const DRUMS = {
    soft: { k: [0, 8], s: [], h: [4, 12] },
    rock: { k: [0, 8], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], fill: true },
    boss: { k: [0, 6, 8, 10], s: [4, 12], h: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], fill: true }
};
const TRACKS = {
    title: { bpm: 156, root: 69, scale: 'minor', prog: [0, 5, 2, 6, 0, 5, 6, 4], seed: 101, lead: 'p25', drums: 'boss', bass: 'drive', arp: 1, rhythm: [4, 0, 2, 3], range: [-1, 8], vol: 1 },
    s1: { bpm: 124, root: 72, scale: 'major', prog: [0, 4, 5, 3, 0, 4, 3, 4], seed: 111, lead: 'p50', drums: 'rock', bass: 'root8', arp: 0, rhythm: [0, 1, 3, 4], range: [-2, 7] },
    s2: { bpm: 134, root: 67, scale: 'lydian', prog: [0, 3, 0, 4, 0, 3, 4, 0], seed: 121, lead: 'p25', drums: 'rock', bass: 'walk', arp: 2, rhythm: [1, 2, 3, 4], range: [-1, 8] },
    s3: { bpm: 152, root: 74, scale: 'harmonic', prog: [0, 5, 6, 0, 0, 5, 6, 4], seed: 131, lead: 'p25', drums: 'boss', bass: 'drive', arp: 1, rhythm: [0, 4, 2], range: [-1, 7] },
    s4: { bpm: 122, root: 69, scale: 'dorian', prog: [0, 3, 0, 3, 0, 3, 6, 4], seed: 141, lead: 'p50', drums: 'rock', bass: 'walk', arp: 0, rhythm: [1, 3, 2, 4], range: [-2, 6] },
    s5: { bpm: 100, root: 64, scale: 'minor', prog: [0, 5, 3, 4, 0, 5, 6, 4], seed: 151, lead: 'p125', drums: 'soft', bass: 'root4', arp: 2, rhythm: [5, 1, 3], range: [-1, 7] },
    s6: { bpm: 148, root: 66, scale: 'minor', prog: [0, 3, 5, 4, 0, 3, 6, 4], seed: 161, lead: 'p25', drums: 'boss', bass: 'drive', arp: 1, rhythm: [4, 0, 2], range: [0, 8] },
    s7: { bpm: 116, root: 79, scale: 'lydian', prog: [0, 4, 5, 1, 0, 4, 3, 4], seed: 171, lead: 'p50', drums: 'soft', bass: 'root8', arp: 1, rhythm: [0, 1, 3], range: [-4, 4] },
    s8: { bpm: 138, root: 72, scale: 'phrygian', prog: [0, 1, 0, 6, 0, 1, 4, 0], seed: 181, lead: 'p25', drums: 'boss', bass: 'drive', arp: 0, rhythm: [3, 4, 0], range: [-2, 6] },
    s9: { bpm: 156, root: 76, scale: 'minor', prog: [0, 6, 5, 6, 0, 6, 3, 4], seed: 191, lead: 'p25', drums: 'boss', bass: 'drive', arp: 1, rhythm: [4, 0, 2], range: [-3, 5] },
    s10: { bpm: 160, root: 69, scale: 'harmonic', prog: [0, 5, 3, 4, 0, 5, 6, 4, 3, 4, 0, 5, 3, 4, 6, 0], seed: 201, lead: 'p25', drums: 'boss', bass: 'drive', arp: 1, rhythm: [4, 0, 2, 3], range: [-1, 8] },
    win: { bpm: 104, root: 72, scale: 'major', prog: [0, 3, 4, 0, 5, 3, 4, 0], seed: 211, lead: 'p50', drums: 'soft', bass: 'walk', arp: 2, rhythm: [1, 5, 3], range: [-1, 7] }
};
const JINGLES = {
    clear: { bpm: 150, wave: 'p50', notes: [[72, 0, .5], [76, .5, .5], [79, 1, .5], [84, 1.5, 2.2]], bass: [[48, 0, 1], [55, 1, 1], [60, 2, 1.7]] },
    weapon: { bpm: 140, wave: 'p25', notes: [[67, 0, .5], [71, .5, .5], [74, 1, .5], [79, 1.5, .5], [83, 2, .5], [86, 2.5, 2.4]], bass: [[43, 0, 1], [50, 1, 1], [55, 2, 2.4]] },
    over: { bpm: 84, wave: 'p50', notes: [[67, 0, 1], [63, 1, 1], [60, 2, 1], [55, 3, 3]], bass: [[43, 0, 2], [39, 2, 4]] }
};
const SFX_GAP = { shoot: 45, hit: 35, kill: 40, land: 90, slide: 150, pickup: 60, weak: 60, jump2: 80 };
const CHARGE_SND = {
    NORMAL: { t1: 'sine', t2: 'triangle', f0: 260, oct: 2.2, trem: 8, ratio: 1.5 },
    FIRE: { t1: 'sawtooth', t2: 'square', f0: 90, oct: 2.4, trem: 13, ratio: 1.5 },
    ICE: { t1: 'triangle', t2: 'sine', f0: 700, oct: 1.5, trem: 5, ratio: 1.5 },
    THUNDER: { t1: 'square', t2: 'sawtooth', f0: 160, oct: 2.4, trem: 26, ratio: 1.01 }
};

function pulseWave(ctx, duty) {
    const N = 48, real = new Float32Array(N + 1), imag = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) {
        real[n] = 2 * Math.sin(2 * Math.PI * n * duty) / (Math.PI * n);
        imag[n] = 2 * (1 - Math.cos(2 * Math.PI * n * duty)) / (Math.PI * n);
    }
    return ctx.createPeriodicWave(real, imag);
}

function composeTrack(def) {
    const sc = SCALES[def.scale], n = sc.length, bars = def.prog.length, N = bars * 16;
    const degMidi = (d) => def.root + sc[((d % n) + n) % n] + 12 * Math.floor(d / n);
    const [lo, hi] = def.range || [-2, 7];
    const song = {
        bpm: def.bpm, steps: N, wave: def.lead, arpStep: def.arp || 1, leadVol: def.vol || 1,
        lead: new Array(N).fill(null), bass: new Array(N).fill(null), arp: new Array(N).fill(null), drums: new Array(N).fill(0)
    };
    const phrase = (chords, first, sr, ss) => {
        const rr = mulberry32(sr), rs = mulberry32(ss), pick = (r, a) => a[Math.floor(r() * a.length)];
        const rhy = [pick(rr, def.rhythm), pick(rr, def.rhythm)], notes = [];
        let prev = first;
        for (let b = 0; b < 2; b++) {
            const cd = chords[b], tones = [cd, cd + 2, cd + 4];
            for (const [s, d] of RHYTHMS[rhy[b]]) {
                let deg = null;
                if (s % 8 === 0) {
                    let bd = 99;
                    for (let o = -2; o <= 2; o++) for (const t of tones) {
                        const c = t + 7 * o; if (c < lo || c > hi) continue;
                        const dd = Math.abs(c - prev) + rs() * 0.9;
                        if (dd < bd) { bd = dd; deg = c; }
                    }
                }
                if (deg === null) deg = clamp(prev + pick(rs, [-2, -1, -1, 1, 1, 2, 0]), lo, hi);
                notes.push({ s: b * 16 + s, d, deg }); prev = deg;
            }
        }
        return { notes, last: prev };
    };
    const P = bars / 2;
    const keys = P >= 8 ? ['A', 'A2', 'B', 'A', 'C', 'C2', 'B', 'A'] : P >= 4 ? ['A', 'A2', 'B', 'A'] : ['A', 'A2'];
    const seeds = { A: [1, 2], A2: [1, 3], B: [4, 5], C: [6, 7], C2: [6, 8] };
    let prev = 2;
    for (let p = 0; p < P; p++) {
        const key = keys[p % keys.length], [a, b] = seeds[key];
        const ph = phrase([def.prog[p * 2], def.prog[p * 2 + 1]], key === 'A' ? 2 : prev, def.seed * 10 + a, def.seed * 10 + b);
        if (p === P - 1) {
            const L = ph.notes[ph.notes.length - 1];
            const cand = [0, 7, -7].filter(x => x >= lo && x <= hi);
            if (cand.length) L.deg = cand.reduce((best, c) => Math.abs(c - L.deg) < Math.abs(best - L.deg) ? c : best, cand[0]);
            L.d = 16 - (L.s % 16);
        }
        for (const nt of ph.notes) song.lead[p * 32 + nt.s] = { m: degMidi(nt.deg), d: nt.d };
        prev = ph.last;
    }
    const bassNotes = (cd, kind) => {
        const r = degMidi(cd) - 24, f = degMidi(cd + 4) - 24, o = r + 12;
        if (kind === 'root4') return [[0, r, 3], [4, r, 3], [8, r, 3], [12, f, 3]];
        if (kind === 'root8') return [0, 2, 4, 6, 8, 10, 12, 14].map((s, i) => [s, (i % 4 === 2) ? o : r, 2]);
        if (kind === 'walk') return [[0, r, 3], [4, f, 3], [8, r, 3], [10, o, 1], [12, f, 3], [14, degMidi(cd + 2) - 24, 2]];
        return [0, 2, 4, 6, 8, 10, 12, 14].map((s, i) => [s, (i % 2 === 1) ? o : r, 2]);
    };
    for (let b = 0; b < bars; b++) {
        const cd = def.prog[b], o = b * 16;
        for (const [s, m, d] of bassNotes(cd, def.bass)) song.bass[o + s] = { m, d };
        if (def.arp) {
            const tones = [cd, cd + 2, cd + 4, cd + 7], pat = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 3];
            for (let s = 0; s < 16; s += def.arp) song.arp[o + s] = degMidi(tones[pat[s]]) - 12;
        }
        const D = def.drums && DRUMS[def.drums];
        if (D) {
            for (const s of D.k) song.drums[o + s] |= 1;
            for (const s of D.s) song.drums[o + s] |= 2;
            for (const s of D.h) song.drums[o + s] |= 4;
            if (D.fill && b % 8 === 7) for (const s of [12, 13, 14, 15]) song.drums[o + s] |= 2;
        }
    }
    return song;
}

const VOICE_BASE = '../voice/';

export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.muted = !!Store.get('muted', false);
        this.songs = {}; this.cur = null; this.timer = null; this.wanted = null;
        this.lastSfx = {}; this.chg = null;
        this.clips = new Map(); this.clipLoading = new Set();
    }
    _init(ctx) {
        this.ctx = ctx;
        this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.9;
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.12;
        this.master.connect(comp); comp.connect(ctx.destination);
        this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.72;
        const dly = ctx.createDelay(0.5); dly.delayTime.value = 0.19;
        const fb = ctx.createGain(); fb.gain.value = 0.26;
        const wet = ctx.createGain(); wet.gain.value = 0.2;
        this.musicBus.connect(this.master); this.musicBus.connect(dly); dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(this.master);
        this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 1.3; this.sfxBus.connect(this.master);
        const len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        this.waves = { p50: pulseWave(ctx, 0.5), p25: pulseWave(ctx, 0.25), p125: pulseWave(ctx, 0.125) };
    }
    unlock() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return;
            try { this._init(new AC()); } catch (e) { this.ctx = null; return; }
        }
        if (this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
        if (this.wanted && !this.cur) this.playMusic(this.wanted);
    }
    suspend() { this.chargeStop(); if (this.ctx && this.ctx.state === 'running') { const p = this.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }
    resume() { if (this.ctx && this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } }
    setMuted(m) {
        this.muted = m; Store.set('muted', m); if (m) this.chargeStop();
        if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    duck(sec) {
        if (!this.ctx) return;
        const g = this.musicBus.gain, t = this.ctx.currentTime;
        g.cancelScheduledValues(t); g.setTargetAtTime(0.26, t, 0.08); g.setTargetAtTime(0.72, t + sec, 0.3);
    }
    song(name) { return this.songs[name] || (this.songs[name] = composeTrack(TRACKS[name])); }
    playMusic(name) {
        this.wanted = name;
        if (!this.ctx) return;
        if (this.cur && this.cur.name === name) return;
        this.stopMusic();
        const c = this.ctx, tg = c.createGain(); tg.gain.value = 1; tg.connect(this.musicBus);
        this.cur = { name, song: this.song(name), tg, step: 0, next: c.currentTime + 0.08 };
        this._pump();
        this.timer = setInterval(() => this._pump(), 30);
    }
    _pump() {
        const cur = this.cur, c = this.ctx; if (!cur || !c) return;
        const sd = 60 / cur.song.bpm / 4;
        while (cur.next < c.currentTime + 0.14) {
            this._scheduleStep(cur.song, cur.step, cur.next, cur.tg);
            cur.next += sd; cur.step = (cur.step + 1) % cur.song.steps;
        }
    }
    stopMusic() {
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        const cur = this.cur; this.cur = null;
        if (cur && this.ctx) {
            cur.tg.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
            setTimeout(() => { try { cur.tg.disconnect(); } catch (e) {} }, 600);
        }
    }
    _scheduleStep(song, i, t, dest) {
        const sd = 60 / song.bpm / 4, L = song.lead[i], B = song.bass[i], A = song.arp[i], D = song.drums[i];
        if (L) this._note(dest, song.wave, L.m, t, L.d * sd * 0.94, 0.15 * song.leadVol);
        if (B) this._note(dest, 'tri', B.m, t, B.d * sd * 0.92, 0.25);
        if (A) this._note(dest, 'p125', A, t, sd * 1.6 * song.arpStep, 0.05);
        if (D & 1) this._kick(dest, t);
        if (D & 2) this._snare(dest, t);
        if (D & 4) this._hat(dest, t, i % 4 === 0);
    }
    _note(dest, wave, m, t, dur, vol) {
        const c = this.ctx, o = c.createOscillator(), g = c.createGain();
        if (wave === 'tri') o.type = 'triangle'; else if (wave === 'saw') o.type = 'sawtooth'; else o.setPeriodicWave(this.waves[wave]);
        o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
        const r = Math.min(0.08, dur * 0.4), hold = Math.max(0.02, dur - r);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.006);
        g.gain.linearRampToValueAtTime(vol * 0.72, t + Math.min(hold, 0.12));
        g.gain.setValueAtTime(vol * 0.72, t + hold);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.03);
    }
    _noiseAt(dest, t, dur, vol, type, f0, f1, q) {
        const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        src.buffer = this.noiseBuf; f.type = type; f.frequency.setValueAtTime(f0, t);
        if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
        f.Q.value = q || 1;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(dest); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
    }
    _kick(dest, t) {
        const c = this.ctx, o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
        g.gain.setValueAtTime(0.48, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.18);
    }
    _snare(dest, t) { this._noiseAt(dest, t, 0.13, 0.21, 'bandpass', 1900, 1200, 0.8); this._note(dest, 'tri', 55, t, 0.06, 0.08); }
    _hat(dest, t, accent) { this._noiseAt(dest, t, accent ? 0.05 : 0.03, accent ? 0.07 : 0.04, 'highpass', 7500); }
    _tone(o) {
        const c = this.ctx, t = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
        if (o.wave) osc.setPeriodicWave(this.waves[o.wave]); else osc.type = o.type || 'square';
        osc.frequency.setValueAtTime(o.f0, t);
        if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
        osc.connect(g); g.connect(this.sfxBus); osc.start(t); osc.stop(t + o.dur + 0.02);
    }
    _noise(o) { this._noiseAt(this.sfxBus, this.ctx.currentTime + (o.delay || 0), o.dur, o.vol, o.type || 'bandpass', o.f0, o.f1, o.q); }

    playVoice(name, opts = {}) {
        if (this.muted || !name) return false;
        this.unlock();
        if (!this.ctx) return false;
        const play = (buf) => {
            if (this.muted || !this.ctx || !buf) return;
            try {
                const c = this.ctx, t = c.currentTime, src = c.createBufferSource(), g = c.createGain();
                src.buffer = buf;
                const r0 = opts.rate || 1.0, dur = buf.duration / r0;
                src.playbackRate.setValueAtTime(r0, t);
                if (opts.rise) src.playbackRate.linearRampToValueAtTime(r0 * opts.rise, t + dur);
                g.gain.value = opts.vol || 1.25;
                src.connect(g); g.connect(this.master || c.destination);
                this.duck(Math.min(3.2, dur + 0.4));
                if (this.curVoice) { try { this.curVoice.stop(); } catch (e) {} }
                this.curVoice = src;
                src.onended = () => { if (this.curVoice === src) this.curVoice = null; };
                src.start(t);
            } catch (e) {}
        };
        const buf = this.clips.get(name);
        if (buf) { play(buf); return true; }
        if (this.clipLoading.has(name)) return true;
        this.clipLoading.add(name);
        const done = (b) => { this.clipLoading.delete(name); this.clips.set(name, b); play(b); };
        const fail = () => { this.clipLoading.delete(name); this.clips.set(name, null); if (opts.fallback) opts.fallback(); };
        try {
            fetch(VOICE_BASE + name + '.mp3')
                .then(r => { if (!r.ok) throw new Error('404'); return r.arrayBuffer(); })
                .then(ab => new Promise((res, rej) => {
                    const p = this.ctx.decodeAudioData(ab, res, rej);
                    if (p && p.then) p.then(res, rej);
                }))
                .then(done).catch(fail);
        } catch (e) { fail(); return false; }
        return true;
    }
    stopVoice() { if (this.curVoice) { try { this.curVoice.stop(); } catch (e) {} this.curVoice = null; } }
    queuePreload(names) {
        this.pre = (this.pre || []).concat(names.filter(Boolean));
        if (this.preTimer) return;
        const tick = () => {
            const n = this.pre.shift();
            if (!n) { clearInterval(this.preTimer); this.preTimer = null; return; }
            this.playVoiceSilent(n);
        };
        this.preTimer = setInterval(tick, 420);
    }
    preloadVoice(names) { for (const n of names) this.playVoiceSilent(n); }
    playVoiceSilent(name) {
        if (!this.ctx || !name) return;
        if (this.clips.has(name) || this.clipLoading.has(name)) return;
        this.clipLoading.add(name);
        try {
            fetch(VOICE_BASE + name + '.mp3')
                .then(r => { if (!r.ok) throw new Error('404'); return r.arrayBuffer(); })
                .then(ab => new Promise((res, rej) => { const p = this.ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }))
                .then(b => { this.clipLoading.delete(name); this.clips.set(name, b); })
                .catch(() => { this.clipLoading.delete(name); });
        } catch (e) { this.clipLoading.delete(name); }
    }
    testTone() {
        this.unlock();
        const info = { ctx: this.ctx ? this.ctx.state : 'none', muted: this.muted, played: false };
        if (!this.ctx) { info.err = '這個瀏覽器沒有 Web Audio'; return info; }
        info.rate = this.ctx.sampleRate;
        info.master = this.master ? +this.master.gain.value.toFixed(2) : null;
        try {
            const c = this.ctx, t = c.currentTime + 0.05, o = c.createOscillator(), g = c.createGain();
            o.type = 'square';
            o.frequency.setValueAtTime(523, t); o.frequency.setValueAtTime(659, t + 0.22); o.frequency.setValueAtTime(784, t + 0.44);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
            g.gain.setValueAtTime(0.35, t + 0.62); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);
            o.connect(g); g.connect(c.destination);
            o.start(t); o.stop(t + 0.75);
            info.played = true;
        } catch (e) { info.err = String((e && e.message) || e); }
        return info;
    }
    chargeUpdate(frames, weapon, lv2T) {
        if (this.muted) return;
        if (!this.ctx || this.ctx.state !== 'running') { this.resume(); return; }
        try { this._chargeUpdate(frames, weapon, lv2T); } catch (e) { this.chg = null; }
    }
    _chargeUpdate(frames, weapon, lv2T) {
        const c = this.ctx, t = c.currentTime, P = CHARGE_SND[weapon] || CHARGE_SND.NORMAL, prog = Math.min(1, frames / lv2T), full = prog >= 1;
        if (!this.chg) {
            const g = c.createGain(), o1 = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
            o1.type = P.t1; o2.type = P.t2;
            g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.06);
            g2.gain.value = 0.5; lfo.frequency.value = P.trem; lg.gain.value = 0.025;
            lfo.connect(lg); lg.connect(g.gain); o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.sfxBus);
            o1.start(t); o2.start(t); lfo.start(t);
            this.chg = { o1, o2, g, lfo };
        }
        const k = this.chg, f = P.f0 * Math.pow(2, prog * P.oct);
        k.o1.frequency.setTargetAtTime(f, t, 0.04); k.o2.frequency.setTargetAtTime(f * P.ratio, t, 0.04);
        k.lfo.frequency.setTargetAtTime(P.trem * (full ? 2.2 : 1 + prog), t, 0.05);
        k.g.gain.setTargetAtTime(full ? 0.11 : 0.05 + prog * 0.05, t, 0.05);
    }
    chargeStop() {
        const k = this.chg; if (!k) return;
        this.chg = null;
        try {
            const t = this.ctx.currentTime;
            k.g.gain.cancelScheduledValues(t); k.g.gain.setTargetAtTime(0.0001, t, 0.02);
            k.o1.stop(t + 0.12); k.o2.stop(t + 0.12); k.lfo.stop(t + 0.12);
        } catch (e) {}
    }
    sfx(name) {
        if (!this.ctx || this.muted) return;
        if (this.ctx.state !== 'running') { this.resume(); return; }
        const now = performance.now();
        if (now - (this.lastSfx[name] || 0) < (SFX_GAP[name] || 30)) return;
        this.lastSfx[name] = now;
        const T = (o) => this._tone(o), N = (o) => this._noise(o);
        switch (name) {
            case 'jump': T({ wave: 'p50', f0: 300, f1: 720, dur: 0.15, vol: 0.13 }); break;
            case 'jump2': T({ wave: 'p25', f0: 520, f1: 1150, dur: 0.14, vol: 0.13 }); N({ dur: 0.08, vol: 0.05, type: 'highpass', f0: 4200 }); break;
            case 'checkpoint': T({ wave: 'p50', f0: 660, dur: 0.08, vol: 0.11 }); T({ wave: 'p50', f0: 880, dur: 0.08, vol: 0.11, delay: 0.08 }); T({ wave: 'p50', f0: 1320, dur: 0.16, vol: 0.11, delay: 0.16 }); break;
            case 'tank': T({ wave: 'p50', f0: 440, dur: 0.1, vol: 0.13 }); T({ wave: 'p50', f0: 660, dur: 0.1, vol: 0.13, delay: 0.1 }); T({ wave: 'p50', f0: 990, dur: 0.1, vol: 0.13, delay: 0.2 }); T({ wave: 'p50', f0: 1320, dur: 0.3, vol: 0.13, delay: 0.3 }); break;
            case 'land': N({ dur: 0.06, vol: 0.12, type: 'lowpass', f0: 500 }); break;
            case 'slide': N({ dur: 0.22, vol: 0.09, f0: 900, f1: 350 }); break;
            case 'shoot': T({ wave: 'p25', f0: 950, f1: 320, dur: 0.09, vol: 0.12 }); break;
            case 'shoot1': T({ wave: 'p25', f0: 700, f1: 240, dur: 0.14, vol: 0.15 }); N({ dur: 0.05, vol: 0.06, type: 'highpass', f0: 3000 }); break;
            case 'shoot2': T({ wave: 'p50', f0: 380, f1: 1500, dur: 0.28, vol: 0.17 }); N({ dur: 0.18, vol: 0.09, f0: 2200, f1: 600 }); break;
            case 'charge1': T({ type: 'sine', f0: 620, f1: 880, dur: 0.1, vol: 0.1 }); break;
            case 'charge2': T({ type: 'sine', f0: 880, f1: 1400, dur: 0.16, vol: 0.12 }); break;
            case 'fire': N({ dur: 0.22, vol: 0.13, f0: 1300, f1: 300 }); T({ type: 'sawtooth', f0: 220, f1: 80, dur: 0.2, vol: 0.08 }); break;
            case 'ice': T({ type: 'triangle', f0: 1500, f1: 950, dur: 0.14, vol: 0.13 }); T({ wave: 'p125', f0: 2400, f1: 1800, dur: 0.1, vol: 0.05, delay: 0.02 }); break;
            case 'thunder': N({ dur: 0.14, vol: 0.12, type: 'highpass', f0: 3200 }); T({ wave: 'p25', f0: 200, f1: 2200, dur: 0.12, vol: 0.11 }); break;
            case 'hit': N({ dur: 0.05, vol: 0.12, f0: 1500 }); T({ wave: 'p50', f0: 240, f1: 120, dur: 0.07, vol: 0.1 }); break;
            case 'weak': T({ wave: 'p25', f0: 1100, f1: 1900, dur: 0.14, vol: 0.13 }); N({ dur: 0.05, vol: 0.1, f0: 2500 }); break;
            case 'kill': N({ dur: 0.2, vol: 0.14, f0: 2200, f1: 300 }); T({ wave: 'p50', f0: 420, f1: 70, dur: 0.2, vol: 0.12 }); break;
            case 'bossHit': T({ wave: 'p50', f0: 170, f1: 90, dur: 0.1, vol: 0.14 }); N({ dur: 0.06, vol: 0.09, f0: 900 }); break;
            case 'hurt': T({ type: 'sawtooth', f0: 320, f1: 90, dur: 0.32, vol: 0.14 }); N({ dur: 0.18, vol: 0.09, f0: 700, f1: 200 }); break;
            case 'pickup': T({ wave: 'p50', f0: 880, dur: 0.07, vol: 0.11 }); T({ wave: 'p50', f0: 1320, dur: 0.12, vol: 0.11, delay: 0.07 }); break;
            case 'select': T({ wave: 'p50', f0: 660, dur: 0.07, vol: 0.1 }); T({ wave: 'p50', f0: 990, dur: 0.09, vol: 0.1, delay: 0.06 }); break;
            case 'pause': T({ wave: 'p50', f0: 520, f1: 330, dur: 0.12, vol: 0.1 }); break;
            case 'warn': T({ wave: 'p50', f0: 480, f1: 760, dur: 0.28, vol: 0.13 }); T({ wave: 'p50', f0: 480, f1: 760, dur: 0.28, vol: 0.13, delay: 0.32 }); break;
            case 'boom': N({ dur: 0.9, vol: 0.2, type: 'lowpass', f0: 1400, f1: 90 }); T({ type: 'sawtooth', f0: 140, f1: 28, dur: 0.85, vol: 0.14 }); break;
            case 'bolt': N({ dur: 0.25, vol: 0.16, type: 'highpass', f0: 2500 }); T({ type: 'sawtooth', f0: 90, f1: 40, dur: 0.22, vol: 0.13 }); break;
            case 'bossShot': T({ wave: 'p25', f0: 600, f1: 200, dur: 0.16, vol: 0.13 }); break;
            case 'enemyShot': T({ wave: 'p125', f0: 800, f1: 400, dur: 0.1, vol: 0.09 }); break;
            case 'dash': N({ dur: 0.18, vol: 0.09, f0: 700, f1: 1800 }); break;
        }
    }
    jingle(name) {
        if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
        const j = JINGLES[name], t0 = this.ctx.currentTime + 0.05, beat = 60 / j.bpm;
        for (const [m, s, d] of j.notes) this._note(this.sfxBus, j.wave, m, t0 + s * beat, d * beat, 0.16);
        for (const [m, s, d] of j.bass) this._note(this.sfxBus, 'tri', m, t0 + s * beat, d * beat, 0.24);
    }
}

export const audio = new AudioEngine();

export const VOICE = {
    '爸爸好帥！': 'v001', '爸爸最帥了！': 'v002', '爸爸最厲害！': 'v003', '有爸爸真好！': 'v004',
    '爸爸是我的英雄！': 'v005', '爸爸我愛你！': 'v006', '爸爸超級無敵帥！': 'v007', '爸爸是全世界最帥的！': 'v008',
    '爸爸像超人一樣強！': 'v009', '我最喜歡爸爸了！': 'v010', '爸爸好強壯！': 'v011', '爸爸最勇敢了！': 'v012',
    '爸爸帥呆了！': 'v013', '爸爸好聰明！': 'v014', '爸爸你等我喔！': 'v015', '有爸爸最安心！': 'v016',
    '爸爸是我的驕傲！': 'v017', '爸爸跑得最快！': 'v018', '爸爸的笑容最帥！': 'v019', '爸爸像大樹一樣可靠！': 'v020',
    '爸爸最棒最棒了！': 'v021', '爸爸好溫柔又好帥！': 'v022', '我要像爸爸一樣勇敢！': 'v023', '爸爸是大英雄！': 'v024',
    '爸爸最酷了！': 'v025', '爸爸是我的偶像！': 'v026', '爸爸的肩膀最好靠！': 'v027', '爸爸會保護我！': 'v028',
    '我要救出帥爸爸！': 'v029', '帥爸爸我來了！': 'v030', '爸爸永遠最帥！': 'v031', '全世界最愛爸爸！': 'v032',
    '爸爸最有型！': 'v033', '爸爸像太陽一樣溫暖！': 'v034', '爸爸給我最多勇氣！': 'v035', '我的爸爸最厲害！': 'v036',
    '爸爸最帥！超級Q妹出擊！': 'v037', '爸爸給我力量！變身！': 'v038', '為了爸爸！衝啊！': 'v039',
    '爸爸好帥，我要爆發了！': 'v040', '超級Q妹來救爸爸！': 'v041', '爸爸看我的！': 'v042',
    '過關啦！爸爸等我！': 'v043', '又離爸爸更近了！': 'v044', '爸爸，我來了！': 'v045',
    '太好了，繼續救爸爸！': 'v046', '我做到了！爸爸好帥！': 'v047', '耶！爸爸加油，我快到了！': 'v048',
    '裝備神奇水壺': 'v049', '裝備烈焰火球': 'v050', '裝備冰晶飛輪': 'v051', '裝備雷光擴散': 'v052',
    '第1關，初生綠地': 'v053', '第2關，滑壘糖果巷': 'v054', '第3關，烈焰巨怪BOSS戰': 'v055',
    '第4關，警衛巡邏街': 'v056', '第5關，無底深谷': 'v057', '第6關，極凍雪魔BOSS戰': 'v058',
    '第7關，天空浮島': 'v059', '第8關，疾走要塞': 'v060', '第9關，轟雷魔像BOSS戰': 'v061',
    '第10關，終極暗黑魔王決戰': 'v062',
    '獲得絕招，烈焰火球': 'v063', '獲得絕招，冰晶飛輪': 'v064', '獲得絕招，雷光擴散': 'v065',
    '擊敗頭目！獲得新絕招：烈焰火球': 'v066', '擊敗頭目！獲得新絕招：冰晶飛輪': 'v067', '擊敗頭目！獲得新絕招：雷光擴散': 'v068',
    '獲得疾風靴！': 'v069', '獲得守護護甲！': 'v070', '獲得蓄力手套！': 'v071', '獲得勇氣頭盔！': 'v072', '獲得能量罐！': 'v073',
    '恭喜全破！爸爸得救了！爸爸最帥了！最愛爸爸！': 'v074', '沒關係，再來一次！': 'v075', '爸爸好帥～～': 'v076'
};

export const PRAISE = [
    '爸爸好帥！', '爸爸最帥了！', '爸爸最厲害！', '有爸爸真好！', '爸爸是我的英雄！', '爸爸我愛你！', '爸爸超級無敵帥！',
    '爸爸是全世界最帥的！', '爸爸像超人一樣強！', '我最喜歡爸爸了！', '爸爸好強壯！', '爸爸最勇敢了！', '爸爸帥呆了！',
    '爸爸好聰明！', '爸爸你等我喔！', '有爸爸最安心！', '爸爸是我的驕傲！', '爸爸跑得最快！', '爸爸的笑容最帥！',
    '爸爸像大樹一樣可靠！', '爸爸最棒最棒了！', '爸爸好溫柔又好帥！', '我要像爸爸一樣勇敢！', '爸爸是大英雄！',
    '爸爸最酷了！', '爸爸是我的偶像！', '爸爸的肩膀最好靠！', '爸爸會保護我！', '我要救出帥爸爸！', '帥爸爸我來了！',
    '爸爸永遠最帥！', '全世界最愛爸爸！', '爸爸最有型！', '爸爸像太陽一樣溫暖！', '爸爸給我最多勇氣！', '我的爸爸最厲害！'
];
export const SUPER_LINES = ['爸爸最帥！超級Q妹出擊！', '爸爸給我力量！變身！', '為了爸爸！衝啊！', '爸爸好帥，我要爆發了！', '超級Q妹來救爸爸！', '爸爸看我的！'];
export const CLEAR_LINES = ['過關啦！爸爸等我！', '又離爸爸更近了！', '爸爸，我來了！', '太好了，繼續救爸爸！', '我做到了！爸爸好帥！', '耶！爸爸加油，我快到了！'];
export const TANK_LINES = ['爸爸給我力量！', '我不會放棄的！', '為了爸爸，再一次！', '爸爸在等我！'];

const _lastLine = new Map();
export function pickLine(list) {
    let s;
    do { s = list[(Math.random() * list.length) | 0]; } while (list.length > 1 && s === _lastLine.get(list));
    _lastLine.set(list, s);
    return s;
}

export function isDadPraise(list) {
    for (const raw of list) {
        const s = String(raw).replace(/[\s，。！？、,.!?~～]/g, '');
        if (/(爸|把|爹|拔|比).{0,3}(帥|率|甩)/.test(s) || /(好|很|最|超|太|真)帥/.test(s)) return true;
        if (/daddy|dad|papa/i.test(raw) && /handsome|cool|hot/i.test(raw)) return true;
    }
    return false;
}

export class Voice {
    constructor() {
        this.SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
        this.listening = false; this.denied = false; this.rec = null; this.shoutStop = null;
    }
    get supported() { return !!this.SR && !this.denied; }
    listen({ onResult, onEnd, onError }) {
        if (!this.SR || this.listening) return false;
        let rec;
        try { rec = new this.SR(); } catch (e) { return false; }
        rec.lang = 'zh-TW'; rec.continuous = false; rec.interimResults = true; rec.maxAlternatives = 5;
        let done = false;
        rec.onresult = (e) => {
            const all = [];
            for (let i = 0; i < e.results.length; i++) for (let j = 0; j < e.results[i].length; j++) all.push(e.results[i][j].transcript);
            if (!done && isDadPraise(all)) { done = true; onResult(all, true); try { rec.stop(); } catch (err) {} }
        };
        rec.onerror = (e) => {
            if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.denied = true;
            if (onError) onError(e.error);
        };
        rec.onend = () => { this.listening = false; this.rec = null; if (!done && onEnd) onEnd(); };
        try { rec.start(); this.listening = true; this.rec = rec; return true; } catch (e) { return false; }
    }
    async listenShout({ onResult, onEnd, onError }) {
        if (this.listening) return false;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
        audio.unlock();
        const ctx = audio.ctx;
        if (!ctx) return false;
        let stream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
        catch (e) { this.denied = true; if (onError) onError('not-allowed'); return false; }
        this.listening = true;
        audio.duck(3.4);
        let src, an;
        try {
            src = ctx.createMediaStreamSource(stream);
            an = ctx.createAnalyser(); an.fftSize = 512; an.smoothingTimeConstant = 0.25;
            src.connect(an);
        } catch (e) {
            this.listening = false; stream.getTracks().forEach(t => { try { t.stop(); } catch (err) {} });
            if (onError) onError('audio-capture'); return false;
        }
        const buf = new Uint8Array(an.fftSize), t0 = performance.now();
        let amb = 0, ambN = 0, peaks = 0, loud = 0, above = false, done = false;
        const finish = (ok) => {
            if (done) return; done = true;
            this.listening = false; this.shoutStop = null;
            try { src.disconnect(); } catch (e) {}
            stream.getTracks().forEach(t => { try { t.stop(); } catch (e) {} });
            if (ok) onResult(); else onEnd();
        };
        this.shoutStop = () => finish(false);
        const tick = () => {
            if (done) return;
            an.getByteTimeDomainData(buf);
            let s = 0;
            for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
            const rms = Math.sqrt(s / buf.length), el = performance.now() - t0;
            if (el < 350) { amb += rms; ambN++; }
            else {
                const base = Math.max(0.014, (amb / Math.max(1, ambN)) * 3);
                if (rms > base) { loud++; if (!above) { above = true; peaks++; } }
                else if (rms < base * 0.6) above = false;
                if (peaks >= 3 && loud >= 8) return finish(true);
            }
            if (el > 3200) return finish(peaks >= 2 && loud >= 5);
            setTimeout(tick, 40);
        };
        tick();
        return true;
    }
    stop() { try { if (this.rec) this.rec.stop(); } catch (e) {} if (this.shoutStop) this.shoutStop(); }
}

export const voice = new Voice();

function pickVoice() {
    try {
        const vs = window.speechSynthesis.getVoices() || [];
        if (!vs.length) return null;
        return vs.find(v => /^zh[-_]?(TW|HK|Hant)/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
    } catch (e) { return null; }
}

export function ttsSpeak(text, pitch = 1.6, rate = 1.15) {
    if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
        try {
            audio.duck(Math.min(3, 0.6 + text.length * 0.18));
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'zh-TW'; u.pitch = pitch; u.rate = rate;
            const v = pickVoice(); if (v) u.voice = v;
            window.speechSynthesis.speak(u);
        } catch (e) {}
    }
}

export function speak(text, pitch = 1.6, rate = 1.15) {
    if (audio.muted || voice.listening) return;
    const clip = VOICE[text];
    if (clip && audio.playVoice(clip, { fallback: () => ttsSpeak(text, pitch, rate) })) return;
    ttsSpeak(text, pitch, rate);
}

export function sing(isSpeechTesting = false) {
    if (audio.muted || isSpeechTesting) return;
    const clip = VOICE['爸爸好帥～～'];
    if (clip && audio.playVoice(clip, { rate: 1.0, rise: 1.22, vol: 1.3, fallback: ttsSing })) return;
    ttsSing();
}

function ttsSing() {
    if (audio.muted || !('speechSynthesis' in window)) return;
    try {
        speechSynthesis.cancel(); audio.duck(3.6);
        [['爸爸', 1.5, 0.75], ['好帥', 1.9, 0.55], ['帥～', 2.0, 0.38]].forEach(([t, p, r]) => {
            const u = new SpeechSynthesisUtterance(t); u.lang = 'zh-TW'; u.pitch = p; u.rate = r;
            const v = pickVoice(); if (v) u.voice = v;
            speechSynthesis.speak(u);
        });
    } catch (e) {}
}
