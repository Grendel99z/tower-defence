// ── Monsters ──────────────────────────────────────────────────────────────────
// Shaded, animated creatures: each one has a walk cycle (legs/arms swing, body bobs),
// faces the direction it is walking, and reacts to burn / slow status.
// Coordinates inside each drawer are in "size units" (1 unit = enemy size), relative to
// the enemy's centre; K.X()/K.Y() convert them to screen pixels and mirror for facing.

function parseColor(c) {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const m = c.match(/[\d.]+/g);
  return [+m[0], +m[1], +m[2]];
}
function mixHex(a, b, t) {
  const A = parseColor(a), B = parseColor(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// ── Drawing helpers ──
function mLimb(K, pts, w, col) {
  const c = K.ctx, s = K.s;
  const path = (ox, oy) => {
    c.beginPath();
    pts.forEach(([ux, uy], i) => { const px = K.X(ux) + ox, py = K.Y(uy) + oy; i ? c.lineTo(px, py) : c.moveTo(px, py); });
  };
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = w * s + 1.8; path(0, 0); c.stroke();
  c.strokeStyle = shadeColor(col, -0.3); c.lineWidth = w * s; path(0, 0); c.stroke();
  c.strokeStyle = col; c.lineWidth = w * s * 0.62; path(-s * 0.03, -s * 0.03); c.stroke();
  c.strokeStyle = shadeColor(col, 0.32); c.lineWidth = Math.max(0.8, w * s * 0.2); path(-s * 0.07, -s * 0.06); c.stroke();
}

function mBlob(K, ux, uy, rx, ry, col, rot = 0) {
  const c = K.ctx, s = K.s, x = K.X(ux), y = K.Y(uy);
  const g = c.createRadialGradient(x - rx * s * 0.35, y - ry * s * 0.4, s * 0.04, x, y, Math.max(rx, ry) * s * 1.15);
  g.addColorStop(0, shadeColor(col, 0.38)); g.addColorStop(0.55, col); g.addColorStop(1, shadeColor(col, -0.5));
  c.fillStyle = g; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 1;
  c.beginPath(); c.ellipse(x, y, Math.abs(rx * s), Math.abs(ry * s), rot * K.f, 0, Math.PI * 2); c.fill(); c.stroke();
}

// Filled shape from a list of [ux,uy] points. Smooth (organic) unless o.sharp.
function mPoly(K, pts, col, o = {}) {
  const c = K.ctx;
  const P = pts.map(([a, b]) => [K.X(a), K.Y(b)]);
  let x0 = Infinity, x1 = -Infinity;
  P.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); });
  const g = c.createLinearGradient(x0, 0, x1 + 0.01, 0);
  g.addColorStop(0, shadeColor(col, 0.28)); g.addColorStop(0.45, col); g.addColorStop(1, shadeColor(col, -0.5));
  c.fillStyle = o.flat ? col : g;
  c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 1; c.lineJoin = 'round';
  c.beginPath();
  if (o.sharp) {
    P.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
  } else {
    const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(P[n - 1], P[0]);
    c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const p = P[i], m = mid(p, P[(i + 1) % n]); c.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
  }
  c.closePath(); c.fill();
  if (!o.noStroke) c.stroke();
}

function mLine(K, pts, col, w, alpha = 1) {
  const c = K.ctx;
  c.save(); c.globalAlpha = alpha; c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([ux, uy], i) => i ? c.lineTo(K.X(ux), K.Y(uy)) : c.moveTo(K.X(ux), K.Y(uy)));
  c.stroke(); c.restore();
}

function mGlow(K, ux, uy, r, col, a = 1) {
  const c = K.ctx, x = K.X(ux), y = K.Y(uy), R = r * K.s;
  c.save(); c.globalCompositeOperation = 'lighter';
  const g = c.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill(); c.restore();
}

function mEye(K, ux, uy, r, rgb, a = 1) {
  const c = K.ctx;
  mGlow(K, ux, uy, r * 2.6, `rgba(${rgb},A)`, 0.8 * a);
  c.fillStyle = `rgba(255,255,255,${0.9 * a})`;
  c.beginPath(); c.arc(K.X(ux), K.Y(uy), r * K.s * 0.55, 0, Math.PI * 2); c.fill();
}

function mCurve(p0, cp, p1, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
    out.push([a * p0[0] + b * cp[0] + d * p1[0], a * p0[1] + b * cp[1] + d * p1[1]]);
  }
  return out;
}

// Two legs with a walk cycle. o: { hx, hipY, stride, lift, w, col, boot, dragFar }
function mLegs(K, o) {
  const hipY = o.hipY ?? 0.25, stride = o.stride ?? 0.3, lift = o.lift ?? 0.16, w = o.w ?? 0.22;
  [1, 0].forEach(k => {
    const a = K.ph + k * Math.PI;
    const far = k === 1;
    const st = far && o.dragFar ? stride * 0.5 : stride;
    const up = far && o.dragFar ? 0 : Math.max(0, Math.cos(a));
    const hipX = (far ? -1 : 1) * o.hx;
    const fx = hipX + Math.sin(a) * st, fy = 0.95 - up * lift;
    const knee = [(hipX + fx) / 2 + 0.07, (hipY + fy) / 2 + 0.02];
    mLimb(K, [[hipX, hipY], knee, [fx, fy]], w, far ? mixHex(o.col, '#000000', 0.28) : o.col);
    mBlob(K, fx + 0.08, fy + 0.01, 0.17, 0.09, far ? mixHex(o.boot, '#000000', 0.25) : o.boot);
  });
}

// ── Zombie ────────────────────────────────────────────────────────────────────
function drawZombie(K) {
  const { ctx: c, ph, now, e, T, s } = K;
  const skin = T('#8aa274'), shirt = T('#6a5240'), pants = T('#3b3a4c');
  const bob = Math.abs(Math.sin(ph)) * 0.05;
  mLegs(K, { hx: 0.14, hipY: 0.3, stride: 0.2, lift: 0.08, w: 0.2, col: pants, boot: T('#2b2520'), dragFar: true });
  c.save(); c.translate(0, -bob * s);
  const sway = Math.sin(now * 3 + e.id * 9) * 0.05;
  mLimb(K, [[0.0, -0.45], [0.35, -0.5 + sway], [0.85, -0.46 + sway * 1.4]], 0.16, mixHex(skin, '#000000', 0.25));
  mPoly(K, [[0.05, -0.66], [0.4, -0.52], [0.38, -0.05], [0.3, 0.38], [-0.25, 0.4], [-0.34, -0.05], [-0.28, -0.5]], shirt);
  mPoly(K, [[-0.25, 0.36], [-0.15, 0.52], [-0.05, 0.38], [0.05, 0.54], [0.15, 0.4], [0.26, 0.52], [0.3, 0.36]], shirt, { sharp: true });
  mBlob(K, 0.18, -0.12, 0.13, 0.17, '#6a2a24');                         // open wound
  [-0.19, -0.12, -0.05].forEach(y => mLine(K, [[0.1, y], [0.26, y]], '#d8d0b8', 1.2));
  mLine(K, [[-0.3, 0.2], [0.34, 0.2]], '#2a2018', 2.2);
  mLimb(K, [[0.28, -0.5], [0.62, -0.42 + sway], [1.0, -0.34 + sway]], 0.17, skin);
  mBlob(K, 1.03, -0.34 + sway, 0.1, 0.08, mixHex(skin, '#000000', 0.15));
  // head: lolling forward, jaw hanging open
  const hx = 0.2, hy = -0.98;
  mBlob(K, hx, hy, 0.33, 0.35, skin);
  mBlob(K, hx - 0.28, hy + 0.02, 0.06, 0.1, mixHex(skin, '#000000', 0.1));
  mLine(K, [[hx - 0.2, hy - 0.28], [hx - 0.05, hy - 0.4], [hx + 0.1, hy - 0.3]], '#2a2018', 1.3, 0.9);  // sparse hair
  mBlob(K, hx + 0.1, hy - 0.04, 0.09, 0.09, '#1c1214');                 // sunken sockets
  mBlob(K, hx + 0.3, hy - 0.04, 0.09, 0.09, '#1c1214');
  c.fillStyle = '#e8e0b0'; c.beginPath(); c.arc(K.X(hx + 0.1), K.Y(hy - 0.04), s * 0.055, 0, 6.3); c.fill();
  mEye(K, hx + 0.3, hy - 0.04, 0.06, '255,60,40', 0.8);
  mBlob(K, hx + 0.2, hy + 0.2, 0.15, 0.09 + Math.sin(now * 4 + e.id) * 0.015, '#1a0c10');   // mouth
  c.fillStyle = '#d8d0a8';
  [-0.07, 0, 0.07].forEach(d => c.fillRect(K.X(hx + 0.2 + d) - 1, K.Y(hy + 0.13), 2, s * 0.05));
  c.restore();
}

