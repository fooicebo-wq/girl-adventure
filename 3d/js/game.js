// ============================================================
// Q妹救爸記 — 風格B：3D 日系動漫追尾視角進化版 主引擎
// ============================================================
import * as THREE from '../lib/three.module.min.js';
import {
    audio, voice, speak, sing, ttsSpeak,
    Store, WEAPON_TYPES, EQUIP, DIFFS, getDiff, getDiffKey, setDiff,
    VOICE, PRAISE, SUPER_LINES, CLEAR_LINES, TANK_LINES, pickLine,
    IN_APP_BROWSER, AUTO_JUMP, clamp
} from './audio.js';
import {
    ROAD_W, ARENA_W, ENEMY_DEFS, BOSS_DEFS, BOSS_W, LEVELS, buildLevelData
} from './stages.js';
import {
    createQGirl, createEnemyModel, createBossModel, createDadModel,
    createHeartMesh, createCapsuleMesh, createCheckpointFlag, createGoalPortal,
    createDropShadow, createAnimeSkyDome, buildStageScenery
} from './models.js?v=20261207d';

const CHARGE_LV1 = 0.55;  // 秒
const CHARGE_LV2 = 1.25;  // 秒
const CLEAR_DUR = 3.8;    // 過關人物特寫秒數
const EQUIP_DUR = 2.8;    // 拿到裝備特寫秒數
const EQUIP_POP = 0.55;   // 裝備在第幾秒「蹦」出來（鏡頭先推過去、膠囊先飛進身上）
// 拿到裝備特寫的取景：ly 看哪個高度、up 鏡頭比看的點高多少、dp／dl 直立／橫放時鏡頭距離
const EQUIP_FRAME = {
    HELMET: { ly: 1.5, up: 0.3, dp: 2.5, dl: 2.3 },
    GLOVES: { ly: 1.15, up: 0.3, dp: 2.7, dl: 2.6 },
    ARMOR: { ly: 1.05, up: 0.35, dp: 3.0, dl: 2.8 },
    BOOTS: { ly: 0.85, up: 0.45, dp: 3.6, dl: 3.6 },
    tank: { ly: 1.55, up: 0.3, dp: 3.2, dl: 3.0 }
};
const SUPER_DUR = 18.0;   // 秒
const GRAVITY = -36.0;
const JUMP_VEL = 14.2;
const DOUBLE_JUMP_VEL = 12.6;

const CHARGE_HEX = {
    NORMAL: [0x06D6A0, 0xFF5E97],
    FIRE: [0xFF9F1C, 0xFFE66D],
    ICE: [0x90E0EF, 0xFFFFFF],
    THUNDER: [0xFFE66D, 0xFFFFFF]
};

// 共用幾何（避免頻繁配置造成手機 GC 卡頓）
const GEO_SPHERE_SM = new THREE.SphereGeometry(0.18, 8, 6);
const GEO_SPHERE_MD = new THREE.SphereGeometry(0.32, 10, 8);
const GEO_SPHERE_LG = new THREE.SphereGeometry(0.62, 12, 10);
const GEO_ICE = new THREE.OctahedronGeometry(0.38, 0);
const GEO_RING = new THREE.RingGeometry(0.65, 1.0, 24);
GEO_RING.rotateX(-Math.PI / 2);

class Game3D {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.fxLayer = document.getElementById('fx-layer');
        this.reticleEl = document.getElementById('lock-reticle');
        this.speechEl = document.getElementById('speech-bubble');
        this.speedLinesEl = document.getElementById('speed-lines');

