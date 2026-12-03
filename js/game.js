const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const wrap = document.getElementById('canvas-wrap');

// ── Layout ────────────────────────────────────────────────────────────────────
const FIXED_COLS = 24;
const FIXED_ROWS = 14;
let COLS = FIXED_COLS, ROWS = FIXED_ROWS;
let CELL = 48, offX = 0, offY = 0;

function resize() {
  canvas.width = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
  COLS = FIXED_COLS;
  ROWS = FIXED_ROWS;
  // Scale cell size so the fixed grid fills the canvas
  const cellW = Math.floor(canvas.width / COLS);
  const cellH = Math.floor(canvas.height / ROWS);
  CELL = Math.max(20, Math.min(cellW, cellH));
  offX = Math.floor((canvas.width  - COLS * CELL) / 2);
  offY = Math.floor((canvas.height - ROWS * CELL) / 2);
  buildPath();
}
window.addEventListener('resize', resize);

// ── Path ──────────────────────────────────────────────────────────────────────
let pathCells = [], pathSet = new Set();
function buildPath() {
  pathCells = [];
  pathSet = new Set();
  if (!COLS || !ROWS) return;
  const mid = Math.floor(ROWS / 2);
  const q1 = Math.floor(ROWS / 4);
  const q3 = Math.floor(3 * ROWS / 4);
  const c1 = Math.floor(COLS * 0.25);
  const c2 = Math.floor(COLS * 0.5);
  const c3 = Math.floor(COLS * 0.75);

  function addH(row, c0, c1) {
    const step = c1 > c0 ? 1 : -1;
    for (let c = c0; c !== c1 + step; c += step) push(c, row);
  }
  function addV(col, r0, r1) {
    const step = r1 > r0 ? 1 : -1;
    for (let r = r0; r !== r1 + step; r += step) push(col, r);
  }
  function push(c, r) {
    const key = `${c},${r}`;
    if (!pathSet.has(key)) { pathSet.add(key); pathCells.push({ c, r }); }
  }

  // Hand-drawn path (second revision):
  // Green (start) ~col 12%, row 10%  |  Red (end) ~col 68%, row 10%
  //  1. Down  green col → row 53%
  //  2. Right col 12% → col 42%   (mid horizontal)
  //  3. Up    col 42% → row 33%   (small rise)
  //  4. Right col 42% → col 62%   (inner shelf)
  //  5. Down  col 62% → row 65%   (drop to lower shelf)
  //  6. Left  row 65% → col 13%   (lower shelf goes left, not all the way)
  //  7. Down  col 13% → row 82%   (far-left drops further)
  //  8. Right col 13% → col 82%   (bottom floor)
  //  9. Up    col 82% → row 10%   (up far-right)
  // 10. Left  row 10% → col 68%   (left to red)
  const sC       = Math.floor(COLS * 0.12);  // green start col
  const eC       = Math.floor(COLS * 0.68);  // red end col
  const tR       = Math.floor(ROWS * 0.10);  // top row (green & red)
  const midRow   = Math.floor(ROWS * 0.53);  // bottom of first descent
  const midC     = Math.floor(COLS * 0.42);  // col of small rise
  const riseTop  = Math.floor(ROWS * 0.33);  // top of small rise
  const innerC   = Math.floor(COLS * 0.62);  // right end of inner shelf
  const shelfRow = Math.floor(ROWS * 0.65);  // lower shelf row
  const botRow   = Math.floor(ROWS * 0.82);  // bottom floor row
  const farR     = Math.floor(COLS * 0.82);  // far-right col

  addV(sC,        tR,         midRow);     //  1. down from green
  addH(midRow,    sC,         midC);       //  2. right to mid col
  addV(midC,      midRow,     riseTop);    //  3. up small rise
  addH(riseTop,   midC,       innerC);     //  4. right along inner shelf
  addV(innerC,    riseTop,    shelfRow);   //  5. down to lower shelf
  addH(shelfRow,  innerC,     sC + 1);     //  6. left along lower shelf (stop 1 past sC to avoid revisiting sC col)
  addV(sC + 1,    shelfRow,   botRow);     //  7. down to bottom floor
  addH(botRow,    sC + 1,     farR);       //  8. right along bottom floor
  addV(farR,      botRow,     tR);         //  9. up far-right to top
  addH(tR,        farR,       eC);         // 10. left to red end
}

function cellPx(c, r) {
  return { x: offX + c * CELL + CELL / 2, y: offY + r * CELL + CELL / 2 };
}

// ── Tower Definitions ─────────────────────────────────────────────────────────
const TOWER_DEFS = {
  arrow: {
    name: 'Arrow Tower', cost: 60, damage: 15, range: 3.2, rate: 1.2,
    color: '#8aaa55', icon: '🏹', bullet: { color: '#c8e888', size: 3 },
    desc: 'Fast, single target', element: null, sells: 30,
    upgrades: [
      { level: 2, cost: 80,  damage: 28,  range: 3.5, rate: 1.7, desc: 'Sharpened arrows, faster draw', sells: 70  },
      { level: 3, cost: 130, damage: 48,  range: 3.8, rate: 2.0, desc: 'Master archer, rapid fire',    sells: 135 }
    ]
  },

  fire: {
    name: 'Fire Tower', cost: 130, damage: 35, range: 3.0, rate: 0.9,
    burnDps: 8, burnDur: 2, color: '#e05020', icon: '🔥', bullet: { color: '#ff8040', size: 4 },
    desc: 'Burns enemies over time', element: 'fire', sells: 65,
    upgrades: [
      { level: 2, cost: 150, damage: 60,  range: 3.3, rate: 1.2, burnDps: 14, burnDur: 2.5, desc: 'Hotter flames, longer burn',      sells: 140 },
      { level: 3, cost: 220, damage: 100, range: 3.6, rate: 1.6, burnDps: 22, burnDur: 3.2, desc: 'Inferno — scorches everything',   sells: 270 }
    ]
  },
  water: {
    name: 'Water Tower', cost: 120, damage: 18, range: 3.5, rate: 1.0,
    slow: 0.80, slowDur: 2.2, color: '#3080c8', icon: '💧', bullet: { color: '#80c8ff', size: 4 },
    desc: 'Slows enemies', element: 'water', sells: 60,
    upgrades: [
      { level: 2, cost: 140, damage: 32,  range: 3.8, rate: 1.3, slow: 0.65, slowDur: 3.0, desc: 'Icy blast, stronger freeze',      sells: 130 },
      { level: 3, cost: 210, damage: 55,  range: 4.1, rate: 1.7, slow: 0.50, slowDur: 4.0, desc: 'Blizzard — near-frozen enemies',  sells: 250 }
    ]
  },
  light: {
    name: 'Light Tower', cost: 150, damage: 55, range: 4.0, rate: 0.6,
    color: '#f0d858', icon: '✨', bullet: { color: '#fff8a0', size: 5 },
    desc: 'Long range, high damage', element: 'light', sells: 75,
    upgrades: [
      { level: 2, cost: 175, damage: 90,  range: 4.5, rate: 0.85, desc: 'Focused beam, extended reach',  sells: 165 },
      { level: 3, cost: 260, damage: 145, range: 5.2, rate: 1.15, desc: 'Solar ray — massive range nuke', sells: 315 }
    ]
  },
  earth: {
    name: 'Earth Tower', cost: 110, damage: 28, range: 2.5, rate: 0.7,
    armor: 0.2, color: '#886040', icon: '🪨', bullet: { color: '#c0a060', size: 4 },
    desc: 'Reduces enemy armor', element: 'earth', sells: 55,
    upgrades: [
      { level: 2, cost: 130, damage: 50,  range: 2.8, rate: 1.0, armor: 0.3, desc: 'Boulder strike, deeper shred',    sells: 120 },
      { level: 3, cost: 190, damage: 85,  range: 3.1, rate: 1.35, armor: 0.45, desc: 'Seismic — strips all armor',    sells: 230 }
    ]
  },
  dark: {
    name: 'Dark Tower', cost: 300, damage: 45, range: 3.3, rate: 0.75,
    multi: 3, bossDamageBonus: 0.5, color: '#6030a8', icon: '🌑', bullet: { color: '#c080ff', size: 5 },
    desc: 'Hits 3 targets, +50% damage vs bosses', element: 'dark', sells: 80,
    upgrades: [
      { level: 2, cost: 180, damage: 78,  range: 3.6, rate: 1.0, multi: 3, bossDamageBonus: 0.5, desc: 'Deeper shadows, sharper strikes',  sells: 175 },
      { level: 3, cost: 270, damage: 130, range: 3.9, rate: 1.3, multi: 3, bossDamageBonus: 0.5, desc: 'Void reaper — devastates the living', sells: 335 }
    ]
  },
  nature: {
    name: 'Nature Tower', cost: 140, damage: 25, range: 3.8, rate: 0.9,
    multi: 3, color: '#30a840', icon: '🌿', bullet: { color: '#80ff80', size: 3 },
    desc: 'Hits 3 targets at once', element: 'nature', sells: 70,
    upgrades: [
      { level: 2, cost: 160, damage: 45,  range: 4.1, rate: 1.2, multi: 4, desc: 'Wild growth, hits 4 targets',      sells: 155 },
      { level: 3, cost: 240, damage: 75,  range: 4.5, rate: 1.6, multi: 5, desc: 'Ancient forest — 5-target barrage', sells: 295 }
    ]
  }
};

const ELEMENT_DEFS = [
  { id: 'fire',   name: 'Fire',   icon: '🔥', desc: 'Burning fury. Towers that ignite.', color: '#e05020' },
  { id: 'water',  name: 'Water',  icon: '💧', desc: 'Icy control. Towers that slow foes.', color: '#3080c8' },
  { id: 'light',  name: 'Light',  icon: '✨', desc: 'Radiant power. Extreme range.', color: '#f0d858' },
  { id: 'earth',  name: 'Earth',  icon: '🪨', desc: 'Crushing stone. Armor shredder.', color: '#886040' },
  { id: 'dark',   name: 'Dark',   icon: '🌑', desc: 'Shadow energy. Strikes multiple foes, devastates bosses.', color: '#6030a8' },
  { id: 'nature', name: 'Nature', icon: '🌿', desc: 'Wild growth. Multi-target strikes.', color: '#30a840' }
];

// ── Game State ────────────────────────────────────────────────────────────────
let gold = 300, lives = 20, wave = 0, score = 0;
let gameSpeed = 1;
let waveActive = false, waveEnemies = [], enemiesLeft = 0, spawnTimer = 0, spawnIndex = 0;
let enemies = [], towers = [], bullets = [], particles = [];
let corpses = [], shake = 0;   // death animations + screen shake
let nextPlan = null;          // pre-rolled next wave (for the preview panel)
let streams = [];   // visual-only attack effects (flame jets, water gushes, beams...)
const STREAM_TYPES = new Set(['fire', 'water', 'light', 'dark', 'nature']);
let selectedType = 'arrow', selectedTower = null;
let unlockedElements = new Set(['arrow']);
let elementModalPending = false;
let gameOver = false, victory = false;
let lastTime = 0, fps = 0, fpsCount = 0, fpsTimer = 0;
let currentWaveElements = []; // empty = Normal, otherwise array of 2 element defs
let autoStartTimer = 0; // countdown in seconds before next wave auto-starts
const TOTAL_WAVES = 20;

const WAVE_ELEMENT_DEFS = [
  { id: 'fire',   label: 'Fire',   icon: '🔥', color: '#e05020' },
  { id: 'water',  label: 'Water',  icon: '💧', color: '#3080c8' },
  { id: 'light',  label: 'Light',  icon: '✨', color: '#f0d858' },
  { id: 'earth',  label: 'Earth',  icon: '🪨', color: '#886040' },
  { id: 'dark',   label: 'Dark',   icon: '🌑', color: '#6030a8' },
  { id: 'nature', label: 'Nature', icon: '🌿', color: '#30a840' },
];

function isUnlocked(id) {
  const def = TOWER_DEFS[id];
  if (!def.element) return true;
  return unlockedElements.has(def.element);
}

// ── Enemy Definitions ─────────────────────────────────────────────────────────
function enemyTemplate(wave) {
  // After wave 7, HP scales much more aggressively
  const scale = wave > 7
    ? (1 + 7 * 0.12) * Math.pow(1.22, wave - 7)
    : 1 + wave * 0.12;
  const hpMult = wave >= 5 ? 1.2 : 1.0; // 20% more HP from wave 5 onwards
  const types = [
    { name: 'Zombie',      hp: Math.floor(55  * scale * hpMult), spd: 0.85, reward: 6,  color: '#a04030', size: 10, armor: 0,    shape: 'zombie'   },
    { name: 'Dark Elf',    hp: Math.floor(35  * scale * hpMult), spd: 1.5,  reward: 4,  color: '#40a060', size: 8,  armor: 0,    shape: 'delf'      },
    { name: 'Ogre',        hp: Math.floor(130 * scale * hpMult), spd: 0.5,  reward: 13, color: '#8050c0', size: 14, armor: 0.15, shape: 'ogre'     },
    { name: 'Death Knight',hp: Math.floor(100 * scale * hpMult), spd: 1.0,  reward: 16, color: '#c05050', size: 12, armor: 0.1,  shape: 'dknight'   },
    { name: 'Wraith',      hp: Math.floor(80  * scale * hpMult), spd: 1.2,  reward: 10, color: '#405080', size: 11, armor: 0,    shape: 'wraith'   },
    { name: 'Skeleton',    hp: Math.floor(70  * scale * hpMult), spd: 1.0,  reward: 12, color: '#c8c090', size: 11, armor: 0.2,  shape: 'skeleton' },
    { name: 'Orc Warrior', hp: Math.floor(150 * scale * hpMult), spd: 0.7,  reward: 18, color: '#557a30', size: 15, armor: 0.1,  shape: 'orc'      },
    { name: 'Witch',       hp: Math.floor(60  * scale * hpMult), spd: 1.1,  reward: 14, color: '#9040b0', size: 10, armor: 0,    shape: 'witch'    },
    { name: 'Troll',       hp: Math.floor(200 * scale * hpMult), spd: 0.45, reward: 22, color: '#4a7040', size: 16, armor: 0.18, shape: 'troll'    },
  ];
  if (wave <= 2) return types.slice(0, 2);
  if (wave <= 4) return [types[0], types[1], types[5]];
  if (wave <= 6) return [types[0], types[1], types[2], types[5]];
  if (wave <= 8) return types.slice(0, 5).concat([types[6]]);
  if (wave <= 11) return types.slice(0, 6).concat([types[6], types[7]]);
  return types;
}