// ── Dark elf (fast archer) ────────────────────────────────────────────────────
function drawDarkElf(K) {
  const { ctx: c, ph, now, T, s } = K;
  const skin = T('#c4b4d8'), armor = T('#35314f'), trim = T('#98a4c0'), cape = T('#232a48');
  const bob = Math.abs(Math.sin(ph)) * 0.07;
  mLegs(K, { hx: 0.1, hipY: 0.2, stride: 0.42, lift: 0.18, w: 0.17, col: T('#2a2640'), boot: T('#171626') });
  c.save(); c.translate(0, -bob * s);
  const wv = Math.sin(now * 6 + ph) * 0.07;
  mPoly(K, [[-0.1, -0.62], [-0.55 - wv, -0.25], [-0.78 - wv * 1.4, 0.35], [-0.6, 0.62 + wv], [-0.12, 0.45]], cape);   // cloak
  mPoly(K, [[-0.38, -0.78], [-0.22, -0.8], [-0.2, -0.3], [-0.36, -0.3]], '#4a3322', { sharp: true });           // quiver
  [-0.34, -0.28, -0.24].forEach(x => mLine(K, [[x, -0.78], [x + 0.02, -0.9]], '#d8d8f0', 2));
  mPoly(K, [[-0.22, -0.62], [0.2, -0.62], [0.24, -0.1], [0.14, 0.32], [-0.14, 0.32], [-0.24, -0.1]], armor);
  mPoly(K, [[0, -0.5], [0.07, -0.32], [0, -0.14], [-0.07, -0.32]], trim, { flat: true });
  mLine(K, [[-0.24, 0.18], [0.24, 0.18]], trim, 1.6);
  // bow arm + bow, drawn string
  const bowX = 0.78;
  mLimb(K, [[0.12, -0.52], [0.45, -0.52], [bowX - 0.02, -0.5]], 0.12, skin);
  mLine(K, mCurve([bowX, -1.12], [bowX + 0.3, -0.5], [bowX, 0.12], 10), '#6b4a2a', 2.6);
  mLine(K, [[bowX, -1.12], [0.42, -0.5], [bowX, 0.12]], '#e0e0f0', 0.9, 0.9);
  mLine(K, [[0.42, -0.5], [1.05, -0.5]], '#cfc7a0', 1.4);
  mPoly(K, [[1.05, -0.5], [0.97, -0.55], [0.97, -0.45]], '#c8d0e0', { flat: true, sharp: true });
  mLimb(K, [[-0.08, -0.5], [0.2, -0.42], [0.42, -0.5]], 0.12, mixHex(skin, '#000000', 0.2));
  // head, ears and flowing silver hair
  const hy = -0.98;
  mPoly(K, [[0.1, hy - 0.32], [-0.3, hy - 0.26], [-0.62 - wv, hy + 0.1], [-0.72 - wv * 1.6, hy + 0.6], [-0.36, hy + 0.3], [-0.08, hy + 0.1]], T('#dcdcf0'));
  mPoly(K, [[-0.12, hy - 0.04], [-0.56, hy - 0.2], [-0.16, hy + 0.12]], skin, { sharp: true });
  mBlob(K, 0.04, hy, 0.27, 0.31, skin);
  mPoly(K, [[0.06, hy - 0.36], [-0.28, hy - 0.3], [-0.2, hy - 0.12], [0.08, hy - 0.18], [0.3, hy - 0.2]], T('#dcdcf0'));
  mLine(K, [[0.1, hy - 0.12], [0.26, hy - 0.06]], '#251c36', 1.6);
  mEye(K, 0.17, hy - 0.02, 0.05, '190,110,255');
  mLine(K, [[0.1, hy + 0.17], [0.2, hy + 0.17]], '#6a4a7a', 1.2);
  c.restore();
}

// ── Ogre (slow bruiser) ───────────────────────────────────────────────────────
function drawOgre(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const skin = T('#b78c5e'), hide = T('#6b4a2a');
  const bob = Math.abs(Math.sin(ph)) * 0.045;
  mLegs(K, { hx: 0.24, hipY: 0.3, stride: 0.22, lift: 0.1, w: 0.34, col: hide, boot: T('#3a2a18') });
  c.save(); c.translate(0, -bob * s);
  mLimb(K, [[-0.3, -0.45], [-0.62, -0.1], [-0.6 + Math.sin(ph + 3) * 0.1, 0.3]], 0.3, mixHex(skin, '#000000', 0.22));
  mPoly(K, [[-0.5, -0.62], [0.1, -0.7], [0.62, -0.55], [0.7, 0.0], [0.62, 0.42], [0.0, 0.5], [-0.62, 0.4], [-0.7, -0.05]], skin);
  mBlob(K, 0.05, 0.12, 0.38, 0.3, mixHex(skin, '#ffffff', 0.12));    // belly
  mLine(K, [[-0.3, -0.1], [-0.05, 0.05]], '#8a5a3a', 1.4); mLine(K, [[0.25, 0.0], [0.4, 0.2]], '#8a5a3a', 1.4);  // scars
  mPoly(K, [[-0.66, 0.3], [0.66, 0.3], [0.6, 0.6], [-0.6, 0.6]], hide, { sharp: true });                        // loincloth
  mLine(K, [[-0.66, 0.32], [0.66, 0.32]], '#2a1c10', 2.6);
  mBlob(K, 0.04, 0.32, 0.09, 0.08, '#d8d0b8');                                                                   // skull buckle
  // club resting on shoulder
  const sw = Math.sin(ph) * 0.06;
  mLimb(K, [[0.4, -0.45], [0.7, -0.15], [0.78, 0.0]], 0.3, skin);
  mLimb(K, [[0.62, 0.12], [0.95, -0.6 + sw], [1.15, -1.2 + sw]], 0.2, '#7a5028');
  mBlob(K, 1.2, -1.28 + sw, 0.25, 0.3, '#6a4520', 0.4);
  [[-0.1, -0.25], [0.12, -0.3], [0.2, -0.1], [-0.2, -0.05]].forEach(([dx, dy]) =>
    mPoly(K, [[1.2 + dx, -1.28 + sw + dy], [1.2 + dx * 1.7, -1.28 + sw + dy * 1.7], [1.2 + dx + 0.04, -1.28 + sw + dy + 0.04]], '#a8a8b4', { sharp: true, flat: true }));
  // small head sunk between shoulders, big jaw
  const hx = 0.12, hy = -0.86;
  mPoly(K, [[hx - 0.3, hy + 0.05], [hx + 0.3, hy + 0.05], [hx + 0.34, hy + 0.3], [hx, hy + 0.4], [hx - 0.34, hy + 0.3]], mixHex(skin, '#000000', 0.08));
  mBlob(K, hx, hy, 0.33, 0.3, skin);
  mLine(K, [[hx - 0.25, hy - 0.3], [hx, hy - 0.4], [hx + 0.25, hy - 0.3]], '#3a2a1a', 3);
  mLine(K, [[hx - 0.2, hy - 0.1], [hx - 0.04, hy - 0.04]], '#2a1a10', 2); mLine(K, [[hx + 0.2, hy - 0.1], [hx + 0.04, hy - 0.04]], '#2a1a10', 2);
  mEye(K, hx - 0.12, hy, 0.05, '255,190,40'); mEye(K, hx + 0.12, hy, 0.05, '255,190,40');
  mBlob(K, hx, hy + 0.1, 0.1, 0.07, mixHex(skin, '#000000', 0.2));
  mPoly(K, [[hx - 0.22, hy + 0.2], [hx - 0.15, hy - 0.02], [hx - 0.1, hy + 0.2]], '#ece4c0', { sharp: true, flat: true });
  mPoly(K, [[hx + 0.22, hy + 0.2], [hx + 0.15, hy - 0.02], [hx + 0.1, hy + 0.2]], '#ece4c0', { sharp: true, flat: true });
  c.restore();
}

// ── Death knight (undead armoured elite) ──────────────────────────────────────
function drawDeathKnight(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const plate = T('#464e6c'), trim = T('#8a66d0'), cloth = T('#4a1230');
  const bob = Math.abs(Math.sin(ph)) * 0.05;
  mGlow(K, 0, 0.9, 1.1, 'rgba(120,40,200,A)', 0.3 + 0.1 * Math.sin(now * 3));
  mLegs(K, { hx: 0.17, hipY: 0.25, stride: 0.3, lift: 0.14, w: 0.26, col: plate, boot: T('#2c3248') });
  c.save(); c.translate(0, -bob * s);
  const wv = Math.sin(now * 5 + ph) * 0.08;
  mPoly(K, [[-0.12, -0.7], [-0.6 - wv, -0.3], [-0.85 - wv * 1.5, 0.4], [-0.7, 0.8 + wv], [-0.5, 0.6], [-0.4, 0.85], [-0.2, 0.55], [-0.1, 0.5]], cloth);
  mLimb(K, [[-0.2, -0.5], [-0.4, -0.15], [-0.3 + Math.sin(ph + 3) * 0.1, 0.2]], 0.22, mixHex(plate, '#000000', 0.25));
  mPoly(K, [[-0.34, -0.66], [0.34, -0.66], [0.38, -0.1], [0.26, 0.34], [-0.26, 0.34], [-0.38, -0.1]], plate);
  mLine(K, [[0, -0.6], [0, 0.3]], trim, 1.4); mLine(K, [[-0.3, 0.05], [0.3, 0.05]], trim, 1.2);
  mPoly(K, [[-0.27, 0.3], [0.27, 0.3], [0.3, 0.52], [0, 0.6], [-0.3, 0.52]], mixHex(plate, '#000000', 0.15));
  // pauldrons with spikes
  mBlob(K, -0.36, -0.6, 0.2, 0.15, plate); mBlob(K, 0.34, -0.6, 0.2, 0.15, plate);
  mPoly(K, [[0.28, -0.66], [0.4, -0.96], [0.46, -0.64]], trim, { sharp: true, flat: true });
  // greatsword
  const sa = Math.sin(ph) * 0.08;
  mLimb(K, [[0.3, -0.5], [0.58, -0.28], [0.72, -0.1 + sa]], 0.22, plate);
  mPoly(K, [[0.68, -0.18 + sa], [0.78, -0.16 + sa], [1.1, 0.95], [1.0, 1.0]], '#b0bad0', { sharp: true });
  mLine(K, [[0.73, -0.1 + sa], [1.04, 0.92]], 'rgba(170,110,255,0.85)', 1.4);
  mLine(K, [[0.58, -0.12 + sa], [0.9, -0.2 + sa]], '#c8a850', 3);
  // helmet with horns
  const hy = -0.98;
  [-1, 1].forEach(sd => mPoly(K, [[sd * 0.22, hy - 0.2], [sd * 0.5, hy - 0.34], [sd * 0.46, hy - 0.72], [sd * 0.34, hy - 0.4]], '#d8d2c0', { sharp: false }));
  mBlob(K, 0, hy, 0.3, 0.33, plate);
  mPoly(K, [[-0.22, hy + 0.0], [0.24, hy + 0.0], [0.2, hy + 0.26], [-0.18, hy + 0.26]], mixHex(plate, '#000000', 0.35), { sharp: true });
  mLine(K, [[-0.2, hy + 0.05], [0.22, hy + 0.05]], '#08060c', 3.2);
  mEye(K, 0.12, hy + 0.05, 0.05, '255,50,40'); mEye(K, -0.08, hy + 0.05, 0.05, '255,50,40');
  mLine(K, [[0, hy - 0.3], [0, hy + 0.0]], trim, 1.4);
  c.restore();
}

