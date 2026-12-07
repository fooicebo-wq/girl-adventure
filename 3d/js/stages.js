// ============================================================
// Q妹救爸記 3D — 十大關卡主題、敵人／頭目設定、3D 賽道關卡生成器
// 座標系統：玩家沿 -Z 前進（0 → -len），X 為左右（±5.25），Y=0 為路面
// ============================================================
import { mulberry32, clamp } from './audio.js';

export const ROAD_W = 10.6;
export const ARENA_W = 17;
export const ARENA_LEN = 26;

export const ENEMY_DEFS = {
    SLIME: { r: 0.72, h: 1.15, hp: 3, dmg: 4, speed: 3.0, weak: 'FIRE' },
    HOPPER: { r: 0.70, h: 1.15, hp: 3, dmg: 4, speed: 4.0, weak: 'THUNDER' },
    BAT: { r: 0.72, h: 1.0, hp: 2, dmg: 3, speed: 4.2, weak: 'THUNDER', fly: true },
    DIVER: { r: 0.78, h: 1.0, hp: 2, dmg: 4, speed: 4.5, weak: 'ICE', fly: true },
    SHOOTER: { r: 0.78, h: 1.5, hp: 4, dmg: 4, speed: 0, weak: 'ICE' },
    CHARGER: { r: 0.95, h: 1.3, hp: 4, dmg: 5, speed: 3.2, weak: 'THUNDER' }
};

export const BOSS_DEFS = {
    FIRE_BOSS: { name: '烈焰巨怪', r: 1.9, h: 4.0, hp: 72, weak: null, tip: '', seq: ['walk', 'lob', 'stomp', 'walk', 'lob', 'rain', 'stomp'], rainCol: 0xFF6B35 },
    ICE_BOSS: { name: '極凍雪魔', r: 1.95, h: 4.2, hp: 145, weak: 'FIRE', tip: '🔥 怕火', seq: ['walk', 'dash', 'shards', 'rain', 'walk', 'shards', 'dash'], rainCol: 0x8ECAE6 },
    THUNDER_BOSS: { name: '轟雷魔像', r: 2.05, h: 4.5, hp: 175, weak: 'ICE', tip: '❄️ 怕冰', seq: ['walk', 'stomp', 'strike', 'rain', 'walk', 'strike', 'stomp'], rainCol: 0xFFE66D },
    FINAL_BOSS: { name: '終極暗黑魔王', r: 2.2, h: 5.0, hp: 215, weak: 'THUNDER', tip: '⚡ 怕雷', seq: ['walk', 'lob', 'dash', 'strike', 'orbs', 'rain', 'stomp', 'shards', 'orbs'], rainCol: 0xC77DFF }
};

export const BOSS_W = { NORMAL: 1, FIRE: 0.56, ICE: 0.56, THUNDER: 0.62, SUPER: 0.16 };

