// ============================================================
// Q妹救爸記 3D — 日系動漫 Cel-Shaded 3D 模型、材質、天空盒、場景道具
// ============================================================
import * as THREE from '../lib/three.module.min.js';
import { WEAPON_TYPES, EQUIP, mulberry32 } from './audio.js';
import { ROAD_W, ARENA_W } from './stages.js';

// ---------- 1. 動漫賽璐珞色階貼圖（4 階銳利色塊） ----------
let _toonGrad = null;
export function getToonGradient() {
    if (_toonGrad) return _toonGrad;
    const data = new Uint8Array([
        85, 85, 85, 255,
        155, 155, 155, 255,
        215, 215, 215, 255,
        255, 255, 255, 255
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _toonGrad = tex;
    return tex;
}

export function toonMat(color, extra = {}) {
    return new THREE.MeshToonMaterial({
        color,
        gradientMap: getToonGradient(),
        ...extra
    });
}

const OUTLINE_MAT_CACHE = new Map();
export function getOutlineMat(color = 0x1A1026) {
    if (!OUTLINE_MAT_CACHE.has(color)) {
        OUTLINE_MAT_CACHE.set(color, new THREE.MeshBasicMaterial({
            color,
            side: THREE.BackSide
        }));
    }
    return OUTLINE_MAT_CACHE.get(color);
}

// 替 3D 物件加上動漫黑色描邊（Inverted Hull）
export function addOutline(mesh, scale = 1.07, color = 0x1A1026) {
    const out = new THREE.Mesh(mesh.geometry, getOutlineMat(color));
    out.scale.setScalar(scale);
    mesh.add(out);
    return out;
}

// ---------- 2. 地面柔和陰影貼圖（讓 3D 跳躍高度一目了然） ----------
let _shadowTex = null;
export function createDropShadow(radius = 0.85, opacity = 0.42) {
    if (!_shadowTex) {
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        const g = c.getContext('2d');
        const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
        gr.addColorStop(0, 'rgba(10,8,24,0.85)');
        gr.addColorStop(0.65, 'rgba(10,8,24,0.45)');
        gr.addColorStop(1, 'rgba(10,8,24,0)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 64, 64);
        _shadowTex = new THREE.CanvasTexture(c);
    }
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
        map: _shadowTex,
        transparent: true,
        opacity,
        depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 2;
    return m;
}

// ---------- 3. Q妹動漫表情貼圖（Canvas 繪製大眼＋腮紅＋情緒切換） ----------
const FACE_TEX = {};
function getQGirlFaceTexture(expr = 'happy') {
    if (FACE_TEX[expr]) return FACE_TEX[expr];
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFE4D2';
    ctx.fillRect(0, 0, 256, 256);

    // 腮紅（過關笑臉更紅潤）
    const big = expr === 'cheer' || expr === 'wink';
    ctx.fillStyle = big ? 'rgba(255, 105, 140, 0.62)' : 'rgba(255, 118, 152, 0.5)';
    ctx.beginPath(); ctx.ellipse(66, 162, 23, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(190, 162, 23, 13, 0, 0, Math.PI * 2); ctx.fill();

    const eyeCol = expr === 'super' ? '#0F766E' : '#231629';
    const eyeHi = expr === 'super' ? '#6EE7B7' : '#FF77A8';

    // ---- 依照片畫的臉：笑起來瞇成彎月的眼睛、露牙齒的大笑 ----
    const SKIN = '#FFE4D2';
    const brows = () => {
        ctx.strokeStyle = '#3A2418'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(74, 96); ctx.quadraticCurveTo(90, 89, 106, 95); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(150, 95); ctx.quadraticCurveTo(166, 89, 182, 96); ctx.stroke();
    };
    const nose = () => {
        ctx.strokeStyle = '#E2A48C'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(128, 148, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    };
    // 張開的眼睛：深咖啡瞳孔＋大反光，下眼皮往上推＝笑眼
    const openEye = (ex, sparkle) => {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.ellipse(ex, 128, 21, 24, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2A1A14';
        ctx.beginPath(); ctx.ellipse(ex, 131, 16, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6B4330';
        ctx.beginPath(); ctx.ellipse(ex, 140, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(ex - 6, 120, sparkle ? 8.5 : 7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex + 7, 137, 3.5, 0, Math.PI * 2); ctx.fill();
        if (sparkle) { ctx.beginPath(); ctx.arc(ex + 5, 117, 3, 0, Math.PI * 2); ctx.fill(); }
        // 下眼皮往上推（笑眼）
        ctx.fillStyle = SKIN;
        ctx.beginPath(); ctx.ellipse(ex, 160, 27, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#E8B49C'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(ex, 168, 24, 1.28 * Math.PI, 1.72 * Math.PI); ctx.stroke();
        // 上睫毛
        ctx.strokeStyle = '#1A1026'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ex, 127, 22, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
        ctx.lineWidth = 4;
        const ox = ex < 128 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(ex + ox * 20, 116); ctx.lineTo(ex + ox * 27, 110); ctx.stroke();
    };
    // 瞇成彎月的笑眼（^ ^）
    const smileEye = (ex) => {
        ctx.strokeStyle = '#2A1A14'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(ex, 140, 18, 1.12 * Math.PI, 1.88 * Math.PI); ctx.stroke();
        ctx.lineWidth = 4;
        const ox = ex < 128 ? -1 : 1;
        ctx.beginPath(); ctx.moveTo(ex + ox * 17, 132); ctx.lineTo(ex + ox * 24, 127); ctx.stroke();
    };
    // 露出上排牙齒的大笑嘴（張得越開越興奮）
    const grin = (w, deep, tongue) => {
        const l = 128 - w, r = 128 + w, top = 168;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(l, top - 3);
        ctx.quadraticCurveTo(128, top + 4, r, top - 3);
        ctx.quadraticCurveTo(r - 2, top + deep, 128, top + deep);
        ctx.quadraticCurveTo(l + 2, top + deep, l, top - 3);
        ctx.closePath();
        ctx.fillStyle = '#8C2B3A'; ctx.fill();
        ctx.clip();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(l - 2, top - 6, w * 2 + 4, 11);
        if (tongue) {
            ctx.fillStyle = '#FF8FA3';
            ctx.beginPath(); ctx.ellipse(128, top + deep - 2, w * 0.55, deep * 0.32, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        ctx.strokeStyle = '#6B1F2C'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(l, top - 3);
        ctx.quadraticCurveTo(128, top + 4, r, top - 3);
        ctx.quadraticCurveTo(r - 2, top + deep, 128, top + deep);
        ctx.quadraticCurveTo(l + 2, top + deep, l, top - 3);
        ctx.stroke();
    };
    const star = (x, y, s, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y);
        ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y);
        ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
    };
    const blushLines = () => {
        ctx.strokeStyle = '#FF6F91'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        for (const bx of [66, 190]) for (const d of [-9, 0, 9]) {
            ctx.beginPath(); ctx.moveTo(bx + d - 3, 167); ctx.lineTo(bx + d + 3, 157); ctx.stroke();
        }
    };

    if (expr === 'cheer') {
        brows(); nose();
        smileEye(90); smileEye(166);
        grin(26, 30, true);
        blushLines();
        // 星星放在臉的內側（太靠邊會被兩側頭髮蓋住）
        star(56, 104, 8, '#FFD84D'); star(200, 100, 7, '#FFD84D'); star(208, 118, 4, '#FFFFFF');
    } else if (expr === 'wink') {
        brows(); nose();
        openEye(90, true); smileEye(166);
        grin(22, 24, true);
        blushLines();
        // 眨眼那邊冒出的小愛心
        ctx.fillStyle = '#FF5E97';
        const hx = 196, hy = 104, hs = 0.6;
        ctx.beginPath();
        ctx.moveTo(hx, hy + 6 * hs);
        ctx.bezierCurveTo(hx, hy - 4 * hs, hx + 14 * hs, hy - 4 * hs, hx + 14 * hs, hy + 5 * hs);
        ctx.bezierCurveTo(hx + 14 * hs, hy - 4 * hs, hx + 28 * hs, hy - 4 * hs, hx + 28 * hs, hy + 6 * hs);
        ctx.bezierCurveTo(hx + 28 * hs, hy + 15 * hs, hx + 14 * hs, hy + 21 * hs, hx + 14 * hs, hy + 26 * hs);
        ctx.bezierCurveTo(hx + 14 * hs, hy + 21 * hs, hx, hy + 15 * hs, hx, hy + 6 * hs);
        ctx.fill();
    } else if (expr === 'happy') {
        brows(); nose();
        openEye(90, false); openEye(166, false);
        grin(20, 18, false);
    } else if (expr === 'hurt') {
        ctx.strokeStyle = '#231629'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(74, 112); ctx.lineTo(106, 128); ctx.lineTo(74, 144);
        ctx.moveTo(182, 112); ctx.lineTo(150, 128); ctx.lineTo(182, 144);
        ctx.stroke();
        // 波浪嘴
        ctx.strokeStyle = '#E05A47'; ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(108, 174); ctx.quadraticCurveTo(118, 162, 128, 174); ctx.quadraticCurveTo(138, 186, 148, 174);
        ctx.stroke();
    } else if (expr === 'battle' || expr === 'super') {
        for (const ex of [92, 164]) {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.ellipse(ex, 126, 22, 26, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = eyeCol;
            ctx.beginPath(); ctx.ellipse(ex, 128, 16, 21, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = eyeHi;
            ctx.beginPath(); ctx.ellipse(ex, 138, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.arc(ex - 6, 118, 7, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(ex + 6, 136, 3.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#1A1026'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.arc(ex, 124, 22, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        }
        // 認真眉毛
        ctx.strokeStyle = expr === 'super' ? '#B45309' : '#2D1F17'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(72, 92); ctx.lineTo(112, 102);
        ctx.moveTo(184, 92); ctx.lineTo(144, 102);
        ctx.stroke();
        // 吶喊小嘴
        ctx.fillStyle = '#E6496D';
        ctx.beginPath(); ctx.ellipse(128, 174, 12, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FF9FB2';
        ctx.beginPath(); ctx.ellipse(128, 180, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
        // 可愛元氣大眼
        for (const ex of [92, 164]) {
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.ellipse(ex, 126, 23, 27, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#2B1B3D';
            ctx.beginPath(); ctx.ellipse(ex, 128, 17, 22, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FF7EB6';
            ctx.beginPath(); ctx.ellipse(ex, 139, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath(); ctx.arc(ex - 6, 117, 8, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(ex + 6, 136, 4, 0, Math.PI * 2); ctx.fill();
            // 上睫毛
            ctx.strokeStyle = '#1A1026'; ctx.lineWidth = 7; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(ex, 124, 23, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        }
        // 開心笑嘴
        ctx.strokeStyle = '#D94862'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(128, 165, 14, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    FACE_TEX[expr] = tex;
    return tex;
}

// ---------- 4. 主角：3D 日系動漫 Q妹（完整骨架＋裝備視覺＋超級Q妹翅膀氣場） ----------
export function createQGirl() {
    const root = new THREE.Group();
    const rig = new THREE.Group(); // 動畫骨架（翻滾、蹲低、跑步晃動）
    root.add(rig);

    const skinMat = toonMat(0xFFE4D2);
    const hairMat = toonMat(0x2F1E18);
    const dressMat = toonMat(WEAPON_TYPES.NORMAL.hex);
    const collarMat = toonMat(0xFFFFFF);
    const ribbonMat = toonMat(0xFFE66D);
    const shoeMat = toonMat(0xFFFFFF);
    const bottleCapMat = toonMat(WEAPON_TYPES.NORMAL.bottleHex);

    // 雙腿
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.24, 6, 10);
    const shoeGeo = new THREE.BoxGeometry(0.24, 0.14, 0.34);

    const makeLeg = (sx) => {
        const pivot = new THREE.Group();
        pivot.position.set(sx * 0.18, 0.48, 0);
        const leg = new THREE.Mesh(legGeo, skinMat);
        leg.position.y = -0.22;
        addOutline(leg, 1.12);
        pivot.add(leg);
        const shoe = new THREE.Mesh(shoeGeo, shoeMat);
        shoe.position.set(0, -0.41, -0.05);
        addOutline(shoe, 1.1);
        pivot.add(shoe);
        // 疾風靴小翅膀
        const wingGeo = new THREE.ConeGeometry(0.08, 0.24, 4);
        wingGeo.rotateX(Math.PI * 0.45);
        const bootWing = new THREE.Mesh(wingGeo, toonMat(0xFFFFFF, { emissive: 0xFFE66D, emissiveIntensity: 0.25 }));
        bootWing.position.set(sx * 0.15, -0.37, 0.08);
        bootWing.visible = false;
        pivot.add(bootWing);
        return { pivot, shoe, bootWing };
    };
    const legL = makeLeg(-1);
    const legR = makeLeg(1);
    rig.add(legL.pivot, legR.pivot);

    // 洋裝身體（百褶動漫連身裙）
    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.78, 0);
    rig.add(bodyGroup);

    const skirtGeo = new THREE.ConeGeometry(0.46, 0.72, 12);
    const skirt = new THREE.Mesh(skirtGeo, dressMat);
    skirt.position.y = 0.02;
    addOutline(skirt, 1.07);
    bodyGroup.add(skirt);

    // 可愛白色水手領
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.16, 12), collarMat);
    collar.position.y = 0.28;
    addOutline(collar, 1.08);
    bodyGroup.add(collar);

    // 蝴蝶結（胸口＋背後大蝴蝶結，追尾視角超好看！）
    const bowGeo = new THREE.BoxGeometry(0.32, 0.15, 0.1);
    const backBow = new THREE.Mesh(bowGeo, toonMat(0xFF5E97));
    backBow.position.set(0, 0.08, 0.34);
    addOutline(backBow, 1.1);
    bodyGroup.add(backBow);

    // 裝備：守護護甲（胸甲＋背甲＋肩甲）
    const equipArmor = new THREE.Group();
    const chestPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.35, 0.34, 10), toonMat(0xC9D8EE, { emissive: 0x4CC9F0, emissiveIntensity: 0.15 }));
    chestPlate.position.y = 0.16;
    addOutline(chestPlate, 1.07);
    const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.08, 10), toonMat(0xFFD166));
    goldBand.position.y = 0.12;
    equipArmor.add(chestPlate, goldBand);
    for (const sx of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), toonMat(0x4CC9F0));
        pauldron.position.set(sx * 0.32, 0.28, 0);
        addOutline(pauldron, 1.1);
        equipArmor.add(pauldron);
    }
    equipArmor.visible = false;
    bodyGroup.add(equipArmor);

    // 左右手（右手拿神奇水壺！）
    const armGeo = new THREE.CapsuleGeometry(0.09, 0.28, 6, 8);
    const armL = new THREE.Group();
    armL.position.set(-0.34, 0.26, 0);
    const armLMesh = new THREE.Mesh(armGeo, skinMat);
    armLMesh.position.y = -0.18;
    addOutline(armLMesh, 1.14);
    armL.add(armLMesh);
    bodyGroup.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.34, 0.26, 0);
    const armRMesh = new THREE.Mesh(armGeo, skinMat);
    armRMesh.position.y = -0.18;
    addOutline(armRMesh, 1.14);
    armR.add(armRMesh);

    // 裝備：蓄力手套
    const equipGlove = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.2, 10), toonMat(0xFF5E97, { emissive: 0xFF5E97, emissiveIntensity: 0.3 }));
    equipGlove.position.set(0, -0.26, -0.02);
    addOutline(equipGlove, 1.1);
    equipGlove.visible = false;
    armR.add(equipGlove);

    // 神奇水壺（Magic Water Bottle Blaster）
    const bottleGroup = new THREE.Group();
    bottleGroup.position.set(0.06, -0.32, -0.26);
    bottleGroup.rotation.x = Math.PI * 0.48;
    const bottleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 12), toonMat(0xD8EEFF, { transparent: true, opacity: 0.9 }));
    addOutline(bottleBody, 1.09);
    const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), bottleCapMat);
    bottleCap.position.y = -0.21;
    addOutline(bottleCap, 1.09);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), bottleCapMat);
    nozzle.position.y = -0.3;
    bottleGroup.add(bottleBody, bottleCap, nozzle);
    armR.add(bottleGroup);

    // 水壺前端集氣光球
    const chargeOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 12, 10),
        new THREE.MeshBasicMaterial({ color: 0x4CC9F0, transparent: true, opacity: 0.85 })
    );
    chargeOrb.position.set(0.06, -0.32, -0.62);
    chargeOrb.visible = false;
    armR.add(chargeOrb);
    bodyGroup.add(armR);

    // 頭部（Q版大頭日系動漫比例）
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.78, 0);
    bodyGroup.add(headGroup);

    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), skinMat);
    addOutline(headSphere, 1.06);
    headGroup.add(headSphere);

    // 動漫臉部曲面（朝向 -Z 前方）
    const faceGeo = new THREE.SphereGeometry(0.468, 16, 14, Math.PI * 1.18, Math.PI * 0.64, Math.PI * 0.24, Math.PI * 0.56);
    const faceMat = new THREE.MeshBasicMaterial({ map: getQGirlFaceTexture('happy') });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    headGroup.add(faceMesh);

    // 頭髮（依照片：黑色長直髮＋齊瀏海＋兩側髮絲垂到胸前）
    // 臉在 -Z 方向（phi = 1.5π）；頭髮一律避開臉的正面，臉才不會被蓋住
    hairMat.side = THREE.DoubleSide;
    const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.495, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.36), hairMat);
    hairDome.position.y = 0.04;
    addOutline(hairDome, 1.05);
    headGroup.add(hairDome);
    // 兩側＋後面往下包，正面留出臉（前方 ±40° 不蓋）
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.495, 18, 6, Math.PI * 1.72, Math.PI * 1.56, Math.PI * 0.34, Math.PI * 0.32), hairMat);
    sideHair.position.y = 0.04;
    headGroup.add(sideHair);

    // 後腦層次（追尾視角最常看到，做得立體飽滿！）
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.49, 16, 12, -Math.PI * 0.15, Math.PI * 1.3, Math.PI * 0.35, Math.PI * 0.45), hairMat);
    backHair.position.set(0, 0.01, 0.02);
    headGroup.add(backHair);

    // ===== 兩種人物造型（可在選單切換）=====
    // photo：依照片的長直髮＋齊瀏海＋胸前髮絲；classic：原版雙馬尾＋黃色緞帶
    const photoHair = new THREE.Group();
    const classicHair = new THREE.Group();
    headGroup.add(photoHair, classicHair);

    // 長直髮：從後腦一路垂到背中間，髮尾一撮一撮
    const longHair = new THREE.Group();
    const longBack = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.52, 0.95, 18, 1, true, -Math.PI * 0.4, Math.PI * 0.8), hairMat);
    longBack.position.set(0, -0.42, 0.04);
    longHair.add(longBack);
    for (let i = -3; i <= 3; i++) {
        const a = i * 0.12 * Math.PI;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 5), hairMat);
        tip.position.set(Math.sin(a) * 0.5, -0.95, 0.04 + Math.cos(a) * 0.5);
        tip.rotation.x = Math.PI;
        longHair.add(tip);
    }
    photoHair.add(longHair);

    // 齊瀏海：一片貼著額頭的弧面＋下緣小髮束，停在眉毛上面
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.505, 16, 5, Math.PI * 1.2, Math.PI * 0.6, Math.PI * 0.12, Math.PI * 0.27), hairMat);
    fringe.position.y = 0.02;
    photoHair.add(fringe);
    for (let i = -4; i <= 4; i++) {
        const phi = Math.PI * (1.5 + i * 0.052);
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.1, 5), hairMat);
        bang.position.set(-Math.cos(phi) * 0.472, 0.165, Math.sin(phi) * 0.472);
        bang.rotation.y = -(phi - Math.PI * 1.5);
        bang.rotation.x = Math.PI + 0.22;
        photoHair.add(bang);
    }
    // 黃色小髮夾（點綴）
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), ribbonMat);
    clip.position.set(0.3, 0.27, -0.36);
    clip.rotation.set(0.6, -0.5, 0.35);
    addOutline(clip, 1.15);
    photoHair.add(clip);

    // 兩側垂到胸前的長髮絲（跑步時會擺動）
    const makeFrontLock = (sx) => {
        const pivot = new THREE.Group();
        pivot.position.set(sx * 0.41, -0.02, -0.14);
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.5, 4, 8), hairMat);
        lock.position.set(sx * 0.03, -0.33, -0.03);
        lock.rotation.z = sx * 0.06;
        addOutline(lock, 1.1);
        pivot.add(lock);
        return pivot;
    };
    const lockL = makeFrontLock(-1);
    const lockR = makeFrontLock(1);
    photoHair.add(lockL, lockR);

    // ---- 原版：尖尖瀏海＋動態雙馬尾（黃色緞帶）----
    for (let i = -2; i <= 2; i++) {
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 6), hairMat);
        bang.position.set(i * 0.12, 0.24, -0.42 + Math.abs(i) * 0.04);
        bang.rotation.x = Math.PI + 0.18;
        bang.rotation.z = -i * 0.1;
        classicHair.add(bang);
    }
    const makeTwinTail = (sx) => {
        const pivot = new THREE.Group();
        pivot.position.set(sx * 0.46, 0.12, 0.12);
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.045, 6, 10), ribbonMat);
        ribbon.rotation.y = Math.PI / 2;
        pivot.add(ribbon);
        const tail1 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), hairMat);
        tail1.scale.set(0.85, 1.45, 0.9);
        tail1.position.set(sx * 0.16, -0.22, 0.08);
        tail1.rotation.z = sx * 0.35;
        addOutline(tail1, 1.08);
        pivot.add(tail1);
        const tail2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), hairMat);
        tail2.position.set(sx * 0.26, -0.52, 0.14);
        tail2.rotation.z = Math.PI + sx * 0.25;
        addOutline(tail2, 1.08);
        pivot.add(tail2);
        return pivot;
    };
    const tailL = makeTwinTail(-1);
    const tailR = makeTwinTail(1);
    classicHair.add(tailL, tailR);

    // 超級Q妹沖天金髮
    const superSpikes = new THREE.Group();
    const spikeMat = toonMat(0xFFD84D, { emissive: 0xFFAE00, emissiveIntensity: 0.35 });
    const spikeDefs = [
        [0, 0.65, 0.04, 0, 0, 0.22, 0.68],
        [-0.25, 0.56, 0.08, 0.1, 0.38, 0.18, 0.55],
        [0.25, 0.56, 0.08, 0.1, -0.38, 0.18, 0.55],
        [-0.38, 0.38, 0.16, 0.2, 0.68, 0.16, 0.46],
        [0.38, 0.38, 0.16, 0.2, -0.68, 0.16, 0.46],
        [0, 0.52, 0.28, -0.45, 0, 0.19, 0.52]
    ];
    for (const [x, y, z, rx, rz, r, h] of spikeDefs) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), spikeMat);
        sp.position.set(x, y, z);
        sp.rotation.set(rx, 0, rz);
        addOutline(sp, 1.08, 0x92400E);
        superSpikes.add(sp);
    }
    superSpikes.visible = false;
    headGroup.add(superSpikes);

    // 裝備：勇氣頭盔
    const equipHelmet = new THREE.Group();
    // 頭盔只蓋頭頂（原本往下蓋到眼睛，戴上就看不到臉）
    const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.53, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.38), toonMat(0x4CC9F0, { emissive: 0x0077B6, emissiveIntensity: 0.15 }));
    helmDome.position.y = 0.05;
    addOutline(helmDome, 1.05);
    const helmCrest = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 4), toonMat(0xFFE66D, { emissive: 0xFFB703, emissiveIntensity: 0.3 }));
    helmCrest.position.set(0, 0.56, -0.18);
    helmCrest.rotation.x = -0.3;
    const helmBand = new THREE.Mesh(new THREE.TorusGeometry(0.495, 0.04, 6, 20), toonMat(0xFFE66D));
    helmBand.rotation.x = Math.PI / 2;
    helmBand.position.y = 0.245;
    equipHelmet.add(helmDome, helmCrest, helmBand);
    equipHelmet.visible = false;
    headGroup.add(equipHelmet);

    // 超級Q妹金色能量翅膀＋環形氣場
    const wingsGroup = new THREE.Group();
    wingsGroup.position.set(0, 0.18, 0.32);
    const wingMat = new THREE.MeshBasicMaterial({ color: 0xFFE66D, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const makeEnergyWing = (sx) => {
        const wPivot = new THREE.Group();
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(sx * 1.15, 0.65);
        shape.lineTo(sx * 0.9, 0.12);
        shape.lineTo(sx * 1.25, -0.18);
        shape.lineTo(sx * 0.7, -0.35);
        shape.lineTo(0, -0.2);
        shape.closePath();
        const geo = new THREE.ShapeGeometry(shape);
        const m = new THREE.Mesh(geo, wingMat);
        wPivot.add(m);
        return wPivot;
    };
    const wingL = makeEnergyWing(-1);
    const wingR = makeEnergyWing(1);
    wingsGroup.add(wingL, wingR);
    wingsGroup.visible = false;
    bodyGroup.add(wingsGroup);

    // 超級模式金色腳下氣場光環
    const auraRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.08, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xFFD400, transparent: true, opacity: 0.72 })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.25;
    auraRing.visible = false;
    root.add(auraRing);

    const auraShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.95, 2.2, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xFFE66D, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    auraShell.position.y = 1.1;
    auraShell.visible = false;
    root.add(auraShell);

    let _curExpr = 'happy';
    let _isSuper = false;
    let _curWeapon = 'NORMAL';

    function applyColors() {
        const wp = WEAPON_TYPES[_curWeapon] || WEAPON_TYPES.NORMAL;
        dressMat.color.setHex(_isSuper ? 0xFFD400 : wp.hex);
        dressMat.emissive.setHex(_isSuper ? 0xFF9F1C : 0x000000);
        dressMat.emissiveIntensity = _isSuper ? 0.35 : 0;
        hairMat.color.setHex(_isSuper ? 0xFFD84D : 0x2F1E18);
        hairMat.emissive.setHex(_isSuper ? 0xFFAE00 : 0x000000);
        hairMat.emissiveIntensity = _isSuper ? 0.3 : 0;
        bottleCapMat.color.setHex(_isSuper ? 0xFFD400 : wp.bottleHex);
    }

    let _style = 'photo';
    // 原版人物的平常表情用原本的臉（其他表情兩版共用）
    const faceKey = (expr) => (_style === 'classic' && expr === 'happy') ? 'classicHappy' : expr;

    const api = {
        root, rig, bodyGroup, headGroup, armL, armR, legL, legR, longHair,
        twinL: lockL, twinR: lockR, // 會隨跑步擺動的那兩撮頭髮（依造型切換）
        chargeOrb, wingsGroup, wingL, wingR, auraRing, auraShell, superSpikes, bottleGroup,
        // 拿到裝備特寫時要「蹦」出來的部位
        gearParts: { ARMOR: [equipArmor], HELMET: [equipHelmet], GLOVES: [equipGlove], BOOTS: [legL.bootWing, legR.bootWing] },
        get style() { return _style; },
        setStyle(s) {
            _style = s === 'classic' ? 'classic' : 'photo';
            const classic = _style === 'classic';
            photoHair.visible = !classic;
            classicHair.visible = classic;
            api.twinL = classic ? tailL : lockL;
            api.twinR = classic ? tailR : lockR;
            faceMat.map = getQGirlFaceTexture(faceKey(_curExpr));
            faceMat.needsUpdate = true;
        },
        setWeapon(id) { _curWeapon = id; applyColors(); },
        setSuper(on) {
            _isSuper = !!on;
            superSpikes.visible = _isSuper;
            wingsGroup.visible = _isSuper;
            auraRing.visible = _isSuper;
            auraShell.visible = _isSuper;
            applyColors();
        },
        setEquip(eqSet) {
            equipArmor.visible = eqSet.has('ARMOR');
            equipHelmet.visible = eqSet.has('HELMET');
            equipGlove.visible = eqSet.has('GLOVES');
            const boots = eqSet.has('BOOTS');
            legL.bootWing.visible = boots;
            legR.bootWing.visible = boots;
            shoeMat.color.setHex(boots ? 0xFF8A3D : 0xFFFFFF);
        },
        setExpression(expr) {
            if (_curExpr === expr) return;
            _curExpr = expr;
            faceMat.map = getQGirlFaceTexture(faceKey(expr));
            faceMat.needsUpdate = true;
        }
    };
    api.setStyle('photo');
    return api;
}