// ── Wraith (floating shade) ───────────────────────────────────────────────────
function drawWraith(K) {
  const { ctx: c, now, T, s, e } = K;
  const hover = Math.sin(now * 2.6 + e.id * 7) * 0.09 - 0.12;
  c.save(); c.translate(0, hover * s);
  mGlow(K, 0, -0.1, 1.3, 'rgba(90,180,255,A)', 0.28);
  c.globalAlpha = 0.88;
  const wob = i => Math.sin(now * 4 + i * 1.3 + e.id * 5) * 0.12 * (i / 6);
  const L = [], R = [];
  for (let i = 0; i <= 6; i++) { const y = 0.05 + i * 0.16; L.push([-0.5 + i * 0.03 + wob(i), y]); R.push([0.5 - i * 0.03 + wob(i + 2), y]); }
  const body = [[0, -1.0], [0.42, -0.85], [0.6, -0.3], ...R, ...L.reverse(), [-0.6, -0.3], [-0.42, -0.85]];
  const x0 = K.X(-0.7), x1 = K.X(0.7);
  const g = c.createLinearGradient(0, K.Y(-1), 0, K.Y(1.1));
  g.addColorStop(0, T('#6b82c0')); g.addColorStop(0.55, T('#3e5088')); g.addColorStop(1, 'rgba(40,60,120,0)');
  c.fillStyle = g; c.strokeStyle = 'rgba(160,210,255,0.45)'; c.lineWidth = 1;
  const P = body.map(([a, b]) => [K.X(a), K.Y(b)]); const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath(); const m0 = mid(P[n - 1], P[0]); c.moveTo(m0[0], m0[1]);
  for (let i = 0; i < n; i++) { const m = mid(P[i], P[(i + 1) % n]); c.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]); }
  c.closePath(); c.fill(); c.stroke();
  // hood hollow + eyes
  mBlob(K, 0.04, -0.62, 0.32, 0.34, '#0a0e22');
  mEye(K, -0.06, -0.62, 0.07, '90,255,255'); mEye(K, 0.16, -0.62, 0.07, '90,255,255');
  // wispy clawed arms
  const sw = Math.sin(now * 3 + e.id) * 0.1;
  mLine(K, mCurve([0.3, -0.3], [0.7, -0.2 + sw], [0.85, 0.15 + sw], 6), 'rgba(150,200,255,0.8)', 4);
  mLine(K, mCurve([-0.3, -0.3], [-0.65, -0.1 - sw], [-0.7, 0.25 - sw], 6), 'rgba(150,200,255,0.5)', 4);
  [-0.06, 0, 0.06].forEach(d => mLine(K, [[0.85, 0.15 + sw], [0.95 + d, 0.3 + sw + d]], 'rgba(220,240,255,0.9)', 1.2));
  c.globalAlpha = 1;
  c.restore();
}

// ── Skeleton warrior ──────────────────────────────────────────────────────────
function drawSkeleton(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const bone = T('#dcd5b6'), boneD = T('#9a926f');
  const bob = Math.abs(Math.sin(ph)) * 0.06;
  [1, 0].forEach(k => {      // thin bone legs
    const a = ph + k * Math.PI, hipX = (k ? -1 : 1) * 0.1;
    const fx = hipX + Math.sin(a) * 0.32, fy = 0.95 - Math.max(0, Math.cos(a)) * 0.16;
    const kn = [(hipX + fx) / 2 + 0.07, (0.3 + fy) / 2];
    const col = k ? boneD : bone;
    mLimb(K, [[hipX, 0.3], kn, [fx, fy]], 0.1, col);
    mBlob(K, kn[0], kn[1], 0.08, 0.08, col); mBlob(K, fx + 0.07, fy, 0.14, 0.06, col);
  });
  c.save(); c.translate(0, -bob * s);
  // shield arm (behind)
  mLimb(K, [[-0.15, -0.5], [-0.4, -0.3], [-0.42, -0.05]], 0.09, boneD);
  mBlob(K, -0.5, -0.05, 0.3, 0.34, '#6b4a2a');
  mBlob(K, -0.5, -0.05, 0.1, 0.1, '#9aa0ac');
  mLine(K, mCurve([-0.78, -0.05], [-0.5, -0.4], [-0.22, -0.05], 8), '#8a8f9c', 1.6);
  // spine, pelvis, ribcage
  mLine(K, [[0, -0.6], [0, 0.28]], bone, 3);
  mBlob(K, 0, 0.3, 0.2, 0.1, bone);
  mLine(K, [[-0.3, -0.6], [0.3, -0.6]], bone, 3.4);
  [0, 1, 2, 3].forEach(i => {
    const y = -0.48 + i * 0.15, w = 0.34 - i * 0.04;
    mLine(K, mCurve([0, y], [w * 0.9, y - 0.06], [w, y + 0.1], 6), bone, 2.2);
    mLine(K, mCurve([0, y], [-w * 0.9, y - 0.06], [-w, y + 0.1], 6), boneD, 2.2);
  });
  mLine(K, [[0, -0.55], [0, -0.1]], boneD, 2);
  mPoly(K, [[-0.22, 0.28], [0.22, 0.28], [0.3, 0.62], [0.08, 0.5], [-0.1, 0.65], [-0.26, 0.5]], '#5a1f22', { sharp: true });  // rag
  // sword arm
  const sa = Math.sin(ph) * 0.1;
  mLimb(K, [[0.15, -0.5], [0.42, -0.3], [0.6, -0.4 + sa]], 0.09, bone);
  mBlob(K, 0.6, -0.4 + sa, 0.07, 0.07, bone);
  mPoly(K, [[0.55, -0.44 + sa], [0.64, -0.44 + sa], [0.74, -1.2 + sa], [0.62, -1.28 + sa]], '#aab0bc', { sharp: true });
  mLine(K, [[0.48, -0.42 + sa], [0.72, -0.42 + sa]], '#7a5a2a', 3);
  // skull + chattering jaw
  const hy = -0.95, ch = Math.abs(Math.sin(now * 9 + e.id)) * 0.04;
  mBlob(K, 0.03, hy, 0.29, 0.31, bone);
  mPoly(K, [[-0.15, hy + 0.2], [0.2, hy + 0.2], [0.17, hy + 0.34 + ch], [-0.1, hy + 0.34 + ch]], bone, { sharp: true });
  [-0.07, 0.01, 0.09, 0.16].forEach(x => mLine(K, [[x, hy + 0.2], [x, hy + 0.27 + ch]], '#6a6450', 0.8));
  mBlob(K, -0.07, hy - 0.02, 0.09, 0.1, '#10101a'); mBlob(K, 0.16, hy - 0.02, 0.09, 0.1, '#10101a');
  mEye(K, -0.07, hy - 0.02, 0.045, '110,210,255'); mEye(K, 0.16, hy - 0.02, 0.045, '110,210,255');
  mPoly(K, [[0.04, hy + 0.06], [0.0, hy + 0.15], [0.09, hy + 0.15]], '#10101a', { sharp: true, flat: true });
  mLine(K, [[0.0, hy - 0.3], [0.04, hy - 0.2], [-0.02, hy - 0.12]], '#8a826a', 0.9);
  c.restore();
}

// ── Orc warrior ───────────────────────────────────────────────────────────────
function drawOrc(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const skin = T('#617f3a'), iron = T('#4c4c56');
  const bob = Math.abs(Math.sin(ph)) * 0.05;
  mLegs(K, { hx: 0.2, hipY: 0.28, stride: 0.28, lift: 0.13, w: 0.3, col: T('#4a3322'), boot: T('#2a1c12') });
  c.save(); c.translate(0, -bob * s);
  mLimb(K, [[-0.3, -0.5], [-0.58, -0.15], [-0.55 + Math.sin(ph + 3) * 0.12, 0.22]], 0.27, mixHex(skin, '#000000', 0.22));
  mPoly(K, [[-0.55, -0.65], [0.0, -0.7], [0.55, -0.65], [0.48, -0.1], [0.3, 0.38], [-0.3, 0.38], [-0.48, -0.1]], skin);
  mLine(K, [[-0.22, -0.4], [0, -0.28], [0.22, -0.4]], '#3f5624', 1.6);       // pecs
  [0, 1, 2].forEach(i => mLine(K, [[-0.12, -0.12 + i * 0.16], [0.12, -0.12 + i * 0.16]], '#3f5624', 1.2));
  mLine(K, [[-0.5, -0.62], [0.3, 0.3]], '#4a3020', 5);                         // harness strap
  mLine(K, [[0.5, -0.62], [-0.3, 0.3]], '#4a3020', 5);
  mPoly(K, [[-0.3, 0.32], [0.3, 0.32], [0.32, 0.7], [0, 0.6], [-0.32, 0.7]], '#7a2a20', { sharp: true });
  mLine(K, [[-0.3, 0.34], [0.3, 0.34]], '#2a1c10', 3);
  mLine(K, [[0.1, -0.3], [0.3, -0.25]], '#c02820', 2); mLine(K, [[0.1, -0.2], [0.3, -0.15]], '#c02820', 2);  // war paint
  mBlob(K, -0.46, -0.64, 0.25, 0.17, iron); mBlob(K, 0.44, -0.64, 0.25, 0.17, iron);
  mPoly(K, [[0.32, -0.72], [0.44, -1.02], [0.54, -0.7]], '#b8bcc8', { sharp: true, flat: true });
  mPoly(K, [[-0.54, -0.72], [-0.46, -1.0], [-0.34, -0.7]], '#b8bcc8', { sharp: true, flat: true });
  // war axe over the shoulder
  const sw = Math.sin(ph) * 0.07;
  mLimb(K, [[0.38, -0.5], [0.66, -0.25], [0.74, -0.05]], 0.25, skin);
  mLimb(K, [[0.62, 0.35], [0.8, -0.5 + sw], [0.92, -1.2 + sw]], 0.1, '#6a4a28');
  mPoly(K, [[0.9, -1.3 + sw], [1.35, -1.45 + sw], [1.42, -0.85 + sw], [1.15, -0.95 + sw], [0.92, -0.92 + sw]], '#a2a8b6');
  mLine(K, [[1.35, -1.43 + sw], [1.4, -0.87 + sw]], '#e8ecf4', 1.4);
  // head with tusks, mohawk
  const hx = 0.1, hy = -0.96;
  mPoly(K, [[hx - 0.3, hy - 0.3], [hx - 0.05, hy - 0.62], [hx + 0.25, hy - 0.3], [hx, hy - 0.28]], '#14100c');
  mPoly(K, [[hx - 0.33, hy + 0.05], [hx + 0.33, hy + 0.05], [hx + 0.36, hy + 0.3], [hx, hy + 0.4], [hx - 0.36, hy + 0.3]], mixHex(skin, '#000000', 0.08));
  mBlob(K, hx, hy, 0.35, 0.3, skin);
  mPoly(K, [[hx - 0.3, hy - 0.02], [hx - 0.52, hy - 0.2], [hx - 0.3, hy + 0.12]], skin, { sharp: true });
  mLine(K, [[hx - 0.22, hy - 0.14], [hx - 0.04, hy - 0.06]], '#1a2410', 2.2); mLine(K, [[hx + 0.22, hy - 0.14], [hx + 0.04, hy - 0.06]], '#1a2410', 2.2);
  mEye(K, hx - 0.12, hy - 0.02, 0.05, '255,60,40'); mEye(K, hx + 0.12, hy - 0.02, 0.05, '255,60,40');
  mBlob(K, hx, hy + 0.1, 0.08, 0.06, mixHex(skin, '#000000', 0.25));
  mPoly(K, [[hx - 0.2, hy + 0.3], [hx - 0.15, hy + 0.0], [hx - 0.08, hy + 0.3]], '#f0e8c4', { sharp: true, flat: true });
  mPoly(K, [[hx + 0.2, hy + 0.3], [hx + 0.15, hy + 0.0], [hx + 0.08, hy + 0.3]], '#f0e8c4', { sharp: true, flat: true });
  c.restore();
}