export const LEVELS = [
    null,
    {
        id: 1, name: '初生綠地', track: 's1', len: 140, gaps: 3, slides: 0,
        foes: { SLIME: 6, HOPPER: 4 }, secret: 'tank', swarm: ['SLIME', 'HOPPER'],
        tip: '左搖桿移動、右鍵跳躍（空中再按＝二段跳）\n按住攻擊集氣放大招；右上 🎯 可切換自動射擊',
        sky: ['#3B9EFF', '#8FD8FF', '#DDF7D8'], fog: 0xA8E0F0, sun: 0xFFF7C2,
        light: { amb: 0xD8F2FF, hemi: 0x77C97B, dir: 0xFFF7DC, int: 1.25 },
        road: { top: 0x5AD66F, body: 0x4A7C59, trim: 0xFFE66D, stripe: 0x8CE89B },
        pal: { a: [0x4ADE80, 0x166534, 0xDCFCE7], b: [0xFBBF24, 0x92400E, 0xFEF3C7] },
        prop: 'forest', ambient: { type: 'petal', col: [0xFFB3D9, 0xFFF0F5, 0xFFE66D] }
    },
    {
        id: 2, name: '滑壘糖果巷', track: 's2', len: 155, gaps: 3, slides: 3,
        foes: { SLIME: 5, HOPPER: 3, SHOOTER: 2 }, secret: 'BOOTS', shooterSkin: 'b', swarm: ['SLIME', 'HOPPER'],
        tip: '低矮糖果門要按「滑」衝刺穿過！高處平台有閃光裝備膠囊',
        sky: ['#FF74B8', '#FFB5DC', '#FFF0F8'], fog: 0xFFD0EA, sun: 0xFFF5FA,
        light: { amb: 0xFFE0F0, hemi: 0xF5A8D8, dir: 0xFFF4F8, int: 1.2 },
        road: { top: 0xFFB3D9, body: 0xC24C8E, trim: 0xFFF7A8, stripe: 0xFFFFFF },
        pal: { a: [0xF9A8D4, 0x9D174D, 0xFDF2F8], b: [0xFB7185, 0x9F1239, 0xFFE4E6] },
        prop: 'candy', ambient: { type: 'sparkle', col: [0xFFFFFF, 0xFFE66D, 0x80F0FF] }
    },
    {
        id: 3, name: '【烈焰巨怪】BOSS戰', track: 's3', len: 122, gaps: 2, slides: 0,
        foes: { SLIME: 3, BAT: 3 }, boss: 'FIRE_BOSS', reward: 'FIRE', swarm: ['SLIME', 'BAT'],
        tip: '烈焰巨怪會丟拋物線火球和震地波，看地面紅圈閃躲！',
        sky: ['#2A0710', '#8C1F14', '#EB6120'], fog: 0x5E1814, sun: 0xFF9F1C,
        light: { amb: 0xFF9B71, hemi: 0x6B1A12, dir: 0xFFD080, int: 1.3 },
        road: { top: 0xF26B21, body: 0x4A1814, trim: 0xFFE066, stripe: 0xFF9F1C },
        pal: { a: [0xF87171, 0x7F1D1D, 0xFEE2E2], b: [0xF59E0B, 0x78350F, 0xFEF3C7] },
        prop: 'volcano', ambient: { type: 'ember', col: [0xFF6B35, 0xFFD166, 0xFF3D3D] }
    },
    {
        id: 4, name: '警衛巡邏街', track: 's4', len: 162, gaps: 4, slides: 2,
        foes: { CHARGER: 5, SHOOTER: 3, BAT: 3 }, secret: 'ARMOR', swarm: ['SLIME', 'BAT', 'HOPPER'],
        tip: '野豬頭上冒出「!」就會向前衝撞，快往左右閃開或跳過！',
        sky: ['#24154F', '#8E4484', '#F89B58'], fog: 0x5C3466, sun: 0xFFE0A3,
        light: { amb: 0xD8B4FF, hemi: 0x59346B, dir: 0xFFC98B, int: 1.2 },
        road: { top: 0x9C7BD3, body: 0x3D2E5C, trim: 0xFFD97D, stripe: 0xC6B2F0 },
        pal: { a: [0xC08457, 0x5B3A29, 0xFFE8D6], b: [0x94A3B8, 0x334155, 0x7DD3FC] },
        prop: 'city', ambient: { type: 'sparkle', col: [0xFFE08A, 0xFF9F80] }
    },
    {
        id: 5, name: '無底深谷', track: 's5', len: 168, gaps: 6, slides: 2,
        foes: { BAT: 5, HOPPER: 4, SLIME: 3, SHOOTER: 2 }, secret: 'tank', shooterSkin: 'b', swarm: ['BAT', 'HOPPER', 'SLIME'],
        tip: '水晶深谷斷橋多，善用二段跳飛越！掉下去會扣血並回到安全點',
        sky: ['#0B061B', '#1C113B', '#362066'], fog: 0x1E1240, sun: 0xA78BFA,
        light: { amb: 0x9F8FEF, hemi: 0x301B5C, dir: 0xA5F3FC, int: 1.25 },
        road: { top: 0x8B6FE0, body: 0x2F1F59, trim: 0x5EEAD4, stripe: 0xC4B5FD },
        pal: { a: [0xA78BFA, 0x4C1D95, 0xEDE9FE], b: [0x34D399, 0x065F46, 0xD1FAE5] },
        prop: 'crystal', ambient: { type: 'sparkle', col: [0x5EEAD4, 0xE879F9, 0xC4B5FD] }
    },
    {
        id: 6, name: '【極凍雪魔】BOSS戰', track: 's6', len: 124, gaps: 3, slides: 0,
        foes: { SLIME: 3, BAT: 3 }, boss: 'ICE_BOSS', reward: 'ICE', swarm: ['SLIME', 'BAT'],
        tip: '雪魔怕火！點「換武器」換成 🔥 烈焰火球傷害加倍！',
        sky: ['#041242', '#0D4384', '#3896D4'], fog: 0x1E5E9E, sun: 0x90F7EC,
        light: { amb: 0xC2EEFF, hemi: 0x2F7AB8, dir: 0xFFFFFF, int: 1.3 },
        road: { top: 0xDFF6FF, body: 0x2C6FA8, trim: 0x72EFDD, stripe: 0xFFFFFF },
        pal: { a: [0x93C5FD, 0x1E3A8A, 0xDBEAFE], b: [0x67E8F9, 0x155E75, 0xECFEFF] },
        prop: 'ice', ambient: { type: 'snow', col: [0xFFFFFF, 0xD8F8FF] }
    },
    {
        id: 7, name: '天空浮島', track: 's7', len: 172, gaps: 7, slides: 2,
        foes: { DIVER: 5, BAT: 3, SLIME: 3, SHOOTER: 2 }, secret: 'GLOVES', swarm: ['DIVER', 'BAT', 'SLIME'],
        tip: '雲端浮島間有空隙，空中二段跳可以飛更遠！小心俯衝鳥！',
        sky: ['#2D9BF0', '#8AD4FF', '#F2FBFF'], fog: 0xB8E6FF, sun: 0xFFF9C4,
        light: { amb: 0xE0F5FF, hemi: 0x8CD8FF, dir: 0xFFFBEA, int: 1.3 },
        road: { top: 0x78D68D, body: 0x8A755E, trim: 0xFFF3B0, stripe: 0xA8E8B5 },
        pal: { a: [0xF8FAFC, 0x64748B, 0xFDE68A], b: [0x60A5FA, 0x1E3A8A, 0xFDE68A] },
        prop: 'sky', ambient: { type: 'petal', col: [0xFFFFFF, 0xFFF9C4, 0xA5F3FC] }
    },
    {
        id: 8, name: '疾走要塞', track: 's8', len: 178, gaps: 6, slides: 3,
        foes: { CHARGER: 4, SHOOTER: 4, SLIME: 3, BAT: 3 }, secret: 'HELMET', swarm: ['SLIME', 'BAT', 'HOPPER'],
        tip: '齒輪要塞裡砲台會鎖定你，看到紅光閃爍就快側移閃避！',
        sky: ['#1A1C24', '#3E2B35', '#783434'], fog: 0x3B2A32, sun: 0xFF7B54,
        light: { amb: 0xBFC6D9, hemi: 0x4A3038, dir: 0xFFD4A3, int: 1.2 },
        road: { top: 0x8E95A8, body: 0x3B3F4C, trim: 0xFF5964, stripe: 0xFFD166 },
        pal: { a: [0x9CA3AF, 0x374151, 0xFCA5A5], b: [0x6B7280, 0x111827, 0xF87171] },
        prop: 'fortress', ambient: { type: 'ember', col: [0xFFB703, 0xFF6B35] }
    },
    {
        id: 9, name: '【轟雷魔像】BOSS戰', track: 's9', len: 124, gaps: 3, slides: 0,
        foes: { BAT: 3, SHOOTER: 3 }, boss: 'THUNDER_BOSS', reward: 'THUNDER', swarm: ['BAT', 'SLIME'],
        tip: '轟雷魔像怕冰！換成 ❄️ 冰晶飛輪，注意地上黃色落雷光柱！',
        sky: ['#080C1C', '#1A2240', '#313C66'], fog: 0x1B223D, sun: 0xFFE66D,
        light: { amb: 0x99AEFF, hemi: 0x262F54, dir: 0xE2EEFF, int: 1.25 },
        road: { top: 0x6E7AC0, body: 0x2D3354, trim: 0xFFE66D, stripe: 0x9BA7E8 },
        pal: { a: [0xFDE047, 0x854D0E, 0xFEF9C3], b: [0xFBBF24, 0x78350F, 0xFEF3C7] },
        prop: 'storm', ambient: { type: 'rain', col: [0xB8D0FF, 0xFFFFFF] }
    },
    {
        id: 10, name: '【終極暗黑魔王】決戰', track: 's10', len: 132, gaps: 3, slides: 0,
        foes: { CHARGER: 3, BAT: 3, SLIME: 3 }, secret: 'tank', boss: 'FINAL_BOSS', reward: null, swarm: ['SLIME', 'BAT', 'HOPPER'],
        tip: '爸爸就被關在魔王後面！魔王怕雷 ⚡，全力出擊救爸爸！',
        sky: ['#0D0020', '#2D073E', '#6B1252'], fog: 0x330938, sun: 0xE63956,
        light: { amb: 0xDA9EFF, hemi: 0x450B42, dir: 0xFF9EBB, int: 1.3 },
        road: { top: 0xC2255C, body: 0x3D0B2E, trim: 0xFFD166, stripe: 0xFF70A6 },
        pal: { a: [0xA855F7, 0x3B0764, 0xF0ABFC], b: [0xEC4899, 0x500724, 0xFBCFE8] },
        prop: 'castle', ambient: { type: 'ember', col: [0xC77DFF, 0xFF4D6D, 0xFFD166] }
    }
];