// ---------- 5. 六種經典敵人 3D 動漫模型 ----------
function makeAnimeEyes(zPos, yPos, spread = 0.24, r = 0.14, pupilCol = 0x111111) {
    const g = new THREE.Group();
    const wMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
    const pMat = new THREE.MeshBasicMaterial({ color: pupilCol });
    const sMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
    for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), wMat);
        w.position.set(sx * spread, yPos, zPos);
        w.scale.set(1, 1.15, 0.55);
        const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.58, 8, 8), pMat);
        p.position.set(sx * spread, yPos, zPos + r * 0.38);
        const hi = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 6, 6), sMat);
        hi.position.set(sx * spread - r * 0.22, yPos + r * 0.28, zPos + r * 0.65);
        g.add(w, p, hi);
    }
    return g;
}

export function createEnemyModel(kind, pal, skin = 'a') {
    const root = new THREE.Group();
    const cMain = pal[0], cDark = pal[1], cHi = pal[2];
    const mainMat = toonMat(cMain);
    const darkMat = toonMat(cDark);
    const hiMat = toonMat(cHi);
    const flashMats = [mainMat, darkMat, hiMat];
    const parts = {};

    if (kind === 'SLIME') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 12), mainMat);
        body.scale.set(1.05, 0.85, 1.05);
        body.position.y = 0.56;
        addOutline(body, 1.07);
        root.add(body);
        root.add(makeAnimeEyes(0.66, 0.66, 0.26, 0.15));
        if (skin === 'b') {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), hiMat);
            horn.position.y = 1.28;
            addOutline(horn, 1.1);
            root.add(horn);
        }
        parts.body = body;
    } else if (kind === 'HOPPER') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), mainMat);
        body.scale.set(1.1, 0.85, 1.0);
        body.position.y = 0.6;
        addOutline(body, 1.07);
        const belly = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), hiMat);
        belly.position.set(0, 0.48, 0.28);
        root.add(body, belly);
        // 鼓起蛙眼
        for (const sx of [-1, 1]) {
            const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mainMat);
            bulge.position.set(sx * 0.34, 1.12, 0.28);
            addOutline(bulge, 1.1);
            root.add(bulge);
        }
        root.add(makeAnimeEyes(0.45, 1.14, 0.34, 0.15));
        // 強壯蛙腿
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.62), darkMat);
        legL.position.set(-0.56, 0.2, -0.1);
        const legR = legL.clone(); legR.position.x = 0.56;
        addOutline(legL, 1.1); addOutline(legR, 1.1);
        root.add(legL, legR);
        parts.body = body; parts.legL = legL; parts.legR = legR;
    } else if (kind === 'BAT') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), mainMat);
        addOutline(body, 1.08);
        root.add(body);
        // 尖耳
        for (const sx of [-1, 1]) {
            const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.38, 5), darkMat);
            ear.position.set(sx * 0.28, 0.48, 0);
            ear.rotation.z = -sx * 0.22;
            root.add(ear);
        }
        // 紅眼睛＋可愛尖牙
        root.add(makeAnimeEyes(0.42, 0.08, 0.18, 0.11, 0xFF2E55));
        const wingGeo = new THREE.BoxGeometry(0.95, 0.08, 0.52);
        wingGeo.translate(0.47, 0, 0);
        const wingR = new THREE.Mesh(wingGeo, darkMat);
        wingR.position.set(0.32, 0.05, 0);
        addOutline(wingR, 1.09);
        const wingL = new THREE.Mesh(wingGeo, darkMat);
        wingL.scale.x = -1;
        wingL.position.set(-0.32, 0.05, 0);
        addOutline(wingL, 1.09);
        root.add(wingL, wingR);
        parts.wingL = wingL; parts.wingR = wingR;
    } else if (kind === 'DIVER') {
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), mainMat);
        body.scale.set(0.88, 0.78, 1.3);
        addOutline(body, 1.07);
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 6), toonMat(0xFFB703));
        beak.rotation.x = Math.PI / 2;
        beak.position.set(0, -0.05, 0.85);
        addOutline(beak, 1.1);
        const wingGeo = new THREE.BoxGeometry(1.05, 0.08, 0.48);
        wingGeo.translate(0.52, 0, 0);
        const wingR = new THREE.Mesh(wingGeo, darkMat); wingR.position.set(0.35, 0.1, 0);
        const wingL = new THREE.Mesh(wingGeo, darkMat); wingL.scale.x = -1; wingL.position.set(-0.35, 0.1, 0);
        addOutline(wingR, 1.08); addOutline(wingL, 1.08);
        root.add(body, beak, wingL, wingR, makeAnimeEyes(0.58, 0.16, 0.22, 0.12));
        parts.wingL = wingL; parts.wingR = wingR;
    } else if (kind === 'SHOOTER') {
        if (skin === 'b') {
            // 食人花
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.9, 8), toonMat(0x2D6A4F));
            stem.position.y = 0.45;
            addOutline(stem, 1.1);
            const head = new THREE.Group();
            head.position.y = 1.05;
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), mainMat);
            addOutline(bulb, 1.08);
            head.add(bulb);
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                const petal = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), hiMat);
                petal.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0.12);
                petal.scale.set(1, 1, 0.45);
                head.add(petal);
            }
            const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.24, 10), toonMat(0x5B0E2D));
            mouth.rotation.x = Math.PI / 2;
            mouth.position.z = 0.45;
            head.add(mouth);
            root.add(stem, head);
            parts.turret = head; parts.core = mouth;
        } else {
            // 機械砲台
            const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.55, 10), darkMat);
            base.position.y = 0.28;
            addOutline(base, 1.07);
            const head = new THREE.Group();
            head.position.y = 0.85;
            const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), mainMat);
            addOutline(dome, 1.07);
            const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 10), toonMat(0x495057));
            barrel.rotation.x = Math.PI / 2;
            barrel.position.set(0, 0.04, 0.58);
            addOutline(barrel, 1.1);
            const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: cHi }));
            eyeCore.position.set(0, 0.18, 0.45);
            head.add(dome, barrel, eyeCore);
            root.add(base, head);
            parts.turret = head; parts.core = eyeCore;
        }
    } else if (kind === 'CHARGER') {
        // 衝撞野豬
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.92, 1.65), mainMat);
        body.position.y = 0.72;
        addOutline(body, 1.06);
        root.add(body);
        for (let i = 0; i < 3; i++) {
            const spine = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 5), darkMat);
            spine.position.set(0, 1.35, -0.45 + i * 0.45);
            root.add(spine);
        }
        // 獠牙
        for (const sx of [-1, 1]) {
            const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 6), toonMat(0xFFFFFF));
            tusk.position.set(sx * 0.36, 0.58, 0.96);
            tusk.rotation.x = Math.PI * 0.32;
            tusk.rotation.z = -sx * 0.25;
            addOutline(tusk, 1.1);
            root.add(tusk);
        }
        root.add(makeAnimeEyes(0.84, 0.88, 0.32, 0.14, 0xFF3355));
        // 驚嘆號預警標記
        const warnMark = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0xFF3355 }));
        warnMark.position.y = 2.05;
        warnMark.visible = false;
        root.add(warnMark);
        parts.warnMark = warnMark; parts.body = body;
    }

    // 受傷閃白控制
    const origColors = flashMats.map(m => m.color.getHex());
    function setFlash(on) {
        for (let i = 0; i < flashMats.length; i++) {
            if (on) {
                flashMats[i].color.setHex(0xFFFFFF);
                flashMats[i].emissive.setHex(0xFFFFFF);
                flashMats[i].emissiveIntensity = 0.7;
            } else {
                flashMats[i].color.setHex(origColors[i]);
                flashMats[i].emissive.setHex(0x000000);
                flashMats[i].emissiveIntensity = 0;
            }
        }
    }

    return { root, parts, setFlash };
}