// ── Witch / hag ───────────────────────────────────────────────────────────────
function drawWitch(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const skin = T('#88a46c'), dress = T('#4a2a6a'), trim = T('#9a60d0');
  const bob = Math.abs(Math.sin(ph)) * 0.04, hem = Math.sin(ph) * 0.06;
  [0, 1].forEach(k => mBlob(K, (k ? -0.12 : 0.14) + Math.sin(ph + k * 3.14) * 0.15, 0.95, 0.15, 0.07, '#1a1220'));
  c.save(); c.translate(0, -bob * s);
  mPoly(K, [[0.0, -0.55], [0.4, -0.35], [0.5, 0.2], [0.58 + hem, 0.95], [0.2, 1.0], [-0.2, 0.94], [-0.58 - hem, 1.0], [-0.5, 0.2], [-0.38, -0.35]], dress);
  mLine(K, [[-0.55 - hem, 0.9], [0.55 + hem, 0.9]], trim, 1.6);
  mPoly(K, [[-0.4, -0.5], [0.4, -0.5], [0.3, -0.1], [-0.3, -0.1]], T('#2a1840'));                    // shawl
  mLine(K, [[-0.2, 0.2], [0.2, 0.2]], '#2a1840', 3);
  // staff + glowing orb
  const sw = Math.sin(now * 2 + e.id) * 0.03;
  mLine(K, [[0.8, 0.9], [0.85 + sw, -0.95]], '#6a4828', 3);
  mLine(K, mCurve([0.85 + sw, -0.95], [1.02, -1.15], [0.74 + sw, -1.18], 6), '#6a4828', 3);
  const pu = 0.7 + 0.3 * Math.sin(now * 4 + e.id);
  mGlow(K, 0.78 + sw, -1.12, 0.55, 'rgba(160,255,90,A)', 0.8 * pu);
  mBlob(K, 0.78 + sw, -1.12, 0.1, 0.1, '#c8ff90');
  mLimb(K, [[0.28, -0.4], [0.55, -0.25], [0.82 + sw, -0.2]], 0.13, skin);
  mLimb(K, [[-0.28, -0.4], [-0.45, -0.1], [-0.38, 0.05]], 0.13, mixHex(skin, '#000000', 0.2));
  // head: hooked nose, wart, stringy hair, bent hat
  const hy = -0.82;
  mPoly(K, [[-0.28, hy - 0.2], [-0.4, hy + 0.2], [-0.34, hy + 0.7], [-0.2, hy + 0.3]], T('#a8a8b0'));
  mBlob(K, 0.04, hy, 0.27, 0.3, skin);
  mPoly(K, [[0.2, hy - 0.04], [0.5, hy + 0.12], [0.36, hy + 0.2], [0.22, hy + 0.1]], skin, { sharp: false });
  mBlob(K, 0.4, hy + 0.2, 0.03, 0.03, '#4a3a2a');
  mLine(K, [[0.0, hy - 0.12], [0.2, hy - 0.06]], '#1a2410', 1.8);
  mEye(K, 0.1, hy - 0.02, 0.05, '170,255,70'); mEye(K, 0.26, hy - 0.02, 0.05, '170,255,70');
  mLine(K, [[0.12, hy + 0.2], [0.3, hy + 0.16]], '#3a2230', 1.4);
  mPoly(K, [[-0.48, hy - 0.22], [0.54, hy - 0.2], [0.3, hy - 0.34], [-0.3, hy - 0.34]], T('#241638'));   // brim
  mPoly(K, [[-0.28, hy - 0.3], [0.3, hy - 0.3], [0.2, hy - 0.8], [0.05, hy - 1.0], [0.2, hy - 1.16], [-0.1, hy - 0.84]], T('#2e1c4a'));
  mLine(K, [[-0.27, hy - 0.4], [0.28, hy - 0.4]], '#d0a020', 3);
  c.restore();
}

// ── Troll ─────────────────────────────────────────────────────────────────────
function drawTroll(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const skin = T('#5f7c54'), belly = T('#7c9468'), moss = T('#3f7a35');
  const bob = Math.abs(Math.sin(ph)) * 0.04;
  mLegs(K, { hx: 0.26, hipY: 0.38, stride: 0.2, lift: 0.08, w: 0.34, col: mixHex(skin, '#000000', 0.1), boot: T('#4a5a40') });
  c.save(); c.translate(0, -bob * s);
  // long knuckle-dragging arms
  mLimb(K, [[-0.3, -0.45], [-0.7, 0.0], [-0.62 + Math.sin(ph + 3) * 0.12, 0.6]], 0.3, mixHex(skin, '#000000', 0.22));
  mBlob(K, -0.62 + Math.sin(ph + 3) * 0.12, 0.66, 0.15, 0.12, mixHex(skin, '#000000', 0.2));
  mPoly(K, [[-0.4, -0.7], [0.2, -0.78], [0.66, -0.55], [0.74, 0.1], [0.62, 0.55], [0.0, 0.6], [-0.66, 0.5], [-0.76, -0.1]], skin);
  mBlob(K, 0.08, 0.15, 0.4, 0.34, belly);
  [[-0.4, -0.2, 0.1], [0.4, -0.3, 0.12], [-0.1, 0.4, 0.09], [0.5, 0.2, 0.1]].forEach(([x, y, r]) => mBlob(K, x, y, r, r * 0.7, moss));   // moss
  [[-0.2, -0.45], [0.3, -0.05], [-0.45, 0.2]].forEach(([x, y]) => mBlob(K, x, y, 0.04, 0.04, mixHex(skin, '#000000', 0.3)));         // warts
  mPoly(K, [[-0.55, 0.38], [0.6, 0.38], [0.5, 0.8], [0.2, 0.68], [0, 0.82], [-0.25, 0.7], [-0.5, 0.8]], '#6a5238', { sharp: true });
  mLine(K, [[-0.55, 0.4], [0.6, 0.4]], '#3a2a18', 3);
  mBlob(K, 0.1, 0.5, 0.06, 0.06, '#e0d8b8');
  // tree-trunk club
  const sw = Math.sin(ph) * 0.06;
  mLimb(K, [[0.4, -0.45], [0.75, -0.2], [0.82, 0.05]], 0.3, skin);
  mLimb(K, [[0.7, 0.25], [1.0, -0.5 + sw], [1.12, -1.3 + sw]], 0.26, '#6a4a2a');
  mLimb(K, [[1.0, -0.6 + sw], [1.25, -0.72 + sw]], 0.1, '#6a4a2a');
  mBlob(K, 1.3, -0.76 + sw, 0.14, 0.08, moss, 0.4);
  mBlob(K, 1.14, -1.36 + sw, 0.14, 0.1, moss, -0.3);
  // big head, nose bulb, tusks, droopy ears
  const hx = 0.22, hy = -0.9;
  mPoly(K, [[hx - 0.35, hy + 0.0], [hx + 0.38, hy], [hx + 0.42, hy + 0.3], [hx, hy + 0.42], [hx - 0.38, hy + 0.3]], mixHex(skin, '#000000', 0.08));
  mBlob(K, hx, hy, 0.4, 0.34, skin);
  mPoly(K, [[hx - 0.34, hy - 0.04], [hx - 0.7, hy + 0.12], [hx - 0.62, hy + 0.34], [hx - 0.32, hy + 0.1]], skin);
  mBlob(K, hx + 0.12, hy + 0.12, 0.16, 0.12, mixHex(skin, '#ffffff', 0.12));
  mBlob(K, hx + 0.1, hy + 0.15, 0.03, 0.03, '#1a2014'); mBlob(K, hx + 0.2, hy + 0.15, 0.03, 0.03, '#1a2014');
  mLine(K, [[hx - 0.2, hy - 0.2], [hx - 0.02, hy - 0.1]], '#2a3a22', 2.4); mLine(K, [[hx + 0.3, hy - 0.2], [hx + 0.1, hy - 0.1]], '#2a3a22', 2.4);
  mEye(K, hx - 0.1, hy - 0.04, 0.05, '255,215,50'); mEye(K, hx + 0.2, hy - 0.04, 0.05, '255,215,50');
  mPoly(K, [[hx - 0.18, hy + 0.34], [hx - 0.12, hy + 0.05], [hx - 0.04, hy + 0.34]], '#e4dcb4', { sharp: true, flat: true });
  mPoly(K, [[hx + 0.3, hy + 0.34], [hx + 0.25, hy + 0.05], [hx + 0.17, hy + 0.34]], '#e4dcb4', { sharp: true, flat: true });
  mLine(K, [[hx - 0.2, hy - 0.34], [hx - 0.1, hy - 0.5]], '#2a2a22', 1.2); mLine(K, [[hx + 0.05, hy - 0.36], [hx + 0.08, hy - 0.52]], '#2a2a22', 1.2);
  c.restore();
}