/**
 * 產生第 n 關的完整 3D 幾何配置資料
 * 注意：z 從 0 往負方向延伸到 -len
 */
export function buildLevelData(n) {
    const T = LEVELS[n];
    const isBoss = !!T.boss;
    const len = T.len;
    const rnd = mulberry32(n * 7919 + 37);

    const runEnd = isBoss ? len - ARENA_LEN : len; // 主跑道終點 (正數距離，實際 z = -runEnd)
    const gapLen = 5.4;                             // 跳得過（單跳約 7.2，二段跳約 13）
    const gCount = T.gaps;
    const segLen = (runEnd - gCount * gapLen) / (gCount + 1);

    const platforms = []; // { x, y, z, w, h, d, isGround?, isArena?, isSlideBar?, isElevated? }
    const segs = [];      // { zStart (較接近0), zEnd (較負) }

    // 1. 主路面段（每段之間留出 gapLen 跳躍空隙）
    for (let i = 0; i <= gCount; i++) {
        const d0 = i * (segLen + gapLen);
        const d1 = (i === gCount && !isBoss) ? len : (i === gCount ? runEnd : d0 + segLen);
        const segD = d1 - d0;
        const zCenter = -(d0 + segD / 2);
        platforms.push({
            x: 0, y: -0.75, z: zCenter, w: ROAD_W, h: 1.5, d: segD,
            topY: 0, isGround: true
        });
        segs.push({ d0, d1, z0: -d0, z1: -d1 });
    }

    // 2. Boss 競技場（寬敞的圓角方台，讓玩家左右繞開彈幕）
    let arena = null;
    if (isBoss) {
        const zCenter = -(runEnd + ARENA_LEN / 2);
        platforms.push({
            x: 0, y: -0.85, z: zCenter, w: ARENA_W, h: 1.7, d: ARENA_LEN + 2,
            topY: 0, isGround: true, isArena: true
        });
        arena = {
            zFront: -runEnd - 1.5,
            zBack: -(runEnd + ARENA_LEN) + 2.0,
            halfW: ARENA_W / 2 - 0.8
        };
        // 競技場內左右兩個可跳上去躲震地波的高台
        platforms.push(
            { x: -5.2, y: 1.65, z: -(runEnd + 10.5), w: 3.4, h: 0.5, d: 3.8, topY: 1.9, isElevated: true },
            { x: 5.2, y: 1.65, z: -(runEnd + 10.5), w: 3.4, h: 0.5, d: 3.8, topY: 1.9, isElevated: true }
        );
    }

    const limitD = isBoss ? runEnd - 5 : len - 11;
    const busyD = [];
    const isFreeD = (a, b) => !busyD.some(r => a < r[1] + 2.5 && b > r[0] - 2.5);

    // 缺口前後留出起跳淨空
    for (let i = 0; i < segs.length - 1; i++) {
        busyD.push([segs[i].d1 - 4.5, segs[i + 1].d0 + 3.0]);
    }

    // 3. 滑行門（懸在空中 y = 1.25 ~ 3.2，下方剛好讓滑行鑽過，也可以跳過）
    const slideGates = [];
    const wideSegs = segs.filter(s => (s.d1 - s.d0) >= 16 && s.d0 + 7 < limitD);
    const cand = wideSegs.length ? wideSegs : segs;
    const usedSeg = new Set();
    for (let s = 0; s < T.slides; s++) {
        const k = Math.min(cand.length - 1, Math.floor((s + 0.5) * cand.length / T.slides));
        if (usedSeg.has(k)) continue;
        usedSeg.add(k);
        const sg = cand[k];
        const dMid = (sg.d0 + sg.d1) / 2;
        if (dMid < 14 || dMid > limitD - 4) continue;
        const gate = { x: 0, y: 2.1, z: -dMid, w: ROAD_W - 0.2, h: 1.5, d: 2.2, bottomY: 1.35, topY: 2.85, isSlideBar: true };
        platforms.push(gate);
        slideGates.push(gate);
        busyD.push([dMid - 4.5, dMid + 4.5]);
    }

    // 4. 隱藏裝備膠囊（兩階浮空台，單跳兩段或二段跳都能輕鬆拿到）
    const items = [];
    if (T.secret) {
        const cs = segs.filter(s => (s.d1 - s.d0) >= 16 && s.d0 > 20 && s.d1 < limitD - 6);
        const sg = cs.length ? cs[Math.floor(cs.length * 0.45)] : segs[Math.min(1, segs.length - 1)];
        if (sg) {
            const dMid = clamp((sg.d0 + sg.d1) / 2, sg.d0 + 6, sg.d1 - 6);
            const side = rnd() < 0.5 ? -2.3 : 2.3;
            platforms.push(
                { x: side, y: 1.75, z: -(dMid - 4.2), w: 3.6, h: 0.45, d: 3.4, topY: 1.98, isElevated: true },
                { x: side, y: 3.35, z: -(dMid + 1.0), w: 3.8, h: 0.45, d: 4.0, topY: 3.58, isElevated: true }
            );
            items.push({ id: 's' + n + T.secret, kind: T.secret, x: side, y: 4.55, z: -(dMid + 1.0) });
            busyD.push([dMid - 7, dMid + 5]);
        }
    }

    // 5. 空中趣味平台與補血愛心
    const pickups = [];
    for (let d = 18, idx = 0; d < limitD - 8; d += 15 + (idx % 3) * 3, idx++) {
        if (!isFreeD(d - 2.5, d + 2.5)) continue;
        const side = (idx % 2 === 0 ? -2.5 : 2.5);
        const topY = 1.8 + (idx % 3) * 0.35;
        platforms.push({ x: side, y: topY - 0.22, z: -d, w: 3.5, h: 0.44, d: 3.6, topY, isElevated: true });
        busyD.push([d - 2.5, d + 2.5]);
        if (idx % 2 === 1) {
            pickups.push({ x: side, y: topY + 0.85, z: -d, amt: 4, still: true });
        }
    }
    if (isBoss) {
        pickups.push({ x: 0, y: 0.9, z: -(runEnd + 4.0), amt: 5, still: true });
    }

    // 6. 檢查點旗幟
    const flags = [];
    const flagDs = isBoss ? [runEnd * 0.5, runEnd + 1.8] : [len * 0.34, len * 0.67];
    for (const fd of flagDs) {
        const sg = segs.find(s => fd >= s.d0 + 2 && fd <= s.d1 - 2) ||
            segs.reduce((b, s) => Math.abs((s.d0 + s.d1) / 2 - fd) < Math.abs((b.d0 + b.d1) / 2 - fd) ? s : b, segs[0]);
        const clampedD = (isBoss && fd > runEnd) ? fd : clamp(fd, sg.d0 + 2.5, sg.d1 - 2.5);
        flags.push({ z: -clampedD, on: false });
    }

    // 7. 敵人配置（沿著主跑道分散在左右車道與安全地面上）
    const foeKinds = [];
    for (const [k, c] of Object.entries(T.foes)) {
        for (let i = 0; i < c; i++) foeKinds.push(k);
    }
    for (let i = foeKinds.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [foeKinds[i], foeKinds[j]] = [foeKinds[j], foeKinds[i]];
    }
    const enemies = [];
    const placedD = [];
    const loD = 16, hiD = isBoss ? runEnd - 6 : len - 14;
    for (const kind of foeKinds) {
        const def = ENEMY_DEFS[kind];
        let placed = null;
        for (let attempt = 0; attempt < 60; attempt++) {
            let d, sg = null;
            if (def.fly) {
                d = loD + rnd() * (hiD - loD);
            } else {
                sg = segs[Math.floor(rnd() * segs.length)];
                const a = Math.max(sg.d0 + 2, loD), b = Math.min(sg.d1 - 2, hiD);
                if (b <= a) continue;
                d = a + rnd() * (b - a);
            }
            if (placedD.some(pd => Math.abs(pd - d) < 5.2)) continue;
            if (!def.fly && slideGates.some(g => Math.abs(-g.z - d) < 3.6)) continue;
            placedD.push(d);
            placed = { d, sg };
            break;
        }
        if (!placed) continue;
        const x = (rnd() - 0.5) * (ROAD_W - 2.6);
        const y = def.fly ? 2.1 + rnd() * 1.4 : 0;
        const pal = kind === 'SHOOTER' ? T.pal.b : T.pal.a;
        const skin = kind === 'SHOOTER' ? (T.shooterSkin || 'a') : (rnd() < 0.35 ? 'b' : 'a');
        enemies.push({
            kind, x, y, z: -placed.d, pal, skin,
            segZ: placed.sg ? [placed.sg.z0 - 1.0, placed.sg.z1 + 1.0] : [-loD, -hiD],
            xMin: -(ROAD_W / 2 - 1.1), xMax: (ROAD_W / 2 - 1.1)
        });
    }

    // 8. Boss 設定
    let boss = null;
    if (isBoss) {
        boss = {
            type: T.boss,
            x: 0, y: 0, z: -(runEnd + ARENA_LEN - 6.5),
            arena
        };
    }

    // 9. 終點傳送門 & 第 10 關被關起來的爸爸
    const goal = { x: 0, y: 0, z: -(len - 3.2) };
    const dadCage = (n === 10) ? { x: 0, y: 0, z: -(len - 2.2) } : null;

    return {
        id: n, name: T.name, len, runEnd, theme: T, isBossStage: isBoss,
        reward: T.reward || null,
        platforms, segs, slideGates, items, pickups, flags, enemies, boss, arena, goal, dadCage
    };
}