// ---------- 6. 四大頭目 3D 霸氣動漫模型 ----------
export function createBossModel(type) {
    const root = new THREE.Group();
    const flashMats = [];
    const parts = {};
    const reg = (m) => { flashMats.push(m); return m; };

    if (type === 'FIRE_BOSS') {
        const cBody = reg(toonMat(0xD90429)), cDark = reg(toonMat(0x6B0014)), cBelly = reg(toonMat(0xFF6B35));
        const torso = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.3, 2.1), cBody);
        torso.position.y = 1.95; addOutline(torso, 1.05);
        const belly = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 12), cBelly);
        belly.position.set(0, 1.75, 0.65); belly.scale.set(1, 0.9, 0.6);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 14), cBody);
        head.position.set(0, 3.45, 0.15); addOutline(head, 1.06);
        // 頭頂火焰王冠
        const flames = [];
        for (let i = -2; i <= 2; i++) {
            const fl = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.15 - Math.abs(i) * 0.12, 6), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xFFE66D : 0xFF8800 }));
            fl.position.set(i * 0.36, 4.45, 0.1);
            root.add(fl);
            flames.push(fl);
        }
        // 雙臂與雙腳
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.95), cDark); legL.position.set(-0.75, 0.45, 0);
        const legR = legL.clone(); legR.position.x = 0.75;
        const armL = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), cBody); armL.position.set(-1.75, 2.1, 0.3);
        const armR = armL.clone(); armR.position.x = 1.75;
        addOutline(armL, 1.07); addOutline(armR, 1.07);
        root.add(torso, belly, head, legL, legR, armL, armR, makeAnimeEyes(1.0, 3.55, 0.38, 0.24, 0x111111));
        parts.flames = flames; parts.armL = armL; parts.armR = armR;
    } else if (type === 'ICE_BOSS') {
        const cSnow = reg(toonMat(0xE0FBFC)), cIce = reg(toonMat(0x48CAE4)), cScarf = reg(toonMat(0xE63946));
        const bottom = new THREE.Mesh(new THREE.SphereGeometry(1.55, 18, 14), cSnow);
        bottom.position.y = 1.45; addOutline(bottom, 1.05, 0x123E66);
        const head = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 14), cSnow);
        head.position.y = 3.35; addOutline(head, 1.06, 0x123E66);
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 8, 20), cScarf);
        scarf.rotation.x = Math.PI / 2; scarf.position.y = 2.55; addOutline(scarf, 1.08);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 8), toonMat(0xFF9F1C));
        nose.rotation.x = Math.PI / 2; nose.position.set(0, 3.3, 1.25); addOutline(nose, 1.08);
        // 冰晶王冠
        for (let i = -2; i <= 2; i++) {
            const ic = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95 - Math.abs(i) * 0.14, 5), cIce);
            ic.position.set(i * 0.34, 4.42, 0); addOutline(ic, 1.08, 0x0A3D62);
            root.add(ic);
        }
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.8, 8), cIce);
        armL.position.set(-1.65, 2.3, 0.2); armL.rotation.z = 0.75;
        const armR = armL.clone(); armR.position.x = 1.65; armR.rotation.z = -0.75;
        root.add(bottom, head, scarf, nose, armL, armR, makeAnimeEyes(0.92, 3.55, 0.36, 0.2));
        parts.armL = armL; parts.armR = armR;
    } else if (type === 'THUNDER_BOSS') {
        const cArmor = reg(toonMat(0xF4A261)), cDark = reg(toonMat(0x7C4D00)), cBolt = reg(toonMat(0xFFE66D, { emissive: 0xFFB703, emissiveIntensity: 0.45 }));
        const torso = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 2.0), cArmor);
        torso.position.y = 2.15; addOutline(torso, 1.05);
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.4), cArmor);
        head.position.y = 3.9; addOutline(head, 1.06);
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.85, 8), cDark);
        antenna.position.y = 4.75;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), cBolt);
        orb.position.y = 5.22;
        const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), cBolt);
        emblem.position.set(0, 2.25, 1.08); emblem.scale.set(0.7, 1.4, 0.35);
        const armL = new THREE.Group(); armL.position.set(-2.0, 2.4, 0);
        const fistL = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), cBolt); fistL.position.y = -0.85;
        const upL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.7), cDark);
        armL.add(upL, fistL);
        const armR = armL.clone(); armR.position.x = 2.0;
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 1.0), cDark); legL.position.set(-0.85, 0.5, 0);
        const legR = legL.clone(); legR.position.x = 0.85;
        // 機械發光眼
        const visor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.16), new THREE.MeshBasicMaterial({ color: 0xFFFFFF }));
        visor.position.set(0, 3.95, 0.72);
        root.add(torso, head, antenna, orb, emblem, armL, armR, legL, legR, visor);
        parts.armL = armL; parts.armR = armR; parts.orb = orb;
    } else {
        // FINAL_BOSS 終極暗黑魔王
        const cBody = reg(toonMat(0x5A189A)), cCape = reg(toonMat(0x240046)), cHorn = reg(toonMat(0xFF4D6D, { emissive: 0xC9184A, emissiveIntensity: 0.35 }));
        const cape = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.0, 12), cCape);
        cape.position.y = 2.0; addOutline(cape, 1.05, 0x0B0018);
        const torso = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 14), cBody);
        torso.scale.set(1.0, 1.35, 0.85); torso.position.y = 2.15; addOutline(torso, 1.05);
        const head = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 14), reg(toonMat(0x3C096C)));
        head.position.y = 4.05; addOutline(head, 1.06);
        for (const sx of [-1, 1]) {
            const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.25, 6), cHorn);
            horn.position.set(sx * 0.9, 4.95, 0); horn.rotation.z = -sx * 0.45; addOutline(horn, 1.08);
            root.add(horn);
        }
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.14, 6, 12), toonMat(0xFFD166, { emissive: 0xFFB703, emissiveIntensity: 0.3 }));
        crown.rotation.x = Math.PI / 2; crown.position.y = 5.08;
        // 魔王紅眼
        for (const sx of [-1, 1]) {
            const e = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.14), new THREE.MeshBasicMaterial({ color: 0xFF4D6D }));
            e.position.set(sx * 0.4, 4.12, 0.98); e.rotation.z = sx * 0.25;
            root.add(e);
        }
        // 三顆環繞暗黑能量球
        const orbitGroup = new THREE.Group();
        orbitGroup.position.y = 2.6;
        const orbs = [];
        for (let i = 0; i < 3; i++) {
            const o = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), new THREE.MeshBasicMaterial({ color: 0xC77DFF }));
            const a = (i / 3) * Math.PI * 2;
            o.position.set(Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7);
            orbitGroup.add(o);
            orbs.push(o);
        }
        root.add(cape, torso, head, crown, orbitGroup);
        parts.orbitGroup = orbitGroup;
    }

    const origColors = flashMats.map(m => m.color.getHex());
    function setFlash(on) {
        for (let i = 0; i < flashMats.length; i++) {
            if (on) {
                flashMats[i].color.setHex(0xFFFFFF);
                flashMats[i].emissive.setHex(0xFFFFFF);
                flashMats[i].emissiveIntensity = 0.75;
            } else {
                flashMats[i].color.setHex(origColors[i]);
                flashMats[i].emissive.setHex(0x000000);
                flashMats[i].emissiveIntensity = 0;
            }
        }
    }

    return { root, parts, setFlash };
}