// ── Stone giant (tanky) ───────────────────────────────────────────────────────
function drawGiant(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const rock = T('#8b8f9c'), rockD = T('#5c6070'), lava = '#ff8a20';
  const bob = Math.abs(Math.sin(ph)) * 0.04, pu = 0.6 + 0.4 * Math.sin(now * 2.5 + e.id);
  mLegs(K, { hx: 0.28, hipY: 0.35, stride: 0.2, lift: 0.07, w: 0.4, col: rockD, boot: T('#4a4e5c') });
  c.save(); c.translate(0, -bob * s);
  mLimb(K, [[-0.4, -0.55], [-0.75, -0.1], [-0.7 + Math.sin(ph + 3) * 0.1, 0.35]], 0.38, mixHex(rock, '#000000', 0.25));
  mBlob(K, -0.7 + Math.sin(ph + 3) * 0.1, 0.45, 0.22, 0.2, mixHex(rock, '#000000', 0.25));
  mPoly(K, [[-0.6, -0.8], [0.0, -0.86], [0.6, -0.8], [0.74, -0.1], [0.55, 0.5], [-0.55, 0.5], [-0.74, -0.1]], rock, { sharp: true });
  mPoly(K, [[-0.4, -0.5], [0.0, -0.55], [0.4, -0.5], [0.3, 0.1], [-0.3, 0.1]], rockD, { sharp: true });
  // glowing lava cracks
  c.save(); c.globalCompositeOperation = 'lighter';
  [[[-0.1, -0.55], [0.05, -0.3], [-0.12, -0.05], [0.04, 0.25]], [[0.3, -0.4], [0.2, -0.1], [0.34, 0.2]], [[-0.45, -0.3], [-0.3, 0.0]]].forEach(p =>
    mLine(K, p, `rgba(255,140,30,${0.55 + 0.35 * pu})`, 2));
  c.restore();
  mBlob(K, -0.55, -0.8, 0.3, 0.22, rock); mBlob(K, 0.55, -0.8, 0.3, 0.22, rock);
  mBlob(K, -0.7, -0.88, 0.08, 0.06, '#4a7a3a'); mBlob(K, 0.5, -0.92, 0.07, 0.05, '#4a7a3a');
  mLimb(K, [[0.4, -0.55], [0.8, -0.2], [0.9, 0.2]], 0.38, rock);
  mBlob(K, 0.92, 0.3, 0.23, 0.2, rock);
  // blocky head with glowing eyes
  const hy = -1.15;
  mPoly(K, [[-0.28, hy - 0.25], [0.28, hy - 0.25], [0.32, hy + 0.2], [-0.32, hy + 0.2]], rock, { sharp: true });
  mPoly(K, [[-0.28, hy - 0.25], [0.28, hy - 0.25], [0.24, hy - 0.1], [-0.24, hy - 0.1]], mixHex(rock, '#ffffff', 0.15), { sharp: true, flat: true });
  mEye(K, -0.1, hy, 0.07, '255,150,40'); mEye(K, 0.12, hy, 0.07, '255,150,40');
  mLine(K, [[-0.2, hy + 0.12], [0.2, hy + 0.12]], '#2a2a34', 2);
  c.restore();
}

// ── Grim reaper ───────────────────────────────────────────────────────────────
function drawReaper(K) {
  const { ctx: c, now, T, s, e } = K;
  const hover = Math.sin(now * 2.2 + e.id * 3) * 0.08 - 0.1;
  mGlow(K, 0, 0.95, 1.1, 'rgba(120,30,170,A)', 0.35);
  c.save(); c.translate(0, hover * s);
  const robe = T('#14142a');
  const wob = i => Math.sin(now * 3 + i * 1.2 + e.id) * 0.09;
  const hemPts = []; for (let i = 0; i <= 6; i++) hemPts.push([0.62 - i * 0.2, 1.0 + (i % 2 ? 0.16 : 0) + wob(i)]);
  mPoly(K, [[0.0, -0.9], [0.5, -0.6], [0.68, 0.2], ...hemPts, [-0.68, 0.2], [-0.5, -0.6]], robe);
  mLine(K, [[0.5, -0.5], [0.62, 0.3], [0.58, 0.95]], '#6a4aa0', 1.4, 0.7);
  mLine(K, [[-0.5, -0.5], [-0.62, 0.3], [-0.58, 0.95]], '#6a4aa0', 1.4, 0.7);
  // scythe
  const sw = Math.sin(now * 2 + e.id) * 0.05;
  mLine(K, [[0.9, 1.0], [0.8 + sw, -1.15]], '#3e2c18', 3.2);
  const blade = mCurve([0.8 + sw, -1.15], [1.6, -1.75 + sw], [0.35 + sw, -1.35], 12);
  mLine(K, blade, '#cfd8e4', 3.2);
  mLine(K, blade, 'rgba(180,220,255,0.6)', 1.4);
  // bony hands
  mLimb(K, [[0.3, -0.4], [0.6, -0.4], [0.82, -0.3]], 0.1, '#bdb69a');
  mLimb(K, [[-0.3, -0.4], [-0.5, -0.1], [-0.2, 0.0]], 0.1, '#8c866f');
  // hood + skull face
  const hy = -0.88;
  mPoly(K, [[0, hy - 0.62], [0.36, hy - 0.2], [0.42, hy + 0.2], [0, hy + 0.34], [-0.42, hy + 0.2], [-0.36, hy - 0.2]], robe);
  mBlob(K, 0.03, hy + 0.04, 0.26, 0.3, '#0a0610');
  mBlob(K, 0.03, hy + 0.0, 0.17, 0.2, '#b9b39c', 0);
  mBlob(K, -0.04, hy - 0.02, 0.06, 0.07, '#0a0610'); mBlob(K, 0.12, hy - 0.02, 0.06, 0.07, '#0a0610');
  mEye(K, -0.04, hy - 0.02, 0.05, '255,60,60'); mEye(K, 0.12, hy - 0.02, 0.05, '255,60,60');
  [0, 1, 2, 3].forEach(i => mLine(K, [[-0.04 + i * 0.06, hy + 0.14], [-0.04 + i * 0.06, hy + 0.2]], '#3a3226', 0.9));
  c.restore();
}

// ── Bosses ────────────────────────────────────────────────────────────────────
function hslHex(h, s, l) {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}