        // Three.js 初始化（手機高效能＋動漫色彩設定）
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.2, 340);

        // 光源
        this.hemiLight = new THREE.HemisphereLight(0xD8F2FF, 0x5A9960, 0.95);
        this.dirLight = new THREE.DirectionalLight(0xFFF7DC, 1.25);
        this.dirLight.position.set(16, 32, 18);
        this.scene.add(this.hemiLight, this.dirLight);

        // 動態世界容器（每關切換清空）
        this.worldGroup = new THREE.Group();
        this.scene.add(this.worldGroup);
        this.skyObj = null;

        // 玩家狀態與 3D 模型
        this.qgirl = createQGirl();
        this.qgirl.setStyle(Store.get('char', 'photo')); // 人物造型：photo 長髮（照片版）／classic 雙馬尾（原版）
        this.scene.add(this.qgirl.root);
        this.playerShadow = createDropShadow(0.75, 0.45);
        this.scene.add(this.playerShadow);

        this.player = {
            x: 0, y: 0, z: -2,
            vx: 0, vy: 0, vz: 0,
            yaw: 0, // 0 = 面向 -Z 前方
            grounded: true,
            coyote: 0, jumpBuf: 0, jumpPrev: false, airJumps: 0,
            sliding: false, slideT: 0, slideDirX: 0, slideDirZ: -1,
            hp: 28, maxHp: 28, invT: 0, hurtT: 0, spinT: 0, landT: 0, shotT: 0,
            chargeT: 0, shotCd: 0, shootPrev: false, weaponPrev: false,
            superT: 0, superTotal: SUPER_DUR,
            currentWeapon: 'NORMAL',
            unlockedWeapons: ['NORMAL'],
            equip: new Set(),
            tanks: 0,
            collected: new Set(),
            autoFire: !!Store.get('auto', !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)),
            lastSafe: { x: 0, y: 0.2, z: -2 },
            walkPhase: 0, animT: 0, cheer: false,
            speechText: '', speechT: 0
        };

        // 狀態管理
        this.state = 'splash'; // splash | title | playing | paused | clear | dead | win
        this.stage = 1;
        this.maxStage = 10;
        this.levelData = null;
        this.stageAnimItems = [];
        this.enemies = [];
        this.boss = null;
        this.bullets = [];
        this.ebullets = [];
        this.pickups = [];
        this.items = [];
        this.flags = [];
        this.particles = [];
        this.ambientParticles = [];
        this.popups = [];
        this.dadObj = null;
        this.goalObj = null;

        this.cpZ = null;
        this.kills = 0;
        this.combo = 0;
        this.comboT = 0;
        this.superCool = 0;
        this.superKills = 0;
        this.swarmT = 0;
        this.shake = 0;
        this.flash = 0;
        this.clearAnim = 0;
        this.deadAnim = 0;
        this.newWeapon = null;
        this.deaths = {};
        this.diffHint = false;
        this.singTimer = 0;
        this.speechTesting = false;
        this.lockTarget = null;
        this.t = 0;

        // 相機平滑狀態
        this.camPos = new THREE.Vector3(0, 5.2, 6.8);
        this.camLook = new THREE.Vector3(0, 1.8, -10);
        this.camFov = 56;
        this.camRoll = 0;

        // 輸入系統（鍵盤 + 虛擬搖桿 + 動作按鍵）
        this.keys = {};
        this.joy = { active: false, id: null, dx: 0, dy: 0, cx: 0, cy: 0, r: 54 };
        this.btn = { jump: false, shoot: false, slide: false };

        this.bindUI();
        this.onResize();
        this.setupTitleScene();
        this.refreshMenu();
        this.updateMuteBtn();
        this.updateAutoBtn();
        this.updateDiffBtns();
        this.updateCharBtns();

        this.lastTs = performance.now();
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    // ---------- 畫面尺寸與 DOM 輔助 ----------
    onResize() {
        const w = window.innerWidth, h = window.innerHeight;
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / Math.max(1, h);
        this.camera.updateProjectionMatrix();
        document.body.classList.toggle('portrait', h > w * 1.05);
    }

    setScreen(name) {
        for (const id of ['splash', 'title', 'pause', 'win']) {
            const el = document.getElementById('screen-' + id);
            if (el) el.classList.toggle('hidden', id !== name);
        }
    }

    showHUD(on) {
        document.getElementById('hud').classList.toggle('hidden', !on);
        document.getElementById('touch-ui').classList.toggle('hidden', !on);
    }

    toast(text, ms = 1800) {
        const el = document.getElementById('voice-toast');
        if (!el) return;
        el.textContent = text;
        el.classList.remove('hidden');
        clearTimeout(this.toastT);
        if (ms > 0) this.toastT = setTimeout(() => el.classList.add('hidden'), ms);
    }

    hideToast() {
        clearTimeout(this.toastT);
        const el = document.getElementById('voice-toast');
        if (el) el.classList.add('hidden');
    }

    showBanner(title, sub = '', dur = 2.4, color = '#FFFFFF') {
        const box = document.getElementById('stage-banner');
        const tEl = document.getElementById('banner-title');
        const sEl = document.getElementById('banner-sub');
        if (!box) return;
        box.classList.remove('low', 'side');
        tEl.textContent = title;
        tEl.style.color = color;
        sEl.textContent = sub;
        sEl.classList.toggle('hidden', !sub);
        box.classList.remove('hidden');
        clearTimeout(this.bannerTimer);
        this.bannerTimer = setTimeout(() => box.classList.add('hidden'), dur * 1000);
    }

    hideBanner() {
        clearTimeout(this.bannerTimer);
        const box = document.getElementById('stage-banner');
        if (box) box.classList.add('hidden');
    }

    say(text, dur = 1.6) {
        this.player.speechText = text;
        this.player.speechT = dur;
    }

    praise() {
        const s = pickLine(PRAISE);
        this.say(s, 1.8);
        speak(s, 1.7, 1.1);
    }

    // ---------- 3D 轉 2D 螢幕座標（氣泡、傷害飄字、鎖定準星） ----------
    projectToScreen(x, y, z) {
        const v = new THREE.Vector3(x, y, z);
        v.project(this.camera);
        if (v.z > 1) return null;
        return {
            x: (v.x * 0.5 + 0.5) * window.innerWidth,
            y: (-v.y * 0.5 + 0.5) * window.innerHeight
        };
    }

    addPopup(x, y, z, text, color = '#FFE66D', size = 24) {
        if (this.popups.length > 18) {
            const old = this.popups.shift();
            old.el.remove();
        }
        const el = document.createElement('div');
        el.className = 'world-popup';
        el.textContent = text;
        el.style.color = color;
        el.style.fontSize = size + 'px';
        this.fxLayer.appendChild(el);
        this.popups.push({ x, y, z, el, life: 0.95, max: 0.95 });
    }

    clearPopups() {
        for (const p of this.popups) p.el.remove();
        this.popups.length = 0;
        this.reticleEl.classList.add('hidden');
        this.speechEl.classList.add('hidden');
    }

    // ---------- 3D 粒子系統 ----------
    burst(x, y, z, n, opts = {}) {
        const cols = Array.isArray(opts.color) ? opts.color : [opts.color || 0xFFFFFF];
        const speed = opts.speed || 5.5;
        const life = opts.life || 0.45;
        const size = opts.size || 0.2;
        const grav = opts.grav === undefined ? -12 : opts.grav;
        for (let i = 0; i < n; i++) {
            if (this.particles.length > 160) {
                const old = this.particles.shift();
                this.worldGroup.remove(old.mesh);
                old.mesh.material.dispose();
            }
            const col = cols[(Math.random() * cols.length) | 0];
            const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 1 });
            const mesh = new THREE.Mesh(GEO_SPHERE_SM, mat);
            mesh.scale.setScalar(size / 0.18);
            mesh.position.set(x, y, z);
            const theta = Math.random() * Math.PI * 2;
            const phi = (Math.random() - 0.35) * Math.PI;
            const sp = speed * (0.45 + Math.random() * 0.85);
            this.worldGroup.add(mesh);
            this.particles.push({
                mesh,
                vx: Math.cos(theta) * Math.cos(phi) * sp,
                vy: (opts.upBias || 0.3) * speed + Math.sin(phi) * sp * 0.7,
                vz: Math.sin(theta) * Math.cos(phi) * sp,
                grav, life: life * (0.7 + Math.random() * 0.5), maxLife: life
            });
        }
    }

    // ---------- 場景建立與關卡載入 ----------
    clearWorld() {
        if (this.equipShow || (this.qgirl && this.qgirl.gearParts)) this.resetEquipShow();
        while (this.worldGroup.children.length > 0) {
            this.worldGroup.remove(this.worldGroup.children[0]);
        }
        if (this.skyObj) {
            this.scene.remove(this.skyObj.mesh);
            this.skyObj = null;
        }
        this.stageAnimItems = [];
        this.enemies = [];
        this.boss = null;
        this.bullets = [];
        this.ebullets = [];
        this.pickups = [];
        this.items = [];
        this.flags = [];
        this.particles = [];
        this.ambientParticles = [];
        this.dadObj = null;
        this.goalObj = null;
        this.lockTarget = null;
        this.clearPopups();
    }

    applyStageAtmosphere(theme) {
        this.scene.fog = new THREE.FogExp2(theme.fog, 0.0082);
        this.hemiLight.color.setHex(theme.light.amb);
        this.hemiLight.groundColor.setHex(theme.light.hemi);
        this.dirLight.color.setHex(theme.light.dir);
        this.dirLight.intensity = theme.light.int;
        this.skyObj = createAnimeSkyDome(theme);
        this.scene.add(this.skyObj.mesh);

        // 環境氛圍粒子（花瓣、雪花、火星、光點、雨絲）
        const amb = theme.ambient;
        const count = amb.type === 'rain' ? 70 : 42;
        for (let i = 0; i < count; i++) {
            const col = amb.col[i % amb.col.length];
            const geo = amb.type === 'rain'
                ? new THREE.BoxGeometry(0.05, 0.9, 0.05)
                : new THREE.SphereGeometry(amb.type === 'snow' ? 0.14 : 0.12, 6, 6);
            const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: amb.type === 'rain' ? 0.55 : 0.85 });
            const m = new THREE.Mesh(geo, mat);
            const ox = (Math.random() - 0.5) * 34;
            const oy = Math.random() * 14 + 0.5;
            const oz = (Math.random() - 0.5) * 44;
            m.position.set(ox, oy, oz);
            this.worldGroup.add(m);
            this.ambientParticles.push({
                mesh: m, ox, oy, oz, type: amb.type, phase: Math.random() * 6.28,
                vy: amb.type === 'ember' ? 2.4 + Math.random() * 2 : amb.type === 'rain' ? -24 : -(1.2 + Math.random() * 1.4)
            });
        }
    }

    setupTitleScene() {
        this.clearWorld();
        this.camYaw = 0; this.camFollowT = 0;
        const lv = buildLevelData(1);
        this.applyStageAtmosphere(lv.theme);
        const sc = buildStageScenery(lv);
        this.worldGroup.add(sc.group);
        this.stageAnimItems = sc.animItems;

        this.player.x = 0; this.player.y = 0; this.player.z = -10;
        this.player.yaw = 0; this.player.cheer = false; this.player.closeUp = false;
        this.qgirl.setWeapon('NORMAL');
        this.qgirl.setSuper(false);
        this.qgirl.setEquip(new Set());
        this.qgirl.setExpression('happy');
        this.qgirl.root.visible = true;
        this.playerShadow.visible = true;
    }

    setupWinScene() {
        this.clearWorld();
        const lv = buildLevelData(1);
        this.applyStageAtmosphere(lv.theme);
        const sc = buildStageScenery(lv);
        this.worldGroup.add(sc.group);
        this.stageAnimItems = sc.animItems;

        this.player.x = -1.3; this.player.y = 0; this.player.z = -12;
        this.player.yaw = Math.PI; // 面向鏡頭！
        this.player.cheer = true;
        this.player.closeUp = true; // 全破畫面也用過關笑臉（瞇眼大笑、雙手揮舞）
        this.clearAnim = 0;
        this.player.superT = 0;
        this.qgirl.setSuper(false);
        this.qgirl.setExpression('happy');

        this.dadObj = createDadModel(false);
        this.dadObj.root.position.set(1.3, 0, -12);
        this.worldGroup.add(this.dadObj.root);
    }

    calcMaxHp() {
        const p = this.player;
        return 28 + getDiff().hpBonus + (p.equip.has('HELMET') ? 4 : 0) + (p.equip.size >= 4 ? 4 : 0);
    }

    applyEquipStats() {
        const p = this.player;
        const old = p.maxHp;
        p.maxHp = this.calcMaxHp();
        p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - old));
        this.qgirl.setEquip(p.equip);
    }

    loadStage(n) {
        this.clearWorld();
        this.stage = n;
        const L = buildLevelData(n);
        this.levelData = L;
        this.applyStageAtmosphere(L.theme);

        const sc = buildStageScenery(L);
        this.worldGroup.add(sc.group);
        this.stageAnimItems = sc.animItems;

        // 重設玩家本關動態狀態
        const p = this.player;
        p.x = 0; p.y = 0.2; p.z = -2.0;
        p.vx = 0; p.vy = 0; p.vz = 0; p.yaw = 0;
        p.grounded = true; p.coyote = 0; p.jumpBuf = 0; p.airJumps = 0;
        p.sliding = false; p.slideT = 0;
        p.maxHp = this.calcMaxHp(); p.hp = p.maxHp;
        p.invT = 0; p.safeT = 0; p.hurtT = 0; p.spinT = 0; p.landT = 0; p.shotT = 0;
        p.chargeT = 0; p.shotCd = 0; p.superT = 0; p.cheer = false; p.closeUp = false; p.faceHoldT = 0;
        p.lastSafe = { x: 0, y: 0.2, z: -2.0 };
        p.inputRefYaw = 0; p.stickRef = null;
        this.camYaw = 0; this.camFollowT = 0;
        p.speechT = 0;

        this.qgirl.setWeapon(p.currentWeapon);
        this.qgirl.setSuper(false);
        this.qgirl.setEquip(p.equip);
        this.qgirl.setExpression('happy');
        this.qgirl.root.visible = true;
        this.playerShadow.visible = true;

        // 檢查點旗幟
        for (const f of L.flags) {
            const flagObj = createCheckpointFlag();
            flagObj.root.position.set(0, 0, f.z);
            this.worldGroup.add(flagObj.root);
            this.flags.push({ z: f.z, on: false, obj: flagObj });
        }

        // 終點門
        this.goalObj = createGoalPortal(L.isBossStage);
        this.goalObj.position.set(L.goal.x, 0, L.goal.z);
        this.worldGroup.add(this.goalObj);

        // 第 10 關被關起來的帥爸爸
        if (L.dadCage) {
            this.dadObj = createDadModel(true);
            this.dadObj.root.position.set(L.dadCage.x, 0, L.dadCage.z);
            this.worldGroup.add(this.dadObj.root);
        }

        // 隱藏裝備膠囊
        for (const it of L.items) {
            if (p.collected.has(it.id)) continue;
            const mesh = createCapsuleMesh(it.kind);
            mesh.position.set(it.x, it.y, it.z);
            this.worldGroup.add(mesh);
            this.items.push({ ...it, mesh, dead: false });
        }

        // 補血愛心
        for (const pk of L.pickups) {
            this.spawnPickup(pk.x, pk.y, pk.z, pk.amt, pk.still);
        }

        // 小怪
        for (const ed of L.enemies) {
            this.spawnEnemy(ed);
        }

        // Boss
        if (L.boss) {
            const bd = BOSS_DEFS[L.boss.type];
            const D = getDiff();
            const model = createBossModel(L.boss.type);
            model.root.position.set(L.boss.x, 0, L.boss.z);
            this.worldGroup.add(model.root);
            const shadow = createDropShadow(bd.r * 1.15, 0.48);
            shadow.position.set(L.boss.x, 0.04, L.boss.z);
            this.worldGroup.add(shadow);
            const maxHp = Math.max(1, Math.round(bd.hp * D.bossHp));
            this.boss = {
                type: L.boss.type, name: bd.name, tip: bd.tip, weak: bd.weak,
                r: bd.r, h: bd.h, x: L.boss.x, y: 0, z: L.boss.z, vy: 0,
                hp: maxHp, maxHp, dmg: Math.max(1, Math.round(5 * D.bossDmg)),
                arena: L.boss.arena, aggro: false, introT: 1.1,
                state: 'walk', st: 0, seqI: 0, phaseSeen: 1,
                hitFlash: 0, dead: false, isBoss: true,
                dashVx: 0, dashVz: 0, firedSet: new Set(),
                model, shadow
            };
        }

        this.combo = 0; this.superKills = 0; this.swarmT = 0; this.superCool = 0;
        this.shake = 0; this.flash = 0; this.clearAnim = 0; this.deadAnim = 0; this.newWeapon = null;

        // 立刻定位相機
        this.camPos.set(p.x * 0.6, p.y + 4.9, p.z + 8.6);
        this.camLook.set(p.x * 0.4, p.y + 1.8, p.z - 8.5);
    }

    spawnPickup(x, y, z, amt = 3, still = false) {
        const mesh = createHeartMesh();
        mesh.position.set(x, y, z);
        const shadow = createDropShadow(0.45, 0.35);
        shadow.position.set(x, 0.04, z);
        this.worldGroup.add(mesh, shadow);
        this.pickups.push({ x, y, z, vy: still ? 0 : 7.5, amt, still, age: 0, dead: false, mesh, shadow });
    }

    spawnEnemy(ed, opts = {}) {
        const def = ENEMY_DEFS[ed.kind];
        const D = getDiff();
        const model = createEnemyModel(ed.kind, ed.pal, ed.skin || 'a');
        model.root.position.set(ed.x, ed.y, ed.z);
        this.worldGroup.add(model.root);
        const shadow = createDropShadow(def.r * 0.95, 0.38);
        shadow.position.set(ed.x, 0.04, ed.z);
        this.worldGroup.add(shadow);

        const maxHp = Math.max(1, Math.round(def.hp * (opts.hpMul || 1) * D.foeHp));
        const e = {
            kind: ed.kind, r: def.r, h: def.h, fly: !!def.fly, weak: def.weak,
            x: ed.x, y: ed.y, z: ed.z, baseY: ed.y, vx: 0, vy: 0, vz: 0,
            hp: maxHp, maxHp, dmg: Math.max(1, Math.round(def.dmg * D.foeDmg)),
            speed: def.speed, pal: ed.pal,
            dirX: Math.random() < 0.5 ? 1 : -1,
            xMin: ed.xMin ?? -(ROAD_W / 2 - 1.1), xMax: ed.xMax ?? (ROAD_W / 2 - 1.1),
            segZ: ed.segZ || [-5, -this.levelData.len + 5],
            state: 'idle', st: Math.random() * 0.9, timer: Math.random() * 6,
            hitFlash: 0, dead: false, handled: false, isBoss: false,
            swarm: !!opts.swarm, aggro: !!opts.swarm,
            model, shadow
        };
        this.enemies.push(e);
        return e;
    }

    // ---------- 遊戲流程控制 ----------
    refreshMenu() {
        const s = Store.get('save', null);
        const btn = document.getElementById('btn-continue');
        if (!btn) return;
        if (s && s.stage > 1) {
            btn.textContent = `⏩ 繼續遊戲（第 ${s.stage} 關）`;
            btn.classList.remove('hidden');
        } else {
            btn.classList.add('hidden');
        }
    }

    saveProgress(stage) {
        const p = this.player;
        Store.set('save', {
            stage,
            weapons: p.unlockedWeapons,
            cur: p.currentWeapon,
            equip: [...p.equip],
            tanks: p.tanks,
            got: [...p.collected]
        });
    }

    leaveSplash() {
        if (this.state !== 'splash') return;
        audio.unlock();
        audio.playMusic('title');
        audio.preloadVoice([VOICE['爸爸好帥～～'], VOICE[PRAISE[0]], VOICE['第1關，初生綠地']]);
        this.state = 'title';
        this.setScreen('title');
        this.singTimer = 0;
        setTimeout(() => { if (this.state === 'title') sing(this.speechTesting); }, 850);

        const hint = document.getElementById('inapp-hint');
        if (hint && IN_APP_BROWSER) {
            hint.classList.remove('hidden');
            let jumped = false;
            try { jumped = sessionStorage.getItem('qgirl3d.jumped') === '1'; } catch (e) {}
            if (AUTO_JUMP && !jumped && /Android/i.test(navigator.userAgent)) {
                try { sessionStorage.setItem('qgirl3d.jumped', '1'); } catch (e) {}
                this.openInRealBrowser();
            }
        }
    }

    goHome() {
        this.state = 'title';
        this.setScreen('title');
        this.showHUD(false);
        this.hideToast();
        this.hideBanner();
        voice.stop();
        audio.chargeStop();
        try { speechSynthesis.cancel(); } catch (e) {}
        audio.stopVoice();
        audio.resume();
        audio.playMusic('title');
        this.setupTitleScene();
        this.refreshMenu();
        this.singTimer = 0;
    }

    newGame() {
        const p = this.player;
        p.unlockedWeapons = ['NORMAL'];
        p.currentWeapon = 'NORMAL';
        p.equip = new Set();
        p.tanks = 0;
        p.collected = new Set();
        this.kills = 0;
        try { speechSynthesis.cancel(); } catch (e) {}
        audio.stopVoice();
        this.beginStage(1);
    }

    continueGame() {
        const s = Store.get('save', null);
        if (!s) return this.newGame();
        const p = this.player;
        const ok = [...new Set((s.weapons || []).filter(w => WEAPON_TYPES[w]))];
        p.unlockedWeapons = ok.length ? ok : ['NORMAL'];
        p.currentWeapon = WEAPON_TYPES[s.cur] && ok.includes(s.cur) ? s.cur : p.unlockedWeapons[p.unlockedWeapons.length - 1];
        p.equip = new Set((s.equip || []).filter(k => EQUIP[k] && k !== 'tank'));
        p.tanks = clamp(s.tanks | 0, 0, 3);
        p.collected = new Set(s.got || []);
        try { speechSynthesis.cancel(); } catch (e) {}
        audio.stopVoice();
        this.beginStage(clamp(s.stage | 0, 1, this.maxStage));
    }

    beginStage(n, keepCP = false) {
        if (!keepCP) this.cpZ = null;
        this.loadStage(n);
        const resumed = keepCP && this.cpZ !== null;
        if (resumed) {
            const p = this.player;
            p.x = 0; p.y = 0.2; p.z = this.cpZ;
            p.lastSafe = { x: 0, y: 0.2, z: this.cpZ };
            for (const f of this.flags) if (f.z >= this.cpZ - 0.5) { f.on = true; f.obj.activate(); }
            this.camPos.set(0, 5.1, p.z + 8.6);
        }
        this.state = 'playing';
        this.setScreen(null);
        this.showHUD(true);
        this.hideToast();
        this.updateHUD();

        if (!this.preQueued) {
            this.preQueued = true;
            audio.queuePreload(PRAISE.concat(SUPER_LINES, CLEAR_LINES).map(t => VOICE[t]));
        }
        audio.unlock();
        audio.resume();
        audio.playMusic(this.levelData.theme.track);

        if (this.diffHint) {
            this.diffHint = false;
            this.showBanner('別灰心，再來一次！', '覺得太難？按 ⏸ 暫停 → 難易度 → 🟢 簡單', 3.4, '#FFE66D');
        } else if (resumed) {
            this.showBanner('從檢查點繼續！', '', 1.6, '#FFE66D');
        } else {
            this.showBanner(`STAGE ${n} — ${this.levelData.name}`, this.levelData.theme.tip, 3.0, '#FFFFFF');
            speak(`第${n}關，${this.levelData.name.replace(/[【】]/g, '')}`);
        }
        this.saveProgress(n);
    }

    nextStage() {
        if (this.state !== 'playing') return;
        this.player.superT = 0;
        const rw = this.levelData.reward;
        if (rw && WEAPON_TYPES[rw] && !this.player.unlockedWeapons.includes(rw)) {
            this.player.unlockedWeapons.push(rw);
            this.player.currentWeapon = rw;
            this.qgirl.setWeapon(rw);
            audio.sfx('select');
            this.toast(`🎁 跳關補發絕招：${WEAPON_TYPES[rw].icon} ${WEAPON_TYPES[rw].short}`, 2600);
            speak(`獲得絕招，${WEAPON_TYPES[rw].short}`);
        }
        if (this.stage < this.maxStage) this.beginStage(this.stage + 1);
        else this.win();
    }

    pause() {
        if (this.state !== 'playing') return;
        this.state = 'paused';
        this.setScreen('pause');
        this.showHUD(false);
        audio.chargeStop();
        this.player.chargeT = 0;
        audio.suspend();
        voice.stop();
        this.hideToast();
        audio.sfx('pause');
        try { speechSynthesis.cancel(); } catch (e) {}
        audio.stopVoice();
    }

    resumeGame() {
        if (this.state !== 'paused') return;
        this.state = 'playing';
        this.setScreen(null);
        this.showHUD(true);
        audio.resume();
    }

    win() {
        this.state = 'win';
        this.setScreen('win');
        this.showHUD(false);
        this.hideToast();
        this.hideBanner();
        audio.stopMusic();
        audio.playMusic('win');
        Store.set('save', null);
        this.setupWinScene();
        speak('恭喜全破！爸爸得救了！爸爸最帥了！最愛爸爸！');
    }

    cycleWeapon() {
        const p = this.player;
        if (p.unlockedWeapons.length <= 1) {
            this.toast('打倒第 3、6、9 關頭目就能獲得新絕招！', 1800);
            return;
        }
        const idx = p.unlockedWeapons.indexOf(p.currentWeapon);
        p.currentWeapon = p.unlockedWeapons[(idx + 1) % p.unlockedWeapons.length];
        p.chargeT = 0;
        audio.chargeStop();
        this.qgirl.setWeapon(p.currentWeapon);
        audio.sfx('select');
        const wp = WEAPON_TYPES[p.currentWeapon];
        this.toast(`切換武器：${wp.icon} ${wp.short}`, 1300);
        speak(`裝備${wp.short}`);
        this.updateHUD();
    }

    // ---------- 麥克風喊「爸爸好帥」變身超級Q妹 ----------
    onMicTap() {
        if (this.state !== 'playing') return;
        const p = this.player;
        if (p.superT > 0) { this.toast('超級Q妹模式中！衝啊！', 1200); return; }
        if (this.superCool > 0) { this.toast(`力量恢復中… ${Math.ceil(this.superCool)} 秒`, 1200); return; }
        if (voice.listening) { voice.stop(); return; }
        audio.unlock();

        const micBtn = document.getElementById('btn-mic');
        let handled = false;
        const fallback = (msg) => {
            handled = true;
            micBtn.classList.remove('listening');
            this.toast(msg, 1800);
            this.activateSuper();
        };

        const ok = voice.supported && voice.listen({
            onResult: () => { handled = true; micBtn.classList.remove('listening'); this.hideToast(); this.activateSuper(); },
            onEnd: () => { micBtn.classList.remove('listening'); if (!handled && this.state === 'playing' && p.superT <= 0) this.toast('沒聽清楚…再按一次🎤，大聲說「爸爸好帥」', 2400); },
            onError: (err) => { if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported'].includes(err)) fallback('這裡用不了麥克風，直接變身！'); }
        });
        if (ok) { micBtn.classList.add('listening'); this.toast('🎤 請大聲說：爸爸好帥！', 0); return; }

        micBtn.classList.add('listening');
        this.toast('🎤 對著手機大聲喊：爸爸好帥！', 0);
        voice.listenShout({
            onResult: () => { handled = true; micBtn.classList.remove('listening'); this.hideToast(); this.activateSuper(); },
            onEnd: () => { micBtn.classList.remove('listening'); if (!handled && this.state === 'playing' && p.superT <= 0) this.toast('沒聽到聲音…再按一次 🎤，大聲一點！', 2400); },
            onError: () => fallback('這裡用不了麥克風，直接變身！')
        }).then((started) => { if (!started && !handled) fallback('這裡用不了麥克風，直接變身！'); })
          .catch(() => { if (!handled) fallback('這裡用不了麥克風，直接變身！'); });
    }

    activateSuper() {
        const p = this.player;
        if (this.state !== 'playing' || p.superT > 0 || this.superCool > 0) return false;
        p.superTotal = SUPER_DUR + (p.equip.size >= 4 ? 5.0 : 0);
        p.superT = p.superTotal;
        p.hp = p.maxHp;
        p.chargeT = 0; p.invT = 0; p.sliding = false;
        p.vy = 7.5; p.grounded = false;
        audio.chargeStop();
        this.qgirl.setSuper(true);
        this.superKills = 0; this.swarmT = 0;
        this.clearEnemyBullets();
        this.flash = 0.9; this.shake = 0.65;
        this.showBanner('⚡ 超級Q妹模式！！', '會飛了！按住「跳」往上飛、按住「滑」往下衝\n怪物大量出現，盡情轟爆吧！', 2.8, '#FFD400');
        this.burst(p.x, p.y + 1.2, p.z, 26, { color: [0xFFD400, 0xFFF6B0, 0xFFFFFF], speed: 9, life: 0.6, size: 0.25, grav: 0 });
        audio.sfx('boom'); audio.jingle('weapon');
        const sl = pickLine(SUPER_LINES);
        this.say(sl, 2.2);
        speak(sl, 1.8, 1.1);
        return true;
    }

    endSuper() {
        const p = this.player;
        p.superT = 0;
        this.superCool = 6.0;
        this.qgirl.setSuper(false);
        for (const e of this.enemies) {
            if (e.swarm && !e.dead) { e.dead = true; e.silent = true; }
        }
        this.showBanner('變身結束', `這次擊倒了 ${this.superKills} 隻！爸爸最棒！`, 2.2, '#FFE66D');
        this.say(this.superKills >= 12 ? '好爽！爸爸好帥！' : '呼～爸爸好帥！', 1.8);
        audio.sfx('pause');
    }

    spawnSwarm() {
        const L = this.levelData, p = this.player, T = L.theme;
        const kind = T.swarm[(Math.random() * T.swarm.length) | 0];
        const def = ENEMY_DEFS[kind];
        const z = clamp(p.z - 16 - Math.random() * 14, -L.len + 6, -6);
        const x = (Math.random() - 0.5) * (ROAD_W - 2.2);
        const y = def.fly ? 2.2 + Math.random() * 2.2 : 0;
        const e = this.spawnEnemy({ kind, x, y, z, pal: T.pal.a, skin: Math.random() < 0.3 ? 'b' : 'a' }, { swarm: true, hpMul: 0.5 });
        this.burst(x, y + 0.8, z, 8, { color: [T.pal.a[0], 0xFFFFFF], speed: 4, life: 0.3, size: 0.16, grav: 0 });
        return e;
    }

    // ---------- 武器發射與軟鎖定 ----------
    findLockTarget() {
        const p = this.player;
        let best = null, bestScore = 1e9;
        // 自由 360° 轉向：先找 Q妹「面對的方向」扇形內的怪；
        // 面向前半邊（例如往旁邊閃）卻找不到時，再找原本的正前方，閃躲時照樣打得到前面的怪
        const scan = (yaw) => {
            const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
            for (const e of this.enemies) {
                if (!e || e.dead) continue;
                const rx = e.x - p.x, rz = e.z - p.z;
                const ahead = rx * fx + rz * fz; // > 0 代表在面對的方向
                if (ahead < -1.5 || ahead > 34) continue;
                const side = Math.abs(rx * fz - rz * fx);
                if (side > 9.5) continue;
                const score = ahead + side * 1.4;
                if (score < bestScore) { bestScore = score; best = e; }
            }
        };
        // 頭目：不管跑到前面、旁邊還是背後都鎖得到（Q妹會自動轉身打他）
        const b = this.boss;
        if (b && b.aggro && !b.dead && b.introT <= 0 && Math.hypot(b.x - p.x, b.z - p.z) < 40) {
            best = b; bestScore = Math.hypot(b.x - p.x, b.z - p.z) * 0.6;
        }
        scan(p.yaw);
        if (!best && Math.abs(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))) < 1.75) scan(0);
        return best;
    }

    // 朝鎖定目標「要轉幾度」（0＝正前方 -Z）；沒有目標回傳 null
    aimYawFor(t) {
        if (!t || t.dead) return null;
        const p = this.player;
        const dx = t.x - p.x, dz = t.z - p.z;
        return Math.atan2(-dx, -dz);
    }

    spawnBullet(type, lv, spreadX = 0) {
        const p = this.player;
        // 整組發射方向（含散射、火球拋物線）轉向目標；沒有目標就往 Q妹面對的方向射
        let aim = this.aimYawFor(this.lockTarget);
        if (aim === null) aim = p.yaw;
        const ca = Math.cos(aim), sa = Math.sin(aim);
        // 把「面向 -Z 時的向量」轉到面向目標（與模型 rotation.y 同一個轉法）
        const rot = (x, z) => [x * ca + z * sa, -x * sa + z * ca];
        const [offX, offZ] = rot(0.45, -0.8);
        const ox = p.x + offX, oy = p.y + (p.sliding ? 0.55 : 1.05), oz = p.z + offZ;
        let vx = spreadX, vy = 0, vz = -28;
        let dmg = 1, r = 0.28, pierce = false, grav = 0, life = 1.35;

        if (type === 'NORMAL') {
            if (lv === 0) { dmg = 1; r = 0.24; vz = -30; }
            else if (lv === 1) { dmg = 2; r = 0.4; vz = -33; }
            else { dmg = 6; r = 0.72; vz = -36; pierce = true; }
        } else if (type === 'FIRE') {
            grav = -24; vy = 4.5;
            if (lv === 0) { dmg = 3; r = 0.42; vz = -24; }
            else if (lv === 1) { dmg = 5; r = 0.56; vz = -25; }
            else { dmg = 8; r = 0.92; vz = -22; pierce = true; }
        } else if (type === 'ICE') {
            pierce = true;
            if (lv === 0) { dmg = 3; r = 0.44; vz = -34; }
            else if (lv === 1) { dmg = 4; r = 0.58; vz = -36; }
            else { dmg = 6; r = 0.72; vz = -38; }
        } else if (type === 'THUNDER') {
            if (lv === 0) { dmg = 2; r = 0.36; vz = -32; }
            else if (lv === 1) { dmg = 3; r = 0.44; vz = -34; }
            else { dmg = 8; r = 1.25; vz = -42; pierce = true; life = 0.9; }
        } else if (type === 'SUPER') {
            dmg = 4; r = 0.52; vz = -40; pierce = true;
        }

        { const [rx, rz] = rot(vx, vz); vx = rx; vz = rz; }

        // 輕微 3D 鎖定導引（讓手機追尾視角超好打中怪！）
        if (this.lockTarget && spreadX === 0 && type !== 'FIRE') {
            const t = this.lockTarget;
            const tx = t.x, ty = t.y + t.h * 0.52, tz = t.z;
            const dist = Math.max(1, Math.hypot(tx - ox, ty - oy, tz - oz));
            const sp = Math.hypot(vx, vz); // 轉身後速度分到 vx，不能只看 vz（否則子彈會慢到飛不到）
            vx = ((tx - ox) / dist) * sp;
            vy = ((ty - oy) / dist) * sp;
            vz = ((tz - oz) / dist) * sp;
        }

        const wpCol = type === 'SUPER' ? 0xFFD400
            : type === 'NORMAL' ? (lv === 0 ? 0x4CC9F0 : lv === 1 ? 0x06D6A0 : 0xFF5E97)
            : WEAPON_TYPES[type].glowHex;
        const geo = type === 'ICE' ? GEO_ICE : (r > 0.5 ? GEO_SPHERE_LG : GEO_SPHERE_MD);
        const mat = new THREE.MeshBasicMaterial({ color: wpCol });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.scale.setScalar(r / (geo === GEO_SPHERE_LG ? 0.62 : geo === GEO_ICE ? 0.38 : 0.32));
        mesh.position.set(ox, oy, oz);
        // 外發光圈
        const halo = new THREE.Mesh(GEO_SPHERE_MD, new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.35 }));
        halo.scale.setScalar(1.35);
        mesh.add(halo);
        this.worldGroup.add(mesh);

        this.bullets.push({
            type, lv, x: ox, y: oy, z: oz, vx, vy, vz, dmg, r, pierce, grav, life,
            hits: pierce ? new Set() : null, dead: false, mesh
        });
    }

    firePlayer(lv) {
        const p = this.player;
        const t = p.currentWeapon;
        if (t === 'THUNDER') {
            if (lv === 2) this.spawnBullet(t, 2, 0);
            else (lv === 1 ? [-8, -4, 0, 4, 8] : [-5, 0, 5]).forEach(sx => this.spawnBullet(t, lv, sx));
        } else if (t === 'ICE' && lv === 2) {
            [-5.5, 0, 5.5].forEach(sx => this.spawnBullet(t, 2, sx));
        } else {
            this.spawnBullet(t, lv, 0);
        }
        p.shotT = 0.16;
        audio.sfx(t === 'NORMAL' ? (lv === 2 ? 'shoot2' : lv === 1 ? 'shoot1' : 'shoot') : t.toLowerCase());
        if (lv === 2) {
            this.shake = Math.max(this.shake, 0.38);
            this.burst(p.x - Math.sin(p.yaw) * 1.0, p.y + 1.1, p.z - Math.cos(p.yaw) * 1.0, 14, { color: CHARGE_HEX[t], speed: 7, life: 0.42, size: 0.22, grav: 0 });
            if (t === 'THUNDER') this.flash = Math.max(this.flash, 0.45);
            this.praise();
        }
    }

    fireSuper() {
        const p = this.player;
        [-4.5, 0, 4.5].forEach(sx => this.spawnBullet('SUPER', 0, sx));
        p.shotT = 0.12;
        audio.sfx('shoot');
    }

    // ---------- 敵方彈幕、震地波、落雷 ----------
    spawnEBullet(opts) {
        const kind = opts.kind || 'ball';
        let mesh, warnMesh = null;
        if (kind === 'wave') {
            // Boss 震地波：擴張的發光圓環（跳起來就能完美閃過！）
            const mat = new THREE.MeshBasicMaterial({ color: opts.color || 0xFF6B35, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
            mesh = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.22, 8, 32), mat);
            mesh.rotation.x = Math.PI / 2;
            mesh.position.set(opts.x, 0.28, opts.z);
        } else if (kind === 'bolt') {
            // 落雷／落火／落冰柱：先顯示地面預警圓圈＋細虛光柱，時間到轟然劈下！
            const col = opts.color || 0xFFE66D;
            warnMesh = new THREE.Group();
            const ring = new THREE.Mesh(GEO_RING, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
            ring.scale.setScalar(opts.r || 1.65);
            ring.position.y = 0.08;
            const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 16, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22 }));
            beam.position.y = 8;
            warnMesh.add(ring, beam);
            warnMesh.position.set(opts.x, 0, opts.z);
            this.worldGroup.add(warnMesh);

            mesh = new THREE.Mesh(
                new THREE.CylinderGeometry((opts.r || 1.65) * 0.72, (opts.r || 1.65) * 0.85, 18, 12),
                new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.92 })
            );
            mesh.position.set(opts.x, 9, opts.z);
            mesh.visible = false;
        } else {
            const geo = kind === 'shard' ? GEO_ICE : GEO_SPHERE_MD;
            const mat = new THREE.MeshBasicMaterial({ color: opts.color || 0xFF5E57 });
            mesh = new THREE.Mesh(geo, mat);
            mesh.scale.setScalar((opts.r || 0.4) / 0.32);
            mesh.position.set(opts.x, opts.y, opts.z);
            // 拋物線火球在地面顯示紅色落點預警圈！
            if (opts.targetX !== undefined) {
                warnMesh = new THREE.Mesh(GEO_RING, new THREE.MeshBasicMaterial({ color: 0xFF4757, transparent: true, opacity: 0.65, side: THREE.DoubleSide }));
                warnMesh.scale.setScalar(1.3);
                warnMesh.position.set(opts.targetX, 0.07, opts.targetZ);
                this.worldGroup.add(warnMesh);
            }
        }
        this.worldGroup.add(mesh);
        this.ebullets.push({
            kind, x: opts.x, y: opts.y || 0.5, z: opts.z,
            vx: opts.vx || 0, vy: opts.vy || 0, vz: opts.vz || 0,
            grav: opts.grav || 0, r: opts.r || 0.42,
            waveR: 1.0, waveSpeed: opts.waveSpeed || 13, waveMax: opts.waveMax || 18,
            warn: opts.warn || 0, life: opts.life || 3.2, age: 0,
            dmg: opts.dmg || 3, boss: !!opts.boss, dead: false,
            mesh, warnMesh
        });
    }

    clearEnemyBullets() {
        for (const eb of this.ebullets) {
            this.worldGroup.remove(eb.mesh);
            if (eb.warnMesh) this.worldGroup.remove(eb.warnMesh);
        }
        this.ebullets.length = 0;
    }

    // ---------- 受傷、掉落、通關 ----------
    damagePlayer(dmg, fromBoss = false) {
        const p = this.player;
        if (p.invT > 0 || p.safeT > 0) return false;
        const sup = p.superT > 0;
        if (sup && !fromBoss) return false;
        if (sup) dmg = Math.max(1, Math.ceil(dmg * 0.5));
        if (p.equip.has('ARMOR')) dmg = Math.max(1, dmg - 1);
        p.hp = Math.max(0, p.hp - dmg);
        p.invT = 1.25 + (p.equip.has('HELMET') ? 0.5 : 0);
        p.hurtT = 0.55;
        p.chargeT = 0;
        audio.chargeStop();
        audio.sfx('hurt');
        this.shake = Math.max(this.shake, 0.35);
        this.combo = 0;
        this.addPopup(p.x, p.y + 2.1, p.z, `-${dmg}`, '#FF4D6D', 26);
        if (p.hp <= 0) this.onDeath();
        return true;
    }

    onFall() {
        const p = this.player;
        if (p.superT <= 0) {
            p.hp = Math.max(0, p.hp - 4);
            audio.sfx('hurt');
            this.shake = 0.4;
        }
        if (p.hp <= 0) { this.onDeath(); if (this.state !== 'playing') return; }
        p.x = p.lastSafe.x; p.y = p.lastSafe.y + 1.2; p.z = p.lastSafe.z;
        p.vx = 0; p.vy = 0; p.vz = 0; p.sliding = false; p.airJumps = 0;
        if (p.superT <= 0) p.invT = Math.max(p.invT, 1.25);
        this.toast('掉進深谷！已回到安全地點', 1400);
    }

    onDeath() {
        if (this.state !== 'playing') return;
        const p = this.player;
        if (p.tanks > 0) {
            p.tanks--;
            p.hp = p.maxHp;
            p.invT = 2.4;
            this.flash = 0.75;
            audio.sfx('tank');
            this.burst(p.x, p.y + 1.0, p.z, 22, { color: [0x5EEAD4, 0xFFFFFF], speed: 7, life: 0.55, size: 0.22, grav: 0 });
            this.showBanner('🔋 能量罐發動！', `滿血復活！還剩 ${p.tanks} 個`, 2.0, '#5EEAD4');
            this.say(pickLine(TANK_LINES), 1.8);
            this.saveProgress(this.stage);
            return;
        }
        const dn = this.deaths[this.stage] = (this.deaths[this.stage] || 0) + 1;
        this.diffHint = (dn % 3 === 0 && getDiffKey() !== 'EASY');
        this.state = 'dead';
        this.deadAnim = 2.1;
        audio.stopMusic(); audio.chargeStop(); voice.stop(); this.hideToast();
        audio.jingle('over');
        this.showBanner('💔 沒關係，再來一次！', '爸爸還在等你救他喔', 2.0, '#FF8FA3');
        speak('沒關係，再來一次！');
        this.combo = 0;
    }

    hitEnemy(e, b) {
        const p = this.player;
        const sup = p.superT > 0;
        const rawDmg = b.dmg * (e.isBoss ? (BOSS_W[b.type] || 1) : (sup ? 3 : 1));
        const weak = !!e.weak && b.type === e.weak && b.type !== 'NORMAL';
        e.hp -= rawDmg * (weak ? 2 : 1);
        e.hitFlash = 0.14;
        if (e.hp <= 0) e.dead = true;

        this.burst(b.x, b.y, b.z, weak ? 10 : 5, { color: weak ? [0xFFD400, 0xFFFFFF] : [0xFFFFFF, 0xFFE66D], speed: 5.5, life: 0.3, size: 0.18, grav: -6 });
        audio.sfx(weak ? 'weak' : e.isBoss ? 'bossHit' : 'hit');
        if (weak) this.addPopup(e.x, e.y + e.h + 0.5, e.z, '弱點！×2', '#FFD400', 26);
        if (e.isBoss) this.shake = Math.max(this.shake, 0.16);
    }

    onEnemyDead(e) {
        this.worldGroup.remove(e.model.root);
        this.worldGroup.remove(e.shadow);
        if (e.isBoss) {
            this.burst(e.x, e.y + 2.0, e.z, 40, { color: [0xFFD400, 0xFF6B35, 0xFFFFFF, 0xFF4D6D], speed: 12, life: 0.9, size: 0.32, grav: -8 });
            audio.sfx('boom'); this.shake = 0.85; this.flash = 0.75;
            this.clearEnemyBullets();
            // 清掉殘餘小怪
            for (const o of this.enemies) if (!o.dead) { o.dead = true; o.silent = true; }
            // 第 10 關：粉碎爸爸的牢籠！
            if (this.dadObj && this.dadObj.cage) {
                this.dadObj.cage.visible = false;
                this.burst(this.dadObj.root.position.x, 1.8, this.dadObj.root.position.z, 26, { color: [0xFF5E97, 0xFFE66D, 0xFFFFFF], speed: 9, life: 0.7, size: 0.26, grav: -6 });
            }
            const rw = this.levelData.reward;
            if (rw && WEAPON_TYPES[rw]) {
                if (!this.player.unlockedWeapons.includes(rw)) this.player.unlockedWeapons.push(rw);
                this.player.currentWeapon = rw;
                this.qgirl.setWeapon(rw);
                this.newWeapon = WEAPON_TYPES[rw].name;
                speak(`擊敗頭目！獲得新絕招：${WEAPON_TYPES[rw].short}`);
            }
            this.stageClear();
            return;
        }

        this.burst(e.x, e.y + 0.8, e.z, e.silent ? 6 : 14, { color: [e.pal[0], e.pal[2], 0xFFFFFF], speed: 6.5, life: 0.45, size: 0.22, grav: -10 });
        if (e.silent) return;
        audio.sfx('kill');
        this.kills++; this.combo++; this.comboT = 2.6;
        if ([10, 25, 50, 100].includes(this.combo)) this.praise();
        if (this.player.superT > 0) this.superKills++;
        if (this.combo >= 3) this.addPopup(e.x, e.y + e.h + 0.6, e.z, `${this.combo} COMBO!`, this.combo >= 10 ? '#FF5E97' : '#FFE66D', Math.min(36, 20 + this.combo));
        if (Math.random() < (this.player.superT > 0 ? 0.1 : 0.26)) {
            this.spawnPickup(e.x, e.y + 0.6, e.z, 3, false);
        }
    }

    stageClear() {
        if (this.state !== 'playing') return;
        this.state = 'clear';
        this.clearAnim = CLEAR_DUR;
        audio.stopMusic(); audio.chargeStop(); voice.stop(); this.hideToast();
        const p = this.player;
        p.chargeT = 0; p.cheer = true; p.closeUp = true; p.sliding = false;
        // 過關人物特寫：把會擋到臉的東西都收起來（按鈕、準星、對話框、飄字、敵人、彈幕、變身光罩）
        this.showHUD(false);
        this.lockTarget = null;
        this.reticleEl.classList.add('hidden');
        this.speechEl.classList.add('hidden');
        p.speechT = 0;
        this.clearPopups();
        this.clearEnemyBullets();
        for (const e of this.enemies) if (e.model && e.model.root) e.model.root.visible = false;
        this.qgirl.auraShell.visible = false;
        this.qgirl.auraRing.visible = false;
        this.qgirl.chargeOrb.visible = false;
        audio.jingle(this.newWeapon ? 'weapon' : 'clear');
        if (this.newWeapon) {
            this.showBanner('🎉 獲得新絕招！', `【${this.newWeapon}】\n按住攻擊集氣，放開就是超強大招！`, CLEAR_DUR, '#FFD166');
        } else {
            this.showBanner('✨ STAGE CLEAR! ✨', `累計擊倒 ${this.kills} 隻怪物`, CLEAR_DUR, '#FFE66D');
            speak(pickLine(CLEAR_LINES));
        }
        // 橫幅移到畫面下方，不要蓋住臉
        document.getElementById('stage-banner').classList.add('low');
        this.combo = 0; this.cpZ = null;
        if (this.stage < this.maxStage) this.saveProgress(this.stage + 1);
    }

    collectItem(it) {
        const p = this.player, E = EQUIP[it.kind];
        it.dead = true;
        p.collected.add(it.id);
        let sub;
        if (it.kind === 'tank') {
            p.tanks = Math.min(3, p.tanks + 1);
            sub = `${E.desc}\n目前有 ${p.tanks} 個`;
        } else {
            p.equip.add(it.kind);
            this.applyEquipStats();
            sub = E.desc + (p.equip.size >= 4 ? '\n🌟 集齊四件！全套超級裝甲：血量再 +4、變身更久' : '');
        }
        this.showBanner(`獲得 ${E.icon} ${E.name}！`, sub, EQUIP_DUR, E.col);
        this.burst(it.x, it.y, it.z, 22, { color: [E.hex, 0xFFFFFF, 0xFFE66D], speed: 7, life: 0.55, size: 0.24, grav: 0 });
        audio.jingle('weapon'); this.flash = 0.35; this.shake = 0.22;
        speak(`獲得${E.name}！`);
        this.saveProgress(this.stage);
        this.startEquipShow(it);
    }

    // ---------- 拿到裝備特寫：轉身面向鏡頭、膠囊飛進身上、裝備「蹦」出來、擺姿勢 ----------
    startEquipShow(it) {
        const p = this.player, kind = it.kind;
        this.state = 'equip';
        this.equipShow = { kind, t: 0, dur: EQUIP_DUR, prevYaw: p.yaw, popped: false, mesh: it.mesh, x0: it.mesh.position.x, y0: it.mesh.position.y, z0: it.mesh.position.z };
        audio.chargeStop();
        p.chargeT = 0; p.sliding = false; p.shotT = 0; p.spinT = 0; p.landT = 0;
        // 會擋到臉的東西先收起來（按鈕只變透明，手指還按著也不會卡住）
        document.getElementById('hud').classList.add('hidden');
        document.getElementById('touch-ui').classList.add('cine');
        this.speechEl.classList.add('hidden'); p.speechT = 0;
        this.reticleEl.classList.add('hidden');
        this.clearPopups();
        this.clearEnemyBullets();
        this.qgirl.auraShell.visible = false;
        this.qgirl.auraRing.visible = false;
        this.qgirl.chargeOrb.visible = false;
        // 新裝備先藏起來，等一下才蹦出來
        if (kind !== 'tank') {
            const before = new Set(p.equip); before.delete(kind);
            this.qgirl.setEquip(before);
        }
        // 字幕：直立放下方；橫放時人物靠左、字放右半邊（放下方會蓋住腳上的靴子）
        const portrait = window.innerHeight > window.innerWidth * 1.05;
        document.getElementById('stage-banner').classList.add(portrait ? 'low' : 'side');
    }

    setGearScale(kind, s) {
        const parts = this.qgirl.gearParts && this.qgirl.gearParts[kind];
        if (parts) for (const o of parts) o.scale.setScalar(s);
    }

    // 膠囊要飛去的位置（新裝備在身上的位置；能量罐飛到頭頂上）
    gearTargetPos(kind) {
        const p = this.player, v = new THREE.Vector3();
        const parts = this.qgirl.gearParts && this.qgirl.gearParts[kind];
        if (kind === 'tank' || !parts) return v.set(p.x, p.y + 2.3, p.z + 0.2);
        this.qgirl.root.updateMatrixWorld(true);
        parts[0].getWorldPosition(v);
        if (kind === 'HELMET') v.y += 0.3;
        return v;
    }

    stepEquipShow(dt) {
        const p = this.player, S = this.equipShow;
        S.t += dt;
        const ending = S.t > S.dur - 0.45;
        // 轉身面向鏡頭；最後 0.45 秒轉回原本的方向、鏡頭也拉回去
        const want = ending ? S.prevYaw : (this.camYaw || 0) + Math.PI;
        let dY = want - p.yaw;
        dY = Math.atan2(Math.sin(dY), Math.cos(dY));
        p.yaw += dY * Math.min(1, dt * (ending ? 12 : 9));
        // 位置、跳躍速度都不動（像暫停一樣），在空中撿到也不會掉下去

        this.animateQGirl(dt, false);

        // 膠囊從撿到的地方飛進身上
        if (S.mesh) {
            const tp = this.gearTargetPos(S.kind);
            const u = clamp(S.t / EQUIP_POP, 0, 1), e = 1 - Math.pow(1 - u, 3);
            const tank = S.kind === 'tank';
            const hover = tank && u >= 1 ? Math.sin(this.t * 4) * 0.08 : 0;
            S.mesh.position.set(S.x0 + (tp.x - S.x0) * e, S.y0 + (tp.y - S.y0) * e + hover, S.z0 + (tp.z - S.z0) * e);
            S.mesh.rotation.y += dt * 9;
            let sc = 1 - (tank ? 0.3 : 0.6) * e;
            // 能量罐在頭頂轉一轉，最後縮進身體裡
            const absorbT = S.dur - 0.7;
            if (tank && S.t > absorbT) {
                const a = clamp((S.t - absorbT) / 0.25, 0, 1);
                sc *= 1 - a;
                S.mesh.position.y -= a * 1.0;
            }
            S.mesh.scale.setScalar(Math.max(0.001, sc));
            const done = tank ? S.t >= absorbT + 0.25 : S.t >= EQUIP_POP;
            if (done) {
                this.worldGroup.remove(S.mesh);
                S.mesh = null;
                if (tank) {
                    this.burst(p.x, p.y + 1.2, p.z, 16, { color: [0x5EEAD4, 0xFFFFFF], speed: 5, life: 0.45, size: 0.2, grav: 0 });
                    audio.sfx('tank');
                }
            }
        }

        // 新裝備「蹦」出來
        if (!S.popped && S.t >= EQUIP_POP) {
            S.popped = true;
            if (S.kind !== 'tank') {
                this.qgirl.setEquip(p.equip);
                this.setGearScale(S.kind, 0.001);
                const gp = this.gearTargetPos(S.kind);
                const E = EQUIP[S.kind];
                this.burst(gp.x, gp.y, gp.z + 0.3, 26, { color: [E.hex, 0xFFFFFF, 0xFFE66D], speed: 6, life: 0.6, size: 0.2, grav: 0 });
                this.flash = Math.max(this.flash, 0.3);
                audio.sfx('charge2');
            }
        }
        if (S.popped && S.kind !== 'tank') {
            // 回彈曲線：一下放大超過一點再縮回正常大小
            const u = clamp((S.t - EQUIP_POP) / 0.4, 0, 1);
            const sc = 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2);
            this.setGearScale(S.kind, Math.max(0.001, sc));
        }

        this.updateCamera(dt, false);
        if (S.t >= S.dur) this.endEquipShow();
    }

    endEquipShow() {
        const p = this.player;
        this.resetEquipShow();
        this.state = 'playing';
        document.getElementById('hud').classList.remove('hidden');
        if (p.superT > 0) { this.qgirl.auraShell.visible = true; this.qgirl.auraRing.visible = true; }
        p.safeT = 0.6; // 剛回到遊戲，旁邊的怪先別馬上撞到（不閃爍，免得看起來像受傷）
        this.say('哇！新裝備！', 1.6);
    }

    // 收尾（正常結束或中途換關都會呼叫）：膠囊移掉、裝備大小恢復、按鈕恢復
    resetEquipShow() {
        const S = this.equipShow;
        if (S && S.mesh) this.worldGroup.remove(S.mesh);
        this.equipShow = null;
        if (this.qgirl && this.qgirl.gearParts) for (const k in this.qgirl.gearParts) this.setGearScale(k, 1);
        if (this.qgirl) this.qgirl.setEquip(this.player.equip);
        const tu = document.getElementById('touch-ui');
        if (tu) tu.classList.remove('cine');
    }

    // ---------- 地形高度查詢（支援主路面＋高台＋競技場） ----------
    findGroundBelow(x, y, z, radius = 0.45) {
        let bestY = -999;
        for (const pl of this.levelData.platforms) {
            if (pl.isSlideBar) continue;
            const halfW = pl.w / 2 + radius;
            const halfD = pl.d / 2 + radius;
            if (Math.abs(x - pl.x) <= halfW && Math.abs(z - pl.z) <= halfD) {
                if (pl.topY <= y + 0.38 && pl.topY > bestY) {
                    bestY = pl.topY;
                }
            }
        }
        return bestY;
    }

    // ---------- 每幀遊戲更新（固定步長安全 clamp） ----------
    step(dt) {
        this.t += dt;
        if (this.skyObj) this.skyObj.mat.uniforms.uTime.value = this.t;

        // 場景動畫（齒輪、浮島、棒棒糖）
        for (const a of this.stageAnimItems) {
            if (a.type === 'spinY') a.obj.rotation.z += a.speed * dt;
            else if (a.type === 'spinX') a.obj.rotation.x += a.speed * dt;
            else if (a.type === 'float') a.obj.position.y = a.baseY + Math.sin(this.t * 1.4 + a.phase) * 0.55;
        }

        // 環境飄浮粒子圍繞玩家循環
        const pxRef = this.player.x, pzRef = this.player.z;
        for (const ap of this.ambientParticles) {
            ap.oy += ap.vy * dt;
            if (ap.oy < -1) ap.oy = 14;
            if (ap.oy > 15) ap.oy = 0.2;
            const sway = ap.type === 'rain' ? 0 : Math.sin(this.t * 1.6 + ap.phase) * 0.9;
            ap.mesh.position.set(pxRef + ap.ox + sway, ap.oy, pzRef + ap.oz);
        }

        // 3D 爆發粒子更新
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const pt = this.particles[i];
            pt.life -= dt;
            if (pt.life <= 0) {
                this.worldGroup.remove(pt.mesh);
                pt.mesh.material.dispose();
                this.particles.splice(i, 1);
                continue;
            }
            pt.vy += pt.grav * dt;
            pt.mesh.position.x += pt.vx * dt;
            pt.mesh.position.y += pt.vy * dt;
            pt.mesh.position.z += pt.vz * dt;
            pt.mesh.material.opacity = clamp(pt.life / pt.maxLife, 0, 1);
        }

        if (this.state === 'splash' || this.state === 'title') {
            this.updateTitleScene(dt);
            return;
        }
        if (this.state === 'paused') return;
        if (this.state === 'win') {
            this.updateWinScene(dt);
            return;
        }
        if (this.state === 'dead') {
            this.deadAnim -= dt;
            if (this.deadAnim <= 0) this.beginStage(this.stage, true);
            return;
        }
        if (this.state === 'equip') {
            this.stepEquipShow(dt);
            return;
        }
        if (this.state === 'clear') {
            this.clearAnim -= dt;
            // 轉身面向鏡頭（鏡頭跟著轉過，所以是「鏡頭方向＋180°」），從空中慢慢落地
            const p = this.player;
            let dY = (this.camYaw || 0) + Math.PI - p.yaw;
            dY = Math.atan2(Math.sin(dY), Math.cos(dY));
            p.yaw += dY * Math.min(1, dt * 7);
            if (p.y > 0) {
                const gy = Math.max(0, this.findGroundBelow(p.x, p.y, p.z, 0.45));
                p.y = Math.max(gy, p.y - dt * 6);
            }
            this.animateQGirl(dt, false);
            this.updateCamera(dt, true);
            if (this.clearAnim <= 0) {
                if (this.stage < this.maxStage) this.beginStage(this.stage + 1);
                else this.win();
            }
            return;
        }

        this.stepPlaying(dt);
    }

    updateTitleScene(dt) {
        const p = this.player;
        p.z -= 4.2 * dt;
        if (p.z < -85) p.z = -8;
        p.x = Math.sin(this.t * 0.8) * 1.4;
        p.y = 0;
        p.yaw = Math.PI + Math.sin(this.t * 0.8) * 0.25; // 朝鏡頭前跑展示超萌正面！
        p.walkPhase += dt * 11;
        this.animateQGirl(dt, true);

        // 英雄 3/4 動漫斜側運鏡
        const ang = Math.sin(this.t * 0.35) * 0.45;
        this.camera.position.set(p.x + Math.sin(ang) * 4.2, 2.35, p.z + Math.cos(ang) * 4.2);
        this.camera.lookAt(p.x, 1.35, p.z);

        if (this.state === 'title') {
            this.singTimer += dt;
            if (this.singTimer >= 15) {
                this.singTimer = 0;
                sing(this.speechTesting);
            }
        }
    }

    updateWinScene(dt) {
        this.player.animT += dt;
        this.animateQGirl(dt, false);
        if (this.dadObj) {
            const w = Math.sin(this.t * 7) * 0.35;
            this.dadObj.armL.rotation.z = 2.4 + w;
            this.dadObj.armR.rotation.z = -2.4 - w;
            this.dadObj.root.position.y = Math.abs(Math.sin(this.t * 4.5)) * 0.25;
        }
        if (Math.random() < dt * 7) {
            this.burst((Math.random() - 0.5) * 10, 3.5 + Math.random() * 4, -12 + (Math.random() - 0.5) * 6, 10, {
                color: [0xFF5E97, 0xFFD166, 0x4CC9F0, 0x06D6A0, 0xFFFFFF], speed: 7, life: 0.9, size: 0.22, grav: -6
            });
        }
        const a = this.t * 0.55;
        this.camera.position.set(Math.sin(a) * 6.8, 3.1, -12 + Math.cos(a) * 6.8);
        this.camera.lookAt(0, 1.5, -12);
    }

    stepPlaying(dt) {
        const p = this.player, L = this.levelData;
        p.animT += dt;
        if (p.invT > 0) p.invT = Math.max(0, p.invT - dt);
        if (p.safeT > 0) p.safeT = Math.max(0, p.safeT - dt);
        if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);
        if (p.spinT > 0) p.spinT = Math.max(0, p.spinT - dt);
        if (p.landT > 0) p.landT = Math.max(0, p.landT - dt);
        if (p.shotT > 0) p.shotT = Math.max(0, p.shotT - dt);
        if (p.speechT > 0) p.speechT = Math.max(0, p.speechT - dt);
        if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
        if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 1.8);

        // 超級Q妹計時與持續補血＋生怪
        const sup = p.superT > 0;
        if (sup) {
            const prevSec = Math.floor(p.superT);
            p.superT -= dt;
            if (Math.floor(p.superT) < prevSec && p.hp < p.maxHp) p.hp++;
            this.swarmT += dt;
            if (this.swarmT > 0.35 && this.enemies.filter(e => !e.dead).length < 16) {
                this.swarmT = 0;
                this.spawnSwarm();
            }
            if (p.superT <= 3.0 && p.superT + dt > 3.0) {
                this.showBanner('力量快用完了！', '', 1.2, '#FFD400');
            }
            if (p.superT <= 0) this.endSuper();
        } else if (this.superCool > 0) {
            this.superCool = Math.max(0, this.superCool - dt);
        }

        // --- 1. 讀取操作輸入 ---
        let ix = 0, iz = 0; // iz: -1 往前(-Z), +1 往後(+Z)
        if (this.keys.KeyA || this.keys.ArrowLeft) ix -= 1;
        if (this.keys.KeyD || this.keys.ArrowRight) ix += 1;
        if (this.keys.KeyW || this.keys.ArrowUp) iz -= 1;
        if (this.keys.KeyS || this.keys.ArrowDown) iz += 1;
        if (this.joy.active) {
            ix = this.joy.dx;
            iz = this.joy.dy;
        }
        const mag = Math.hypot(ix, iz);
        if (mag > 1) { ix /= mag; iz /= mag; }

        // 鏡頭會轉到 Q妹背後，所以搖桿方向以「鏡頭面對的方向」為準：
        // 推著不放時先鎖住參考方向（不然鏡頭一轉、方向又跟著變，會一直繞圈）；
        // 放開、或改推明顯不同的方向（往後拉除外）才重新對準鏡頭
        if (mag <= 0.15) { p.inputRefYaw = this.camYaw || 0; p.stickRef = null; }
        else {
            const sa = Math.atan2(-ix, -iz);
            if (p.stickRef === null || p.stickRef === undefined) p.stickRef = sa;
            else {
                const dA = Math.abs(Math.atan2(Math.sin(sa - p.stickRef), Math.cos(sa - p.stickRef)));
                if (dA > 0.8) {
                    // 方向明顯改變：記下新方向；不是往後拉才重新對準鏡頭（往後拉＝朝鏡頭跑，維持原本的參考）
                    if (Math.abs(sa) < 1.9) p.inputRefYaw = this.camYaw || 0;
                    p.stickRef = sa;
                }
            }
        }
        {
            const rc = Math.cos(p.inputRefYaw || 0), rs = Math.sin(p.inputRefYaw || 0);
            const wx = ix * rc + iz * rs, wz = -ix * rs + iz * rc;
            ix = wx; iz = wz;
        }

        const jumpDown = this.btn.jump || this.keys.Space || this.keys.KeyK;
        const slideDown = this.btn.slide || this.keys.KeyL || this.keys.KeyX || this.keys.ShiftLeft || this.keys.ShiftRight;
        const shootDown = this.btn.shoot || this.keys.KeyJ || this.keys.KeyZ;
        const weaponDown = this.keys.KeyE || this.keys.KeyQ;
        if (weaponDown && !p.weaponPrev) this.cycleWeapon();
        p.weaponPrev = weaponDown;

        // 跳躍土狼時間 & 預輸入緩衝
        if (p.grounded) { p.coyote = 0.12; p.airJumps = 0; }
        else p.coyote = Math.max(0, p.coyote - dt);
        if (jumpDown && !p.jumpPrev) p.jumpBuf = 0.14;
        else p.jumpBuf = Math.max(0, p.jumpBuf - dt);
        p.jumpPrev = jumpDown;

        // --- 2. 滑行與移動 ---
        if (!sup && slideDown && p.grounded && !p.sliding) {
            p.sliding = true;
            p.slideT = 0.45;
            p.slideDirX = mag > 0.2 ? ix : -Math.sin(p.yaw);
            p.slideDirZ = mag > 0.2 ? iz : -Math.cos(p.yaw);
            const sm = Math.hypot(p.slideDirX, p.slideDirZ) || 1;
            p.slideDirX /= sm; p.slideDirZ /= sm;
            audio.sfx('slide');
        }

        const baseSpd = 12.6 * (p.equip.has('BOOTS') ? 1.15 : 1) * (sup ? 1.25 : 1);
        if (p.sliding) {
            p.vx = p.slideDirX * 19.5;
            p.vz = p.slideDirZ * 19.5;
            p.slideT -= dt;
            if (Math.random() < dt * 28) {
                this.burst(p.x, p.y + 0.15, p.z + 0.4, 1, { color: 0xFFFFFF, speed: 2, life: 0.25, size: 0.16, grav: 0 });
            }
            if (p.slideT <= 0) {
                // 確認頭頂沒卡到滑行門才站起
                const underGate = L.slideGates.some(g => Math.abs(p.z - g.z) < g.d / 2 + 0.5 && Math.abs(p.x - g.x) < g.w / 2);
                if (!underGate) p.sliding = false;
                else p.slideT = 0.08;
            }
        } else {
            p.vx = ix * baseSpd;
            p.vz = iz * baseSpd;
            if (mag > 0.12) p.walkPhase += dt * (11.5 * mag);
            if (sup) {
                const targetVy = jumpDown ? 9.5 : slideDown ? -9.5 : 0.2;
                p.vy += (targetVy - p.vy) * Math.min(1, dt * 8);
                p.jumpBuf = 0;
                if (Math.random() < dt * 24) {
                    this.burst(p.x, p.y + 0.9, p.z + 0.5, 1, { color: [0xFFD400, 0xFFF6B0], speed: 2.2, life: 0.3, size: 0.18, grav: 0 });
                }
            } else if (p.jumpBuf > 0) {
                const boots = p.equip.has('BOOTS');
                if (p.coyote > 0) {
                    p.vy = JUMP_VEL * (boots ? 1.05 : 1);
                    p.grounded = false; p.coyote = 0; p.jumpBuf = 0;
                    audio.sfx('jump');
                } else if (p.airJumps < 1) {
                    p.vy = DOUBLE_JUMP_VEL * (boots ? 1.07 : 1);
                    p.airJumps++; p.jumpBuf = 0; p.spinT = 0.38;
                    audio.sfx('jump2');
                    this.burst(p.x, p.y + 0.2, p.z, 10, { color: [0xFFFFFF, 0xA5F3FC], speed: 4.5, life: 0.3, size: 0.16, grav: -2 });
                }
            }
        }
        if (!sup) p.vy += GRAVITY * dt;

        // 套用位移與邊界限制
        const nextX = p.x + p.vx * dt;
        const nextZ = p.z + p.vz * dt;
        const inArena = L.arena && p.z < L.arena.zFront + 2.0;
        const halfRoad = (inArena ? ARENA_W / 2 : ROAD_W / 2) - 0.55;
        p.x = clamp(nextX, -halfRoad, halfRoad);

        // Boss 競技場一旦開打就鎖住後門（避免誤退回跑道）
        const maxZ = (this.boss && this.boss.aggro) ? L.arena.zFront : -0.8;
        const minZ = -(L.len - 1.5);
        let finalZ = clamp(nextZ, minZ, maxZ);

        // 滑行門碰撞（沒滑行且高度不夠跳過會被擋住！）
        const playerH = p.sliding ? 0.85 : 1.85;
        for (const g of L.slideGates) {
            if (Math.abs(p.x - g.x) < g.w / 2 + 0.3 && Math.abs(finalZ - g.z) < g.d / 2 + 0.45) {
                if (p.y + playerH > g.bottomY && p.y < g.topY - 0.15) {
                    // 阻擋在門前並貼心提示按滑行
                    if (p.z > g.z) finalZ = g.z + g.d / 2 + 0.46;
                    else finalZ = g.z - g.d / 2 - 0.46;
                    if (!p.sliding && p.y < 0.4 && Math.random() < 0.08) this.toast('按右下角「滑」就能鑽過矮門！', 1600);
                }
            }
        }
        p.z = finalZ;

        // 垂直落地碰撞
        const groundY = this.findGroundBelow(p.x, p.y, p.z, 0.45);
        const wasGrounded = p.grounded;
        p.y += p.vy * dt;
        if (p.y <= groundY && p.vy <= 0) {
            if (!wasGrounded && p.vy < -7) {
                audio.sfx('land');
                p.landT = 0.14;
                this.burst(p.x, groundY + 0.1, p.z, 5, { color: 0xFFFFFF, speed: 3, life: 0.24, size: 0.14, grav: -2 });
            }
            p.y = groundY;
            p.vy = 0;
            p.grounded = true;
        } else {
            p.grounded = false;
        }
        if (p.y > 10.5) { p.y = 10.5; if (p.vy > 0) p.vy = 0; }

        // 記錄最近安全落腳點（非缺口附近）
        if (p.grounded && p.y === 0) {
            const safeSeg = L.segs.find(s => p.z <= s.z0 - 1.5 && p.z >= s.z1 + 1.8);
            if (safeSeg || inArena) {
                p.lastSafe = { x: clamp(p.x, -3.2, 3.2), y: 0.1, z: p.z };
            }
        }
        if (p.y < -5.5) { this.onFall(); if (this.state !== 'playing') return; }

        // --- 3. 軟鎖定與射擊／集氣 ---
        this.lockTarget = this.findLockTarget();

        // 角色朝向（自由 360°）：往哪裡跑就轉向哪裡、停下來維持原本方向；
        // 射擊／集氣時先「定住面向」0.45 秒（邊打邊左右閃也一直朝同一邊打），有鎖定目標就轉向目標；
        // 頭目戰一律轉身面對頭目（跑到背後也一樣）
        const aimYaw = this.aimYawFor(this.lockTarget);
        // 只有「自己按」攻擊才定住面向；自動射擊時跑動照樣轉向，停下來才轉向目標
        const shooting = (p.shotT > 0 && !p.autoShot) || p.chargeT > 0.1 || shootDown;
        p.faceHoldT = shooting ? 0.45 : Math.max(0, (p.faceHoldT || 0) - dt);
        let desiredYaw = p.yaw;
        if (aimYaw !== null && (this.lockTarget.isBoss || p.faceHoldT > 0 || (p.autoFire && mag <= 0.15))) desiredYaw = aimYaw;
        else if (p.sliding) desiredYaw = Math.atan2(-p.slideDirX, -p.slideDirZ);
        else if (p.faceHoldT <= 0 && mag > 0.15) desiredYaw = Math.atan2(-ix, -iz);
        let dYaw = desiredYaw - p.yaw;
        dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw)); // 走最短的那一邊轉
        p.yaw += dYaw * Math.min(1, dt * 14);
        const lv1T = p.equip.has('GLOVES') ? CHARGE_LV1 * 0.72 : CHARGE_LV1;
        const lv2T = p.equip.has('GLOVES') ? CHARGE_LV2 * 0.72 : CHARGE_LV2;
        if (p.shotCd > 0) p.shotCd -= dt;

        const shootBtnEl = document.getElementById('btn-shoot');
        if (shootBtnEl) shootBtnEl.classList.toggle('charging', p.chargeT >= lv2T);

        if (sup) {
            p.chargeT = 0;
            if ((shootDown || (p.autoFire && this.lockTarget)) && p.shotCd <= 0) {
                this.fireSuper();
                p.autoShot = !shootDown;
                p.shotCd = 0.11;
            }
        } else if (shootDown) {
            const prevC = p.chargeT;
            p.chargeT += dt;
            if (prevC < lv1T && p.chargeT >= lv1T) audio.sfx('charge1');
            if (prevC < lv2T && p.chargeT >= lv2T) {
                audio.sfx('charge2');
                this.burst(p.x - Math.sin(p.yaw) * 0.5, p.y + 1.1, p.z - Math.cos(p.yaw) * 0.5, 12, { color: CHARGE_HEX[p.currentWeapon][1], speed: 5, life: 0.32, size: 0.18, grav: 0 });
            }
            if (p.chargeT > 0.16) audio.chargeUpdate(p.chargeT * 60, p.currentWeapon, lv2T * 60);
        } else {
            if (p.shootPrev && p.shotCd <= 0) {
                const lv = p.chargeT >= lv2T ? 2 : p.chargeT >= lv1T ? 1 : 0;
                this.firePlayer(lv);
                p.autoShot = false;
                p.shotCd = 0.14;
            } else if (p.autoFire && p.shotCd <= 0 && this.lockTarget) {
                this.firePlayer(0);
                p.autoShot = true;
                p.shotCd = 0.28;
            }
            p.chargeT = 0;
            if (audio.chg) audio.chargeStop();
        }
        p.shootPrev = shootDown;

        // --- 4. 檢查點、裝備膠囊、補血愛心、終點門 ---
        for (const f of this.flags) {
            if (!f.on && p.z <= f.z + 0.8) {
                f.on = true;
                this.cpZ = f.z;
                f.obj.activate();
                audio.sfx('checkpoint');
                p.hp = Math.min(p.maxHp, p.hp + 6);
                this.addPopup(p.x, p.y + 2.4, p.z, '檢查點！HP +6', '#FFE66D', 26);
                this.burst(p.x, p.y + 1.4, f.z, 14, { color: [0xFFD400, 0xFFFFFF], speed: 6, life: 0.45, size: 0.2, grav: -2 });
            }
        }

        for (let i = this.items.length - 1; i >= 0; i--) {
            const it = this.items[i];
            it.mesh.rotation.y += dt * 2.2;
            it.mesh.userData.ring.rotation.x += dt * 2.6;
            it.mesh.position.y = it.y + Math.sin(this.t * 3.2) * 0.22;
            if (Math.hypot(p.x - it.x, (p.y + 1.0) - it.y, p.z - it.z) < 1.55) {
                this.collectItem(it);
                this.items.splice(i, 1);
                if (this.state !== 'playing') return;
            }
        }

        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const pk = this.pickups[i];
            pk.age += dt;
            if (!pk.still) {
                pk.vy += GRAVITY * 0.55 * dt;
                pk.y += pk.vy * dt;
                const gy = this.findGroundBelow(pk.x, pk.y, pk.z, 0.3);
                if (pk.y < gy + 0.55 && gy > -10) { pk.y = gy + 0.55; pk.vy = 0; }
            }
            pk.mesh.position.set(pk.x, pk.y + Math.sin(this.t * 4.5 + i) * 0.16, pk.z);
            pk.mesh.rotation.y += dt * 2.6;
            const gyS = this.findGroundBelow(pk.x, pk.y, pk.z, 0.3);
            pk.shadow.visible = gyS > -50;
            pk.shadow.position.set(pk.x, gyS + 0.04, pk.z);
            if (Math.hypot(p.x - pk.x, (p.y + 0.9) - pk.y, p.z - pk.z) < 1.35) {
                p.hp = Math.min(p.maxHp, p.hp + pk.amt);
                audio.sfx('pickup');
                this.addPopup(pk.x, pk.y + 0.9, pk.z, `+${pk.amt}`, '#FF7A9C', 24);
                this.worldGroup.remove(pk.mesh, pk.shadow);
                this.pickups.splice(i, 1);
            } else if (pk.age > 14) {
                this.worldGroup.remove(pk.mesh, pk.shadow);
                this.pickups.splice(i, 1);
            }
        }

        if (this.goalObj) {
            this.goalObj.userData.star.rotation.y += dt * 2.8;
            this.goalObj.userData.outer.rotation.z += dt * 0.8;
            if (!L.isBossStage && Math.hypot(p.x - L.goal.x, p.z - L.goal.z) < 2.2) {
                this.stageClear();
                return;
            }
        }

        if (this.dadObj) {
            const w = Math.sin(this.t * 6) * 0.3;
            this.dadObj.armL.rotation.z = 2.45 + w;
            this.dadObj.armR.rotation.z = -2.45 - w;
        }

        // --- 5. 我方子彈更新與命中 ---
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.life -= dt;
            b.vy += b.grav * dt;
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
            if (b.grav < 0 && b.y < 0.42) {
                const gy = this.findGroundBelow(b.x, b.y + 0.5, b.z, 0.2);
                if (gy > -10 && b.y < gy + b.r) { b.y = gy + b.r; b.vy = Math.abs(b.vy) * 0.45; }
            }
            b.mesh.position.set(b.x, b.y, b.z);
            if (b.type === 'ICE') b.mesh.rotation.y += dt * 14;

            // 檢查打中小怪
            for (const e of this.enemies) {
                if (b.dead || e.dead || (b.hits && b.hits.has(e))) continue;
                const d = Math.hypot(b.x - e.x, b.y - (e.y + e.h * 0.5), b.z - e.z);
                if (d < b.r + e.r + 0.25) {
                    this.hitEnemy(e, b);
                    if (b.hits) b.hits.add(e); else b.dead = true;
                }
            }
            // 檢查打中 Boss
            if (!b.dead && this.boss && !this.boss.dead && this.boss.aggro && !(b.hits && b.hits.has(this.boss))) {
                const bs = this.boss;
                const d = Math.hypot(b.x - bs.x, b.y - (bs.y + bs.h * 0.5), b.z - bs.z);
                if (d < b.r + bs.r + 0.25) {
                    this.hitEnemy(bs, b);
                    if (b.hits) b.hits.add(bs); else b.dead = true;
                }
            }

            if (b.life <= 0 || b.dead || b.z < p.z - 42) {
                this.worldGroup.remove(b.mesh);
                this.bullets.splice(i, 1);
            }
        }

        // --- 6. 敵人與 Boss 更新 ---
        this.updateEnemies(dt);
        if (this.boss && !this.boss.dead) this.updateBoss(dt);
        if (this.state !== 'playing') return;

        // 死亡結算
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.dead && !e.handled) {
                e.handled = true;
                this.onEnemyDead(e);
                this.enemies.splice(i, 1);
            }
        }
        if (this.boss && this.boss.dead && !this.boss.handled) {
            this.boss.handled = true;
            this.onEnemyDead(this.boss);
            if (this.state !== 'playing') return;
        }

        // --- 7. 敵方彈幕與震地波／落雷 ---
        this.updateEBullets(dt);
        if (this.state !== 'playing') return;

        // --- 8. Q妹動畫、相機追尾、UI 更新 ---
        this.animateQGirl(dt, mag > 0.12 && p.grounded && !p.sliding);
        this.updateCamera(dt, false);
        this.updateHUD();
        this.updateWorldOverlays(dt);
    }

    updateEnemies(dt) {
        const p = this.player;
        for (const e of this.enemies) {
            if (e.dead) continue;
            const dz = p.z - e.z; // >0 代表敵人在玩家前方
            if (!e.swarm && (dz < -14 || dz > 44)) continue; // 遠處先休眠省效能

            e.timer += dt;
            e.st += dt;
            if (e.hitFlash > 0) {
                e.hitFlash -= dt;
                e.model.setFlash(e.hitFlash > 0 && Math.floor(e.hitFlash * 30) % 2 === 0);
            }

            const dx = p.x - e.x, dZ = p.z - e.z;
            const distXZ = Math.hypot(dx, dZ) || 0.01;

            if (e.kind === 'SLIME') {
                if (e.aggro || distXZ < 12) {
                    e.x += (dx / distXZ) * e.speed * 1.15 * dt;
                    e.z += (dZ / distXZ) * e.speed * 0.75 * dt;
                } else {
                    e.x += e.dirX * e.speed * dt;
                    if (e.x < e.xMin) { e.x = e.xMin; e.dirX = 1; }
                    if (e.x > e.xMax) { e.x = e.xMax; e.dirX = -1; }
                }
                const sq = 1 + Math.sin(e.timer * 7) * 0.1;
                if (e.model.parts.body) e.model.parts.body.scale.set(1.05 * sq, 0.85 / sq, 1.05 * sq);
            } else if (e.kind === 'HOPPER') {
                e.vy += GRAVITY * 0.72 * dt;
                e.y += e.vy * dt;
                if (e.y <= 0) {
                    e.y = 0; e.vy = 0; e.vx = 0; e.vz = 0;
                    if (e.st > (e.aggro ? 0.55 : 1.15)) {
                        e.st = 0;
                        e.vy = 10.5;
                        if (e.aggro || distXZ < 14) {
                            e.vx = (dx / distXZ) * 4.2;
                            e.vz = (dZ / distXZ) * 3.5;
                        } else {
                            e.vx = e.dirX * 3.6;
                        }
                    }
                } else {
                    e.x += e.vx * dt; e.z += e.vz * dt;
                }
            } else if (e.kind === 'BAT') {
                if (e.aggro || distXZ < 18) {
                    e.x += (dx / distXZ) * e.speed * (e.aggro ? 1.55 : 0.9) * dt;
                    e.z += (dZ / distXZ) * e.speed * (e.aggro ? 1.35 : 0.85) * dt;
                } else {
                    e.x += e.dirX * e.speed * dt;
                    if (e.x < e.xMin) { e.x = e.xMin; e.dirX = 1; }
                    if (e.x > e.xMax) { e.x = e.xMax; e.dirX = -1; }
                }
                const targetY = e.aggro ? clamp(p.y + 1.2, 1.3, 4.5) : e.baseY;
                e.y += (targetY + Math.sin(e.timer * 5) * 0.6 - e.y) * Math.min(1, dt * 4);
                const fl = Math.sin(e.timer * 18) * 0.65;
                if (e.model.parts.wingL) { e.model.parts.wingL.rotation.z = -fl; e.model.parts.wingR.rotation.z = fl; }
            } else if (e.kind === 'DIVER') {
                if (e.state === 'idle') {
                    e.x += e.dirX * e.speed * dt;
                    if (e.x < e.xMin) { e.x = e.xMin; e.dirX = 1; }
                    if (e.x > e.xMax) { e.x = e.xMax; e.dirX = -1; }
                    e.y = e.baseY + Math.sin(e.timer * 4) * 0.4;
                    if (e.st > 1.5 && dz > 4 && dz < 20) { e.state = 'dive'; e.st = 0; e.vx = (dx / distXZ) * 9; e.vz = (dZ / distXZ) * 11; e.vy = -5.5; }
                } else if (e.state === 'dive') {
                    e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
                    if (e.y < 0.7 || e.st > 0.75) { e.state = 'rise'; e.st = 0; }
                } else {
                    e.y += 4.5 * dt;
                    if (e.y >= e.baseY) { e.y = e.baseY; e.state = 'idle'; e.st = 0; }
                }
                const fl = Math.sin(e.timer * 15) * 0.55;
                if (e.model.parts.wingL) { e.model.parts.wingL.rotation.z = -fl; e.model.parts.wingR.rotation.z = fl; }
            } else if (e.kind === 'SHOOTER') {
                if (e.model.parts.turret) {
                    e.model.parts.turret.rotation.y = Math.atan2(dx, dZ);
                }
                if (e.state === 'idle') {
                    if (distXZ < 25 && e.st > 1.65) { e.state = 'aim'; e.st = 0; }
                } else if (e.st > 0.45) {
                    const sp = 12.5;
                    const len3 = Math.hypot(dx, (p.y + 0.9) - (e.y + 1.0), dZ) || 1;
                    this.spawnEBullet({
                        kind: 'ball', x: e.x, y: e.y + 1.05, z: e.z,
                        vx: (dx / len3) * sp, vy: (((p.y + 0.9) - (e.y + 1.0)) / len3) * sp, vz: (dZ / len3) * sp,
                        color: e.pal[2], dmg: 3, life: 2.6
                    });
                    audio.sfx('enemyShot');
                    e.state = 'idle'; e.st = 0;
                }
            } else if (e.kind === 'CHARGER') {
                if (e.state === 'idle') {
                    e.x += e.dirX * e.speed * 0.7 * dt;
                    if (e.x < e.xMin) { e.x = e.xMin; e.dirX = 1; }
                    if (e.x > e.xMax) { e.x = e.xMax; e.dirX = -1; }
                    if (e.st > 1.0 && dz > 2 && dz < 18) {
                        e.state = 'windup'; e.st = 0;
                        if (e.model.parts.warnMark) e.model.parts.warnMark.visible = true;
                    }
                } else if (e.state === 'windup') {
                    if (e.st > 0.52) {
                        e.state = 'dash'; e.st = 0;
                        if (e.model.parts.warnMark) e.model.parts.warnMark.visible = false;
                        e.vx = (dx / distXZ) * 14.5; e.vz = (dZ / distXZ) * 14.5;
                        audio.sfx('dash');
                    }
                } else if (e.state === 'dash') {
                    e.x += e.vx * dt; e.z += e.vz * dt;
                    if (e.st > 0.72) { e.state = 'tired'; e.st = 0; }
                } else if (e.st > 0.95) {
                    e.state = 'idle'; e.st = 0;
                }
            }

            // 地面怪留在安全路段
            if (!e.fly && !e.swarm) {
                e.x = clamp(e.x, e.xMin, e.xMax);
                e.z = clamp(e.z, e.segZ[1], e.segZ[0]);
            }

            // 更新 3D 模型位置與朝向玩家
            e.model.root.position.set(e.x, e.y, e.z);
            if (e.kind !== 'SHOOTER') {
                e.model.root.rotation.y = Math.atan2(dx, dZ);
            }
            const gy = this.findGroundBelow(e.x, e.y + 0.5, e.z, 0.3);
            e.shadow.visible = gy > -50;
            e.shadow.position.set(e.x, gy + 0.04, e.z);

            // 碰撞玩家
            const dHit = Math.hypot(p.x - e.x, (p.y + 0.9) - (e.y + e.h * 0.5), p.z - e.z);
            if (dHit < e.r + 0.55) {
                this.damagePlayer(e.dmg, false);
            }
        }
    }

    updateBoss(dt) {
        const b = this.boss, p = this.player, bd = BOSS_DEFS[b.type], D = getDiff();
        if (b.hitFlash > 0) {
            b.hitFlash -= dt;
            b.model.setFlash(b.hitFlash > 0 && Math.floor(b.hitFlash * 30) % 2 === 0);
        }

        // Boss 獨特閒置動畫（火焰抖動、暗黑球公轉）
        if (b.model.parts.flames) {
            b.model.parts.flames.forEach((fl, i) => { fl.scale.y = 0.85 + Math.sin(this.t * 14 + i) * 0.25; });
        }
        if (b.model.parts.orbitGroup) {
            b.model.parts.orbitGroup.rotation.y += dt * 2.4;
        }

        const dx = p.x - b.x, dz = p.z - b.z;
        const dist = Math.hypot(dx, dz) || 0.01;
        b.model.root.rotation.y = Math.atan2(dx, dz);

        if (!b.aggro) {
            if (p.z <= b.arena.zFront + 3.5) {
                b.aggro = true;
                this.showBanner('⚠ WARNING ⚠', `${b.name} 出現！${b.tip ? '\n弱點：' + b.tip : ''}`, 2.4, '#FF4D6D');
                audio.sfx('warn');
            }
            return;
        }
        if (b.introT > 0) { b.introT -= dt; return; }

        b.st += dt;
        const ratio = b.hp / b.maxHp;
        const phase = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
        if (phase > b.phaseSeen) {
            b.phaseSeen = phase;
            this.showBanner(phase === 3 ? '💢💢 超暴怒！' : '💢 暴怒！', `${b.name} 變強了！快撿愛心補血`, 2.2, '#FF4D6D');
            audio.sfx('boom'); this.shake = 0.6; this.flash = 0.35;
            this.clearEnemyBullets();
            this.spawnPickup(clamp(p.x + (Math.random() < 0.5 ? -3.2 : 3.2), -6, 6), 1.8, clamp(p.z - 2, b.arena.zBack + 3, b.arena.zFront - 2), 8, false);
            this.burst(b.x, 2.2, b.z, 24, { color: [0xFF4D6D, 0xFFD166, 0xFFFFFF], speed: 10, life: 0.6, size: 0.28, grav: 0 });
            b.state = 'walk'; b.st = 0; b.firedSet.clear();
            return;
        }

        const nextState = () => {
            b.state = bd.seq[b.seqI++ % bd.seq.length];
            b.st = 0; b.firedSet.clear();
        };
        const speedMul = 1 + (phase - 1) * 0.22 * D.bossFast;
        const bDmg = Math.max(1, Math.round((4 + (phase >= 2 ? 1 : 0)) * D.bossDmg));

        // 垂直跳躍重力
        if (b.y > 0 || b.vy !== 0) {
            b.vy += GRAVITY * 0.85 * dt;
            b.y += b.vy * dt;
            if (b.y <= 0) { b.y = 0; b.vy = 0; }
        }

        switch (b.state) {
            case 'walk': {
                const sp = (4.2 + phase * 1.1) * speedMul;
                if (dist > 7.5) {
                    b.x += (dx / dist) * sp * dt;
                    b.z += (dz / dist) * sp * dt;
                } else {
                    b.x += Math.cos(this.t * 2.2) * sp * 0.7 * dt;
                }
                if (b.st > 1.1 / speedMul) nextState();
                break;
            }
            case 'lob': {
                if (b.st >= 0.42 && !b.firedSet.has(1)) {
                    b.firedSet.add(1);
                    const n = phase + 1;
                    const flightT = 0.95;
                    const gLob = -28;
                    for (let i = 0; i < n; i++) {
                        const tx = clamp(p.x + (i - (n - 1) / 2) * 3.0, -b.arena.halfW, b.arena.halfW);
                        const tz = clamp(p.z + (Math.random() - 0.5) * 2.0, b.arena.zBack, b.arena.zFront);
                        const sy = 2.8;
                        this.spawnEBullet({
                            kind: 'ball', x: b.x, y: sy, z: b.z,
                            vx: (tx - b.x) / flightT,
                            vy: (0.4 - sy - 0.5 * gLob * flightT * flightT) / flightT,
                            vz: (tz - b.z) / flightT,
                            grav: gLob, r: 0.62, color: b.type === 'FINAL_BOSS' ? 0x9D4EDD : 0xFF6B35,
                            dmg: bDmg, boss: true, life: 2.0, targetX: tx, targetZ: tz
                        });
                    }
                    audio.sfx('bossShot');
                }
                if (b.st > 1.25 / speedMul) nextState();
                break;
            }
            case 'stomp': {
                if (!b.firedSet.has(1)) {
                    b.firedSet.add(1);
                    b.vy = 16.5;
                    b.dashVx = (dx / dist) * 5.2;
                    b.dashVz = (dz / dist) * 5.2;
                }
                if (b.y > 0.05) {
                    b.x += b.dashVx * dt; b.z += b.dashVz * dt;
                } else if (b.st > 0.25 && !b.firedSet.has(2)) {
                    b.firedSet.add(2);
                    this.spawnEBullet({
                        kind: 'wave', x: b.x, z: b.z,
                        waveSpeed: 12.5 + phase * 2.2, waveMax: 18,
                        color: b.type === 'FINAL_BOSS' ? 0x9D4EDD : b.type === 'THUNDER_BOSS' ? 0xFFD400 : 0xFF6B35,
                        dmg: bDmg, boss: true
                    });
                    audio.sfx('boom');
                    this.shake = Math.max(this.shake, 0.55);
                    nextState();
                }
                break;
            }
            case 'dash': {
                if (b.st < 0.45) {
                    b.dashVx = (dx / dist) * (15 + phase * 2.5);
                    b.dashVz = (dz / dist) * (15 + phase * 2.5);
                } else if (b.st < 1.25) {
                    if (!b.firedSet.has(1)) { b.firedSet.add(1); audio.sfx('dash'); }
                    b.x += b.dashVx * dt; b.z += b.dashVz * dt;
                } else {
                    nextState();
                }
                break;
            }
            case 'shards': {
                const marks = phase >= 3 ? [0.22, 0.56, 0.9] : phase >= 2 ? [0.25, 0.65] : [0.25];
                marks.forEach((m, idx) => {
                    if (b.st >= m && !b.firedSet.has(idx)) {
                        b.firedSet.add(idx);
                        const cnt = phase >= 2 ? 5 : 3;
                        const baseAng = Math.atan2(dx, dz);
                        for (let i = 0; i < cnt; i++) {
                            const a = baseAng + (i - (cnt - 1) / 2) * 0.24;
                            this.spawnEBullet({
                                kind: 'shard', x: b.x, y: 1.5, z: b.z,
                                vx: Math.sin(a) * 14.5, vy: 0, vz: Math.cos(a) * 14.5,
                                r: 0.48, color: 0x90E0EF, dmg: bDmg, boss: true, life: 2.2
                            });
                        }
                        audio.sfx('bossShot');
                    }
                });
                if (b.st > 1.2 / speedMul) nextState();
                break;
            }
            case 'strike':
            case 'rain': {
                const cnt = b.state === 'rain' ? (3 + phase * 2) : (1 + phase);
                for (let i = 0; i < cnt; i++) {
                    const tMark = 0.08 + i * 0.2;
                    if (b.st >= tMark && !b.firedSet.has(i)) {
                        b.firedSet.add(i);
                        const tx = i === 0 ? p.x : clamp(p.x + (Math.random() - 0.5) * 11, -b.arena.halfW, b.arena.halfW);
                        const tz = i === 0 ? p.z : clamp(p.z + (Math.random() - 0.5) * 10, b.arena.zBack + 1, b.arena.zFront - 1);
                        this.spawnEBullet({
                            kind: 'bolt', x: tx, z: tz, r: b.state === 'rain' ? 1.55 : 1.85,
                            warn: 0.72, life: 0.24, color: bd.rainCol, dmg: bDmg, boss: true
                        });
                        if (i === 0) audio.sfx('warn');
                    }
                }
                if (b.st > (0.6 + cnt * 0.22) / speedMul) nextState();
                break;
            }
            case 'orbs': {
                const marks = phase >= 3 ? [0.25, 0.65, 1.05] : phase >= 2 ? [0.25, 0.7] : [0.25];
                marks.forEach((m, idx) => {
                    if (b.st >= m && !b.firedSet.has(idx)) {
                        b.firedSet.add(idx);
                        const n = phase >= 3 ? 10 : 7;
                        const off = idx * 0.3;
                        for (let i = 0; i < n; i++) {
                            const a = off + (i / n) * Math.PI * 2;
                            this.spawnEBullet({
                                kind: 'orb', x: b.x, y: 1.5, z: b.z,
                                vx: Math.cos(a) * 9.5, vy: 0, vz: Math.sin(a) * 9.5,
                                r: 0.52, color: 0xC77DFF, dmg: bDmg, boss: true, life: 2.6
                            });
                        }
                        audio.sfx('bossShot');
                    }
                });
                if (b.st > 1.35 / speedMul) nextState();
                break;
            }
        }

        b.x = clamp(b.x, -b.arena.halfW + 1.2, b.arena.halfW - 1.2);
        b.z = clamp(b.z, b.arena.zBack + 1.5, b.arena.zFront - 2.0);
        b.model.root.position.set(b.x, b.y, b.z);
        b.shadow.position.set(b.x, 0.05, b.z);

        // Boss 身體碰撞
        if (Math.hypot(p.x - b.x, (p.y + 0.9) - (b.y + b.h * 0.45), p.z - b.z) < b.r + 0.65) {
            this.damagePlayer(b.dmg, true);
        }
    }

    updateEBullets(dt) {
        const p = this.player;
        for (let i = this.ebullets.length - 1; i >= 0; i--) {
            const eb = this.ebullets[i];
            eb.age += dt;
            if (eb.kind === 'wave') {
                eb.waveR += eb.waveSpeed * dt;
                eb.mesh.scale.setScalar(eb.waveR);
                const d = Math.hypot(p.x - eb.x, p.z - eb.z);
                // 玩家沒跳起來（y < 0.85）且踩到擴散光環
                if (Math.abs(d - eb.waveR) < 0.72 && p.y < 0.85) {
                    this.damagePlayer(eb.dmg, eb.boss);
                }
                if (eb.waveR >= eb.waveMax) eb.dead = true;
            } else if (eb.kind === 'bolt') {
                if (eb.age < eb.warn) {
                    if (eb.warnMesh) eb.warnMesh.visible = Math.floor(eb.age * 18) % 2 === 0;
                } else {
                    if (!eb.mesh.visible) {
                        eb.mesh.visible = true;
                        if (eb.warnMesh) eb.warnMesh.visible = false;
                        audio.sfx('bolt');
                        this.shake = Math.max(this.shake, 0.25);
                    }
                    if (Math.hypot(p.x - eb.x, p.z - eb.z) < eb.r) {
                        this.damagePlayer(eb.dmg, eb.boss);
                    }
                    if (eb.age > eb.warn + eb.life) eb.dead = true;
                }
            } else {
                eb.vy += eb.grav * dt;
                eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.z += eb.vz * dt;
                eb.mesh.position.set(eb.x, eb.y, eb.z);
                if (eb.kind === 'shard') eb.mesh.rotation.y += dt * 10;
                if (eb.grav < 0 && eb.y <= 0.35) {
                    this.burst(eb.x, 0.4, eb.z, 8, { color: [0xFF6B35, 0xFFE66D], speed: 4.5, life: 0.3, size: 0.18, grav: -6 });
                    eb.dead = true;
                }
                if (!eb.dead && Math.hypot(p.x - eb.x, (p.y + 0.9) - eb.y, p.z - eb.z) < eb.r + 0.55) {
                    this.damagePlayer(eb.dmg, eb.boss);
                    eb.dead = true;
                }
                if (eb.age > eb.life) eb.dead = true;
            }

            if (eb.dead) {
                this.worldGroup.remove(eb.mesh);
                if (eb.warnMesh) this.worldGroup.remove(eb.warnMesh);
                this.ebullets.splice(i, 1);
            }
        }
    }

    // ---------- Q妹 3D 骨架生動動畫 ----------
    animateQGirl(dt, moving) {
        const p = this.player, q = this.qgirl;
        const sup = p.superT > 0;
        const flying = sup && !p.grounded;

        const S = this.equipShow;
        // 無敵閃爍（裝備特寫時不閃）
        q.root.visible = !!S || !(p.invT > 0 && !sup && Math.floor(p.invT * 18) % 2 === 0);
        q.root.position.set(p.x, p.y, p.z);
        q.root.rotation.y = p.yaw;

        // 地面投影陰影（高度越高陰影略縮，讓落點超直覺）
        const gy = this.levelData ? this.findGroundBelow(p.x, p.y + 0.2, p.z, 0.45) : 0;
        if (gy > -50) {
            this.playerShadow.visible = true;
            this.playerShadow.position.set(p.x, gy + 0.04, p.z);
            const hDiff = Math.max(0, p.y - gy);
            const sc = clamp(1 - hDiff * 0.07, 0.38, 1);
            this.playerShadow.scale.setScalar(sc);
        } else {
            this.playerShadow.visible = false;
        }

        // 表情切換（過關特寫：瞇眼大笑 → 眨眼比愛心 → 再大笑）
        if (p.closeUp) {
            const k = 1 - this.clearAnim / CLEAR_DUR;
            q.setExpression(k > 0.45 && k < 0.72 ? 'wink' : 'cheer');
        } else if (S) q.setExpression(S.t > 1.25 && S.t < 1.85 ? 'wink' : 'cheer');
        else if (p.hurtT > 0) q.setExpression('hurt');
        else if (sup) q.setExpression('super');
        else if (p.chargeT > 0.16 || p.shotT > 0) q.setExpression('battle');
        else q.setExpression('happy');

        // 集氣光球動畫
        const charging = p.chargeT > 0.16 && !sup && !S;
        q.chargeOrb.visible = charging;
        if (charging) {
            const lv2T = p.equip.has('GLOVES') ? CHARGE_LV2 * 0.72 : CHARGE_LV2;
            const prog = Math.min(1, p.chargeT / lv2T);
            const col = CHARGE_HEX[p.currentWeapon][prog >= 1 ? 1 : 0];
            q.chargeOrb.material.color.setHex(col);
            q.chargeOrb.scale.setScalar(0.55 + prog * 1.25 + Math.sin(this.t * 32) * 0.15);
        }

        // 超級模式翅膀與氣場旋轉
        if (sup) {
            const fl = Math.sin(this.t * 16) * 0.38;
            q.wingL.rotation.y = 0.25 + fl;
            q.wingR.rotation.y = -0.25 - fl;
            q.auraRing.rotation.z += dt * 4.5;
            q.auraShell.rotation.y -= dt * 3.0;
        }

        // 肢體動作（跑步、跳躍、二段跳前空翻、滑行、歡呼）
        const ph = p.walkPhase;
        let bob = 0, legA = 0, legB = 0, armL = 0, armR = -0.45, leanX = 0, spinX = 0, sy = 1, sx = 1;
        if (p.cheer) {
            bob = Math.abs(Math.sin(this.t * 8)) * 0.42;
            armL = -2.6 + Math.sin(this.t * 12) * 0.25;
            armR = -2.6 - Math.sin(this.t * 12) * 0.25;
        } else if (p.sliding) {
            bob = -0.42;
            leanX = -0.78;
            legA = -0.9; legB = 0.4;
        } else if (flying) {
            bob = Math.sin(this.t * 6) * 0.14;
            leanX = 0.35;
            legA = 0.45; legB = 0.25;
        } else if (!p.grounded) {
            legA = p.vy > 0 ? -0.65 : 0.45;
            legB = -legA * 0.7;
            armL = -1.2;
        } else if (moving) {
            bob = Math.abs(Math.sin(ph)) * 0.14;
            legA = Math.sin(ph) * 0.85;
            legB = -legA;
            armL = -Math.sin(ph) * 0.75;
            leanX = 0.12;
        } else {
            bob = Math.sin(this.t * 3.5) * 0.04;
        }

        if (p.spinT > 0) spinX = -(1 - p.spinT / 0.38) * Math.PI * 2;
        if (p.landT > 0) { const k = p.landT / 0.14; sy = 1 - 0.16 * k; sx = 1 + 0.14 * k; }
        if (p.shotT > 0) armR = -1.25 - p.shotT * 1.4;

        // 過關特寫姿勢：雙手往兩側張開揮舞（伸出頭髮外才看得到、也不擋臉）＋歪頭裝可愛＋小跳步
        let armLz = 0, armRz = 0, headTilt = 0;
        q.bottleGroup.visible = !p.closeUp && !S; // 水壺會正對鏡頭變成一大坨，特寫時先收起來
        if (p.closeUp) {
            const w = Math.sin(this.t * 9) * 0.32;
            armL = 0; armR = 0;
            armLz = -2.0 + w; armRz = 2.0 + w;
            headTilt = Math.sin(this.t * 2.6) * 0.16;
            bob = Math.abs(Math.sin(this.t * 5)) * 0.16;
            leanX = 0; spinX = 0; sy = 1; sx = 1; legA = 0; legB = 0;
        } else if (S) {
            // 拿到裝備特寫：依裝備擺不同姿勢秀給鏡頭看
            const w = Math.sin(this.t * 9) * 0.3;
            armL = 0; armR = 0; legA = 0; legB = 0;
            leanX = 0; spinX = 0; sy = 1; sx = 1;
            headTilt = Math.sin(this.t * 2.6) * 0.14;
            bob = Math.abs(Math.sin(this.t * 5)) * 0.12;
            if (S.kind === 'GLOVES') {
                // 戴手套的右手朝鏡頭出拳、左手揮揮（rotation.x 正值＝手往面對的方向伸）
                armR = 1.45 + Math.sin(this.t * 11) * 0.12;
                armLz = -1.6 + w;
            } else if (S.kind === 'BOOTS') {
                // 原地小跳步、左右踢腳秀新鞋
                bob = Math.abs(Math.sin(this.t * 7)) * 0.3;
                legA = Math.sin(this.t * 7) * 0.55; legB = -legA;
                armLz = -1.3 + w * 0.6; armRz = 1.3 + w * 0.6;
            } else if (S.kind === 'ARMOR') {
                // 挺胸、雙手往兩側張開
                armLz = -1.25 + w * 0.5; armRz = 1.25 + w * 0.5;
                leanX = -0.08;
            } else {
                // 頭盔／能量罐：雙手往兩側揮舞
                armLz = -2.0 + w; armRz = 2.0 + w;
            }
        }

        q.rig.position.y = bob;
        q.rig.rotation.x = leanX + spinX;
        q.rig.scale.set(sx, sy, sx);
        q.legL.pivot.rotation.x = legA;
        q.legR.pivot.rotation.x = legB;
        q.armL.rotation.x = armL;
        q.armR.rotation.x = armR;
        q.armL.rotation.z = armLz;
        q.armR.rotation.z = armRz;
        q.headGroup.rotation.z = headTilt;

        // 雙馬尾彈性擺動（追尾視角超靈動！）
        const sway = (moving ? Math.sin(ph) * 0.24 : Math.sin(this.t * 3.2) * 0.08) + (flying ? 0.35 : 0);
        q.twinL.rotation.x = 0.15 + Math.max(0, -p.vy * 0.04) + sway;
        q.twinR.rotation.x = 0.15 + Math.max(0, -p.vy * 0.04) - sway;
    }

    // ---------- 追尾動態攝影機 ----------
    updateCamera(dt, isClear = false) {
        const p = this.player;
        const bossFight = this.boss && this.boss.aggro && !this.boss.dead;
        const portrait = window.innerHeight > window.innerWidth * 1.05;

        // 鏡頭跟著轉到 Q妹背後：只在她跑動時跟（停下來就不轉，閃一下停住不會整個畫面轉到旁邊）；
        // 短暫閃躲（不到 0.25 秒）也先不轉，免得畫面一直晃；頭目戰一律跟著；特寫時鏡頭方向固定
        if (this.camYaw === undefined) this.camYaw = 0;
        const movingNow = Math.hypot(p.vx, p.vz) > 1.5;
        if (!isClear && !this.equipShow && (movingNow || bossFight)) {
            let dC = p.yaw - this.camYaw;
            dC = Math.atan2(Math.sin(dC), Math.cos(dC));
            const big = Math.abs(dC) > 0.4;
            this.camFollowT = big ? (this.camFollowT || 0) + dt : 0;
            const rate = big ? 3.6 * clamp((this.camFollowT - 0.25) / 0.4, 0, 1) : 3.0;
            this.camYaw += dC * Math.min(1, dt * rate);
        } else {
            this.camFollowT = 0;
        }
        // 鏡頭在 Q妹背後的方向向量：back＝(cs, cc)、往前＝(-cs, -cc)、往右＝(cc, -cs)
        const cs = Math.sin(this.camYaw), cc = Math.cos(this.camYaw);

        let tx, ty, tz, lx, ly, lz, targetFov = portrait ? 64 : 56;
        let follow = 0; // 跟拍時鏡頭在背後的距離
        if (isClear) {
            // 過關人物特寫：鏡頭繞到正前方，從半身慢慢推近到臉部
            // （直立手機畫面窄，要退後一點臉才不會被切掉）
            const k = clamp(1 - this.clearAnim / CLEAR_DUR, 0, 1);
            const e = 1 - Math.pow(1 - Math.min(1, k / 0.45), 3);
            const dFar = portrait ? 4.6 : 4.0, dNear = portrait ? 2.45 : 2.0;
            const d = dFar + (dNear - dFar) * e;
            const sway = Math.sin(this.t * 0.9) * 0.35;
            tx = p.x + cs * d + cc * sway;
            ty = p.y + 1.95 - 0.3 * e;
            tz = p.z + cc * d - cs * sway;
            lx = p.x;
            ly = p.y + (portrait ? 1.22 : 1.38) + 0.12 * e;
            lz = p.z;
            targetFov = portrait ? 60 : 50;
        } else if (this.equipShow && this.equipShow.t < this.equipShow.dur - 0.45) {
            // 拿到裝備特寫：鏡頭推到正前方，依裝備對準頭／身體／腳
            const F = EQUIP_FRAME[this.equipShow.kind] || EQUIP_FRAME.tank;
            const d = portrait ? F.dp : F.dl;
            const shift = portrait ? 0 : d * 0.42; // 橫放：人物放左邊，右半邊留給字幕
            const off = shift + Math.sin(this.t * 0.9) * 0.25;
            tx = p.x + cs * d + cc * off;
            ty = p.y + F.ly + F.up;
            tz = p.z + cc * d - cs * off;
            lx = p.x + cc * shift;
            ly = p.y + F.ly;
            lz = p.z - cs * shift;
            targetFov = portrait ? 60 : 50;
        } else if (bossFight) {
            // 頭目戰：Q妹一直面對頭目、鏡頭在她背後，所以頭目永遠在畫面裡
            const b = this.boss;
            const D = portrait ? 11.4 : 9.8;
            tx = p.x + cs * D;
            ty = p.y + (portrait ? 7.2 : 6.0);
            tz = p.z + cc * D;
            lx = (p.x + b.x) * 0.5;
            ly = 2.0;
            lz = (p.z + b.z) * 0.5;
            targetFov = portrait ? 68 : 60;
            follow = D;
        } else {
            const D = portrait ? 10.2 : 8.4;
            tx = p.x + cs * D;
            ty = p.y + (portrait ? 5.6 : 4.7);
            tz = p.z + cc * D;
            lx = p.x - cs * 9.0;
            ly = p.y + 1.8;
            lz = p.z - cc * 9.0;
            if (p.sliding || p.superT > 0) targetFov += 7;
            follow = D;
        }
        if (follow) {
            // 轉向側邊時鏡頭別跑進路邊的樹／大樓裡：限制在路旁 3 單位內，被擋住的距離改成拉高
            const L = this.levelData;
            const inArena = L && L.arena && p.z < L.arena.zFront + 2.0;
            const lim = (inArena ? ARENA_W / 2 : ROAD_W / 2) + 3.0;
            if (Math.abs(tx) > lim) {
                const over = Math.abs(tx) - lim;
                tx = Math.sign(tx) * lim;
                ty += over * 0.2;
                // 鏡頭被擋得比較近時，看的點也拉近，人物才不會掉出畫面下方
                const r0 = clamp(Math.hypot(tx - p.x, tz - p.z) / follow, 0.3, 1);
                const ratio = r0 * r0;
                lx = p.x + (lx - p.x) * ratio;
                lz = p.z + (lz - p.z) * ratio;
                ly = p.y + 1.0 + (ly - p.y - 1.0) * ratio;
            }
        }

        const k = Math.min(1, dt * 7.5);
        this.camPos.x += (tx - this.camPos.x) * k;
        this.camPos.y += (ty - this.camPos.y) * k;
        this.camPos.z += (tz - this.camPos.z) * k;
        this.camLook.x += (lx - this.camLook.x) * k;
        this.camLook.y += (ly - this.camLook.y) * k;
        this.camLook.z += (lz - this.camLook.z) * k;

        this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 6);
        if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
            this.camera.fov = this.camFov;
            this.camera.updateProjectionMatrix();
        }

        const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
        const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
        this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
        this.camera.lookAt(this.camLook);

        // 左右閃避微微傾角
        const targetRoll = clamp(-(p.vx * cc - p.vz * cs) * 0.0028, -0.045, 0.045); // 依鏡頭左右方向的速度傾斜
        this.camRoll += (targetRoll - this.camRoll) * Math.min(1, dt * 8);
        this.camera.rotation.z += this.camRoll;

        // 動漫速度線開關
        const speedOn = p.sliding || p.superT > 0 || p.chargeT >= (p.equip.has('GLOVES') ? CHARGE_LV2 * 0.72 : CHARGE_LV2);
        this.speedLinesEl.classList.toggle('on', speedOn);

        // 螢幕白閃
        const flashEl = document.getElementById('flash-overlay');
        if (flashEl) flashEl.style.opacity = this.flash > 0.01 ? this.flash.toFixed(2) : '0';
    }

    // ---------- 2D 動漫 HUD 與 3D 投影氣泡／準星 ----------
    updateWorldOverlays(dt) {
        const p = this.player;

        // 軟鎖定準星
        if (this.lockTarget && !this.lockTarget.dead) {
            const t = this.lockTarget;
            const pt = this.projectToScreen(t.x, t.y + t.h * 0.55, t.z);
            if (pt) {
                this.reticleEl.classList.remove('hidden');
                this.reticleEl.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
            } else {
                this.reticleEl.classList.add('hidden');
            }
        } else {
            this.reticleEl.classList.add('hidden');
        }

        // Q妹誇爸爸對話氣泡
        if (p.speechT > 0 && p.speechText) {
            const pt = this.projectToScreen(p.x, p.y + 2.45, p.z);
            if (pt) {
                this.speechEl.textContent = p.speechText;
                this.speechEl.classList.remove('hidden');
                this.speechEl.style.transform = `translate(${clamp(pt.x, 90, window.innerWidth - 90)}px, ${clamp(pt.y, 70, window.innerHeight - 140)}px)`;
            }
        } else {
            this.speechEl.classList.add('hidden');
        }

        // 3D 飄字更新
        for (let i = this.popups.length - 1; i >= 0; i--) {
            const pop = this.popups[i];
            pop.life -= dt;
            pop.y += dt * 1.7;
            if (pop.life <= 0) {
                pop.el.remove();
                this.popups.splice(i, 1);
                continue;
            }
            const pt = this.projectToScreen(pop.x, pop.y, pop.z);
            if (pt) {
                pop.el.style.display = 'block';
                pop.el.style.opacity = clamp(pop.life / 0.35, 0, 1).toFixed(2);
                pop.el.style.transform = `translate(${pt.x}px, ${pt.y}px) translate(-50%, -50%)`;
            } else {
                pop.el.style.display = 'none';
            }
        }
    }

    updateHUD() {
        const p = this.player, L = this.levelData;
        if (!L) return;
        const wp = WEAPON_TYPES[p.currentWeapon];
        const sup = p.superT > 0;

        document.getElementById('hud-stage').textContent = `STAGE ${this.stage}/${this.maxStage}  ${L.name}`;
        document.getElementById('hud-hp-fill').style.width = (clamp(p.hp / p.maxHp, 0, 1) * 100) + '%';
        document.getElementById('hud-hp-fill').style.background = p.hp <= 6 ? '#FF4757' : sup ? '#FFD400' : wp.dress;
        document.getElementById('hud-hp-txt').textContent = `${p.hp}/${p.maxHp}`;

        // 進度條
        const goalD = L.isBossStage ? L.runEnd : L.len - 3.2;
        const prog = clamp((-p.z) / goalD, 0, 1);
        document.getElementById('hud-prog-fill').style.width = (prog * 100) + '%';
        document.getElementById('hud-prog-icon').textContent = L.isBossStage ? '👹' : '🏁';

        // 武器列 & 裝備列
        document.getElementById('hud-weapon').textContent = `${wp.icon} ${wp.short}`;
        const eqStr = ['BOOTS', 'ARMOR', 'GLOVES', 'HELMET'].map(k => `<span style="opacity:${p.equip.has(k) ? 1 : 0.25}">${EQUIP[k].icon}</span>`).join('')
            + (p.tanks > 0 ? ` <span class="tank-badge">🔋×${p.tanks}</span>` : '');
        const eqEl = document.getElementById('hud-equip');
        if (eqEl.dataset.html !== eqStr) { eqEl.dataset.html = eqStr; eqEl.innerHTML = eqStr; }

        // 集氣條
        const chgWrap = document.getElementById('hud-charge');
        if (p.chargeT > 0.16 && !sup) {
            const lv2T = p.equip.has('GLOVES') ? CHARGE_LV2 * 0.72 : CHARGE_LV2;
            const frac = clamp(p.chargeT / lv2T, 0, 1);
            chgWrap.classList.remove('hidden');
            document.getElementById('hud-charge-fill').style.width = (frac * 100) + '%';
            document.getElementById('hud-charge-txt').textContent = frac >= 1 ? '⚡ 大招就緒！放開！' : '集氣中…';
        } else {
            chgWrap.classList.add('hidden');
        }

        // Boss 血條
        const bossWrap = document.getElementById('hud-boss');
        if (this.boss && this.boss.aggro && !this.boss.dead) {
            bossWrap.classList.remove('hidden');
            document.getElementById('hud-boss-name').textContent = `${this.boss.name} ${this.boss.tip}`;
            document.getElementById('hud-boss-fill').style.width = (clamp(this.boss.hp / this.boss.maxHp, 0, 1) * 100) + '%';
        } else {
            bossWrap.classList.add('hidden');
        }

        // 超級模式條 & 麥克風按鈕標籤
        const supWrap = document.getElementById('hud-super');
        const micBtn = document.getElementById('btn-mic');
        if (sup) {
            supWrap.classList.remove('hidden');
            document.getElementById('hud-super-fill').style.width = (clamp(p.superT / p.superTotal, 0, 1) * 100) + '%';
            document.getElementById('hud-super-txt').textContent = `⚡ 超級Q妹  擊倒 ${this.superKills}`;
            micBtn.textContent = `⚡ ${Math.ceil(p.superT)}s`;
            micBtn.classList.add('super'); micBtn.classList.remove('cool');
        } else {
            supWrap.classList.add('hidden');
            micBtn.classList.remove('super');
            if (this.superCool > 0) {
                micBtn.textContent = `⏳ ${Math.ceil(this.superCool)}s`;
                micBtn.classList.add('cool');
            } else {
                micBtn.textContent = '🎤 爸爸好帥';
                micBtn.classList.remove('cool');
            }
        }
    }

    // ---------- 聲音測試 & 難度／按鈕綁定 ----------
    toggleMute() {
        audio.setMuted(!audio.muted);
        this.updateMuteBtn();
        if (audio.muted) { try { speechSynthesis.cancel(); } catch (e) {} audio.stopVoice(); }
    }
    updateMuteBtn() {
        const b = document.getElementById('btn-mute');
        if (b) b.textContent = audio.muted ? '🔇' : '🔊';
    }
    toggleAuto() {
        this.player.autoFire = !this.player.autoFire;
        Store.set('auto', this.player.autoFire);
        this.updateAutoBtn();
        this.toast(this.player.autoFire ? '🎯 自動射擊：開\n按住攻擊一樣能集氣放大招！' : '🎯 自動射擊：關', 1800);
    }
    updateAutoBtn() {
        const b = document.getElementById('btn-auto');
        if (!b) return;
        b.textContent = this.player.autoFire ? '🎯 自動' : '🎯 手動';
        b.classList.toggle('on', this.player.autoFire);
    }
    setDifficulty(k) {
        if (!DIFFS[k]) return;
        const oldHp = getDiff().bossHp;
        setDiff(k);
        const r = getDiff().bossHp / oldHp;
        if (this.boss && !this.boss.dead) {
            this.boss.maxHp = Math.max(1, Math.round(this.boss.maxHp * r));
            this.boss.hp = clamp(Math.round(this.boss.hp * r), 1, this.boss.maxHp);
        }
        this.applyEquipStats();
        this.updateDiffBtns();
        audio.sfx('select');
    }
    // 切換人物造型（標題與暫停畫面都能換，馬上生效、會記住）
    setCharacter(k) {
        const s = k === 'classic' ? 'classic' : 'photo';
        this.qgirl.setStyle(s);
        Store.set('char', s);
        this.updateCharBtns();
        audio.sfx('select');
    }
    updateCharBtns() {
        const cur = this.qgirl.style;
        for (const k of ['photo', 'classic']) for (const s of ['t', 'p']) {
            const b = document.getElementById(`btn-char-${k}-${s}`);
            if (b) b.classList.toggle('on', k === cur);
        }
    }
    updateDiffBtns() {
        const cur = getDiffKey(), d = getDiff();
        for (const k of ['EASY', 'NORMAL', 'HARD']) for (const s of ['t', 'p']) {
            const b = document.getElementById(`btn-diff-${k.toLowerCase()}-${s}`);
            if (b) b.classList.toggle('on', k === cur);
        }
        for (const s of ['t', 'p']) {
            const el = document.getElementById(`diff-tip-${s}`);
            if (el) el.textContent = `${d.icon} ${d.name}：${d.tip}`;
        }
    }
    openInRealBrowser() {
        const raw = location.href.split('#')[0], tx = document.getElementById('inapp-hint-text');
        if (/Android/i.test(navigator.userAgent)) {
            const intent = 'intent://' + raw.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end';
            try { location.href = intent; } catch (e) { if (tx) tx.textContent = '請按右上角「⋯」→「用其他瀏覽器開啟」'; }
            return;
        }
        try { navigator.clipboard && navigator.clipboard.writeText(raw); } catch (e) {}
        if (tx) tx.textContent = '網址已複製！請點下方分享鍵 → 「在 Safari 中打開」';
    }
    soundTest() {
        const el = document.getElementById('sound-report');
        if (!el) return;
        el.classList.remove('hidden');
        const i = audio.testTone();
        const msg = i.muted ? '🔇 遊戲靜音中，請按右上角 🔊'
            : i.played ? '✅ 已播放測試音「嗶嗶嗶」與預錄童音「爸爸好帥！」'
            : '⚠️ 無法播放聲音，建議改用 Chrome／Safari 開啟';
        el.textContent = msg;
        audio.playVoice(VOICE['爸爸好帥！'], { fallback: () => ttsSpeak('爸爸好帥！') });
    }

    bindUI() {
        const tap = (id, fn) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                audio.unlock();
                el.classList.add('active');
                fn();
            });
            const up = () => el.classList.remove('active');
            el.addEventListener('pointerup', up);
            el.addEventListener('pointercancel', up);
            el.addEventListener('pointerleave', up);
        };

        const hold = (id, key) => {
            const el = document.getElementById(id);
            if (!el) return;
            const ids = new Set();
            const sync = () => { const on = ids.size > 0; this.btn[key] = on; el.classList.toggle('active', on); };
            el.addEventListener('pointerdown', (e) => {
                e.preventDefault(); audio.unlock();
                try { el.setPointerCapture(e.pointerId); } catch (err) {}
                ids.add(e.pointerId); sync();
            });
            const up = (e) => { ids.delete(e.pointerId); sync(); };
            el.addEventListener('pointerup', up);
            el.addEventListener('pointercancel', up);
            el.addEventListener('lostpointercapture', up);
        };

        // 虛擬 360° 浮動搖桿（手機左手超好操控！）
        const joyZone = document.getElementById('joy-zone');
        const joyKnob = document.getElementById('joy-knob');
        if (joyZone && joyKnob) {
            const updateJoy = (cx, cy) => {
                const dx = cx - this.joy.cx, dy = cy - this.joy.cy;
                const dist = Math.hypot(dx, dy);
                const r = this.joy.r;
                const cl = Math.min(dist, r);
                const ang = Math.atan2(dy, dx);
                const kx = Math.cos(ang) * cl, ky = Math.sin(ang) * cl;
                joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
                this.joy.dx = dist > 6 ? kx / r : 0;
                this.joy.dy = dist > 6 ? ky / r : 0;
            };
            joyZone.addEventListener('pointerdown', (e) => {
                e.preventDefault(); audio.unlock();
                try { joyZone.setPointerCapture(e.pointerId); } catch (err) {}
                const rect = joyZone.getBoundingClientRect();
                this.joy.active = true; this.joy.id = e.pointerId;
                this.joy.cx = rect.left + rect.width / 2;
                this.joy.cy = rect.top + rect.height / 2;
                this.joy.r = rect.width * 0.36;
                updateJoy(e.clientX, e.clientY);
            });
            joyZone.addEventListener('pointermove', (e) => {
                if (!this.joy.active || e.pointerId !== this.joy.id) return;
                updateJoy(e.clientX, e.clientY);
            });
            const endJoy = (e) => {
                if (e.pointerId !== this.joy.id) return;
                this.joy.active = false; this.joy.id = null; this.joy.dx = 0; this.joy.dy = 0;
                joyKnob.style.transform = 'translate(0px, 0px)';
            };
            joyZone.addEventListener('pointerup', endJoy);
            joyZone.addEventListener('pointercancel', endJoy);
            joyZone.addEventListener('lostpointercapture', endJoy);
        }

        hold('btn-jump', 'jump');
        hold('btn-shoot', 'shoot');
        hold('btn-slide', 'slide');

        document.getElementById('screen-splash').addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.leaveSplash();
        });

        tap('btn-start', () => this.newGame());
        tap('btn-continue', () => this.continueGame());
        tap('btn-resume', () => this.resumeGame());
        tap('btn-restart', () => this.beginStage(this.stage));
        tap('btn-home', () => this.goHome());
        tap('btn-again', () => this.newGame());
        tap('btn-home2', () => this.goHome());
        tap('btn-weapon', () => { if (this.state === 'playing') this.cycleWeapon(); });
        tap('btn-next', () => this.nextStage());
        tap('btn-reset', () => { if (this.state === 'playing') this.beginStage(this.stage); });
        tap('btn-pause', () => this.pause());
        tap('btn-mute', () => this.toggleMute());
        tap('btn-mic', () => this.onMicTap());
        tap('btn-auto', () => this.toggleAuto());
        tap('btn-open-browser', () => this.openInRealBrowser());
        tap('btn-soundtest', () => this.soundTest());
        tap('btn-2d-title', () => { location.href = '../'; });
        tap('btn-2d-pause', () => { location.href = '../'; });

        for (const k of ['EASY', 'NORMAL', 'HARD']) {
            for (const s of ['t', 'p']) {
                tap(`btn-diff-${k.toLowerCase()}-${s}`, () => this.setDifficulty(k));
            }
        }
        for (const k of ['photo', 'classic']) {
            for (const s of ['t', 'p']) tap(`btn-char-${k}-${s}`, () => this.setCharacter(k));
        }

        // 鍵盤
        const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
        window.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (GAME_KEYS.has(e.code)) e.preventDefault();
            audio.unlock();
            if (e.repeat) return;
            if (this.state === 'splash') { this.leaveSplash(); return; }
            if (this.state === 'title' && (e.code === 'Enter' || e.code === 'Space')) { this.newGame(); return; }
            if (e.code === 'KeyP' || e.code === 'Escape') { if (this.state === 'paused') this.resumeGame(); else this.pause(); return; }
            if (e.code === 'KeyM') { this.toggleMute(); return; }
            if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) { this.setDifficulty(['EASY', 'NORMAL', 'HARD'][+e.code.slice(5) - 1]); return; }
            if (this.state !== 'playing') return;
            if (e.code === 'KeyR') this.beginStage(this.stage);
            else if (e.code === 'KeyN') this.nextStage();
            else if (e.code === 'KeyV') this.onMicTap();
            else if (e.code === 'KeyB') this.activateSuper();
            else if (e.code === 'KeyT') this.toggleAuto();
        });
        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
            if (GAME_KEYS.has(e.code)) e.preventDefault();
        });
        window.addEventListener('blur', () => { this.keys = {}; });
        window.addEventListener('resize', () => this.onResize());
        document.addEventListener('contextmenu', (e) => e.preventDefault());
        document.addEventListener('pointerdown', () => audio.unlock(), true);
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                if (this.state === 'playing') this.pause();
                audio.suspend(); voice.stop();
            } else if (this.state !== 'paused') {
                audio.resume();
            }
        });
    }

    loop(ts) {
        requestAnimationFrame(this.loop);
        const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
        this.lastTs = ts;
        if (dt > 0) this.step(dt);
        this.renderer.render(this.scene, this.camera);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.game3d = new Game3D();
});