function buildWaveQueue(waveNum) {
  const templates = enemyTemplate(waveNum);
  const count = 10 + waveNum * 2;
  const q = [];
  for (let i = 0; i < count; i++) {
    const t = templates[Math.floor(Math.random() * templates.length)];
    q.push({ ...t });
  }
  // Tanky giants from wave 6 onwards — 5 per wave, spread throughout the queue
  if (waveNum >= 6) {
    const tankScale = 1 + waveNum * 0.15;
    for (let i = 0; i < 5; i++) {
      const insertAt = Math.floor((i + 1) * q.length / 6); // spread evenly
      q.splice(insertAt, 0, {
        name: 'GIANT',
        hp: Math.floor(320 * tankScale),
        spd: waveNum >= 12 ? 0.418 : 0.38,
        reward: 8,
        color: waveNum >= 12 ? '#4a7040' : '#b06000',
        size: 18,
        armor: 0.22,
        isTanky: true,
        shape: waveNum >= 12 ? 'troll' : 'giant'
      });
    }
  }
  // Boss every 5 waves — has ALL element traits, each is a unique creature
  if (waveNum % 5 === 0) {
    const bossScale = 1 + waveNum * 0.18;
    const bossDefs = {
      5:  { name: 'DRAGON',     color: '#c03020', shape: 'boss_dragon', size: 22 },
      10: { name: 'LICH KING',  color: '#5020a0', shape: 'boss_lich',   size: 26 },
      15: { name: 'TITAN',      color: '#207060', shape: 'boss_titan',  size: 30 },
      20: { name: 'CHAOS LORD', color: '#901060', shape: 'boss_chaos',  size: 34 },
    };
    const bd = bossDefs[waveNum] || bossDefs[5];
    const bossHpMult = waveNum >= 10 ? 1.5 : 1.0;
    q.push({
      name: bd.name, hp: Math.floor(400 * bossScale * bossHpMult), spd: 0.65,
      reward: 58, color: bd.color, size: bd.size, armor: 0.25, isBoss: true, shape: bd.shape,
      allElements: true
    });
  }
  // 3 Grim Reapers per wave from wave 7 onwards
  if (waveNum >= 7) {
    const reaperScale = 1 + (waveNum - 7) * 0.18;
    for (let i = 0; i < 3; i++) {
      const insertAt = Math.floor((i + 1) * q.length / 4);
      q.splice(insertAt, 0, {
        name: 'REAPER',
        hp: Math.floor(180 * reaperScale),
        spd: 0.9,
        reward: 22,
        color: '#1a1a2e',
        size: 13,
        armor: 0.1,
        isReaper: true,
        shape: 'reaper'
      });
    }
  }
  return q;
}

function spawnEnemy(template) {
  const start = pathCells[0];
  const px = cellPx(start.c, start.r);
  enemies.push({
    x: px.x, y: px.y,
    pathIdx: 0,
    maxHp: template.hp,
    hp: template.hp,
    spd: template.spd * CELL * 0.028,
    reward: template.reward,
    color: template.color,
    size: template.size,
    armor: template.armor || 0,
    name: template.name,
    isBoss: template.isBoss || false,
    isTanky: template.isTanky || false,
    isReaper: template.isReaper || false,
    waveElement: template.allElements
      ? ['fire','water','light','earth','dark','nature']
      : (currentWaveElements.length ? currentWaveElements.map(e => e.id) : null),
    shape: template.shape || 'zombie',
    face: 1, walk: Math.random() * 6.28,
    burn: null, slow: null, armorShred: 0,
    id: Math.random()
  });
}

// ── Tower Logic ───────────────────────────────────────────────────────────────
function playPlaceTowerSound() {
  try {
    const ac = getAudioCtx();
    const t = ac.currentTime;

    const master = ac.createGain();
    master.connect(ac.destination);

    // Deep thud — foundation hitting earth
    const thud = ac.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(95, t);
    thud.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    const thudGain = ac.createGain();
    thudGain.gain.setValueAtTime(0.7, t);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    thud.connect(thudGain); thudGain.connect(master);
    thud.start(t); thud.stop(t + 0.28);

    // Mid body knock — wood/stone impact
    const knock = ac.createOscillator();
    knock.type = 'triangle';
    knock.frequency.setValueAtTime(210, t + 0.01);
    knock.frequency.exponentialRampToValueAtTime(90, t + 0.14);
    const knockGain = ac.createGain();
    knockGain.gain.setValueAtTime(0.0, t);
    knockGain.gain.linearRampToValueAtTime(0.45, t + 0.015);
    knockGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    knock.connect(knockGain); knockGain.connect(master);
    knock.start(t + 0.01); knock.stop(t + 0.18);

    // Dirt/gravel noise burst — earth displaced
    const buf = ac.createBuffer(1, ac.sampleRate * 0.22, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      // Slightly uneven envelope — sounds like settling debris
      const env = Math.pow(1 - i / d.length, 1.6);
      d[i] = (Math.random() * 2 - 1) * env * 0.55;
    }
    const ns = ac.createBufferSource(); ns.buffer = buf;
    const lp = ac.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 380; lp.Q.value = 0.6;
    const nsGain = ac.createGain();
    nsGain.gain.setValueAtTime(0.32, t + 0.02);
    nsGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    ns.connect(lp); lp.connect(nsGain); nsGain.connect(master);
    ns.start(t + 0.02);

    // Short high crunch at impact — small rocks scattering
    const buf2 = ac.createBuffer(1, ac.sampleRate * 0.06, ac.sampleRate);
    const d2 = buf2.getChannelData(0);
    for (let i = 0; i < d2.length; i++) {
      d2[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d2.length, 3) * 0.5;
    }
    const ns2 = ac.createBufferSource(); ns2.buffer = buf2;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const ns2Gain = ac.createGain();
    ns2Gain.gain.setValueAtTime(0.22, t);
    ns2Gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    ns2.connect(hp); hp.connect(ns2Gain); ns2Gain.connect(master);
    ns2.start(t);
  } catch(e) { /* audio not available */ }
}

const ARROW_TOWER_LIMIT = 7;

function placeTower(c, r) {
  if (!isUnlocked(selectedType)) return;
  const def = TOWER_DEFS[selectedType];
  if (selectedType === 'arrow') {
    const arrowCount = towers.filter(t => t.type === 'arrow').length;
    if (arrowCount >= ARROW_TOWER_LIMIT) { showMsg(`Arrow Tower limit reached! (max ${ARROW_TOWER_LIMIT})`); return; }
  }
  const DARK_TOWER_LIMIT = 3;
  if (selectedType === 'dark') {
    const darkCount = towers.filter(t => t.type === 'dark').length;
    if (darkCount >= DARK_TOWER_LIMIT) { showMsg(`Dark Tower limit reached! (max ${DARK_TOWER_LIMIT})`); return; }
  }
  const ELEMENTAL_LIMIT = 5;
  const def2 = TOWER_DEFS[selectedType];
  if (def2 && def2.element && selectedType !== 'dark') {
    const elemCount = towers.filter(t => t.type === selectedType).length;
    if (elemCount >= ELEMENTAL_LIMIT) { showMsg(`${def2.name} limit reached! (max ${ELEMENTAL_LIMIT})`); return; }
  }
  if (gold < def.cost) { showMsg('Not enough gold!'); return; }
  if (pathSet.has(`${c},${r}`)) { showMsg('Cannot build on path!'); return; }
  if (towers.find(t => t.c === c && t.r === r)) { showMsg('Tower already here!'); return; }
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return;
  gold -= def.cost;
  towers.push({ c, r, type: selectedType, cd: 0, level: 1 });
  playPlaceTowerSound();
  updateGold();
  buildTowerButtons();
}

function playLevelUpSound() {
  try {
    const ac = getAudioCtx();
    const t = ac.currentTime;

    // Construction fanfare: hammer strikes + ratchet clicks + a metallic "ding" finish
    const masterGain = ac.createGain();
    masterGain.gain.setValueAtTime(0.7, t);
    masterGain.connect(ac.destination);

    // Three hammer strikes — metallic clank with short noise impact, building anticipation
    const strikeTimes = [0, 0.14, 0.28];
    strikeTimes.forEach((st, i) => {
      // Metallic clank body
      const clank = ac.createOscillator();
      clank.type = 'square';
      const baseFreq = 180 + i * 25;
      clank.frequency.setValueAtTime(baseFreq, t + st);
      clank.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, t + st + 0.07);
      const clankGain = ac.createGain();
      clankGain.gain.setValueAtTime(0.0, t + st);
      clankGain.gain.linearRampToValueAtTime(0.5, t + st + 0.006);
      clankGain.gain.exponentialRampToValueAtTime(0.001, t + st + 0.1);
      const clankFilter = ac.createBiquadFilter();
      clankFilter.type = 'bandpass';
      clankFilter.frequency.value = baseFreq * 4;
      clankFilter.Q.value = 3;
      clank.connect(clankFilter); clankFilter.connect(clankGain); clankGain.connect(masterGain);
      clank.start(t + st); clank.stop(t + st + 0.1);

      // Sharp impact transient (hammer hitting metal)
      const impBuf = ac.createBuffer(1, ac.sampleRate * 0.04, ac.sampleRate);
      const id = impBuf.getChannelData(0);
      for (let j = 0; j < id.length; j++) {
        id[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / id.length, 4) * 0.6;
      }
      const imp = ac.createBufferSource(); imp.buffer = impBuf;
      const impFilter = ac.createBiquadFilter(); impFilter.type = 'highpass'; impFilter.frequency.value = 2500;
      const impGain = ac.createGain();
      impGain.gain.setValueAtTime(0.35, t + st);
      impGain.gain.exponentialRampToValueAtTime(0.001, t + st + 0.04);
      imp.connect(impFilter); impFilter.connect(impGain); impGain.connect(masterGain);
      imp.start(t + st);
    });

    // Ratchet/wrench tighten — quick series of clicks
    const ratchetStart = t + 0.42;
    for (let i = 0; i < 6; i++) {
      const ct = ratchetStart + i * 0.028;
      const clickBuf = ac.createBuffer(1, ac.sampleRate * 0.012, ac.sampleRate);
      const cd = clickBuf.getChannelData(0);
      for (let j = 0; j < cd.length; j++) {
        cd[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / cd.length, 2) * 0.5;
      }
      const click = ac.createBufferSource(); click.buffer = clickBuf;
      const clickFilter = ac.createBiquadFilter(); clickFilter.type = 'bandpass'; clickFilter.frequency.value = 3200; clickFilter.Q.value = 2;
      const clickGain = ac.createGain();
      clickGain.gain.setValueAtTime(0.22 - i * 0.015, ct);
      clickGain.gain.exponentialRampToValueAtTime(0.001, ct + 0.012);
      click.connect(clickFilter); clickFilter.connect(clickGain); clickGain.connect(masterGain);
      click.start(ct);
    }

    // Final "ding" — job complete, like a tool snapping into place
    const dingTime = t + 0.62;
    const ding = ac.createOscillator();
    ding.type = 'triangle';
    ding.frequency.setValueAtTime(1318.5, dingTime); // E6
    const dingGain = ac.createGain();
    dingGain.gain.setValueAtTime(0.0, dingTime);
    dingGain.gain.linearRampToValueAtTime(0.4, dingTime + 0.01);
    dingGain.gain.exponentialRampToValueAtTime(0.001, dingTime + 0.5);
    ding.connect(dingGain); dingGain.connect(masterGain);
    ding.start(dingTime); ding.stop(dingTime + 0.5);

    // Subtle harmonic overtone on the ding for a metallic "tool" shimmer
    const ding2 = ac.createOscillator();
    ding2.type = 'sine';
    ding2.frequency.setValueAtTime(1318.5 * 2.01, dingTime);
    const ding2Gain = ac.createGain();
    ding2Gain.gain.setValueAtTime(0.0, dingTime);
    ding2Gain.gain.linearRampToValueAtTime(0.15, dingTime + 0.008);
    ding2Gain.gain.exponentialRampToValueAtTime(0.001, dingTime + 0.3);
    ding2.connect(ding2Gain); ding2Gain.connect(masterGain);
    ding2.start(dingTime); ding2.stop(dingTime + 0.3);
  } catch(e) { /* audio not available */ }
}

function upgradeTower(tower) {
  const def = TOWER_DEFS[tower.type];
  if (!def.upgrades) return;
  const lvl = tower.level || 1;
  const maxLevel = 1 + def.upgrades.length;
  if (lvl >= maxLevel) return;
  const upg = def.upgrades[lvl - 1];
  if (gold < upg.cost) { showMsg('Not enough gold!'); return; }
  gold -= upg.cost;
  tower.level = lvl + 1;
  updateGold();
  updateTowerInfo(tower);
  playLevelUpSound();
  showMsg(`${def.icon} ${def.name} upgraded to Level ${tower.level}!`);
}

function sellTower(tower) {
  const stats = getTowerStats(tower);
  gold += stats.sells;
  towers = towers.filter(t => t !== tower);
  selectedTower = null;
  updateGold();
  document.getElementById('sell-btn').style.display = 'none';
  document.getElementById('tower-info').textContent = 'Click a tower on the map to see info.';
}

// Returns the effective stats for a tower at its current level
function getTowerStats(tower) {
  const def = TOWER_DEFS[tower.type];
  if (!def.upgrades || tower.level === 1) return def;
  const upg = def.upgrades[tower.level - 2]; // level 2 → index 0, level 3 → index 1
  return Object.assign({}, def, upg);
}

// ── Audio ─────────────────────────────────────────────────────────────────────
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

// Per-type throttle: don't play the same sound more than once per interval
const soundCooldowns = {};
function canPlaySound(type, minGap = 0.12) {
  const now = performance.now() / 1000;
  if ((soundCooldowns[type] || 0) + minGap > now) return false;
  soundCooldowns[type] = now;
  return true;
}