// ---------- 7. 帥氣爸爸 3D 模型（含第 10 關能量牢籠） ----------
export function createDadModel(withCage = false) {
    const root = new THREE.Group();
    const skin = toonMat(0xF3C9A5);
    const shirt = toonMat(0x3B82F6);
    const pants = toonMat(0x283655);
    const hair = toonMat(0x1E1815);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.28), pants); legL.position.set(-0.2, 0.45, 0);
    const legR = legL.clone(); legR.position.x = 0.2;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.48), shirt); torso.position.y = 1.45; addOutline(torso, 1.07);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), skin); head.position.y = 2.38; addOutline(head, 1.06);
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hairCap.position.y = 2.43;
    // 帥氣眼鏡
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    for (const sx of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 14), glassMat);
        ring.position.set(sx * 0.15, 2.4, 0.4);
        root.add(ring);
    }
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.65, 6, 8), skin);
    armL.position.set(-0.62, 1.98, 0); armL.rotation.z = 2.5;
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.65, 6, 8), skin);
    armR.position.set(0.62, 1.98, 0); armR.rotation.z = -2.5;
    root.add(legL, legR, torso, head, hairCap, armL, armR);

    let cage = null;
    if (withCage) {
        cage = new THREE.Group();
        const barMat = new THREE.MeshBasicMaterial({ color: 0xFF4D6D, transparent: true, opacity: 0.78 });
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 6), barMat);
            bar.position.set(Math.cos(a) * 1.45, 1.8, Math.sin(a) * 1.45);
            cage.add(bar);
        }
        const topRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.1, 8, 24), barMat);
        topRing.rotation.x = Math.PI / 2; topRing.position.y = 3.55;
        const botRing = topRing.clone(); botRing.position.y = 0.1;
        cage.add(topRing, botRing);
        root.add(cage);
    }
    return { root, armL, armR, cage };
}