// Rotating ring of element orbs: every boss carries all six elements
function drawBossAura(ctx, e) {
  const x = e.x, y = e.y, s = e.size, t = performance.now() / 800;
  const cols = ['#e05020', '#3080c8', '#f0d858', '#886040', '#6030a8', '#30a840'];
  const icons = ['\u{1F525}', '\u{1F4A7}', '✨', '\u{1FAA8}', '\u{1F311}', '\u{1F33F}'];
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + t;
    const rx = x + Math.cos(a) * s * 1.55, ry = y - s * 0.2 + Math.sin(a) * s * 1.2;
    const orb = ctx.createRadialGradient(rx, ry, 0, rx, ry, s * 0.32);
    orb.addColorStop(0, cols[i] + 'ee'); orb.addColorStop(1, cols[i] + '00');
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(rx, ry, s * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${s * 0.34}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icons[i], rx, ry);
  }
  ctx.strokeStyle = `hsl(${(t * 60) % 360},100%,65%)`; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.3;
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.2, s * 1.55, s * 1.2, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// ── Dragon (wave 5) ──
function drawDragon(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const scale = T('#b83424'), scaleD = T('#7a1c14'), belly = T('#e2a65a'), mem = T('#8a2222');
  const bob = Math.abs(Math.sin(ph)) * 0.04, fl = Math.sin(now * 3.2);
  const wing = (dx, dy, k, alpha) => {
    c.save(); c.globalAlpha = alpha;
    const tip = [[0.15 + dx, -0.5 + dy], [-0.1 + dx, -1.25 * k + dy - fl * 0.55], [-0.7 + dx, -1.65 * k + dy - fl * 0.8],
      [-1.05 + dx, -1.15 * k + dy - fl * 0.55], [-0.85 + dx, -0.95 + dy - fl * 0.3], [-0.65 + dx, -0.78 + dy - fl * 0.2],
      [-0.5 + dx, -0.62 + dy], [-0.2 + dx, -0.5 + dy]];
    mPoly(K, tip, mem, { sharp: true });
    [[-0.7, -1.65], [-1.05, -1.15], [-0.85, -0.95]].forEach(([tx, ty]) =>
      mLine(K, [[0.0 + dx, -0.6 + dy], [tx * 1 + dx, ty * (ty < -1 ? k : 1) + dy - fl * (tx < -0.9 ? 0.55 : 0.8)]], T('#5a1212'), 2));
    c.restore();
  };
  // far wing + far legs
  wing(0.22, -0.08, 0.85, 0.75);
  // tail
  const ts = Math.sin(now * 2 + e.id) * 0.14;
  mLimb(K, [[-0.55, 0.0], [-1.1, 0.2 + ts * 0.5], [-1.65, 0.1 + ts], [-2.1, 0.35 + ts * 1.3]], 0.28, scale);
  mPoly(K, [[-2.1, 0.35 + ts * 1.3], [-2.4, 0.18 + ts * 1.4], [-2.28, 0.4 + ts * 1.4], [-2.4, 0.6 + ts * 1.4]], scaleD, { sharp: true });
  const leg = (hx, k, far) => {
    const a = ph + k * Math.PI, fx = hx + Math.sin(a) * 0.22, fy = 0.95 - Math.max(0, Math.cos(a)) * 0.14;
    const col = far ? mixHex(scale, '#000000', 0.3) : scale;
    mLimb(K, [[hx, 0.2], [(hx + fx) / 2 + 0.1, 0.55], [fx, fy]], 0.26, col);
    [-0.06, 0.02, 0.1].forEach(d => mLine(K, [[fx + d, fy], [fx + d + 0.1, fy + 0.04]], '#e8e0c8', 1.6));
  };
  leg(-0.45, 1, true); leg(0.4, 0, true);
  c.save(); c.translate(0, -bob * s);
  // body
  mPoly(K, [[-0.75, -0.15], [-0.45, -0.58], [0.2, -0.64], [0.7, -0.42], [0.74, 0.1], [0.4, 0.5], [-0.2, 0.55], [-0.65, 0.32]], scale);
  mPoly(K, [[-0.6, 0.3], [-0.2, 0.52], [0.4, 0.46], [0.66, 0.12], [0.4, 0.22], [-0.1, 0.32]], belly);
  for (let i = 0; i < 6; i++) mPoly(K, [[-0.6 + i * 0.2, -0.45 - Math.abs(i - 2.5) * -0.02 - 0.12], [-0.5 + i * 0.2, -0.78], [-0.4 + i * 0.2, -0.5 - 0.1]], scaleD, { sharp: true, flat: true });
  [[-0.3, -0.1], [0.05, -0.2], [0.35, -0.05], [-0.05, 0.1]].forEach(([x, y]) => mBlob(K, x, y, 0.1, 0.07, mixHex(scale, '#ffffff', 0.12)));
  c.restore();
  leg(-0.45, 0, false); leg(0.4, 1, false);
  c.save(); c.translate(0, -bob * s);
  // neck + head
  mLimb(K, [[0.5, -0.4], [0.82, -0.75], [0.95, -1.0]], 0.4, scale);
  const hy = -1.05, jaw = 0.1 + 0.07 * Math.sin(now * 2.2 + e.id);
  [[0.85, 0.55, -0.4], [0.7, 0.42, -0.25]].forEach(([hx, ex, ey], i) =>
    mPoly(K, [[hx, hy - 0.12], [hx - 0.35, hy - 0.5 - i * 0.12], [hx - 0.3, hy - 0.2 + i * 0.1]], '#e0d8c0', { sharp: false }));
  mPoly(K, [[0.8, hy - 0.2], [1.15, hy - 0.22], [1.6, hy - 0.08], [1.64, hy + 0.06], [1.2, hy + 0.08], [0.82, hy + 0.12]], scale);
  mPoly(K, [[0.85, hy + 0.1], [1.2, hy + 0.1 + jaw * 0.4], [1.58, hy + 0.1 + jaw], [1.2, hy + 0.3 + jaw], [0.9, hy + 0.3]], scaleD);
  [1.2, 1.32, 1.44, 1.54].forEach(x => mPoly(K, [[x, hy + 0.08], [x + 0.03, hy + 0.2], [x - 0.03, hy + 0.08]], '#f4eed8', { sharp: true, flat: true }));
  mEye(K, 1.0, hy - 0.1, 0.07, '255,170,40');
  mLine(K, [[0.95, hy - 0.2], [1.1, hy - 0.14]], '#2a0808', 2);
  const f2 = 0.6 + 0.4 * Math.sin(now * 9);
  mGlow(K, 1.7, hy + 0.1, 0.45, 'rgba(255,130,30,A)', 0.55 * f2);
  c.restore();
  wing(0, 0, 1, 0.92);
}

// ── Lich King (wave 10) ──
function drawLichKing(K) {
  const { ctx: c, now, T, s, e } = K;
  const robe = T('#35186a'), gold = T('#d0b058'), bone = T('#dcd8c2');
  const hover = Math.sin(now * 1.8 + e.id * 3) * 0.08 - 0.1;
  // rune circle on the ground
  c.save(); c.globalCompositeOperation = 'lighter';
  c.strokeStyle = 'rgba(110,255,150,0.55)'; c.lineWidth = 1.6;
  c.beginPath(); c.ellipse(e.x, K.Y(0.98), s * 0.95, s * 0.26, 0, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 + now * 0.8;
    c.fillStyle = 'rgba(140,255,170,0.85)';
    c.beginPath(); c.arc(e.x + Math.cos(a) * s * 0.95, K.Y(0.98) + Math.sin(a) * s * 0.26, 2, 0, 7); c.fill();
  }
  c.restore();
  mGlow(K, 0, 0.1, 1.5, 'rgba(70,255,140,A)', 0.2);
  c.save(); c.translate(0, hover * s);
  const wv = i => Math.sin(now * 2.6 + i * 1.3 + e.id) * 0.08;
  mPoly(K, [[-0.15, -0.8], [-0.7 - wv(1), -0.3], [-0.95 - wv(2), 0.5], [-0.8, 1.05 + wv(3)], [-0.5, 0.9], [-0.2, 1.1], [-0.1, 0.5]], T('#1c0c3a'));   // cape
  const hem = []; for (let i = 0; i <= 6; i++) hem.push([0.7 - i * 0.233, 1.0 + (i % 2 ? 0.17 : 0) + wv(i)]);
  mPoly(K, [[0, -0.85], [0.55, -0.6], [0.72, 0.2], ...hem, [-0.72, 0.2], [-0.55, -0.6]], robe);
  mPoly(K, [[-0.12, -0.7], [0.12, -0.7], [0.18, 0.6], [-0.18, 0.6]], '#0a0616', { flat: true });
  [-0.5, -0.36, -0.22, -0.08].forEach((y, i) => mLine(K, [[-0.1 + i * 0.01, y], [0.1 - i * 0.01, y]], 'rgba(130,255,170,0.9)', 1.6));
  mLine(K, [[-0.12, -0.7], [-0.18, 0.7]], gold, 2); mLine(K, [[0.12, -0.7], [0.18, 0.7]], gold, 2);
  mLine(K, [[-0.72, 0.85], [0.72, 0.85]], gold, 1.6, 0.8);
  // spiked bone pauldrons
  [-1, 1].forEach(sd => {
    mBlob(K, sd * 0.5, -0.62, 0.22, 0.14, bone);
    mPoly(K, [[sd * 0.4, -0.7], [sd * 0.52, -1.05], [sd * 0.6, -0.68]], bone, { sharp: true, flat: true });
  });
  // far hand with magic, near hand with staff
  mLimb(K, [[-0.45, -0.55], [-0.78, -0.35], [-0.85, -0.05]], 0.16, mixHex(robe, '#000000', 0.2));
  const sp = now * 3;
  for (let i = 0; i < 4; i++) mGlow(K, -0.85 + Math.cos(sp + i * 1.57) * 0.18, -0.05 + Math.sin(sp + i * 1.57) * 0.18, 0.25, 'rgba(120,255,160,A)', 0.8);
  mLimb(K, [[0.45, -0.55], [0.78, -0.35], [0.88, -0.2]], 0.18, robe);
  mBlob(K, 0.9, -0.2, 0.09, 0.08, bone);
  mLine(K, [[0.92, 1.0], [0.92, -1.35]], '#2a2230', 4);
  mLine(K, mCurve([0.92, -1.3], [0.55, -1.5], [0.6, -1.75], 6), '#2a2230', 3);
  mLine(K, mCurve([0.92, -1.3], [1.3, -1.5], [1.24, -1.75], 6), '#2a2230', 3);
  const fp = 0.7 + 0.3 * Math.sin(now * 7 + e.id);
  mGlow(K, 0.92, -1.62, 0.7, 'rgba(100,255,150,A)', 0.8 * fp);
  mBlob(K, 0.92, -1.58, 0.14, 0.15, bone);
  mBlob(K, 0.88, -1.6, 0.03, 0.04, '#06120a'); mBlob(K, 0.97, -1.6, 0.03, 0.04, '#06120a');
  // skull face with iron crown
  const hy = -0.98;
  mPoly(K, [[0, hy - 0.36], [0.34, hy - 0.2], [0.4, hy + 0.2], [0, hy + 0.34], [-0.4, hy + 0.2], [-0.34, hy - 0.2]], T('#1c0c3a'));
  mBlob(K, 0.02, hy + 0.02, 0.24, 0.28, bone);
  mBlob(K, -0.08, hy - 0.02, 0.07, 0.09, '#06120a'); mBlob(K, 0.12, hy - 0.02, 0.07, 0.09, '#06120a');
  mEye(K, -0.08, hy - 0.02, 0.06, '110,255,160'); mEye(K, 0.12, hy - 0.02, 0.06, '110,255,160');
  mPoly(K, [[0.02, hy + 0.06], [-0.02, hy + 0.14], [0.07, hy + 0.14]], '#06120a', { sharp: true, flat: true });
  [0, 1, 2, 3, 4].forEach(i => mLine(K, [[-0.08 + i * 0.05, hy + 0.17], [-0.08 + i * 0.05, hy + 0.24]], '#4a4638', 0.9));
  mPoly(K, [[-0.3, hy - 0.2], [-0.3, hy - 0.62], [-0.16, hy - 0.4], [-0.06, hy - 0.72], [0.06, hy - 0.4], [0.18, hy - 0.72], [0.28, hy - 0.4], [0.34, hy - 0.62], [0.34, hy - 0.2]], gold, { sharp: true });
  mGlow(K, 0.02, hy - 0.36, 0.3, 'rgba(255,60,90,A)', 0.8); mBlob(K, 0.02, hy - 0.34, 0.05, 0.05, '#ff5070');
  c.restore();
}