function playSound(type) {
  try {
    const ac = getAudioCtx();
    const t = ac.currentTime;
    const g = ac.createGain();
    g.connect(ac.destination);

    if (type === 'arrow') {
      if (!canPlaySound('arrow', 0.08)) return;
      // Quick short whoosh
      const buf = ac.createBuffer(1, ac.sampleRate * 0.08, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2) * 0.35;
      }
      const src = ac.createBufferSource();
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 2200; filter.Q.value = 1.5;
      src.buffer = buf; src.connect(filter); filter.connect(g);
      g.gain.setValueAtTime(0.28, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      src.start(t);

    } else if (type === 'cannon') {
      if (!canPlaySound('cannon', 0.22)) return;
      // Deep thud + low rumble
      const osc = ac.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(90, t); osc.frequency.exponentialRampToValueAtTime(30, t + 0.25);
      osc.connect(g); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.start(t); osc.stop(t + 0.28);
      // Noise layer
      const buf = ac.createBuffer(1, ac.sampleRate * 0.18, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.5) * 0.3;
      const ns = ac.createBufferSource(); ns.buffer = buf;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
      ns.connect(lp); lp.connect(g); ns.start(t);

    } else if (type === 'fire') {
      if (!canPlaySound('fire', 0.14)) return;
      // Crackly whoosh
      const buf = ac.createBuffer(1, ac.sampleRate * 0.18, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.2) * 0.4;
      const src = ac.createBufferSource(); src.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 800; f.Q.value = 0.8;
      src.connect(f); f.connect(g);
      g.gain.setValueAtTime(0.38, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.start(t);

    } else if (type === 'water') {
      if (!canPlaySound('water', 0.15)) return;
      // Soft splosh — sine sweep
      const osc = ac.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(520, t); osc.frequency.exponentialRampToValueAtTime(280, t + 0.18);
      osc.connect(g); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t); osc.stop(t + 0.18);

    } else if (type === 'light') {
      if (!canPlaySound('light', 0.18)) return;
      // High-pitched zap
      const osc = ac.createOscillator();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(1800, t); osc.frequency.exponentialRampToValueAtTime(400, t + 0.12);
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3000;
      osc.connect(f); f.connect(g); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.start(t); osc.stop(t + 0.12);

    } else if (type === 'earth') {
      if (!canPlaySound('earth', 0.2)) return;
      // Heavy thump
      const osc = ac.createOscillator();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(120, t); osc.frequency.exponentialRampToValueAtTime(50, t + 0.22);
      osc.connect(g); g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.start(t); osc.stop(t + 0.22);

    } else if (type === 'dark') {
      if (!canPlaySound('dark', 0.18)) return;
      // Eerie pulse
      const osc = ac.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(220, t); osc.frequency.setValueAtTime(180, t + 0.05); osc.frequency.setValueAtTime(260, t + 0.1);
      osc.connect(g); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.start(t); osc.stop(t + 0.2);

    } else if (type === 'nature') {
      if (!canPlaySound('nature', 0.1)) return;
      // Light organic pop
      const osc = ac.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(680, t); osc.frequency.exponentialRampToValueAtTime(340, t + 0.1);
      osc.connect(g); g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t); osc.stop(t + 0.1);

    } else if (type === 'death_normal') {
      if (!canPlaySound('death_normal', 0.07)) return;
      const osc = ac.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(380, t); osc.frequency.exponentialRampToValueAtTime(80, t + 0.18);
      osc.connect(g); g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t); osc.stop(t + 0.18);

    } else if (type === 'death_boss') {
      // Always play boss death — big dramatic boom
      const osc = ac.createOscillator();
      osc.type = 'sine'; osc.frequency.setValueAtTime(160, t); osc.frequency.exponentialRampToValueAtTime(25, t + 0.6);
      osc.connect(g); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      osc.start(t); osc.stop(t + 0.6);
      const buf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 1.8) * 0.4;
      const ns = ac.createBufferSource(); ns.buffer = buf;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400;
      ns.connect(lp); lp.connect(g); ns.start(t);
    }
  } catch(e) { /* audio not available */ }
}

function towerShoot(tower, dt) {
  const def = getTowerStats(tower);
  tower.cd -= dt;
  if (tower.cd > 0) return;
  const tp = cellPx(tower.c, tower.r);
  const rangeP = def.range * CELL;

  let targets = enemies.filter(e => {
    const dx = e.x - tp.x, dy = e.y - tp.y;
    return Math.sqrt(dx * dx + dy * dy) <= rangeP;
  }).sort((a, b) => b.pathIdx - a.pathIdx);

  if (targets.length === 0) return;
  tower.cd = 1 / def.rate;
  tower.recoil = 1;
  tower.aim = Math.atan2(targets[0].y - tp.y, targets[0].x - tp.x);
  playSound(tower.type);

  const multi = def.multi || 1;
  targets.slice(0, multi).forEach(target => {
    if (STREAM_TYPES.has(tower.type)) {
      streams.push({
        type: tower.type, tid: target.id,
        ox: tp.x, oy: tp.y - CELL * (0.27 + ((tower.level || 1) - 1) * 0.07),
        tx: target.x, ty: target.y,
        age: 0, life: 0.38, seed: Math.random() * 100
      });
    }
    bullets.push({
      x: tp.x, y: tp.y,
      tx: target.id,
      spd: CELL * 0.22,
      type: tower.type,
      def
    });
  });
}

function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    const target = enemies.find(e => e.id === b.tx);
    if (!target) { bullets.splice(i, 1); continue; }
    const dx = target.x - b.x, dy = target.y - b.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 6) {
      hitEnemy(target, b.def, b.type);
      if (b.def.splash) {
        const splashR = b.def.splash * CELL;
        enemies.forEach(e => {
          if (e === target) return;
          const ex = e.x - target.x, ey = e.y - target.y;
          if (Math.sqrt(ex * ex + ey * ey) < splashR) hitEnemy(e, b.def, b.type, true);
        });
      }
      spawnHitParticle(target.x, target.y, b.def.bullet.color, b.type);
      bullets.splice(i, 1);
    } else {
      const spd = b.spd;
      b.x += (dx / dist) * spd;
      b.y += (dy / dist) * spd;
    }
  }
}

function hitEnemy(enemy, def, type, isSplash) {
  let dmg = def.damage * (isSplash ? 0.6 : 1);
  dmg *= (1 - enemy.armor + (enemy.armorShred || 0));
  // Tower element matches any of enemy's wave elements → only 30% damage
  if (enemy.waveElement && def.element && enemy.waveElement.includes(def.element)) dmg *= 0.3;
  // Grim Reaper resists arrow tower by 50%
  if (enemy.isReaper && type === 'arrow') dmg *= 0.5;
  // Giants resist arrow tower by 20%
  if (enemy.isTanky && type === 'arrow') dmg *= 0.8;
  // Dark tower deals 50% bonus damage to bosses
  if (enemy.isBoss && def.bossDamageBonus) dmg *= (1 + def.bossDamageBonus);
  dmg = Math.max(1, Math.round(dmg));
  enemy.hp -= dmg;

  if (def.burnDps) {
    // Boss is immune to burn
    if (!enemy.isBoss) enemy.burn = { dps: def.burnDps, timer: def.burnDur };
  }
  if (def.slow) {
    // Giants are fully immune to slow; bosses resist by 50%
    if (enemy.isTanky) { /* no slow applied */ }
    else if (enemy.isBoss) {
      const slowFactor = 1 - (1 - def.slow) * 0.5;
      enemy.slow = { factor: slowFactor, timer: def.slowDur };
    } else {
      enemy.slow = { factor: def.slow, timer: def.slowDur };
    }
  }
  if (def.armor) {
    // Boss is immune to armor shred
    if (!enemy.isBoss) enemy.armorShred = Math.min(enemy.armorShred + def.armor, 0.5);
  }

  // lifesteal heals lives display briefly (optional flavor)
  if (def.lifesteal) score += Math.floor(dmg * def.lifesteal);

  if (enemy.hp <= 0) killEnemy(enemy);
  else { enemy.flash = 1; spawnDamageNumber(enemy.x, enemy.y, dmg); }
}

function killEnemy(enemy) {
  gold += enemy.reward;
  score += enemy.reward * wave;
  updateGold();
  updateScore();
  spawnDeath(enemy);
  playSound(enemy.isBoss ? 'death_boss' : 'death_normal');
  enemies = enemies.filter(e => e !== enemy);
}

// ── Enemy Movement ────────────────────────────────────────────────────────────
function updateEnemies(dt) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.flash) e.flash = Math.max(0, e.flash - dt * 7);
    let spd = e.spd;
    if (e.slow) {
      spd *= e.slow.factor;
      e.slow.timer -= dt;
      if (e.slow.timer <= 0) e.slow = null;
    }
    if (e.burn) {
      e.hp -= e.burn.dps * dt;
      e.burn.timer -= dt;
      if (e.burn.timer <= 0) e.burn = null;
      if (e.hp <= 0) { killEnemy(e); continue; }
    }

    const nextIdx = e.pathIdx + 1;
    if (nextIdx >= pathCells.length) {
      lives = Math.max(0, lives - (e.isBoss ? 5 : 1));
      document.getElementById('lives-val').textContent = lives;
      spawnDeathParticles(e.x, e.y, '#ff4444');
      enemies.splice(i, 1);
      if (lives <= 0 && !gameOver) endGame(false);
      continue;
    }
    const next = cellPx(pathCells[nextIdx].c, pathCells[nextIdx].r);
    const dx = next.x - e.x, dy = next.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(dx) > 0.5) e.face = dx > 0 ? 1 : -1;
    if (dist < spd) {
      e.walk += dist * 0.16;
      e.x = next.x; e.y = next.y;
      e.pathIdx = nextIdx;
    } else {
      e.walk += spd * 0.16;
      e.x += (dx / dist) * spd;
      e.y += (dy / dist) * spd;
    }
  }
}

// ── Particles ─────────────────────────────────────────────────────────────────
function spawnHitParticle(x, y, color, bulletType) {
  if (bulletType === 'fire') {
    // Fire: rising ember sparks
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI;
      const spd = 1.5 + Math.random() * 2.5;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.5,
        life: 0.5, maxLife: 0.5, color: i % 2 === 0 ? '#ff8020' : '#ffdd00', size: 2.5 + Math.random() * 2, type: 'hit' });
    }
  } else if (bulletType === 'water') {
    // Water: splash droplets spread wide
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 2;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0.4, maxLife: 0.4, color: i % 3 === 0 ? '#d0f0ff' : '#50a8e8', size: 2 + Math.random() * 2.5, type: 'hit' });
    }
  } else if (bulletType === 'light') {
    // Light: starburst flash
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      particles.push({ x, y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3,
        life: 0.25, maxLife: 0.25, color: i % 2 === 0 ? '#ffffa0' : '#ffd020', size: 3 + Math.random() * 2, type: 'hit' });
    }
  } else if (bulletType === 'earth') {
    // Earth: dirt chunk burst
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.push({ x, y, vx: Math.cos(a) * (1 + Math.random() * 2), vy: Math.sin(a) * (1 + Math.random() * 2) - 1,
        life: 0.45, maxLife: 0.45, color: i % 2 === 0 ? '#a07840' : '#c8a060', size: 3.5 + Math.random() * 3, type: 'hit' });
    }
  } else if (bulletType === 'dark') {
    // Dark: purple swirl wisps
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.8 + Math.random() * 2;
      particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        life: 0.5, maxLife: 0.5, color: i % 2 === 0 ? '#c060ff' : '#8020d0', size: 3 + Math.random() * 3, type: 'hit' });
    }
  } else if (bulletType === 'nature') {
    // Nature: leaf bits scatter
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.push({ x, y, vx: Math.cos(a) * (1.5 + Math.random() * 2), vy: Math.sin(a) * (1.5 + Math.random() * 2),
        life: 0.4, maxLife: 0.4, color: i % 3 === 0 ? '#aaff60' : '#30a830', size: 2 + Math.random() * 2.5, type: 'hit' });
    }
  } else if (bulletType === 'cannon') {
    // Cannon: big smoke puffs
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.push({ x, y, vx: Math.cos(a) * (1 + Math.random() * 1.5), vy: Math.sin(a) * (1 + Math.random() * 1.5) - 0.5,
        life: 0.55, maxLife: 0.55, color: i % 2 === 0 ? '#909090' : '#c0c0c0', size: 5 + Math.random() * 4, type: 'hit' });
    }
  } else {
    // Default (arrow, etc.)
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.push({ x, y, vx: Math.cos(a) * (0.5 + Math.random() * 1.5), vy: Math.sin(a) * (0.5 + Math.random() * 1.5),
        life: 0.3, maxLife: 0.3, color, size: 2 + Math.random() * 2, type: 'hit' });
    }
  }
}
function spawnDeathParticles(x, y, color) {
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    particles.push({ x, y, vx: Math.cos(a) * (1 + Math.random() * 3), vy: Math.sin(a) * (1 + Math.random() * 3), life: 0.6, maxLife: 0.6, color, size: 3 + Math.random() * 4, type: 'death' });
  }
}
function spawnDamageNumber(x, y, dmg) {
  particles.push({ x, y, vy: -1.2, vx: (Math.random() - 0.5) * 0.5, life: 0.7, maxLife: 0.7, text: dmg, type: 'dmg' });
}
function updateParticles(dt) {
  updateStreams(dt);
  updateCorpses(dt);
  shake = Math.max(0, shake - dt * 1.2);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx;
    p.y += p.vy;
    if (p.type === 'death') p.vy += 0.08;
    else if (p.type === 'bone' || p.type === 'skull') {
      p.vy += 0.3; p.rot += p.vr;
      if (p.y > p.gy) { p.y = p.gy; p.vy *= -0.35; p.vx *= 0.6; p.vr *= 0.6; }
    } else if (p.type === 'wisp') p.vx += (Math.random() - 0.5) * 0.06;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// ── Rendering ─────────────────────────────────────────────────────────────────
function drawGrid() {
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let c = 0; c <= COLS; c++) {
    const x = offX + c * CELL;
    ctx.beginPath(); ctx.moveTo(x, offY); ctx.lineTo(x, offY + ROWS * CELL); ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    const y = offY + r * CELL;
    ctx.beginPath(); ctx.moveTo(offX, y); ctx.lineTo(offX + COLS * CELL, y); ctx.stroke();
  }
}