// ---------- 8. 互動道具：補血愛心、裝備膠囊、檢查點旗幟、終點傳送門 ----------
export function createHeartMesh() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.36);
    shape.bezierCurveTo(-0.55, 0.02, -0.42, 0.48, 0, 0.2);
    shape.bezierCurveTo(0.42, 0.48, 0.55, 0.02, 0, -0.36);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
    geo.center();
    const m = new THREE.Mesh(geo, toonMat(0xFF3D71, { emissive: 0xFF3D71, emissiveIntensity: 0.35 }));
    addOutline(m, 1.09, 0x6B0F2B);
    g.add(m);
    return g;
}

export function createCapsuleMesh(kind) {
    const info = EQUIP[kind] || EQUIP.tank;
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), toonMat(info.hex, { emissive: info.hex, emissiveIntensity: 0.45 }));
    addOutline(core, 1.08);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.06, 8, 22), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.85 }));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), new THREE.MeshBasicMaterial({ color: info.hex, transparent: true, opacity: 0.2, depthWrite: false }));
    g.add(core, ring, halo);
    g.userData = { ring, core };
    return g;
}

export function createCheckpointFlag() {
    const g = new THREE.Group();
    const postMat = toonMat(0xCBD5E1);
    const bannerMat = toonMat(0x64748B);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xFFD400, transparent: true, opacity: 0 });
    for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.2, 8), postMat);
        post.position.set(sx * (ROAD_W / 2 - 0.35), 2.1, 0);
        addOutline(post, 1.08);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), bannerMat);
        cap.position.set(sx * (ROAD_W / 2 - 0.35), 4.35, 0);
        g.add(post, cap);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W - 0.5, 0.32, 0.26), bannerMat);
    beam.position.set(0, 4.15, 0);
    const lightWall = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W - 0.8, 3.8), glowMat);
    lightWall.position.set(0, 2.0, 0);
    lightWall.material.side = THREE.DoubleSide;
    g.add(beam, lightWall);
    return {
        root: g,
        activate() {
            bannerMat.color.setHex(0xFFD400);
            bannerMat.emissive.setHex(0xFF9F1C);
            bannerMat.emissiveIntensity = 0.5;
            glowMat.opacity = 0.16;
        }
    };
}