// ── Titan (wave 15) ──
function drawTitan(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const arm = T('#2a7c6a'), armD = T('#16463c'), rock = T('#7a8088'), gem = '110,255,230';
  const bob = Math.abs(Math.sin(ph)) * 0.05, pu = 0.6 + 0.4 * Math.sin(now * 2.4 + e.id);
  mLegs(K, { hx: 0.3, hipY: 0.3, stride: 0.2, lift: 0.08, w: 0.44, col: arm, boot: T('#10302a') });
  c.save(); c.translate(0, -bob * s);
  mLimb(K, [[-0.45, -0.55], [-0.85, -0.1], [-0.8 + Math.sin(ph + 3) * 0.1, 0.4]], 0.4, armD);
  mBlob(K, -0.8 + Math.sin(ph + 3) * 0.1, 0.5, 0.22, 0.2, rock);
  mPoly(K, [[-0.62, -0.78], [0.0, -0.86], [0.62, -0.78], [0.78, -0.1], [0.5, 0.45], [-0.5, 0.45], [-0.78, -0.1]], arm, { sharp: true });
  mPoly(K, [[-0.4, -0.5], [0.0, -0.58], [0.4, -0.5], [0.3, 0.1], [-0.3, 0.1]], armD, { sharp: true });
  [-0.05, 0.15, 0.3].forEach(y => mLine(K, [[-0.4, y], [0.4, y]], '#0e2a24', 1.6));
  mGlow(K, 0.0, -0.22, 0.6, `rgba(${gem},A)`, 0.7 * pu);
  mBlob(K, 0.0, -0.22, 0.14, 0.14, '#b8fff0');
  mPoly(K, [[-0.5, 0.4], [0.5, 0.4], [0.42, 0.7], [0, 0.62], [-0.42, 0.7]], T('#8a6a30'), { sharp: true });
  // mossy boulder pauldrons
  mBlob(K, -0.64, -0.82, 0.34, 0.26, rock); mBlob(K, 0.6, -0.82, 0.34, 0.26, rock);
  mBlob(K, -0.74, -0.96, 0.12, 0.07, '#4a8a3a'); mBlob(K, 0.5, -1.02, 0.1, 0.06, '#4a8a3a');
  // maul over the shoulder
  const sw = Math.sin(ph) * 0.05;
  mLimb(K, [[0.5, -0.55], [0.9, -0.25], [1.0, 0.0]], 0.4, arm);
  mBlob(K, 1.02, 0.08, 0.2, 0.18, armD);
  mLimb(K, [[0.9, 0.5], [1.1, -0.5 + sw], [1.3, -1.35 + sw]], 0.16, '#5a4028');
  mPoly(K, [[0.98, -1.4 + sw], [1.7, -1.62 + sw], [1.78, -1.0 + sw], [1.1, -0.82 + sw]], rock, { sharp: true });
  mLine(K, [[1.15, -1.3 + sw], [1.6, -1.45 + sw]], `rgba(${gem},${0.5 + 0.4 * pu})`, 2);
  mLine(K, [[1.2, -1.1 + sw], [1.65, -1.2 + sw]], `rgba(${gem},${0.5 + 0.4 * pu})`, 2);
  // crested helm
  const hy = -1.2;
  mPoly(K, [[-0.05, hy - 0.3], [0.1, hy - 0.8], [0.3, hy - 0.3]], '#c8a850', { sharp: false });
  mPoly(K, [[-0.34, hy - 0.2], [0.34, hy - 0.2], [0.38, hy + 0.25], [-0.38, hy + 0.25]], arm, { sharp: true });
  mPoly(K, [[-0.3, hy - 0.04], [0.32, hy - 0.04], [0.28, hy + 0.12], [-0.26, hy + 0.12]], '#05100d', { sharp: true, flat: true });
  mEye(K, -0.1, hy + 0.04, 0.07, gem); mEye(K, 0.14, hy + 0.04, 0.07, gem);
  mLine(K, [[0.02, hy - 0.2], [0.02, hy + 0.25]], armD, 2);
  c.restore();
}

// ── Chaos Lord (wave 20) ──
function drawChaosLord(K) {
  const { ctx: c, ph, now, T, s, e } = K;
  const H = off => hslHex(now * 60 + off, 100, 62);
  const flesh = T('#8c1858'), fleshD = T('#4a0c30');
  const bob = Math.abs(Math.sin(ph)) * 0.05;
  mGlow(K, 0, -0.2, 1.8, 'rgba(200,60,200,A)', 0.22);
  // wings of dark energy
  const fl = Math.sin(now * 2.6);
  [[0, 1], [0.25, 0.8]].forEach(([dx, k], i) => {
    c.save(); c.globalAlpha = i ? 0.7 : 0.95;
    const w = [[0.1 + dx, -0.6], [-0.3 + dx, -1.4 * k - fl * 0.4], [-1.0 + dx, -1.9 * k - fl * 0.6], [-1.35 + dx, -1.2 * k - fl * 0.4], [-1.0 + dx, -0.9], [-0.7 + dx, -0.4], [-0.2 + dx, -0.3]];
    mPoly(K, w, '#1c0a30', { sharp: true });
    c.restore();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let j = 0; j < w.length - 1; j++) mLine(K, [w[j], w[j + 1]], H(j * 50), 1.8, 0.8);
    c.restore();
  });
  // writhing chaos tendrils
  for (let i = 0; i < 4; i++) {
    const sw = Math.sin(now * 3 + i * 1.7) * 0.25;
    c.save(); c.globalCompositeOperation = 'lighter';
    mLine(K, mCurve([-0.2, 0.3], [-0.8 - i * 0.12, 0.5 + sw], [-1.1 - i * 0.15, 0.1 + sw * 1.5 + i * 0.15], 8), H(i * 90), 2.4, 0.75);
    c.restore();
  }
  mLegs(K, { hx: 0.22, hipY: 0.3, stride: 0.26, lift: 0.14, w: 0.34, col: fleshD, boot: T('#14040e') });
  c.save(); c.translate(0, -bob * s);
  mLimb(K, [[-0.4, -0.5], [-0.8, -0.2], [-0.82 + Math.sin(ph + 3) * 0.1, 0.25]], 0.3, mixHex(flesh, '#000000', 0.25));
  [-0.06, 0.02, 0.1].forEach(d => mPoly(K, [[-0.82 + d, 0.3], [-0.8 + d, 0.52], [-0.74 + d, 0.3]], '#e8dcc8', { sharp: true, flat: true }));
  mPoly(K, [[-0.55, -0.7], [0.0, -0.78], [0.55, -0.7], [0.62, -0.1], [0.4, 0.4], [-0.4, 0.4], [-0.62, -0.1]], flesh);
  [-0.1, 0.1, 0.28].forEach(y => mLine(K, [[-0.18, y], [0.18, y]], fleshD, 1.6));
  // rotating chaos sigil
  c.save(); c.globalCompositeOperation = 'lighter';
  const sx = K.X(0), sy = K.Y(-0.2), sr = s * 0.34, sa = now * 0.8;
  c.strokeStyle = H(0); c.lineWidth = 1.6; c.globalAlpha = 0.9;
  c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.stroke();
  c.beginPath(); for (let i = 0; i <= 6; i++) { const a = sa + i * 2 * Math.PI * 2 / 6; i ? c.lineTo(sx + Math.cos(a) * sr, sy + Math.sin(a) * sr) : c.moveTo(sx + Math.cos(a) * sr, sy + Math.sin(a) * sr); } c.stroke();
  c.restore();
  mPoly(K, [[-0.4, 0.36], [0.4, 0.36], [0.34, 0.72], [0, 0.6], [-0.34, 0.72]], T('#1a0618'), { sharp: true });
  // horned pauldrons
  [-1, 1].forEach(sd => {
    mBlob(K, sd * 0.56, -0.7, 0.26, 0.18, fleshD);
    mPoly(K, [[sd * 0.46, -0.78], [sd * 0.62, -1.2], [sd * 0.72, -0.74]], '#e0d4bc', { sharp: false });
  });
  // near arm holding a swirling chaos orb
  mLimb(K, [[0.45, -0.55], [0.82, -0.4], [0.98, -0.65]], 0.3, flesh);
  [-0.06, 0.02, 0.1].forEach(d => mPoly(K, [[0.98 + d, -0.72], [1.05 + d, -0.92], [1.0 + d, -0.7]], '#e8dcc8', { sharp: true, flat: true }));
  for (let i = 0; i < 6; i++) { const a = now * 3 + i * 1.05; mGlow(K, 1.02 + Math.cos(a) * 0.22, -1.15 + Math.sin(a) * 0.22, 0.4, `rgba(${[255, 120, 40][i % 3]},${[80, 220, 255][(i + 1) % 3]},${[255, 120, 90][(i + 2) % 3]},A)`, 0.8); }
  mGlow(K, 1.02, -1.15, 0.5, 'rgba(255,255,255,A)', 0.55);
  // skull head with six horns and three eyes
  const hy = -1.1;
  [[-0.25, -0.9, -0.35], [0.0, -1.0, -0.15], [0.25, -0.9, 0.05]].forEach(([hx, hh, dx]) => {
    mPoly(K, [[hx - 0.06, hy - 0.22], [hx + dx * 0.5, hy - 0.22 + hh * 0.4], [hx + 0.06, hy - 0.22]], '#d8ccb4', { sharp: false });
  });
  [-1, 1].forEach(sd => mPoly(K, [[sd * 0.28, hy - 0.05], [sd * 0.62, hy - 0.5], [sd * 0.5, hy - 0.62], [sd * 0.22, hy - 0.2]], '#d8ccb4'));
  mBlob(K, 0, hy, 0.32, 0.36, '#2a0a28');
  mPoly(K, [[-0.2, hy + 0.1], [0.2, hy + 0.1], [0.16, hy + 0.34], [-0.16, hy + 0.34]], '#1a0618', { sharp: true });
  [-0.2, -0.02, 0.16].forEach((ex, i) => mEye(K, ex + 0.04, hy - 0.04 + (i === 1 ? 0.1 : 0), 0.06, [[255, 80, 80], [255, 220, 60], [100, 200, 255]][i].join(',')));
  [0, 1, 2, 3, 4].forEach(i => mPoly(K, [[-0.15 + i * 0.075, hy + 0.2], [-0.12 + i * 0.075, hy + 0.32], [-0.18 + i * 0.075, hy + 0.2]], '#f4eed8', { sharp: true, flat: true }));
  c.restore();
}