// Deterministic pseudo-random 0..1 for a cell, so terrain never flickers or reshuffles
function cellRand(c, r, k) {
  let h = (c * 374761393 + r * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// Static terrain (grass, flowers, cobbled road) is rendered once and cached
let terrainCache = null, terrainKey = '', terrainGlows = [];
function buildTerrain() {
  const cv = document.createElement('canvas');
  cv.width = canvas.width; cv.height = canvas.height;
  const g = cv.getContext('2d');
  const S = CELL;

  g.fillStyle = '#0b1218'; g.fillRect(0, 0, cv.width, cv.height);

  // ── Ground: dark enchanted wasteland ──
  terrainGlows = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = offX + c * S, y = offY + r * S;
      const v = cellRand(c, r, 1);
      g.fillStyle = `hsl(${248 + v * 24},${20 + v * 12}%,${20 + ((c + r) % 2) * 1.5 + v * 4}%)`;
      g.fillRect(x, y, S + 0.5, S + 0.5);
      // hairline cracks in the stone ground
      if (v > 0.5) {
        let cx0 = x + cellRand(c, r, 11) * S, cy0 = y + cellRand(c, r, 12) * S;
        g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 1; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(cx0, cy0);
        for (let i = 0; i < 3; i++) {
          cx0 += (cellRand(c, r, 20 + i) - 0.5) * S * 0.5; cy0 += (cellRand(c, r, 30 + i) - 0.3) * S * 0.35;
          g.lineTo(cx0, cy0);
        }
        g.stroke();
      }
      // dust / ash speckles
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `rgba(190,170,255,${0.05 + cellRand(c, r, 40 + i) * 0.12})`;
        g.fillRect(x + cellRand(c, r, 50 + i) * S, y + cellRand(c, r, 60 + i) * S, 1.5, 1.5);
      }
    }
  }

  // ── Road ──
  if (pathCells.length) {
    const trace = () => {
      g.beginPath();
      pathCells.forEach(({ c, r }, i) => {
        const p = cellPx(c, r);
        i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
      });
    };
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = S * 1.06; trace(); g.stroke();    // soft shadow
    g.strokeStyle = '#3b2e1c'; g.lineWidth = S * 0.98; trace(); g.stroke();               // dark edge
    g.strokeStyle = '#7a6745'; g.lineWidth = S * 0.9; trace(); g.stroke();                // kerb
    g.strokeStyle = '#8f7a52'; g.lineWidth = S * 0.78; trace(); g.stroke();               // road bed

    // Cobblestones
    pathCells.forEach(({ c, r }) => {
      const x = offX + c * S, y = offY + r * S;
      for (let i = 0; i < 7; i++) {
        const sx = x + S * (0.14 + cellRand(c, r, 100 + i) * 0.72);
        const sy = y + S * (0.14 + cellRand(c, r, 110 + i) * 0.72);
        const w = S * (0.1 + cellRand(c, r, 120 + i) * 0.07), h = w * 0.75;
        const l = 38 + cellRand(c, r, 130 + i) * 18;
        g.fillStyle = `hsl(36,${14 + cellRand(c, r, 140 + i) * 10}%,${l}%)`;
        g.strokeStyle = 'rgba(40,28,12,0.55)'; g.lineWidth = 1;
        g.beginPath(); g.ellipse(sx, sy, w, h, cellRand(c, r, 150 + i) * 0.8, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.18)';
        g.beginPath(); g.ellipse(sx - w * 0.25, sy - h * 0.3, w * 0.4, h * 0.3, 0, 0, Math.PI * 2); g.fill();
      }
    });
  }

  // Vignette to darken the edges
  const vg = g.createRadialGradient(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * 0.35,
                                    cv.width / 2, cv.height / 2, Math.max(cv.width, cv.height) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = vg; g.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

function drawPath() {
  const key = [canvas.width, canvas.height, CELL, offX, offY, pathCells.length,
               pathCells.length ? pathCells[0].c + ',' + pathCells[0].r : ''].join('|');
  if (key !== terrainKey || !terrainCache) { terrainCache = buildTerrain(); terrainKey = key; }
  ctx.drawImage(terrainCache, 0, 0);
  if (!pathCells.length) return;
  const now = performance.now() / 1000;

  // Glowing chevrons flowing along the road toward the king
  const n = pathCells.length;
  for (let i = 0; i < n - 1; i += 4) {
    const f = (i + now * 2.2) % (n - 1);
    const a = Math.floor(f), t = f - a;
    const pa = cellPx(pathCells[a].c, pathCells[a].r), pb = cellPx(pathCells[a + 1].c, pathCells[a + 1].r);
    const x = pa.x + (pb.x - pa.x) * t, y = pa.y + (pb.y - pa.y) * t;
    const ang = Math.atan2(pb.y - pa.y, pb.x - pa.x);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.globalAlpha = 0.28 + 0.12 * Math.sin(now * 4 + i);
    ctx.strokeStyle = '#ffe8a0'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-CELL * 0.1, -CELL * 0.14); ctx.lineTo(CELL * 0.08, 0); ctx.lineTo(-CELL * 0.1, CELL * 0.14); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Spawn portal at the start of the road
  const sp = cellPx(pathCells[0].c, pathCells[0].r);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pg = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, CELL * 0.75);
  pg.addColorStop(0, 'rgba(190,120,255,0.8)'); pg.addColorStop(0.5, 'rgba(90,40,200,0.4)'); pg.addColorStop(1, 'rgba(60,0,140,0)');
  ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(sp.x, sp.y, CELL * 0.75, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = `rgba(${k === 1 ? '120,220,255' : '210,150,255'},0.75)`;
    ctx.lineWidth = 2 - k * 0.4;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, CELL * (0.42 - k * 0.1), CELL * (0.16 + k * 0.05), now * (1.6 + k * 0.8) * (k % 2 ? -1 : 1), 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();

  // Portal name
  ctx.save();
  ctx.font = `bold ${CELL * 0.24}px Segoe UI`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(150,80,255,0.9)'; ctx.shadowBlur = 8;
  ctx.fillStyle = '#d8b8ff';
  ctx.fillText('\u{1F300} VOIDGATE', sp.x, sp.y - CELL * 0.72);
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // Slow drifting mist
  const gw = COLS * CELL, gh = ROWS * CELL;
  for (let i = 0; i < 6; i++) {
    const mx = offX + ((cellRand(i, 3, 400) * gw + now * (6 + i * 2)) % (gw + CELL * 6)) - CELL * 3;
    const my = offY + cellRand(i, 4, 401) * gh;
    const mr = CELL * (2.2 + cellRand(i, 5, 402) * 1.6);
    const mg = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
    mg.addColorStop(0, 'rgba(140,110,230,0.07)'); mg.addColorStop(1, 'rgba(140,110,230,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.5, mr * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour
function shadeColor(hex, amt) {
  const [r, g, b] = parseColor(hex);
  const f = v => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function drawTowers() {
  const now = performance.now() / 1000;
  // Painter's order: back rows first so taller towers overlap correctly
  [...towers].sort((a, b) => a.r - b.r).forEach(t => {
    const def = TOWER_DEFS[t.type];
    const stats = getTowerStats(t);
    const p = cellPx(t.c, t.r);
    const isSelected = t === selectedTower;
    const lvl = t.level || 1;
    const S = CELL;
    if (t.phase === undefined) { t.phase = Math.random() * 6.28; t.aim = Math.PI / 2; t.recoil = 0; }

    // Ease aim toward nearest enemy in range
    const rangeP = stats.range * S;
    let near = null, nd = rangeP;
    enemies.forEach(e => {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < nd) { nd = d; near = e; }
    });
    if (near) {
      const want = Math.atan2(near.y - p.y, near.x - p.x);
      let diff = Math.atan2(Math.sin(want - t.aim), Math.cos(want - t.aim));
      t.aim += diff * 0.15;
    }
    t.recoil *= 0.88;
    if (t.lastLvl === undefined) t.lastLvl = lvl;
    if (t.lastLvl !== lvl) { t.lastLvl = lvl; t.levelFx = 1; }
    t.levelFx = (t.levelFx || 0) * 0.95;
    const gold = '#e0b848';

    const base = def.color;
    const bob = Math.sin(now * 2.2 + t.phase) * S * 0.025;
    const baseCy = p.y + S * 0.2;
    const baseW = S * 0.78, baseD = S * 0.4, baseH = S * 0.15;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x + S * 0.04, baseCy + baseH * 0.9, baseW * 0.58, baseD * 0.55, 0, 0, Math.PI * 2); ctx.fill();

    // Level 3 towers radiate energy onto the ground
    if (lvl >= 3) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(p.x, baseCy, 0, p.x, baseCy, S * 0.95);
      gg.addColorStop(0, shadeColor(base, 0.2)); gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.22 + 0.1 * Math.sin(now * 2 + t.phase);
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(p.x, baseCy + baseH * 0.5, S * 0.95, S * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Selection glow
    if (isSelected) {
      ctx.strokeStyle = '#7ec8e3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x, baseCy + baseH * 0.5, baseW * 0.6, baseD * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Stone base: front face (dark) + top face (light)
    let g = ctx.createLinearGradient(p.x - baseW / 2, 0, p.x + baseW / 2, 0);
    g.addColorStop(0, '#34414d'); g.addColorStop(1, '#141c24');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.roundRect(p.x - baseW / 2, baseCy, baseW, baseH + baseD / 2, [0, 0, 6, 6]); ctx.fill();
    ctx.fillStyle = '#4a5a68';
    ctx.beginPath(); ctx.roundRect(p.x - baseW / 2, baseCy - baseD / 2, baseW, baseD, 6); ctx.fill();
    ctx.strokeStyle = shadeColor(base, -0.2); ctx.lineWidth = 1.2; ctx.stroke();
    // coloured trim on front edge
    ctx.fillStyle = shadeColor(base, -0.35);
    ctx.fillRect(p.x - baseW / 2 + 2, baseCy + baseD / 2 - 1, baseW - 4, 3);
    if (lvl >= 3) {
      ctx.fillStyle = gold; ctx.fillRect(p.x - baseW / 2 + 2, baseCy + baseD / 2 + 2, baseW - 4, 2);
      [-1, 1].forEach(sd => {
        const cx2 = p.x + sd * baseW * 0.42, cy2 = baseCy + baseD * 0.18;
        ctx.fillStyle = '#3a4652';
        ctx.beginPath(); ctx.moveTo(cx2 - S * 0.05, cy2); ctx.lineTo(cx2 - S * 0.03, cy2 - S * 0.22); ctx.lineTo(cx2 + S * 0.03, cy2 - S * 0.22); ctx.lineTo(cx2 + S * 0.05, cy2); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const pg = ctx.createRadialGradient(cx2, cy2 - S * 0.25, 0, cx2, cy2 - S * 0.25, S * 0.14);
        pg.addColorStop(0, shadeColor(base, 0.6)); pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.6 + 0.3 * Math.sin(now * 3 + sd); ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(cx2, cy2 - S * 0.25, S * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
    }

    // Raised plinth: higher levels stand on a taller, ornate step
    const stepH = S * [0, 0.05, 0.09][Math.min(lvl, 3) - 1];
    const pBase = baseCy - stepH;
    if (lvl >= 2) {
      const sw2 = baseW * 0.62, sd2 = baseD * 0.62;
      ctx.fillStyle = '#2a343e';
      ctx.beginPath(); ctx.roundRect(p.x - sw2 / 2, baseCy - stepH, sw2, stepH + sd2 / 2, [0, 0, 5, 5]); ctx.fill();
      ctx.fillStyle = shadeColor(base, -0.25);
      ctx.beginPath(); ctx.roundRect(p.x - sw2 / 2, baseCy - stepH - sd2 / 2, sw2, sd2, 5); ctx.fill();
      ctx.strokeStyle = lvl >= 3 ? gold : shadeColor(base, 0.3); ctx.lineWidth = 1.2; ctx.stroke();
    }

    // Pillar (shaded like a cylinder) — wider and taller with level
    const ph = S * (0.3 + (lvl - 1) * 0.08);
    const wB = S * (0.34 + (lvl - 1) * 0.03), wT = S * (0.26 + (lvl - 1) * 0.02);
    const topY = pBase - ph;
    // side blades (level 2+)
    if (lvl >= 2) {
      [-1, 1].forEach(sd => {
        const fx = p.x + sd * wB * 0.5, fl = S * (lvl >= 3 ? 0.2 : 0.14), fh = ph * (lvl >= 3 ? 0.9 : 0.62);
        ctx.fillStyle = sd < 0 ? shadeColor(base, 0.25) : shadeColor(base, -0.45);
        ctx.strokeStyle = lvl >= 3 ? gold : shadeColor(base, 0.5); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(fx, pBase); ctx.lineTo(fx + sd * fl, pBase - fh * 0.5);
        ctx.lineTo(fx + sd * fl * 0.25, pBase - fh); ctx.lineTo(fx, pBase - fh * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
      });
    }
    g = ctx.createLinearGradient(p.x - wB / 2, 0, p.x + wB / 2, 0);
    g.addColorStop(0, shadeColor(base, 0.35)); g.addColorStop(0.5, shadeColor(base, -0.1)); g.addColorStop(1, shadeColor(base, -0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(p.x - wB / 2, pBase); ctx.lineTo(p.x - wT / 2, topY);
    ctx.lineTo(p.x + wT / 2, topY); ctx.lineTo(p.x + wB / 2, pBase);
    ctx.ellipse(p.x, pBase, wB / 2, S * 0.06, 0, 0, Math.PI);
    ctx.closePath(); ctx.fill();
    // glowing rune stripe (level 2+)
    if (lvl >= 2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = shadeColor(base, 0.65); ctx.lineWidth = lvl >= 3 ? 2.2 : 1.5;
      ctx.globalAlpha = 0.4 + 0.3 * Math.sin(now * 3 + t.phase);
      ctx.beginPath(); ctx.moveTo(p.x, pBase); ctx.lineTo(p.x, topY); ctx.stroke(); ctx.restore();
    }
    // gold collars (level 3)
    if (lvl >= 3) {
      [0.3, 0.68].forEach(k => {
        const yy = pBase - ph * k, ww = wB + (wT - wB) * k;
        ctx.fillStyle = gold; ctx.beginPath(); ctx.ellipse(p.x, yy, ww / 2 + 1.5, S * 0.035, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke();
      });
    }
    // top cap
    ctx.fillStyle = lvl >= 3 ? gold : shadeColor(base, 0.5);
    ctx.beginPath(); ctx.ellipse(p.x, topY, wT / 2, S * 0.05, 0, 0, Math.PI * 2); ctx.fill();

    // Floating orb: bobs, kicks back from firing direction
    const kick = t.recoil * S * 0.1;
    const ox = p.x - Math.cos(t.aim) * kick;
    const oy = topY - S * 0.17 + bob - Math.sin(t.aim) * kick * 0.6;
    const r = S * (0.14 + (lvl - 1) * 0.026) * (1 + t.recoil * 0.2);
    const pulse = 0.55 + 0.25 * Math.sin(now * 3 + t.phase);

    // Orbit rings: more rings (and sparks) at higher levels
    const rings = [{ rx: 1.7, ry: 0.55, tilt: 0, sp: 1.6 }];
    if (lvl >= 2) rings.push({ rx: 1.5, ry: 0.5, tilt: 1.05, sp: -2.1 });
    if (lvl >= 3) rings.push({ rx: 1.95, ry: 0.5, tilt: -1.05, sp: 2.6 });
    const ringPass = back => rings.forEach(rg => {
      ctx.strokeStyle = lvl >= 3 ? '#ffe9a0' : shadeColor(base, 0.4);
      ctx.globalAlpha = back ? 0.3 : 0.9; ctx.lineWidth = lvl >= 3 ? 1.8 : 1.5;
      ctx.beginPath();
      ctx.ellipse(ox, oy, r * rg.rx, r * rg.ry, rg.tilt, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
      ctx.stroke(); ctx.globalAlpha = 1;
    });
    ringPass(true);

    // Glow + orb sphere (glow grows with level, flares on level-up)
    const glowR = r * (2.4 + (lvl - 1) * 0.6);
    g = ctx.createRadialGradient(ox, oy, r * 0.3, ox, oy, glowR);
    g.addColorStop(0, shadeColor(base, 0.2)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(1, pulse * 0.55 + t.recoil * 0.4 + t.levelFx * 0.6 + (lvl - 1) * 0.1);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, glowR, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    g = ctx.createRadialGradient(ox - r * 0.35, oy - r * 0.4, r * 0.1, ox, oy, r);
    g.addColorStop(0, shadeColor(base, 0.85)); g.addColorStop(0.5, shadeColor(base, 0.1)); g.addColorStop(1, shadeColor(base, -0.5));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
    if (lvl >= 3) { ctx.strokeStyle = gold; ctx.lineWidth = 1.6; ctx.stroke(); }

    // Icon on orb
    ctx.font = `${S * 0.2 * (1 + (lvl - 1) * 0.12)}px serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, ox, oy + 1);

    ringPass(false);
    rings.forEach((rg, i) => {
      const a = now * rg.sp + t.phase + i * 2, ex = Math.cos(a) * r * rg.rx, ey = Math.sin(a) * r * rg.ry;
      const sx = ox + ex * Math.cos(rg.tilt) - ey * Math.sin(rg.tilt), sy = oy + ex * Math.sin(rg.tilt) + ey * Math.cos(rg.tilt);
      ctx.fillStyle = '#fff'; ctx.globalAlpha = Math.sin(a) > 0 ? 1 : 0.4;
      ctx.beginPath(); ctx.arc(sx, sy, S * 0.025, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    });

    // Crown: 3 prongs at level 2, 5 golden spires at level 3
    let crownH = 0;
    if (lvl >= 2) {
      const n = lvl >= 3 ? 5 : 3;
      crownH = r * (lvl >= 3 ? 1.1 : 0.7);
      ctx.fillStyle = lvl >= 3 ? gold : shadeColor(base, 0.55);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1) - 0.5;
        const bx = ox + u * r * 1.9, by = oy - r * (0.95 - Math.abs(u) * 0.5), hgt = crownH * (1 - Math.abs(u) * 0.8);
        ctx.beginPath(); ctx.moveTo(bx - r * 0.13, by); ctx.lineTo(bx + u * r * 0.3, by - hgt); ctx.lineTo(bx + r * 0.13, by); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }

    // Element-specific flair that grows with level
    if (lvl >= 2) {
      const k = lvl - 1, fa = now + t.phase, n = 2 + k * 2;
      ctx.save();
      if (t.type === 'fire') {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < n; i++) {
          const u = (fa * 0.9 + i / n) % 1, fx = ox + Math.sin(fa * 6 + i * 2) * r * 0.7, fy = oy - r * 0.6 - u * r * (1.4 + k * 0.8), fr = r * 0.5 * (1 - u) + 1;
          const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
          fg.addColorStop(0, 'rgba(255,215,90,0.9)'); fg.addColorStop(1, 'rgba(255,60,10,0)');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.fill();
        }
      } else if (t.type === 'water') {
        for (let i = 0; i < n + 1; i++) {
          const a = fa * 1.8 + i * Math.PI * 2 / (n + 1), dx = ox + Math.cos(a) * r * 1.6, dy = oy + Math.sin(a) * r * 0.55 - Math.abs(Math.sin(a * 2)) * r * 0.35;
          ctx.fillStyle = 'rgba(170,225,255,0.9)'; ctx.beginPath(); ctx.arc(dx, dy, r * 0.17, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(dx - 1, dy - 1, r * 0.06, 0, Math.PI * 2); ctx.fill();
        }
      } else if (t.type === 'light') {
        ctx.globalCompositeOperation = 'lighter';
        const rays = lvl >= 3 ? 10 : 6;
        for (let i = 0; i < rays; i++) {
          const a = fa * 0.5 + i * Math.PI * 2 / rays, L = r * (2.3 + k * 0.7);
          ctx.fillStyle = 'rgba(255,240,150,' + (0.3 + 0.12 * Math.sin(fa * 3 + i)) + ')';
          ctx.beginPath(); ctx.moveTo(ox + Math.cos(a - 0.07) * r, oy + Math.sin(a - 0.07) * r);
          ctx.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); ctx.lineTo(ox + Math.cos(a + 0.07) * r, oy + Math.sin(a + 0.07) * r); ctx.closePath(); ctx.fill();
        }
      } else if (t.type === 'earth') {
        for (let i = 0; i < n; i++) {
          const a = fa * 1.1 + i * Math.PI * 2 / n, rx2 = ox + Math.cos(a) * r * 2, ry2 = oy + Math.sin(a) * r * 0.6 - r * 0.2, rs = r * 0.3;
          ctx.fillStyle = '#a88858'; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(rx2 - rs, ry2); ctx.lineTo(rx2 - rs * 0.3, ry2 - rs); ctx.lineTo(rx2 + rs, ry2 - rs * 0.3); ctx.lineTo(rx2 + rs * 0.5, ry2 + rs); ctx.lineTo(rx2 - rs * 0.6, ry2 + rs * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (t.type === 'dark') {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 2 + k; i++) {
          const a = fa * (1.5 + i * 0.4) + i * 2;
          ctx.strokeStyle = 'rgba(190,110,255,0.75)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(ox, oy, r * (1.45 + i * 0.28), r * (1.1 + i * 0.2), 0, a, a + 1.3); ctx.stroke();
        }
        if (lvl >= 3) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = 'rgba(10,0,25,0.8)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(ox, oy, r * 1.25, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (t.type === 'nature') {
        ctx.strokeStyle = '#3a9a38'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 12; i++) {
          const u = i / 12, vx = p.x + Math.sin(u * 9 + fa) * wB * 0.55, vy = pBase - u * ph;
          i ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy);
        }
        ctx.stroke();
        for (let i = 0; i < n; i++) {
          const a = fa * 1.4 + i * Math.PI * 2 / n, lx = ox + Math.cos(a) * r * 1.8, ly = oy + Math.sin(a) * r * 0.6;
          ctx.save(); ctx.translate(lx, ly); ctx.rotate(a + 1);
          ctx.fillStyle = i % 2 ? '#5ad050' : '#3a9a38'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.32, r * 0.14, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      } else {   // arrow tower: floating arrows circle the orb
        for (let i = 0; i < n; i++) {
          const a = fa * 1.3 + i * Math.PI * 2 / n, ax = ox + Math.cos(a) * r * 1.9, ay = oy + Math.sin(a) * r * 0.6 - r * 0.15;
          ctx.save(); ctx.translate(ax, ay); ctx.rotate(a + Math.PI / 2);
          ctx.strokeStyle = '#d8f0a0'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.45, 0); ctx.stroke();
          ctx.fillStyle = '#f0ffc0'; ctx.beginPath(); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.35, -r * 0.14); ctx.lineTo(r * 0.35, r * 0.14); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Level-up burst: expanding golden ring on the ground
    if (t.levelFx > 0.03) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,225,120,' + t.levelFx + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, baseCy + baseH * 0.5, S * (0.4 + (1 - t.levelFx) * 1.5), S * (0.2 + (1 - t.levelFx) * 0.75), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Level badge for upgraded towers
    if (lvl > 1) {
      const stars = '★'.repeat(lvl);
      ctx.font = `bold ${S * 0.2}px serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = lvl >= 3 ? '#ffd700' : '#c8e880';
      ctx.fillText(stars, p.x, oy - r * 1.5 - crownH - 1);
    }

    // Range ring when selected
    if (isSelected) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, def.range * CELL, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(126,200,227,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
}

function drawEnemies() {
  [...enemies].sort((a, b) => a.y - b.y).forEach(e => {
    const pct = e.hp / e.maxHp;
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.size * 0.9, e.size * 0.7, e.size * 0.22, 0, 0, Math.PI * 2); ctx.fill();

    // Monster body
    ctx.save();
    drawMonster(ctx, e);
    ctx.restore();

    // HP bar
    const bw = e.size * 2.6, bh = 3;
    const bx = e.x - bw / 2, by = e.y - e.size * (e.isBoss ? 2.2 : e.isTanky ? 1.7 : 1.4) - 6;
    ctx.fillStyle = '#300'; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = pct > 0.5 ? '#3c8' : pct > 0.25 ? '#ca3' : '#e33';
    ctx.fillRect(bx, by, bw * pct, bh);

    // Boss label
    if (e.isBoss) {
      ctx.font = 'bold 9px Segoe UI'; ctx.textAlign = 'center'; ctx.fillStyle = '#f0d820';
      ctx.fillText(e.name, e.x, by - 5);
      ctx.font = 'bold 8px Segoe UI'; ctx.fillStyle = '#cc88ff';
      ctx.fillText('ALL ELEMENTS', e.x, by - 14);
    }
    // Giant label
    if (e.isTanky) {
      ctx.font = 'bold 8px Segoe UI'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff9933';
      ctx.fillText('GIANT', e.x, by - 5);
    }
    // Reaper label
    if (e.isReaper) {
      ctx.font = 'bold 8px Segoe UI'; ctx.textAlign = 'center'; ctx.fillStyle = '#cc44ff';
      ctx.fillText('REAPER', e.x, by - 5);
    }
    // Wave element badge(s) — skip on boss (shown via aura instead)
    if (e.waveElement && !e.isBoss) {
      const badges = e.waveElement.map(id => WAVE_ELEMENT_DEFS.find(d => d.id === id)).filter(Boolean);
      const yOff = (e.isBoss || e.isTanky) ? 14 : 5;
      badges.forEach((wed, i) => {
        ctx.font = '8px Segoe UI'; ctx.textAlign = 'center'; ctx.fillStyle = wed.color;
        ctx.fillText(wed.icon + wed.label, e.x, by - yOff - i * 10);
      });
    }
  });
}

function updateStreams(dt) {
  for (let i = streams.length - 1; i >= 0; i--) {
    const s = streams[i];
    s.age += dt;
    const e = enemies.find(en => en.id === s.tid);
    if (e) { s.tx = e.x; s.ty = e.y; }
    if (s.age >= s.life) streams.splice(i, 1);
  }
}

function drawStreams() {
  const now = performance.now() / 1000;
  ctx.save();
  streams.forEach(s => {
    const prog = Math.min(1, s.age / 0.14);          // jet shoots out quickly
    const fade = Math.min(1, (s.life - s.age) / 0.18); // then fades
    const dx = s.tx - s.ox, dy = s.ty - s.oy;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const nx = -dy / len, ny = dx / len;               // perpendicular
    // point along the stream (u in 0..1 of the extended length), with optional arc + wobble
    const pt = (u, arc, wob, ph) => {
      const d = u * prog;
      const off = Math.sin(d * Math.PI) * arc * len + Math.sin(now * 25 + u * 9 + s.seed + ph) * wob;
      return [s.ox + dx * d + nx * off, s.oy + dy * d + ny * off, d];
    };

    if (s.type === 'fire') {
      // Flamethrower: cone of flickering flame blobs, yellow → orange → red
      ctx.globalCompositeOperation = 'lighter';
      const N = 22;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const [x, y] = pt(u, 0, CELL * 0.09 * u + 1, i * 1.7);
        const r = CELL * (0.05 + 0.2 * u) * (0.8 + 0.4 * Math.sin(now * 30 + i * 2.3 + s.seed));
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const col = u < 0.35 ? '255,235,120' : u < 0.7 ? '255,130,30' : '220,50,10';
        g.addColorStop(0, `rgba(${col},${0.85 * fade})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      if (Math.random() < 0.5) {
        const [x, y] = pt(Math.random(), 0, 4, 0);
        particles.push({ x, y, vx: (Math.random() - 0.5) * 1.2, vy: -0.8 - Math.random(), life: 0.4, maxLife: 0.4,
          color: Math.random() < 0.5 ? '#ff9020' : '#ffe060', size: 2 + Math.random() * 2, type: 'hit' });
      }

    } else if (s.type === 'water') {
      // Gush: thick arcing jet of water with bright core and droplets
      ctx.globalAlpha = 0.9 * fade;
      const N = 26;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        const [x, y] = pt(u, 0.1, 1.2, i);
        const r = CELL * (0.07 + 0.05 * Math.sin(u * Math.PI)) * (0.9 + 0.2 * Math.sin(now * 20 + i));
        ctx.fillStyle = 'rgba(50,130,220,0.55)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(190,235,255,0.75)';
        ctx.beginPath(); ctx.arc(x - r * 0.15, y - r * 0.25, r * 0.5, 0, Math.PI * 2); ctx.fill();
      }
      // spray droplets flying off the jet
      for (let i = 0; i < 8; i++) {
        const u = ((now * 2.2 + i / 8 + s.seed) % 1);
        const [x, y] = pt(u, 0.1, 0, 0);
        const sp = Math.sin(i * 12.9 + s.seed) * CELL * 0.18;
        ctx.fillStyle = 'rgba(210,240,255,0.85)';
        ctx.beginPath(); ctx.arc(x + nx * sp, y + ny * sp, 1.5 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

    } else if (s.type === 'light') {
      // Solar beam: layered glowing line
      ctx.globalCompositeOperation = 'lighter';
      const [ex, ey] = pt(1, 0, 0, 0);
      const flick = 0.85 + 0.15 * Math.sin(now * 60);
      [[CELL * 0.26, 0.18], [CELL * 0.14, 0.4], [CELL * 0.06, 0.9]].forEach(([w, a], k) => {
        ctx.strokeStyle = k === 2 ? `rgba(255,255,230,${a * fade})` : `rgba(255,215,70,${a * fade * flick})`;
        ctx.lineWidth = w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(s.ox, s.oy); ctx.lineTo(ex, ey); ctx.stroke();
      });
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, CELL * 0.3);
      g.addColorStop(0, `rgba(255,255,200,${0.9 * fade})`); g.addColorStop(1, 'rgba(255,220,80,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, CELL * 0.3, 0, Math.PI * 2); ctx.fill();

    } else if (s.type === 'dark') {
      // Shadow tendrils: jagged crackling purple bolt
      ctx.globalCompositeOperation = 'lighter';
      [[CELL * 0.12, 'rgba(120,40,210,'], [CELL * 0.035, 'rgba(235,190,255,']].forEach(([w, c], k) => {
        ctx.strokeStyle = c + (0.7 * fade) + ')'; ctx.lineWidth = w; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(s.ox, s.oy);
        for (let i = 1; i <= 12; i++) {
          const u = i / 12;
          const j = (Math.sin(i * 7.3 + s.seed + Math.floor(now * 22) * 1.9) * CELL * 0.11) * Math.sin(u * Math.PI);
          const [x, y] = pt(u, 0, 0, 0);
          ctx.lineTo(x + nx * j, y + ny * j);
        }
        ctx.stroke();
      });

    } else if (s.type === 'nature') {
      // Thorny vine lashing out with leaves
      ctx.strokeStyle = `rgba(40,150,50,${fade})`; ctx.lineWidth = CELL * 0.07; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const [x, y] = pt(i / 16, 0, CELL * 0.1 * Math.sin(i / 16 * Math.PI), i * 0.8);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = `rgba(150,240,100,${0.8 * fade})`; ctx.lineWidth = CELL * 0.025; ctx.stroke();
      for (let i = 2; i <= 14; i += 3) {
        const [x, y, d] = pt(i / 16, 0, CELL * 0.1 * Math.sin(i / 16 * Math.PI), i * 0.8);
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang + (i % 2 ? 0.9 : -0.9));
        ctx.fillStyle = `rgba(110,225,70,${fade})`;
        ctx.beginPath(); ctx.ellipse(CELL * 0.07, 0, CELL * 0.09, CELL * 0.04, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  });
  ctx.restore();
}

function drawBullets() {
  bullets.forEach(b => {
    if (STREAM_TYPES.has(b.type)) return;   // drawn as streams instead
    const def = TOWER_DEFS[b.type];
    const target = enemies.find(e => e.id === b.tx);
    // Compute direction angle for oriented projectiles
    let angle = 0;
    if (target) angle = Math.atan2(target.y - b.y, target.x - b.x);

    ctx.save();
    ctx.translate(b.x, b.y);

    if (b.type === 'arrow') {
      // Arrow shaft
      ctx.rotate(angle);
      ctx.strokeStyle = '#c8e888';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(6, 0); ctx.stroke();
      // Arrowhead
      ctx.fillStyle = '#e8f8a0';
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(2, -3); ctx.lineTo(2, 3); ctx.closePath(); ctx.fill();
      // Fletching
      ctx.fillStyle = '#88aa44';
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-9, -4); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-9, 4); ctx.lineTo(-7, 0); ctx.closePath(); ctx.fill();

    } else if (b.type === 'cannon') {
      // Heavy cannonball with motion blur
      const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, 7);
      grad.addColorStop(0, '#d0d0d8'); grad.addColorStop(1, '#404048');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(-2.5, -2.5, 2.5, 0, Math.PI * 2); ctx.fill();
      // Smoke trail
      ctx.rotate(angle + Math.PI);
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = 0.15 / i;
        ctx.fillStyle = '#888';
        ctx.beginPath(); ctx.arc(i * 7, 0, 4 + i, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

    } else if (b.type === 'fire') {
      // Fireball — layered glow
      const t = performance.now() / 80;
      // Outer glow
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, 9);
      grad.addColorStop(0, 'rgba(255,240,80,0.95)');
      grad.addColorStop(0.4, 'rgba(255,100,20,0.85)');
      grad.addColorStop(1, 'rgba(180,30,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      // Core flicker
      ctx.fillStyle = '#fff8c0';
      ctx.beginPath(); ctx.arc(Math.sin(t)*1.5, Math.cos(t)*1.5, 3, 0, Math.PI * 2); ctx.fill();
      // Flame tongue trail
      ctx.rotate(angle + Math.PI);
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.55 - i * 0.12;
        ctx.fillStyle = i < 2 ? '#ff7010' : '#ff3000';
        ctx.beginPath();
        ctx.ellipse(6 + i * 5, (i%2===0?1:-1)*2, 4 - i*0.5, 2.5, 0.3, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

    } else if (b.type === 'water') {
      // Water droplet / spray
      ctx.rotate(angle);
      // Main droplet
      const grad = ctx.createRadialGradient(-1, -1, 1, 0, 0, 6);
      grad.addColorStop(0, '#d0f0ff'); grad.addColorStop(1, 'rgba(40,120,220,0.6)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.bezierCurveTo(5, -2, 5, 3, 0, 5);
      ctx.bezierCurveTo(-5, 3, -5, -2, 0, -6);
      ctx.fill();
      // Highlight
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.ellipse(-1.5, -3, 1.5, 1, -0.5, 0, Math.PI * 2); ctx.fill();
      // Spray dots trailing behind
      ctx.rotate(Math.PI);
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.4 - i * 0.1;
        ctx.fillStyle = '#80c8ff';
        ctx.beginPath(); ctx.arc(4 + i * 4, (i % 2 === 0 ? 2 : -2), 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

    } else if (b.type === 'light') {
      // Laser/beam pulse
      const t = performance.now() / 60;
      // Outer beam glow
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 10);
      grad.addColorStop(0, 'rgba(255,255,160,1)');
      grad.addColorStop(0.4, 'rgba(255,220,60,0.6)');
      grad.addColorStop(1, 'rgba(255,200,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      // Bright core star
      ctx.rotate(t);
      ctx.fillStyle = '#ffffc0';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(1.5, -2); ctx.lineTo(0, 0); ctx.lineTo(-1.5, -2); ctx.closePath(); ctx.fill();
      }

    } else if (b.type === 'earth') {
      // Spinning boulder
      const t = performance.now() / 150;
      ctx.rotate(t);
      // Rough rocky shape
      ctx.fillStyle = '#a07848';
      ctx.beginPath();
      ctx.moveTo(0, -6); ctx.lineTo(5, -3); ctx.lineTo(6, 2);
      ctx.lineTo(3, 6);  ctx.lineTo(-3, 6); ctx.lineTo(-6, 2);
      ctx.lineTo(-5, -3); ctx.closePath(); ctx.fill();
      // Rock highlight
      ctx.fillStyle = '#c09860';
      ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(3, -3); ctx.lineTo(4, 1); ctx.lineTo(-1, -5); ctx.fill();
      // Crack
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-2, -1); ctx.lineTo(1, 2); ctx.lineTo(-1, 4); ctx.stroke();
      // Dust trail
      ctx.rotate(-t * 2);
      ctx.rotate(angle + Math.PI);
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#c8a070';
      ctx.beginPath(); ctx.ellipse(8, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

    } else if (b.type === 'dark') {
      // Purple void orb with tendrils
      const t = performance.now() / 70;
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 8);
      grad.addColorStop(0, 'rgba(240,180,255,0.95)');
      grad.addColorStop(0.45, 'rgba(140,60,220,0.8)');
      grad.addColorStop(1, 'rgba(60,0,120,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      // Swirling tendrils
      ctx.strokeStyle = 'rgba(200,120,255,0.7)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i++) {
        const off = (i / 3) * Math.PI * 2 + t;
        ctx.beginPath();
        ctx.arc(0, 0, 5, off, off + 1.2);
        ctx.stroke();
      }
      // Bright core
      ctx.fillStyle = '#f0e0ff';
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();

    } else if (b.type === 'nature') {
      // Spinning leaf/thorn projectile
      const t = performance.now() / 100;
      ctx.rotate(t);
      ctx.fillStyle = '#50c840';
      // Leaf shape x2 crossed
      for (let j = 0; j < 2; j++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, -6); ctx.bezierCurveTo(4, -3, 4, 3, 0, 5); ctx.bezierCurveTo(-4, 3, -4, -3, 0, -6);
        ctx.fill();
      }
      // Vein
      ctx.strokeStyle = '#30a030'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(0, 4); ctx.stroke();
      // Center dot
      ctx.fillStyle = '#aaff80';
      ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();

    } else {
      // Fallback generic bullet
      ctx.fillStyle = def.bullet.color;
      ctx.beginPath(); ctx.arc(0, 0, def.bullet.size, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  });
}

function drawParticles() {
  particles.forEach(p => {
    const alpha = p.life / p.maxLife;
    if (p.type === 'dmg') {
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${10 + Math.round((1 - alpha) * 4)}px Segoe UI`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe080';
      ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
    } else if (p.type === 'bone') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, alpha * 2.5);
      ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 0.8;
      ctx.fillRect(-p.len / 2, -1.4, p.len, 2.8);
      [-1, 1].forEach(sd => { ctx.beginPath(); ctx.arc(sd * p.len / 2, 0, 2.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
      ctx.restore();
    } else if (p.type === 'skull') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, alpha * 2.5);
      ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#10101a';
      ctx.beginPath(); ctx.arc(-p.size * 0.35, -p.size * 0.1, p.size * 0.22, 0, Math.PI * 2); ctx.arc(p.size * 0.35, -p.size * 0.1, p.size * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (p.type === 'wisp') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const wg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      wg.addColorStop(0, 'rgba(' + p.color + ',' + (0.7 * alpha) + ')'); wg.addColorStop(1, 'rgba(' + p.color + ',0)');
      ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    } else if (p.type === 'ring') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(' + p.color + ',' + (0.9 * alpha) + ')'; ctx.lineWidth = 2 + 6 * alpha;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.maxR * (1 - alpha * alpha), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    } else {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  });
}

function drawHoverTower() {
  if (!hoveredCell || !isUnlocked(selectedType)) return;
  const { c, r } = hoveredCell;
  if (pathSet.has(`${c},${r}`)) return;
  if (towers.find(t => t.c === c && t.r === r)) return;
  const def = TOWER_DEFS[selectedType];
  const p = cellPx(c, r);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = def.color;
  ctx.fillRect(offX + c * CELL + 2, offY + r * CELL + 2, CELL - 4, CELL - 4);
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(p.x, p.y, def.range * CELL, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
}

// The Heart Crystal: the thing the monsters are trying to reach. Lives = its health.
let coreLastLives = null, coreFlash = 0;
function drawKing() {
  if (!pathCells.length) return;
  const endCell = pathCells[pathCells.length - 1];
  const ep = cellPx(endCell.c, endCell.r);
  const S = CELL;
  const now = performance.now() / 1000;
  const hpPct = Math.max(0, lives / 20);

  // Flash + shake whenever a monster gets through
  if (coreLastLives !== null && lives < coreLastLives) coreFlash = 1;
  coreLastLives = lives;
  coreFlash *= 0.93;

  const x = ep.x + Math.sin(now * 90) * coreFlash * 3;
  const y = ep.y;
  const hue = hpPct > 0.5 ? 200 : hpPct > 0.25 ? 42 : 0;
  const pulse = 0.5 + 0.5 * Math.sin(now * 2.4);
  const dead = lives <= 0;

  ctx.save();

  // Ground glow
  ctx.globalCompositeOperation = 'lighter';
  let g = ctx.createRadialGradient(x, y + S * 0.2, S * 0.1, x, y + S * 0.2, S * 1.9);
  g.addColorStop(0, `hsla(${hue},90%,55%,${(dead ? 0.05 : 0.22 + pulse * 0.12) + coreFlash * 0.3})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + S * 0.2, S * 1.9, S * 1.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  // ── Stone platform ──
  const py = y + S * 0.22, prx = S * 0.95, pry = S * 0.42, ph = S * 0.16;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x + S * 0.05, py + ph + S * 0.05, prx * 1.05, pry * 1.05, 0, 0, Math.PI * 2); ctx.fill();
  g = ctx.createLinearGradient(x - prx, 0, x + prx, 0);
  g.addColorStop(0, '#5a6672'); g.addColorStop(1, '#232b33');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(x, py + ph, prx, pry, 0, 0, Math.PI); ctx.lineTo(x - prx, py); ctx.ellipse(x, py, prx, pry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6f7d8a';
  ctx.beginPath(); ctx.ellipse(x, py, prx, pry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b343c'; ctx.lineWidth = 1.5; ctx.stroke();
  // inner dais
  ctx.fillStyle = '#4b5762';
  ctx.beginPath(); ctx.ellipse(x, py, prx * 0.72, pry * 0.72, 0, 0, Math.PI * 2); ctx.fill();

  // Glowing rune ring with orbiting rune dots
  ctx.strokeStyle = `hsla(${hue},95%,65%,${dead ? 0.2 : 0.55 + pulse * 0.3})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, py, prx * 0.72, pry * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = `hsla(${hue},100%,75%,${dead ? 0.2 : 0.9})`;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + now * 0.5;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * prx * 0.85, py + Math.sin(a) * pry * 0.85, 2, 0, Math.PI * 2); ctx.fill();
  }

  // ── Pylons linked to the crystal by energy ──
  const cy = y - S * 0.62 + Math.sin(now * 1.8) * S * 0.05;   // crystal centre (bobbing)
  [-1, 1].forEach(side => {
    const bx = x + side * S * 0.78, by = py + S * 0.02;
    g = ctx.createLinearGradient(bx - S * 0.1, 0, bx + S * 0.1, 0);
    g.addColorStop(0, '#7b8895'); g.addColorStop(1, '#2a323a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(bx - S * 0.11, by); ctx.lineTo(bx - S * 0.07, by - S * 0.5);
    ctx.lineTo(bx + S * 0.07, by - S * 0.5); ctx.lineTo(bx + S * 0.11, by); ctx.closePath(); ctx.fill();
    const tx = bx, ty = by - S * 0.56;
    ctx.globalCompositeOperation = 'lighter';
    const og = ctx.createRadialGradient(tx, ty, 0, tx, ty, S * 0.2);
    og.addColorStop(0, `hsla(${hue},100%,75%,${dead ? 0.15 : 0.9})`); og.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = og; ctx.beginPath(); ctx.arc(tx, ty, S * 0.2, 0, Math.PI * 2); ctx.fill();
    if (!dead) {
      // crackling arc to the crystal
      ctx.strokeStyle = `hsla(${hue},100%,80%,${0.35 + 0.25 * Math.sin(now * 30 + side)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      for (let i = 1; i < 6; i++) {
        const u = i / 6;
        ctx.lineTo(tx + (x - tx) * u * 0.85, ty + (cy - ty) * u + Math.sin(i * 9 + now * 25 + side) * S * 0.04);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  });

  // ── Floating faceted crystal (pseudo-3D rotating bipyramid) ──
  const w = S * 0.36, hh = S * 0.62;
  const rot = now * 0.9;
  const verts = [0, 1, 2, 3].map(k => {
    const a = rot + k * Math.PI / 2;
    return { x: x + Math.sin(a) * w, y: cy + Math.cos(a) * w * 0.2, z: Math.cos(a), a };
  });
  const top = { x, y: cy - hh }, bot = { x, y: cy + hh * 0.9 };
  const faces = [];
  for (let k = 0; k < 4; k++) {
    const v1 = verts[k], v2 = verts[(k + 1) % 4];
    const depth = (v1.z + v2.z) / 2;
    const midA = (v1.a + v2.a) / 2;
    faces.push({ v1, v2, depth, light: 0.5 + 0.5 * Math.cos(midA - 0.8) });
  }
  faces.sort((a, b) => a.depth - b.depth);   // back to front
  const lum = dead ? 14 : 30;
  faces.forEach(f => {
    [[top, 1.15], [bot, 0.7]].forEach(([apex, k]) => {
      const L = Math.min(92, lum + f.light * 38 * k + coreFlash * 50);
      ctx.fillStyle = `hsl(${hue},${dead ? 15 : 85}%,${L}%)`;
      ctx.strokeStyle = `hsla(${hue},90%,85%,${dead ? 0.15 : 0.55})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(apex.x, apex.y); ctx.lineTo(f.v1.x, f.v1.y); ctx.lineTo(f.v2.x, f.v2.y); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  });
  // Inner glow
  if (!dead) {
    ctx.globalCompositeOperation = 'lighter';
    g = ctx.createRadialGradient(x, cy, 0, x, cy, S * 0.55);
    g.addColorStop(0, `hsla(${hue},100%,80%,${0.45 + pulse * 0.25 + coreFlash * 0.4})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, S * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  // Cracks as it takes damage
  if (hpPct < 0.75) {
    ctx.strokeStyle = 'rgba(10,10,20,0.85)'; ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
    const cracks = [
      [[0.0, -0.9], [0.1, -0.55], [-0.08, -0.3], [0.06, 0.0]],
      [[0.1, -0.1], [0.28, 0.2], [0.2, 0.5]],
      [[-0.05, 0.0], [-0.25, 0.25], [-0.12, 0.6]],
      [[-0.1, -0.55], [-0.3, -0.35]]
    ];
    const n = hpPct < 0.25 ? 4 : hpPct < 0.5 ? 3 : 2;
    cracks.slice(0, n).forEach(pts => {
      ctx.beginPath();
      pts.forEach(([px, py2], i) => i ? ctx.lineTo(x + px * w, cy + py2 * hh) : ctx.moveTo(x + px * w, cy + py2 * hh));
      ctx.stroke();
    });
  }

  // Orbiting shards (fewer as health drops)
  const shards = dead ? 0 : Math.ceil(hpPct * 6);
  for (let i = 0; i < shards; i++) {
    const a = now * 1.3 + i / 6 * Math.PI * 2;
    const sx = x + Math.cos(a) * S * 0.72, sy = cy + S * 0.05 + Math.sin(a) * S * 0.2;
    const sz = S * 0.07 * (0.8 + 0.3 * Math.sin(a));
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(now * 2 + i);
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(a);
    ctx.fillStyle = `hsl(${hue},85%,72%)`;
    ctx.beginPath(); ctx.moveTo(0, -sz * 1.6); ctx.lineTo(sz, 0); ctx.lineTo(0, sz * 1.6); ctx.lineTo(-sz, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Rising sparkles
  if (!dead) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const t = (now * 0.35 + i / 8) % 1;
      const sx = x + Math.sin(i * 5.3) * S * 0.45, sy = py - t * S * 1.5;
      ctx.fillStyle = `hsla(${hue},100%,80%,${(1 - t) * 0.8})`;
      ctx.beginPath(); ctx.arc(sx, sy, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Impact flash
  if (coreFlash > 0.02) {
    ctx.fillStyle = `rgba(255,70,60,${coreFlash * 0.35})`;
    ctx.beginPath(); ctx.ellipse(x, py, prx * 1.1, pry * 1.1, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Health bar
  const bw = S * 1.7, bh = S * 0.22;
  const bx = x - bw / 2, by = py + pry + ph + S * 0.1;
  ctx.fillStyle = '#10161c'; ctx.strokeStyle = `hsl(${hue},70%,55%)`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4); ctx.fill(); ctx.stroke();
  if (hpPct > 0) {
    const hg = ctx.createLinearGradient(0, by, 0, by + bh);
    hg.addColorStop(0, `hsl(${hue},90%,62%)`); hg.addColorStop(1, `hsl(${hue},90%,38%)`);
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.roundRect(bx + 1, by + 1, (bw - 2) * hpPct, bh - 2, 3); ctx.fill();
  }
  ctx.font = `bold ${bh * 0.78}px Segoe UI`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(lives + ' / 20', x, by + bh / 2);

  // Name
  ctx.font = `bold ${S * 0.28}px Segoe UI`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#e8c860';
  ctx.fillText('\u{1F48E} NEXUS', x, by + bh + 3);

  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0d1520';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (shake > 0.02) ctx.translate((Math.random() - 0.5) * shake * 12, (Math.random() - 0.5) * shake * 12);
  drawPath();   // terrain first, then grid lines on top
  drawGrid();
  drawKing();
  drawHoverTower();
  drawTowers();
  drawCorpses();
  drawEnemies();
  drawBullets();
  drawStreams();
  drawParticles();
  ctx.restore();

  // Wave countdown overlay
  if (!waveActive && wave > 0 && !gameOver) {
    ctx.fillStyle = 'rgba(10,14,20,0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 20px Segoe UI';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#a0c0e0';
    const secs = Math.ceil(autoStartTimer);
    ctx.fillText(`Wave ${wave} cleared! Next wave in ${secs}s...`, canvas.width / 2, canvas.height / 2);
  }
}

// \u2500\u2500 Wave & Spawn Logic \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500
// ── Wave preview ──────────────────────────────────────────────────────────────
function makeWavePlan(w) {
  if (w > TOTAL_WAVES) return null;
  // From wave 7 onwards 2 distinct random elements imbue the wave
  const elements = w >= 7 ? [...WAVE_ELEMENT_DEFS].sort(() => Math.random() - 0.5).slice(0, 2) : [];
  return { wave: w, elements, queue: buildWaveQueue(w) };
}

// Which towers are best (and worst) against the planned wave, using the real damage rules
let waveAdvice = { best: [], avoid: [] };
function adviseWave(plan) {
  const groups = new Map();
  plan.queue.forEach(q => { const g = groups.get(q.name) || { t: q, n: 0 }; g.n++; groups.set(q.name, g); });
  const list = [...groups.values()];
  const totalHp = list.reduce((a, g) => a + g.n * g.t.hp, 0) || 1;
  const imbued = new Set(plan.elements.map(e => e.id));
  const hasBoss = list.some(g => g.t.isBoss);
  const share = pred => list.reduce((a, g) => a + (pred(g.t) ? g.n * g.t.hp / totalHp : 0), 0);
  const armoredShare = share(t => (t.armor || 0) >= 0.15), fastShare = share(t => t.spd >= 1.1);
  const pool = Object.keys(TOWER_DEFS).filter(isUnlocked);

  const scored = pool.map(id => {
    const d = TOWER_DEFS[id];
    let score = 0;
    list.forEach(({ t, n }) => {
      let f = d.damage * d.rate;
      f *= Math.max(0.35, 1 - (t.armor || 0) + (d.armor || 0));
      if (d.element && (t.isBoss || imbued.has(d.element))) f *= 0.3;     // imbued / boss resist their own element
      if (id === 'arrow' && t.isReaper) f *= 0.5;
      if (id === 'arrow' && t.isTanky) f *= 0.8;
      if (t.isBoss && d.bossDamageBonus) f *= 1 + d.bossDamageBonus;
      if (d.multi) f *= 1 + (d.multi - 1) * 0.3;
      if (d.burnDps && !t.isBoss) f += d.rate * d.burnDps * d.burnDur * 0.5;
      if (d.slow) f *= 1 + (1 - d.slow) * 0.8;
      score += (n * t.hp / totalHp) * f;
    });
    return { id, score: score * (0.8 + d.range * 0.1) / Math.sqrt(d.cost) };
  }).sort((a, b) => b.score - a.score);

  const why = {
    arrow: hasBoss ? 'bosses resist elements, arrows hit full' : imbued.size ? 'unaffected by the imbued elements' : 'cheap, fast and reliable',
    fire: 'burns packs of tanky monsters',
    water: fastShare > 0.3 ? 'slows the fast monsters' : 'slows everything down',
    light: 'long range, heavy hits',
    earth: armoredShare > 0.3 ? 'strips armour from the armoured' : 'shreds enemy armour',
    dark: hasBoss ? '+50% vs bosses, hits 3 targets' : 'hits 3 targets at once',
    nature: 'hits many at once',
  };
  // One main damage dealer + one support (slow / armour shred) when the wave calls for it
  let best = [];
  if (pool.length > 1) {
    const main = scored[0];
    const sup = [];
    if (pool.includes('water') && !imbued.has('water') && !hasBoss) sup.push({ id: 'water', v: fastShare * 1.2 + 0.25 });
    if (pool.includes('earth') && !imbued.has('earth') && !hasBoss) sup.push({ id: 'earth', v: armoredShare * 1.3 + 0.1 });
    sup.sort((a, b) => b.v - a.v);
    const second = (sup.length && sup[0].v >= 0.45 && sup[0].id !== main.id) ? sup[0].id
      : scored.find(x => x.id !== main.id).id;
    best = [main.id, second].map(id => ({ id, why: why[id] }));
  }
  const avoid = pool.filter(id => TOWER_DEFS[id].element && imbued.has(TOWER_DEFS[id].element));
  const notes = [];
  if (hasBoss && pool.length > 1) notes.push('Boss resists every element (30% dmg). Arrows and Dark do best on it');
  if (list.some(g => g.t.isReaper) && pool.includes('arrow')) notes.push('Arrow towers are weak vs Reapers');
  if (list.some(g => g.t.isTanky) && pool.includes('arrow')) notes.push('Giants resist arrows');
  return { best, avoid, notes, onlyArrow: pool.length <= 1 };
}

function renderWavePreview() {
  const box = document.getElementById('wave-preview');
  if (!box) return;
  if (!nextPlan) { box.style.display = 'none'; return; }
  box.style.display = 'block';
  const groups = new Map();
  nextPlan.queue.forEach(q => {
    const g = groups.get(q.name) || { t: q, n: 0 };
    g.n++; groups.set(q.name, g);
  });
  const list = [...groups.values()].sort((a, b) => (b.t.isBoss ? 1 : 0) - (a.t.isBoss ? 1 : 0));
  box.innerHTML = '<h3>Next Wave ' + nextPlan.wave + '</h3>' +
    '<div class="wp-sub">' + nextPlan.queue.length + ' monsters' + (list.some(g => g.t.isBoss) ? ' &middot; <b style="color:#ff7a5a">BOSS</b>' : '') + '</div>' +
    (nextPlan.elements.length
      ? '<div class="wp-warn">\u26a0\ufe0f Imbued: ' + nextPlan.elements.map(e => e.icon + e.label).join(' & ') + '<br>those towers deal only 30%</div>'
      : '');
  const grid = document.createElement('div');
  grid.className = 'wp-grid';
  list.forEach(({ t, n }) => {
    const tile = document.createElement('div');
    tile.className = 'wp-tile' + (t.isBoss ? ' boss' : t.isTanky ? ' tank' : t.isReaper ? ' reaper' : '');
    tile.title = t.name + ' x' + n + ' \u2014 ' + t.hp + ' HP' + (t.armor ? ', ' + Math.round(t.armor * 100) + '% armor' : '');
    const cv = document.createElement('canvas');
    cv.width = 88; cv.height = 96; cv.style.width = '44px'; cv.style.height = '48px';
    const c2 = cv.getContext('2d'); c2.scale(2, 2);
    drawMonster(c2, { x: 22, y: 30, size: t.isBoss ? 8 : 11, shape: t.shape, face: 1, walk: 0.9, id: 0.5 });
    tile.appendChild(cv);
    const label = document.createElement('span');
    label.className = 'wp-n'; label.textContent = '\u00d7' + n;
    tile.appendChild(label);
    grid.appendChild(tile);
  });
  box.appendChild(grid);

  const adv = adviseWave(nextPlan);
  waveAdvice = { best: adv.best.map(b => b.id), avoid: adv.avoid };
  let rec = '';
  if (adv.onlyArrow) {
    rec = '<div class="wp-rec"><div class="wp-rec-h">Advice</div><div class="wp-why">Only Arrow Towers for now. Clear wave 5 to unlock every element, then this panel will tell you which to build.</div></div>';
  } else {
    rec = '<div class="wp-rec"><div class="wp-rec-h">\u2605 Build these</div>' +
      adv.best.map(b => '<div class="wp-r"><span class="wp-ri">' + TOWER_DEFS[b.id].icon + '</span><span><b style="color:' + TOWER_DEFS[b.id].color + '">' + TOWER_DEFS[b.id].name + '</b><br><i>' + b.why + '</i></span></div>').join('') +
      (adv.avoid.length ? '<div class="wp-avoid">\u26a0 Avoid: ' + adv.avoid.map(id => TOWER_DEFS[id].icon + ' ' + TOWER_DEFS[id].name).join(', ') + ' (imbued, 30% dmg)</div>' : '') +
      adv.notes.map(n => '<div class="wp-note">' + n + '</div>').join('') + '</div>';
  }
  box.insertAdjacentHTML('beforeend', rec);
  if (typeof buildTowerButtons === 'function') buildTowerButtons();   // mark Best / Avoid on the build buttons
}

function startWave() {
  if (waveActive || gameOver) return;
  autoStartTimer = 0;
  wave++;
  // Use the pre-rolled plan (shown in the Next Wave preview) so what you saw is what you get
  const plan = (nextPlan && nextPlan.wave === wave) ? nextPlan : makeWavePlan(wave);
  currentWaveElements = plan.elements;
  const waveLabel = currentWaveElements.length
    ? `${wave} ${currentWaveElements.map(e => e.icon + e.label).join(' & ')}`
    : `${wave} (Normal)`;
  document.getElementById('wave-val').textContent = waveLabel;
  document.getElementById('wave-btn').disabled = true;
  // Show element weakness warning banner
  const warn = document.getElementById('element-warning');
  if (currentWaveElements.length) {
    const names = currentWaveElements.map(e => e.icon + ' ' + e.label).join(' and ');
    const towerNames = currentWaveElements.map(e => e.icon + ' ' + e.label + ' Tower').join(' and ');
    warn.innerHTML = '\u26a0\ufe0f <b>Wave ' + wave + ' enemies are imbued with ' + names + '!</b> \u2014 ' + towerNames + ' deal only <b style="color:#ff9955">30% damage</b> this wave. Use other towers!';
    warn.style.display = 'block';
  } else {
    warn.style.display = 'none';
  }
  waveEnemies = plan.queue;
  nextPlan = makeWavePlan(wave + 1);
  renderWavePreview();
  spawnIndex = 0;
  spawnTimer = 0;
  enemiesLeft = waveEnemies.length;
  waveActive = true;
}

function updateWave(dt) {
  if (!waveActive) {
    if (autoStartTimer > 0) {
      autoStartTimer -= dt;
      if (autoStartTimer <= 0) { autoStartTimer = 0; startWave(); }
    }
    return;
  }
  spawnTimer -= dt;
  if (spawnTimer <= 0 && spawnIndex < waveEnemies.length) {
    spawnEnemy(waveEnemies[spawnIndex++]);
    spawnTimer = 0.55;
  }
  if (spawnIndex >= waveEnemies.length && enemies.length === 0) {
    waveActive = false;
    document.getElementById('element-warning').style.display = 'none';
    if (wave === 5) {
      ELEMENT_DEFS.forEach(e => unlockedElements.add(e.id));
      buildTowerButtons();
      renderWavePreview();
      showMsg('🌟 Wave 5 cleared! All element towers unlocked!');
    } else {
      showMsg(`Wave ${wave} cleared!`);
    }
    if (wave >= TOTAL_WAVES) { endGame(true); return; }
    document.getElementById('wave-btn').disabled = false;
    autoStartTimer = 20;
  }
}

// ── Element Modal ─────────────────────────────────────────────────────────────
function showElementModal() {
  const modal = document.getElementById('element-modal');
  const choices = document.getElementById('element-choices');
  choices.innerHTML = '';
  const available = ELEMENT_DEFS.filter(e => !unlockedElements.has(e.id));
  if (available.length === 0) {
    elementModalPending = false;
    if (wave >= TOTAL_WAVES) { endGame(true); return; }
    document.getElementById('wave-btn').disabled = false;
    return;
  }
  // Show 3 random choices
  const pool = available.sort(() => Math.random() - 0.5).slice(0, Math.min(3, available.length));
  pool.forEach(elem => {
    const card = document.createElement('div');
    card.className = 'elem-card';
    card.style.borderColor = elem.color + '80';
    card.innerHTML = `<div class="e-icon">${elem.icon}</div><div class="e-name" style="color:${elem.color}">${elem.name}</div><div class="e-desc">${elem.desc}</div>`;
    card.onclick = () => {
      unlockedElements.add(elem.id);
      renderWavePreview();
      modal.style.display = 'none';
      elementModalPending = false;
      buildTowerButtons();
      showMsg(`${elem.icon} ${elem.name} Tower unlocked!`);
      if (wave >= TOTAL_WAVES) { endGame(true); return; }
      document.getElementById('wave-btn').disabled = false;
    };
    choices.appendChild(card);
  });
  modal.style.display = 'flex';
}

// ── Game End ──────────────────────────────────────────────────────────────────
function endGame(won) {
  gameOver = true;
  const ov = document.getElementById('overlay');
  ov.querySelector('h1').textContent = won ? '🏆 VICTORY!' : '💀 DEFEATED';
  ov.querySelector('p').textContent = won
    ? `You survived all ${TOTAL_WAVES} waves! Final score: ${score.toLocaleString()}`
    : `You fell on wave ${wave}. Final score: ${score.toLocaleString()}`;
  ov.querySelector('button').textContent = '↺ Play Again';
  ov.querySelector('button').onclick = resetGame;
  ov.style.display = 'flex';
}

function resetGame() {
  gold = 300; lives = 20; wave = 0; score = 0;
  enemies = []; towers = []; bullets = []; particles = []; streams = []; corpses = []; shake = 0;
  waveActive = false; gameOver = false;
  unlockedElements = new Set();
  currentWaveElements = [];
  autoStartTimer = 0;
  nextPlan = makeWavePlan(1); renderWavePreview();
  selectedTower = null;
  document.getElementById('overlay').style.display = 'none';
  document.getElementById('upgrade-btn').style.display = 'none';
  document.getElementById('tower-info').textContent = 'Click a tower on the map to see info.';
  document.getElementById('sell-btn').style.display = 'none';
  document.getElementById('wave-btn').disabled = false;
  document.getElementById('wave-btn').textContent = '▶ Start Wave';
  updateGold(); updateScore();
  document.getElementById('lives-val').textContent = lives;
  document.getElementById('wave-val').textContent = wave;
  buildTowerButtons();
}

// ── UI Helpers ────────────────────────────────────────────────────────────────
function updateGold() {
  document.getElementById('gold-val').textContent = gold;
  // Refresh upgrade button affordance
  if (selectedTower) {
    const upgradeBtn = document.getElementById('upgrade-btn');
    const def = TOWER_DEFS[selectedTower.type];
    if (def.upgrades) {
      const lvl = selectedTower.level || 1;
      const maxLevel = 1 + def.upgrades.length;
      if (lvl < maxLevel) {
        upgradeBtn.disabled = gold < def.upgrades[lvl - 1].cost;
      }
    }
  }
}
function updateScore() { document.getElementById('score-val').textContent = score.toLocaleString(); }

let msgTimeout;
function showMsg(text) {
  const b = document.getElementById('msg-banner');
  b.textContent = text;
  b.classList.add('show');
  clearTimeout(msgTimeout);
  msgTimeout = setTimeout(() => b.classList.remove('show'), 2200);
}

function buildTowerButtons() {
  const container = document.getElementById('tower-buttons');
  const tooltip = document.getElementById('tower-tooltip');
  container.innerHTML = '';
  Object.entries(TOWER_DEFS).forEach(([id, def]) => {
    const unlocked = isUnlocked(id);
    const btn = document.createElement('button');
    btn.className = `tower-btn${selectedType === id ? ' selected' : ''}${!unlocked ? ' locked' : ''}`;
    btn.disabled = !unlocked;
    if (!unlocked) {
      btn.innerHTML = `<div class="t-icon" style="background:${def.color}22;border:1px solid ${def.color}44">${def.icon}</div><div class="t-info"><div class="t-name" style="color:#666">${def.name}</div><div class="t-cost" style="color:#555">🔒 Locked</div></div>`;
    } else {
      const arrowBuilt = towers.filter(t => t.type === 'arrow').length;
      const elemBuilt = towers.filter(t => t.type === id).length;
      const isElem = def && def.element;
      const limitLabel = id === 'arrow'
        ? ` <span style="color:${arrowBuilt >= ARROW_TOWER_LIMIT ? '#e05555' : '#888'};font-size:10px">(${arrowBuilt}/${ARROW_TOWER_LIMIT})</span>`
        : id === 'dark'
          ? ` <span style="color:${elemBuilt >= 3 ? '#e05555' : '#888'};font-size:10px">(${elemBuilt}/3)</span>`
          : isElem
            ? ` <span style="color:${elemBuilt >= 5 ? '#e05555' : '#888'};font-size:10px">(${elemBuilt}/5)</span>`
            : '';
      btn.innerHTML = `<div class="t-icon" style="background:${def.color}22;border:1px solid ${def.color}66">${def.icon}</div><div class="t-info"><div class="t-name">${def.name}${limitLabel}${waveAdvice.best.includes(id) ? ' <span class="rec-tag">\u2605 Best</span>' : waveAdvice.avoid.includes(id) ? ' <span class="avoid-tag">\u26a0 Avoid</span>' : ''}</div><div class="t-cost">💰 ${def.cost}</div></div>`;
      btn.onclick = () => { selectedType = id; selectedTower = null; buildTowerButtons(); updateTowerInfo(null); };
    }

    // Hover tooltip — show full description and stats before building
    btn.addEventListener('mouseenter', () => {
      const statRows = [`<span>⚔ <b>${def.damage}</b> dmg</span>`, `<span>🎯 <b>${def.range}</b> range</span>`, `<span>⏱ <b>${def.rate}</b>/s</span>`];
      if (def.burnDps) statRows.push(`<span>🔥 <b>${def.burnDps}</b>/s burn</span>`);
      if (def.slow) statRows.push(`<span>❄ <b>${Math.round((1 - def.slow) * 100)}%</b> slow</span>`);
      if (def.armor) statRows.push(`<span>🪨 <b>${Math.round(def.armor * 100)}%</b> shred</span>`);
      if (def.lifesteal) statRows.push(`<span>🩸 <b>${Math.round(def.lifesteal * 100)}%</b> lifesteal</span>`);
      if (def.bossDamageBonus) statRows.push(`<span>💀 <b>+${Math.round(def.bossDamageBonus * 100)}%</b> vs bosses</span>`);
      if (def.multi) statRows.push(`<span>🎯 <b>${def.multi}</b> targets</span>`);
      const lockedNote = !unlocked ? `<div class="tt-locked">🔒 Unlock the ${ELEMENT_DEFS.find(e => e.id === def.element)?.name || def.element} element first</div>` : '';
      tooltip.innerHTML = `<div class="tt-name" style="color:${def.color}">${def.icon} ${def.name}</div><div class="tt-desc">${def.desc}</div><div class="tt-stats">${statRows.join('')}</div>${lockedNote}`;
      tooltip.style.display = 'block';
      positionTooltip(btn);
    });
    btn.addEventListener('mousemove', () => positionTooltip(btn));
    btn.addEventListener('mouseleave', () => { tooltip.style.display = 'none'; });

    container.appendChild(btn);
  });
}

function positionTooltip(btn) {
  const tooltip = document.getElementById('tower-tooltip');
  const rect = btn.getBoundingClientRect();
  const ttRect = tooltip.getBoundingClientRect();
  let left = rect.right + 10;
  let top = rect.top;
  if (left + ttRect.width > window.innerWidth - 8) left = rect.left - ttRect.width - 10;
  if (top + ttRect.height > window.innerHeight - 8) top = window.innerHeight - ttRect.height - 8;
  if (top < 8) top = 8;
  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';
}

function updateTowerInfo(tower) {
  const info = document.getElementById('tower-info');
  const sellBtn = document.getElementById('sell-btn');
  const upgradeBtn = document.getElementById('upgrade-btn');
  if (!tower) {
    info.textContent = 'Click a tower on the map to see info.';
    sellBtn.style.display = 'none';
    upgradeBtn.style.display = 'none';
    return;
  }
  const def = TOWER_DEFS[tower.type];
  const stats = getTowerStats(tower);
  const lvl = tower.level || 1;
  const stars = '★'.repeat(lvl) + '☆'.repeat(3 - lvl);
  const hasUpgrades = def.upgrades && def.upgrades.length > 0;
  const maxLevel = hasUpgrades ? 1 + def.upgrades.length : 1;
  const canUpgrade = hasUpgrades && lvl < maxLevel;
  const nextUpg = canUpgrade ? def.upgrades[lvl - 1] : null;

  info.innerHTML = `<b style="color:${def.color}">${def.icon} ${def.name}</b> <span style="color:#f0d060;font-size:10px">${stars}</span><br>` +
    `DMG: ${stats.damage} | RNG: ${stats.range.toFixed(1)}<br>` +
    `Rate: ${stats.rate.toFixed(1)}/s${stats.splash ? ` | Splash: ${stats.splash.toFixed(1)}` : ''}<br>` +
    `${stats.desc}<br>` +
    `<span style="color:#f5c842">Sell: +${stats.sells}g</span>` +
    (canUpgrade ? `<br><span style="color:#80e880;font-size:10px">▲ Lv${lvl+1}: +${nextUpg.cost}g → DMG ${nextUpg.damage} | ${nextUpg.rate.toFixed(1)}/s</span>` : (lvl === maxLevel && hasUpgrades ? `<br><span style="color:#f0d060;font-size:10px">✦ MAX LEVEL</span>` : ''));

  sellBtn.style.display = 'block';
  const confirming = sellConfirmTower === tower;
  sellBtn.textContent = confirming ? `⚠ Click again to sell (+${stats.sells}g)` : '💰 Sell Tower';
  sellBtn.classList.toggle('confirm', confirming);

  if (canUpgrade) {
    upgradeBtn.style.display = 'block';
    upgradeBtn.textContent = `⬆ Upgrade to Lv${lvl + 1} (${nextUpg.cost}g)`;
    upgradeBtn.disabled = gold < nextUpg.cost;
  } else {
    upgradeBtn.style.display = hasUpgrades ? 'block' : 'none';
    if (hasUpgrades) {
      upgradeBtn.textContent = '✦ Max Level';
      upgradeBtn.disabled = true;
    }
  }
}

// ── Input ─────────────────────────────────────────────────────────────────────
let hoveredCell = null;

canvas.addEventListener('mousemove', e => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;
  const c = Math.floor((mx - offX) / CELL);
  const r = Math.floor((my - offY) / CELL);
  if (c >= 0 && r >= 0 && c < COLS && r < ROWS) hoveredCell = { c, r };
  else hoveredCell = null;
});

canvas.addEventListener('mouseleave', () => { hoveredCell = null; });

canvas.addEventListener('click', e => {
  if (gameOver) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const mx = (e.clientX - rect.left) * scaleX;
  const my = (e.clientY - rect.top) * scaleY;
  const c = Math.floor((mx - offX) / CELL);
  const r = Math.floor((my - offY) / CELL);

  const existing = towers.find(t => t.c === c && t.r === r);
  if (existing) {
    selectedTower = selectedTower === existing ? null : existing;
    updateTowerInfo(selectedTower);
    buildTowerButtons();
    return;
  }
  selectedTower = null;
  updateTowerInfo(null);
  placeTower(c, r);
});

document.getElementById('upgrade-btn').onclick = () => {
  if (selectedTower) upgradeTower(selectedTower);
};

// Selling needs a second click (the button sits right next to Upgrade)
let sellConfirmTower = null, sellConfirmTimer = null;
function cancelSellConfirm() {
  clearTimeout(sellConfirmTimer);
  sellConfirmTower = null;
  if (selectedTower) updateTowerInfo(selectedTower);
}
document.getElementById('sell-btn').onclick = () => {
  if (!selectedTower) return;
  if (sellConfirmTower === selectedTower) {
    clearTimeout(sellConfirmTimer);
    sellConfirmTower = null;
    sellTower(selectedTower);
  } else {
    sellConfirmTower = selectedTower;
    updateTowerInfo(selectedTower);
    clearTimeout(sellConfirmTimer);
    sellConfirmTimer = setTimeout(cancelSellConfirm, 3000);
  }
};

document.getElementById('wave-btn').onclick = startWave;
const SPEED_STEPS = [1, 2, 5];
const SPEED_STYLES = {
  1: ['#1a2a3a', '#3a5070', '#7ec8e3'],
  2: ['#2a3a1a', '#5a8a3a', '#a8e870'],
  5: ['#3a1a1a', '#a04a3a', '#ff9a7a'],
};
document.getElementById('speed-btn').onclick = () => {
  gameSpeed = SPEED_STEPS[(SPEED_STEPS.indexOf(gameSpeed) + 1) % SPEED_STEPS.length];
  const btn = document.getElementById('speed-btn');
  const [bg, border, color] = SPEED_STYLES[gameSpeed];
  btn.textContent = '⏩ ' + gameSpeed + '×';
  btn.style.background = bg;
  btn.style.borderColor = border;
  btn.style.color = color;
};
document.getElementById('start-btn').onclick = () => {
  document.getElementById('overlay').style.display = 'none';
};

// ── Game Loop ─────────────────────────────────────────────────────────────────
function loop(ts) {
  const dt = Math.min((ts - lastTime) / 1000, 0.05) * gameSpeed;
  lastTime = ts;
  fpsCount++; fpsTimer += dt;
  if (fpsTimer >= 1) { fps = fpsCount; fpsCount = 0; fpsTimer = 0; document.getElementById('fps').textContent = fps + ' fps'; }

  // Split into steps of <=0.05s so high speeds stay accurate
  const steps = Math.max(1, Math.ceil(dt / 0.05));
  const sdt = dt / steps;
  for (let i = 0; i < steps; i++) {
    if (!gameOver) {
      updateWave(sdt);
      updateEnemies(sdt);
      towers.forEach(t => towerShoot(t, sdt));
      updateBullets(sdt);
    }
    updateParticles(sdt);
  }
  draw();
  requestAnimationFrame(loop);
}

// Keep game logic running when the tab is hidden (rAF pauses in background tabs)
let hiddenInterval = null;
let lastHiddenTime = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    lastHiddenTime = performance.now();
    hiddenInterval = setInterval(() => {
      const now = performance.now();
      const dt = Math.min((now - lastHiddenTime) / 1000, 0.05) * gameSpeed;
      lastHiddenTime = now;
      lastTime = now;
      if (!gameOver) {
        updateWave(dt);
        updateEnemies(dt);
        towers.forEach(t => towerShoot(t, dt));
        updateBullets(dt);
      }
      updateParticles(dt);
    }, 50); // ~20 ticks/sec in background
  } else {
    clearInterval(hiddenInterval);
    hiddenInterval = null;
    // Reset lastTime so rAF doesn't see a huge gap
    lastTime = performance.now();
  }
});

// ── Init ──────────────────────────────────────────────────────────────────────
resize();
buildTowerButtons();
nextPlan = makeWavePlan(1); renderWavePreview();
updateGold();
requestAnimationFrame(ts => { lastTime = ts; requestAnimationFrame(loop); });