export function createGoalPortal(locked = false) {
    const g = new THREE.Group();
    const ringMat = toonMat(locked ? 0x7A7E8C : 0xFF5E97, { emissive: locked ? 0x222233 : 0xFF2E75, emissiveIntensity: 0.45 });
    const outer = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.28, 10, 28), ringMat);
    outer.position.y = 2.6;
    addOutline(outer, 1.06);
    const innerMat = new THREE.MeshBasicMaterial({ color: locked ? 0x555866 : 0xFFB3D9, transparent: true, opacity: 0.48, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.15, 24), innerMat);
    disc.position.y = 2.6;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: 0xFFE66D }));
    star.position.y = 2.6;
    g.add(outer, disc, star);
    g.userData = { outer, star };
    return g;
}

// ---------- 9. 動漫天空盒 Shader（漸層天空＋太陽／血月＋極光／星空） ----------
export function createAnimeSkyDome(theme) {
    const cTop = new THREE.Color(theme.sky[0]);
    const cMid = new THREE.Color(theme.sky[1]);
    const cBot = new THREE.Color(theme.sky[2]);
    const cSun = new THREE.Color(theme.sun);
    const isAurora = theme.id === 6;
    const isNight = [3, 5, 6, 8, 9, 10].includes(theme.id);
    const isBloodMoon = theme.id === 10;

    const geo = new THREE.SphereGeometry(260, 24, 18);
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            uTop: { value: cTop },
            uMid: { value: cMid },
            uBot: { value: cBot },
            uSun: { value: cSun },
            uTime: { value: 0 },
            uAurora: { value: isAurora ? 1.0 : 0.0 },
            uNight: { value: isNight ? 1.0 : 0.0 },
            uBigMoon: { value: isBloodMoon ? 1.0 : 0.0 }
        },
        vertexShader: `
            varying vec3 vPos;
            void main() {
                vPos = normalize(position);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uTop, uMid, uBot, uSun;
            uniform float uTime, uAurora, uNight, uBigMoon;
            varying vec3 vPos;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            void main() {
                float h = clamp(vPos.y, -0.2, 1.0);
                vec3 col = h > 0.25
                    ? mix(uMid, uTop, smoothstep(0.25, 0.85, h))
                    : mix(uBot, uMid, smoothstep(-0.08, 0.28, h));

                // 太陽／血月（正前方偏高）
                vec3 sunDir = normalize(vec3(0.22, 0.36, -0.9));
                float sd = dot(vPos, sunDir);
                float diskSize = uBigMoon > 0.5 ? 0.975 : 0.992;
                float glow = pow(max(0.0, sd), uBigMoon > 0.5 ? 10.0 : 28.0);
                col += uSun * glow * 0.55;
                if (sd > diskSize) {
                    col = mix(col, uSun * 1.15, smoothstep(diskSize, diskSize + 0.005, sd));
                }

                // 極光帶（第6關）
                if (uAurora > 0.5 && h > 0.12) {
                    float wave = sin(vPos.x * 7.0 + uTime * 0.6) * 0.12 + sin(vPos.z * 5.0 - uTime * 0.4) * 0.08;
                    float band = exp(-pow((h - 0.38 - wave) * 6.5, 2.0));
                    vec3 aCol = mix(vec3(0.2, 1.0, 0.72), vec3(0.55, 0.45, 1.0), 0.5 + 0.5 * sin(vPos.x * 4.0 + uTime * 0.3));
                    col += aCol * band * 0.48;
                }

                // 夜晚星點
                if (uNight > 0.5 && h > 0.18) {
                    vec2 cell = floor(vPos.xz / max(0.2, h) * 48.0);
                    float r = hash(cell);
                    if (r > 0.986) {
                        float tw = 0.5 + 0.5 * sin(uTime * 3.0 + r * 90.0);
                        col += vec3(1.0) * tw * 0.75;
                    }
                }
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    return { mesh: new THREE.Mesh(geo, mat), mat };
}

// ---------- 10. 各關卡 3D 賽道裝飾道具（日系動漫景觀） ----------
export function buildStageScenery(levelData) {
    const group = new THREE.Group();
    const T = levelData.theme;
    const rnd = mulberry32(levelData.id * 997 + 19);
    const animItems = []; // 會轉動或漂浮的場景物件（齒輪、浮島、雲朵等）

    // 1. 建構所有 3D 路面、平台、滑行門
    const topMat = toonMat(T.road.top);
    const bodyMat = toonMat(T.road.body);
    const trimMat = toonMat(T.road.trim, { emissive: T.road.trim, emissiveIntensity: 0.12 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: T.road.stripe, transparent: true, opacity: 0.45 });

    for (const p of levelData.platforms) {
        if (p.isSlideBar) {
            // 滑行門：兩側支柱＋發光警告橫樑，一眼就知道「下面可以滑過去！」
            const gateG = new THREE.Group();
            gateG.position.set(p.x, 0, p.z);
            const pillarMat = toonMat(T.road.body);
            for (const sx of [-1, 1]) {
                const pil = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.2, 0.8), pillarMat);
                pil.position.set(sx * (p.w / 2 + 0.1), 1.6, 0);
                addOutline(pil, 1.06);
                gateG.add(pil);
            }
            const bar = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), toonMat(0xFF5E97, { emissive: 0xFF2E75, emissiveIntensity: 0.25 }));
            bar.position.y = p.y;
            addOutline(bar, 1.04);
            // 底部發光邊條提示高度
            const warnBar = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.1, 0.2, p.d + 0.1), new THREE.MeshBasicMaterial({ color: 0xFFE66D }));
            warnBar.position.y = p.bottomY + 0.1;
            gateG.add(bar, warnBar);
            group.add(gateG);
            continue;
        }

        const pg = new THREE.Group();
        pg.position.set(p.x, p.y, p.z);

        const body = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), bodyMat);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.16, 0.24, p.d + 0.16), topMat);
        cap.position.y = p.h / 2 - 0.1;
        pg.add(body, cap);

        // 左右邊緣亮條（讓玩家超清楚邊界與跳躍缺口！）
        if (p.isGround) {
            for (const sx of [-1, 1]) {
                const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, p.d + 0.18), trimMat);
                rail.position.set(sx * (p.w / 2 - 0.05), p.h / 2 + 0.02, 0);
                pg.add(rail);
            }
            // 中線虛線引導前進方向
            const dashCount = Math.floor(p.d / 4.2);
            for (let i = 0; i < dashCount; i++) {
                const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 1.9), stripeMat);
                dash.rotation.x = -Math.PI / 2;
                dash.position.set(0, p.h / 2 + 0.035, -p.d / 2 + 2.1 + i * 4.2);
                pg.add(dash);
            }
            // 缺口邊緣黃色起跳提示線
            if (!p.isArena) {
                const edgeWarn = new THREE.Mesh(new THREE.BoxGeometry(p.w, 0.08, 0.45), new THREE.MeshBasicMaterial({ color: 0xFFE66D }));
                edgeWarn.position.set(0, p.h / 2 + 0.02, -p.d / 2 + 0.22);
                pg.add(edgeWarn);
            }
        } else if (p.isElevated) {
            addOutline(cap, 1.04);
        }
        group.add(pg);
    }

    // 2. 路邊兩側豐富動漫主題景觀
    const propKind = T.prop;
    const totalLen = levelData.len + 20;
    for (let d = -6; d < totalLen; d += 8.5) {
        for (const side of [-1, 1]) {
            const isNearArena = levelData.isBossStage && d > levelData.runEnd - 4;
            const xBase = side * ((isNearArena ? ARENA_W / 2 : ROAD_W / 2) + 3.8 + rnd() * 7.5);
            const z = -d + (rnd() - 0.5) * 3.5;

            if (propKind === 'forest' || propKind === 'sky') {
                // 圓蓬動漫大樹／浮空小島
                const tree = new THREE.Group();
                const sc = 0.8 + rnd() * 0.7;
                if (propKind === 'sky') {
                    const island = new THREE.Mesh(new THREE.ConeGeometry(2.6 * sc, 3.6 * sc, 7), toonMat(0x8A755E));
                    island.rotation.x = Math.PI;
                    island.position.y = -1.8 * sc;
                    const grass = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * sc, 2.5 * sc, 0.45, 8), toonMat(0x78D68D));
                    tree.add(island, grass);
                    tree.position.set(xBase + side * 3, -1 + rnd() * 6, z);
                    animItems.push({ obj: tree, type: 'float', baseY: tree.position.y, phase: rnd() * 6 });
                } else {
                    tree.position.set(xBase, -0.5, z);
                }
                const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * sc, 0.42 * sc, 2.6 * sc, 7), toonMat(0x7A5230));
                trunk.position.y = 1.3 * sc;
                const leafCol = rnd() < 0.5 ? 0x2F9E5B : 0x4ADE80;
                const crown1 = new THREE.Mesh(new THREE.SphereGeometry(1.45 * sc, 10, 8), toonMat(leafCol));
                crown1.position.y = 3.0 * sc;
                addOutline(crown1, 1.05, 0x14452F);
                tree.add(trunk, crown1);
                group.add(tree);
            } else if (propKind === 'candy') {
                // 巨大棒棒糖與拐杖糖
                const candy = new THREE.Group();
                candy.position.set(xBase, -0.4, z);
                const h = 3.2 + rnd() * 2.8;
                const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, h, 8), toonMat(0xFFF5FA));
                stick.position.y = h / 2;
                const col = [0xFF5E97, 0x4CC9F0, 0xFFD166][Math.floor(rnd() * 3)];
                const head = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.34, 16), toonMat(col));
                head.rotation.x = Math.PI / 2;
                head.position.y = h;
                addOutline(head, 1.07, 0x6B1F4B);
                const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.12, 6, 16), toonMat(0xFFFFFF));
                ring.position.set(0, h, 0.16);
                candy.add(stick, head, ring);
                animItems.push({ obj: head, type: 'spinY', speed: 1.2 * side });
                group.add(candy);
            } else if (propKind === 'volcano') {
                // 火山尖石＋發光岩漿柱
                const h = 3.5 + rnd() * 6.5;
                const rock = new THREE.Mesh(new THREE.ConeGeometry(1.8 + rnd() * 1.4, h, 6), toonMat(0x3A0E10));
                rock.position.set(xBase, h / 2 - 2.5, z);
                const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 0.4, 8), new THREE.MeshBasicMaterial({ color: 0xFF6B35 }));
                glow.position.set(xBase, h - 2.4, z);
                group.add(rock, glow);
            } else if (propKind === 'city') {
                // 黃昏動漫都市大樓＋暖光街燈
                const h = 6 + rnd() * 12;
                const w = 2.8 + rnd() * 2.5;
                const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), toonMat(rnd() < 0.5 ? 0x3D2963 : 0x2A1B47));
                bld.position.set(xBase + side * 2, h / 2 - 3, z);
                const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.35, w + 0.08), new THREE.MeshBasicMaterial({ color: 0xFFD98E }));
                win.position.set(xBase + side * 2, h - 4.5, z);
                group.add(bld, win);
            } else if (propKind === 'crystal') {
                // 發光水晶柱群
                const col = rnd() < 0.5 ? 0x5EEAD4 : 0xE879F9;
                const h = 3.0 + rnd() * 4.2;
                const cry = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), toonMat(col, { emissive: col, emissiveIntensity: 0.45 }));
                cry.scale.set(0.7, h * 0.55, 0.7);
                cry.position.set(xBase, h * 0.35 - 1.2, z);
                cry.rotation.z = (rnd() - 0.5) * 0.35;
                group.add(cry);
            } else if (propKind === 'ice') {
                // 冰山尖晶
                const h = 3.5 + rnd() * 6.0;
                const spike = new THREE.Mesh(new THREE.ConeGeometry(1.3 + rnd() * 1.0, h, 5), toonMat(0xADE8F4, { emissive: 0x48CAE4, emissiveIntensity: 0.2 }));
                spike.position.set(xBase, h / 2 - 2.0, z);
                addOutline(spike, 1.05, 0x0A3D62);
                group.add(spike);
            } else if (propKind === 'fortress') {
                // 旋轉大齒輪與工廠鋼柱
                const gear = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.42, 6, 10), toonMat(0x474C5C));
                gear.position.set(xBase + side * 1.5, 2.5 + rnd() * 3.5, z);
                gear.rotation.y = Math.PI / 2;
                addOutline(gear, 1.05);
                animItems.push({ obj: gear, type: 'spinX', speed: (rnd() < 0.5 ? 1 : -1) * 0.9 });
                group.add(gear);
            } else if (propKind === 'storm') {
                // 雷霆避雷塔
                const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 6.5, 6), toonMat(0x232946));
                pil.position.set(xBase, 2.5, z);
                const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: 0xFFE66D }));
                orb.position.set(xBase, 6.0, z);
                group.add(pil, orb);
            } else if (propKind === 'castle') {
                // 暗黑哥德城堡尖塔
                const h = 7 + rnd() * 8;
                const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, h, 8), toonMat(0x1E0630));
                tower.position.set(xBase + side * 1.8, h / 2 - 2.5, z);
                const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 3.2, 8), toonMat(0x4A0D3F));
                roof.position.set(xBase + side * 1.8, h - 1.0, z);
                const eyeWin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), new THREE.MeshBasicMaterial({ color: 0xFF4D6D }));
                eyeWin.position.set(xBase + side * 1.8, h - 3.6, z + 1.2);
                group.add(tower, roof, eyeWin);
            }
        }
    }

    // 3. 蓬鬆動漫白雲（晴朗關卡）或 岩漿海（火山關）
    if (propKind === 'forest' || propKind === 'candy' || propKind === 'sky') {
        const cloudMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.85 });
        for (let i = 0; i < 18; i++) {
            const cl = new THREE.Group();
            const s = 1.6 + rnd() * 2.0;
            for (const [ox, oy, rr] of [[-1.1, 0, 0.9], [0, 0.45, 1.25], [1.15, 0.05, 0.95]]) {
                const puff = new THREE.Mesh(new THREE.SphereGeometry(rr * s, 9, 8), cloudMat);
                puff.position.set(ox * s, oy * s, 0);
                cl.add(puff);
            }
            cl.position.set((rnd() - 0.5) * 95, (propKind === 'sky' ? -6 + rnd() * 28 : 14 + rnd() * 14), -rnd() * totalLen);
            group.add(cl);
        }
    } else if (propKind === 'volcano') {
        const lava = new THREE.Mesh(
            new THREE.PlaneGeometry(180, totalLen + 80),
            new THREE.MeshBasicMaterial({ color: 0xE84A1A })
        );
        lava.rotation.x = -Math.PI / 2;
        lava.position.set(0, -6.5, -totalLen / 2);
        group.add(lava);
    }

    return { group, animItems };
}