const MONSTER_DRAWERS = {
  zombie: drawZombie, delf: drawDarkElf, ogre: drawOgre, dknight: drawDeathKnight, wraith: drawWraith,
  skeleton: drawSkeleton, orc: drawOrc, witch: drawWitch, troll: drawTroll, giant: drawGiant, reaper: drawReaper,
  boss_dragon: drawDragon, boss_lich: drawLichKing, boss_titan: drawTitan, boss_chaos: drawChaosLord,
};

// Entry point called by drawEnemies().
function drawMonster(ctx, e) {
  const fn = MONSTER_DRAWERS[e.shape];
  if (!fn) return;
  if (e.isBoss) drawBossAura(ctx, e);
  const tint = e.burn ? '#ff6a20' : e.slow ? '#4aa0ff' : null;
  const K = {
    ctx, e, s: e.size, f: e.face || 1, ph: e.walk || 0, now: performance.now() / 1000,
    T: c => tint ? mixHex(c, tint, 0.36) : c,
    X: u => e.x + u * e.size * (e.face || 1),
    Y: u => e.y + u * e.size,
  };
  ctx.save();
  fn(K);
  ctx.restore();

  // Brief white flash when hit
  if (e.flash > 0.02) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(e.x, e.y - e.size * 0.2, 0, e.x, e.y - e.size * 0.2, e.size * 1.3);
    fg.addColorStop(0, 'rgba(255,255,255,' + (e.flash * 0.6) + ')'); fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(e.x, e.y - e.size * 0.2, e.size * 1.3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  // Status effects
  if (e.burn) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const t = (K.now * 1.8 + i * 0.25 + e.id) % 1;
      const fx = e.x + Math.sin(K.now * 9 + i * 2) * e.size * 0.45, fy = e.y - e.size * (0.1 + t * 1.3);
      const r = e.size * 0.3 * (1 - t);
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, r + 1);
      g.addColorStop(0, `rgba(255,220,90,${0.9 * (1 - t)})`); g.addColorStop(1, 'rgba(255,70,10,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, r + 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (e.slow) {
    ctx.save();
    ctx.fillStyle = 'rgba(150,210,255,0.16)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y - e.size * 0.1, e.size * 0.85, e.size * 1.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(225,245,255,0.9)';
    for (let i = 0; i < 3; i++) {
      const a = K.now * 0.8 + i * 2.1;
      ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * e.size * 0.7, e.y + Math.sin(a * 1.3) * e.size * 0.9, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// ── Death animations ──────────────────────────────────────────────────────────
// A killed monster leaves a "corpse" that plays an animation, plus particles:
//   collapse – tips over backwards, dust puff, fades      (most monsters)
//   shatter  – skeleton bursts into bones + a bouncing skull
//   dissolve – wraith / reaper stretch upward into drifting wisps
//   boss     – trembles and flickers, then explodes in shockwaves and screen shake
const DEATH_LIFE = { collapse: 0.95, dissolve: 1.1, boss: 2.0 };

function spawnDeath(e) {
  const s = e.size, rnd = Math.random;
  const kind = e.isBoss ? 'boss' : e.shape === 'skeleton' ? 'shatter'
    : (e.shape === 'wraith' || e.shape === 'reaper') ? 'dissolve' : 'collapse';
  if (kind !== 'shatter') {
    corpses.push({ shape: e.shape, x: e.x, y: e.y, size: s, face: e.face || 1, walk: e.walk || 0, id: e.id,
      isBoss: !!e.isBoss, burn: e.burn ? {} : null, slow: e.slow ? {} : null, kind, age: 0, life: DEATH_LIFE[kind] });
  }
  const P = o => particles.push(Object.assign({ vx: 0, vy: 0, type: 'hit' }, o));
  const ground = e.y + s * 0.9;
  if (kind === 'collapse') {
    for (let i = 0; i < 7; i++) P({ x: e.x + (rnd() - 0.5) * s * 1.4, y: ground, vx: (rnd() - 0.5) * 1.4, vy: -0.2 - rnd() * 0.5,
      life: 0.8, maxLife: 0.8, color: '#9a9084', size: s * (0.2 + rnd() * 0.2) });
  } else if (kind === 'shatter') {
    for (let i = 0; i < 10; i++) P({ type: 'bone', x: e.x + (rnd() - 0.5) * s, y: e.y + (rnd() - 0.8) * s,
      vx: (rnd() - 0.5) * 3.2, vy: -1.2 - rnd() * 2.6, gy: ground - rnd() * 3, rot: rnd() * 6.28, vr: (rnd() - 0.5) * 0.5,
      len: s * (0.3 + rnd() * 0.35), life: 1.7, maxLife: 1.7, color: rnd() < 0.5 ? '#dcd5b6' : '#b9b190', size: 0 });
    P({ type: 'skull', x: e.x, y: e.y - s * 0.9, vx: (rnd() - 0.5) * 2, vy: -2.6, gy: ground, rot: 0, vr: 0.2,
      size: s * 0.34, life: 1.9, maxLife: 1.9, color: '#dcd5b6' });
    for (let i = 0; i < 5; i++) P({ x: e.x + (rnd() - 0.5) * s, y: ground, vx: (rnd() - 0.5), vy: -0.3 - rnd() * 0.4,
      life: 0.7, maxLife: 0.7, color: '#a89f88', size: s * 0.2 });
  } else if (kind === 'dissolve') {
    const rgb = e.shape === 'reaper' ? '170,70,255' : '120,205,255';
    for (let i = 0; i < 14; i++) P({ type: 'wisp', x: e.x + (rnd() - 0.5) * s, y: e.y + (rnd() - 0.5) * s * 1.6,
      vx: (rnd() - 0.5) * 0.4, vy: -0.5 - rnd() * 0.8, life: 1.1, maxLife: 1.1, color: rgb, size: s * (0.25 + rnd() * 0.3) });
  }
  if (e.burn) for (let i = 0; i < 8; i++) P({ x: e.x + (rnd() - 0.5) * s, y: e.y, vx: (rnd() - 0.5) * 1.2, vy: -1 - rnd() * 1.6,
    life: 0.8, maxLife: 0.8, color: rnd() < 0.5 ? '#ff7a20' : '#ffd860', size: 2 + rnd() * 2.5 });
  if (e.slow) for (let i = 0; i < 8; i++) { const a = rnd() * 6.28; P({ x: e.x, y: e.y, vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2.4 - 0.6,
    life: 0.6, maxLife: 0.6, color: rnd() < 0.5 ? '#cfeeff' : '#6ab4ff', size: 2 + rnd() * 2 }); }
}

function updateCorpses(dt) {
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i];
    c.age += dt;
    if (c.kind === 'boss') {
      if (c.age < 1.2) shake = Math.max(shake, 0.15 + c.age * 0.3);
      else if (!c.burst) {
        c.burst = true; shake = 1;
        const s = c.size, cy = c.y - s * 0.2;
        [['255,230,140', 3.4, 0.9], ['255,120,60', 2.4, 1.1], ['170,120,255', 4.6, 1.3]].forEach(([col, k, life]) =>
          particles.push({ type: 'ring', x: c.x, y: cy, vx: 0, vy: 0, maxR: s * k, life, maxLife: life, color: col }));
        const cols = ['#e05020', '#3080c8', '#f0d858', '#a07848', '#a050ff', '#30c848', '#ffffff'];
        for (let j = 0; j < 44; j++) {
          const a = Math.random() * 6.28, sp = 1 + Math.random() * 4.5;
          particles.push({ type: 'hit', x: c.x, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.5,
            life: 0.9, maxLife: 0.9, color: cols[j % cols.length], size: 3 + Math.random() * 5 });
        }
      }
    }
    if (c.age >= c.life) corpses.splice(i, 1);
  }
}

function drawCorpses() {
  corpses.forEach(c => {
    const k = Math.min(1, c.age / c.life), s = c.size;
    // shadow shrinks away
    ctx.fillStyle = `rgba(0,0,0,${0.3 * (1 - k)})`;
    ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.9, s * 0.7, s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    if (c.kind === 'collapse') {
      const fall = Math.min(1, c.age / 0.45), ease = fall * fall * (3 - 2 * fall);
      const px = c.x, py = c.y + s * 0.95;
      ctx.translate(px, py); ctx.rotate(ease * 1.45 * -c.face); ctx.translate(-px, -py);
      ctx.globalAlpha = c.age < 0.5 ? 1 : Math.max(0, 1 - (c.age - 0.5) / (c.life - 0.5));
    } else if (c.kind === 'dissolve') {
      ctx.translate(c.x, c.y); ctx.scale(1 - k * 0.3, 1 + k * 0.8); ctx.translate(-c.x, -c.y - k * s * 0.9);
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.9);
    } else if (c.kind === 'boss') {
      if (c.age >= 1.2) { ctx.restore(); return; }
      const t = c.age / 1.2;
      ctx.translate(Math.sin(c.age * 90) * s * 0.04 * (0.3 + t), 0);
      ctx.globalAlpha = Math.sin(c.age * 38) > 0 ? 1 : 0.55;
    }
    drawMonster(ctx, c);
    ctx.restore();
    if (c.kind === 'boss' && c.age < 1.2) {         // building white-hot glow
      const t = c.age / 1.2;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(c.x, c.y - s * 0.2, 0, c.x, c.y - s * 0.2, s * (0.8 + t * 1.6));
      g.addColorStop(0, `rgba(255,255,255,${0.15 + t * 0.7})`); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.2, s * (0.8 + t * 1.6), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  });
}
