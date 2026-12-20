/* Ночная сцена из блоков. Всё построено кодом: модели собираются из кубиков, грани между ними выбрасываются, углы затеняются. */
(() => {
const V = THREE, gl = document.getElementById('gl'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const phone = Math.min(innerWidth, innerHeight) < 600;
let R; try { R = new V.WebGLRenderer({ canvas: gl, antialias: !phone || devicePixelRatio < 2.5, powerPreference: 'high-performance' }); } catch (e) { return; }
R.outputEncoding = V.sRGBEncoding; R.toneMapping = V.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
R.shadowMap.enabled = true; R.shadowMap.type = phone ? V.PCFShadowMap : V.PCFSoftShadowMap;
const S = new V.Scene(), FOG = new V.Color('#1b4a55').convertSRGBToLinear(); S.fog = new V.FogExp2(FOG, .0135);
const cam = new V.PerspectiveCamera(36, 1, .5, 600), mir = new V.PerspectiveCamera(36, 1, .5, 600);
const rnd = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const col = {}; const C = h => col[h] || (col[h] = new V.Color(h).convertSRGBToLinear());

/* ---- сетка из кубиков с затенением в углах ---- */
class Vox {
  constructor() { this.m = new Map(); }
  k(x, y, z) { return (x + 512) * 1048576 + (y + 512) * 1024 + z + 512; }
  set(x, y, z, c) { this.m.set(this.k(x, y, z), [x, y, z, c]); return this; }
  del(x, y, z) { this.m.delete(this.k(x, y, z)); }
  has(x, y, z) { return this.m.has(this.k(x, y, z)); }
  box(x, y, z, w, h, d, c) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) this.set(x + i, y + j, z + k, typeof c === 'function' ? c(i, j, k) : c); return this; }
  cap(p, c, r) { for (const v of [...this.m.values()]) if (!this.has(v[0], v[1] + 1, v[2]) && r() < p) v[3] = c; return this; }
  mesh(u, jit = .07, seed = 5, mat = solid) {
    const P = [], N = [], K = [], I = [], r = rnd(seed), F = [[0, 1, 2], [0, -1, 2], [1, 1, 0], [1, -1, 0], [2, 1, 1], [2, -1, 1]];
    for (const [x, y, z, c] of this.m.values()) { const b = C(c), q = 1 + (r() - .5) * 2 * jit, at = [x, y, z];
      for (const [ax, s] of F) { const n = [0, 0, 0]; n[ax] = s; if (this.has(x + n[0], y + n[1], z + n[2])) continue;
        const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, o = P.length / 3, ao = [];
        for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0]; p[ax] = s > 0 ? 1 : 0; p[a1] = i; p[a2] = j;
          const t = (di, dj) => { const g = [x + n[0], y + n[1], z + n[2]]; g[a1] += di; g[a2] += dj; return this.has(...g) ? 1 : 0; }, e = i * 2 - 1, f = j * 2 - 1, A = t(e, 0), B = t(0, f), D = A && B ? 3 : A + B + t(e, f);
          const l = [1, .74, .56, .42][D] * q; ao.push(D); P.push((at[0] + p[0]) * u, (at[1] + p[1]) * u, (at[2] + p[2]) * u); N.push(...n); K.push(b.r * l, b.g * l, b.b * l); }
        const t = ao[0] + ao[2] > ao[1] + ao[3] ? [1, 2, 3, 1, 3, 0] : [0, 1, 2, 0, 2, 3]; if (s < 0) t.reverse(); I.push(...t.map(i => o + i)); } }
    const g = new V.BufferGeometry(); g.setAttribute('position', new V.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new V.Float32BufferAttribute(N, 3)); g.setAttribute('color', new V.Float32BufferAttribute(K, 3)); g.setIndex(I);
    const m = new V.Mesh(g, mat); m.castShadow = mat === solid; m.receiveShadow = mat === solid; return m; }
}
const solid = new V.MeshPhongMaterial({ vertexColors: true, specular: 0, shininess: 1 }), shine = new V.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const glowT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 0, 64, 64, 64); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.25, 'rgba(255,255,255,.38)'); a.addColorStop(.6, 'rgba(255,255,255,.08)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); return new V.CanvasTexture(c); })();
const glow = (x, y, z, s, c, o = .7) => { const g = new V.Sprite(new V.SpriteMaterial({ map: glowT, color: C(c), blending: V.AdditiveBlending, depthWrite: false, transparent: true, opacity: o, fog: false })); g.position.set(x, y, z); g.scale.setScalar(s); g.userData.o = o; return g; };

/* ---- земля ---- */
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const ns = (x, z) => { const i = Math.floor(x), k = Math.floor(z), a = sm(0, 1, x - i), b = sm(0, 1, z - k); return (hash(i, k) * (1 - a) + hash(i + 1, k) * a) * (1 - b) + (hash(i, k + 1) * (1 - a) + hash(i + 1, k + 1) * a) * b; };
const AT = { fox: [-21, 3], home: [-17, -15], juke: [-8, -13], tree: [2, -19], gift: [9, -13], bear: [16, -9], chest: [22, 1], axe: [-25, -7], ice: [2, -1] };
const lake = (x, z) => Math.hypot(x / 18, (z - 1) / 11) + (ns(x * .22 + 9, z * .22) - .5) * .32;
const H = (x, z) => { const l = lake(x, z); if (l < 1) return 0; let h = 1 + sm(1, 2.3, l) * 2 + sm(1.2, 4.2, l) * ns(x * .07 + 3, z * .07) * 4; const back = sm(-30, -78, z); h += back * (1 + 19 * ns(x * .05 + 20, z * .05)) + sm(36, 80, Math.abs(x)) * (2 + 13 * ns(x * .06, z * .06 + 7)); if (z > 14) h = Math.min(h, 2 + ns(x * .2, z * .2) * 1.6);
  for (const k in AT) if (k !== 'ice') { const d = Math.hypot(x - AT[k][0], z - AT[k][1]), r = k === 'home' ? 8 : 4.5; h += (2 - h) * (1 - sm(r, r + 4, d)); } return Math.max(1, Math.round(h)); };
{ const v = new Vox(), r = rnd(8), X = 84, Z0 = -84, Z1 = 46; const hh = new Map(), g = (x, z) => { const k = x * 999 + z; if (!hh.has(k)) hh.set(k, H(x, z)); return hh.get(k); };
  for (let x = -X; x < X; x++) for (let z = Z0; z < Z1; z++) { const h = g(x, z); if (!h) continue; const lo = Math.max(0, Math.min(g(x + 1, z), g(x - 1, z), g(x, z + 1), g(x, z - 1), h - 1));
    for (let y = lo; y < h; y++) v.set(x, y, z, y === h - 1 ? (h > 1 || r() < .6 ? '#e9f3f7' : '#cfe2ea') : y > h - 3 && r() < .4 ? '#d4e4ec' : r() < .5 ? '#4b5c66' : '#3d4d58'); }
  S.add(v.mesh(1, .035, 3)); }

/* ---- лес ---- */
{ const kinds = [0, 1, 2, 3].map(i => { const v = new Vox(), r = rnd(40 + i), h = 9 + i * 2; v.box(-1, 0, -1, 2, 3, 2, '#4a3428'); for (let y = 2; y < h; y++) { const t = (y - 2) / (h - 2), R0 = (1 - t) * (2.5 + i * .25) + ((h - y) % 3) * .6 + .2; for (let x = -7; x < 7; x++) for (let z = -7; z < 7; z++) if (Math.hypot(x + .5, z + .5) + r() * .35 < R0) v.set(x, y, z, r() < .5 ? '#1d4a41' : '#173c37'); } v.set(-1, h, -1, '#e9f3f7'); v.cap(.5, '#b9d3dc', r); return v.mesh(.8, .06, i + 1).geometry; });
  const r = rnd(99), list = kinds.map(() => []); for (let n = 0; n < (phone ? 330 : 520); n++) { const x = (r() - .5) * 150, z = -74 + r() * 102, l = lake(x, z); if (l < 1.28 || z > 12 && Math.abs(x) < 24 + z * .4) continue; let ok = true; for (const k in AT) if (Math.hypot(x - AT[k][0], z - AT[k][1]) < (k === 'home' ? 13 : k === 'tree' ? 11 : 6.5)) ok = false; if (z > -16 && Math.abs(x) < 29) ok = ok && r() < .22; if (!ok) continue; list[r() * 4 | 0].push([x, z, .7 + r() * .55]); }
  const o = new V.Object3D(); kinds.forEach((g, i) => { const m = new V.InstancedMesh(g, solid, list[i].length); list[i].forEach(([x, z, s], j) => { o.position.set(x, H(Math.round(x), Math.round(z)) - .2, z); o.rotation.y = (j % 4) * Math.PI / 2; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(j, o.matrix); }); m.castShadow = true; m.receiveShadow = true; S.add(m); }); }

/* ---- герои ---- */
const A = {}, put = (k, ry = 0) => { const g = new V.Group(); g.position.set(AT[k][0], k === 'ice' ? 0 : 2, AT[k][1]); g.rotation.y = ry; S.add(g); return A[k] = g; };
{ const g = put('fox', .55), o = '#e8752c', d = '#3a2326', w = '#fbeedd', v = new Vox(), t = new Vox(), l = new Vox();
  for (const x of [-3, 1]) for (const z of [3, -6]) { v.box(x, 0, z, 2, 3, 2, d); v.box(x, 3, z, 2, 2, 2, o); }
  v.box(-3, 4, -6, 6, 5, 12, (i, j) => j === 0 ? w : j === 4 ? '#d9641f' : o).box(-2, 4, 6, 4, 4, 1, w); v.box(-4, 8, 5, 8, 6, 6, (i, j, k) => j < 2 && k > 2 ? w : j === 5 ? '#f08a42' : o).box(-2, 8, 11, 4, 3, 3, (i, j) => j === 2 ? o : w).box(-1, 10, 13, 2, 1, 1, '#1a1216');
  for (const x of [-4, 2]) { v.box(x, 14, 7, 2, 2, 2, o).box(x, 16, 7, 2, 1, 2, d); v.set(x + (x < 0 ? 1 : 0), 14, 8, w); } for (const x of [-3, 2]) { v.set(x, 11, 10, '#120c10'); v.set(x, 10, 10, '#120c10'); }
  v.box(-4, 8, -5, 8, 5, 6, (i, j) => j === 4 ? '#8a5a38' : '#6d4329').box(-5, 8, -4, 1, 3, 4, '#5a3522').box(4, 8, -4, 1, 3, 4, '#5a3522').box(-2, 9, -6, 4, 3, 1, '#8a5a38').box(-3, 13, -4, 6, 2, 3, '#3f7d74');
  t.box(-2, 0, -3, 4, 4, 3, o).box(-2, 1, -6, 4, 5, 3, o).box(-2, 4, -8, 4, 5, 3, o).box(-2, 8, -8, 4, 3, 3, w); l.box(4, 11, 0, 2, 2, 2, '#ffd27a'); const tm = t.mesh(.27); tm.position.set(0, 1.5, -1.6); g.add(v.mesh(.27), tm, l.mesh(.27, 0, 1, shine), glow(1.4, 3.2, .3, 4.5, '#ffb04a', .55)); g.tail = tm; }
{ const g = put('home', .22), v = new Vox(), e = new Vox(), r = rnd(4), L = (i, j, k) => j % 2 ? '#6b4630' : '#7d5439'; v.box(-11, 0, -8, 22, 2, 16, '#59656d').box(-10, 2, -7, 20, 11, 14, L); for (const x of [-11, 10]) for (const z of [-8, 7]) v.box(x, 2, z, 1, 11, 1, '#4b3021');
  for (let i = 0; i < 10; i++) { for (const s of [-1, 1]) v.box(-13, 12 + i, s < 0 ? -10 + i : 9 - i, 26, 2, 1, (a, b) => b ? '#eef6f9' : '#4d3426'); if (i < 8) v.box(-10, 13 + i, -7 + i, 20, 1, 14 - i * 2, L); } v.box(-13, 22, -1, 26, 1, 2, '#f7fbfd');
  v.box(5, 17, -5, 4, 10, 4, () => r() < .5 ? '#6f7b83' : '#5b666e').box(5, 27, -5, 4, 1, 4, '#eef6f9'); for (const x of [-8, 4]) { v.box(x - 1, 5, 7, 6, 6, 1, '#4b3021'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { v.del(x + i, 6 + j, 7); e.set(x + i, 6 + j, 7, j === 3 ? '#ffe9b0' : '#ffc663'); } v.box(x - 1, 4, 8, 6, 1, 1, '#eef6f9'); }
  v.box(-2, 2, 7, 4, 8, 1, '#4b3021').box(-1, 2, 8, 2, 7, 1, '#8c3a3a').box(-3, 0, 8, 6, 2, 3, '#8a979f'); for (const x of [-4, 3]) { v.box(x, 8, 8, 1, 3, 1, '#2b3136'); e.set(x, 7, 8, '#ffd27a'); } for (let i = 0; i < 13; i++) e.set(-12 + i * 2, 11 - (i % 2), 10, ['#ff6b5c', '#ffd35c', '#6fe0ff', '#9dff8a'][i % 4]);
  g.add(v.mesh(.5, .08), e.mesh(.5, 0, 1, shine), glow(-3, 4, 5, 8, '#ffa742', .5), glow(3, 4, 5, 8, '#ffa742', .5)); g.smoke = []; for (let i = 0; i < 6; i++) { const s = glow(3.5, 15, -1.5, 3, '#9fb9c4', .2); s.material.blending = V.NormalBlending; g.add(s); g.smoke.push(s); } }
{ const g = put('juke', .5), v = new Vox(), e = new Vox(), d = new Vox(); v.box(-6, 0, -6, 12, 11, 12, (i, j, k) => (i === 0 || i === 11 || j === 0 || j === 10) && (k === 0 || k === 11) || (i === 0 || i === 11) && (j === 0 || j === 10) ? '#8a5638' : '#5f3725'); for (let i = 0; i < 4; i++) v.box(-4 + i * 2, 3, 6, 1, 5, 1, '#a66b45'); v.box(-5, 11, -5, 10, 1, 10, '#3a241b'); for (let i = 0; i < 4; i++) e.box(-3 + i * 2, 3, 5, 1, 5, 1, '#ff9d4a'), [3, 4, 5, 6, 7].forEach(j => v.del(-3 + i * 2, j, 5));
  for (let x = -5; x < 5; x++) for (let z = -5; z < 5; z++) { const q = Math.hypot(x + .5, z + .5); if (q < 5) d.set(x, 0, z, q < 1.8 ? '#e2574c' : (x + z) % 7 === 0 ? '#39424a' : '#12181c'); } g.disc = d.mesh(.26, .03); g.disc.position.y = 3.35; g.add(v.mesh(.28), e.mesh(.28, 0, 1, shine), g.disc, glow(0, 1.6, 2, 5, '#ff8a3a', .5)); g.notes = []; ['#7ff3d8', '#ffd35c', '#ff8fa3', '#9fd0ff', '#d8ff5e'].forEach((c, i) => { const n = new Vox(); n.box(0, 0, 0, 2, 2, 1, c).box(2, 0, 0, 1, 6, 1, c).box(3, 4, 0, 2, 2, 1, c); const m = n.mesh(.17, 0, 1, shine); g.add(m); g.notes.push(m); }); }
{ const g = put('tree'), v = new Vox(), e = new Vox(), s = new Vox(), r = rnd(12), h = 38; v.box(-2, 0, -2, 4, 6, 4, '#5a3c2b'); for (let y = 4; y < h; y++) { const t = (y - 4) / (h - 4), q = (1 - t) * 11.5 + ((h - y) % 6) * .75 - .6; for (let x = -15; x < 15; x++) for (let z = -15; z < 15; z++) { const l = Math.hypot(x + .5, z + .5); if (l + r() * .9 < q && l > q - 5) v.set(x, y, z, r() < .5 ? '#1f6350' : '#174c40'); } } v.cap(.13, '#d8eaee', r);
  const P = ['#ff5a4d', '#ffd35c', '#58d7ff', '#ff8fd0', '#fff3d0']; for (let a = 0; a < 150; a++) { const y = 5 + a * .205, t = (y - 4) / (h - 4), q = (1 - t) * 11.5 + 1.6, an = a * .42, x = Math.round(Math.cos(an) * q), z = Math.round(Math.sin(an) * q); e.set(x, Math.round(y), z, P[a % 5]); }
  s.box(-1, 0, 0, 2, 9, 1, '#ffe98a').box(-4, 4, 0, 8, 2, 1, '#ffe98a').box(-3, 2, 0, 6, 2, 1, '#ffe98a').box(-3, 0, 0, 2, 2, 1, '#ffe98a').box(1, 0, 0, 2, 2, 1, '#ffe98a'); g.star = s.mesh(.3, 0, 1, shine); g.star.position.set(0, h * .42, 0); g.add(v.mesh(.42, .1), e.mesh(.42, 0, 1, shine), g.star, glow(0, h * .42 + 1.3, 0, 13, '#ffd96a', .75), glow(0, 5, 4.5, 15, '#ff9a5a', .2)); }
{ const g = put('gift', -.35), mk = (n, a, b, x, z, ry, u) => { const v = new Vox(), m = n / 2; v.box(-m, 0, -m, n, n - 2, n, (i, j, k) => Math.abs(i - m + .5) < 1 || Math.abs(k - m + .5) < 1 ? b : a).box(-m - 1, n - 2, -m - 1, n + 2, 2, n + 2, (i, j, k) => Math.abs(i - m - .5) < 1 || Math.abs(k - m - .5) < 1 ? b : a); for (const s of [-1, 1]) v.box(s < 0 ? -4 : 1, n, -1, 3, 1, 2, b).box(s < 0 ? -4 : 1, n + 2, -1, 3, 1, 2, b).box(s < 0 ? -5 : 4, n, -1, 1, 3, 2, b); v.box(-1, n, -1, 2, 2, 2, b); const q = v.mesh(u, .05); q.position.set(x, 0, z); q.rotation.y = ry; g.add(q); return q; }; g.b = [mk(12, '#b8323c', '#f3dfb0', 0, 0, .2, .26), mk(8, '#2c6f86', '#f2f7f8', -3, 1.6, -.5, .26), mk(6, '#d9a441', '#7a2230', 2.6, 2, .7, .26)]; g.add(glow(0, 3.6, 0, 5, '#ffe2a0', .35)); }
{ const g = put('bear', -.45), v = new Vox(), b = '#a86c43', d = '#8d5636', l = '#e6bf92', a = new Vox(); v.box(-4, 0, -3, 8, 8, 6, (i, j) => j ? b : d).box(-2, 1, 3, 4, 5, 1, l).box(-5, 8, -4, 10, 8, 8, b).box(-2, 9, 4, 4, 3, 2, l).box(-1, 11, 6, 2, 1, 1, '#221418'); for (const x of [-6, 3]) v.box(x, 14, -1, 3, 4, 2, b).box(x + 1, 15, 1, 1, 2, 1, l); for (const x of [-3, 2]) v.box(x, 12, 3, 1, 2, 1, '#180e12'); for (const x of [-5, 2]) v.box(x, 0, 2, 3, 3, 5, b).box(x, 0, 7, 3, 3, 1, l); v.box(4, 3, -1, 2, 4, 4, d).box(-5, 7, -4, 10, 1, 8, '#2f8f8a').box(-3, 6, 4, 2, 3, 1, '#37a79f').box(1, 6, 4, 2, 3, 1, '#37a79f').box(-1, 7, 4, 2, 1, 1, '#277a75'); a.box(-2, 0, -1, 2, 5, 3, b).box(-2, 4, -1, 2, 1, 3, l); g.arm = a.mesh(.28); g.arm.position.set(-1.12, 1.7, 0); g.add(v.mesh(.28), g.arm); }
{ const g = put('chest', -.6), v = new Vox(), l = new Vox(), e = new Vox(), w = (i, j) => j % 3 === 2 ? '#6a432b' : '#80532f', m = '#8d9aa3'; v.box(-8, 0, -5, 16, 7, 10, w); v.box(-7, 4, -4, 14, 3, 8, '#2a1a12'); for (let i = -7; i < 7; i++) for (let k = -4; k < 4; k++) for (let j = 4; j < 7; j++) v.del(i, j, k); for (const x of [-8, 7]) v.box(x, 0, -5, 1, 7, 10, (i, j, k) => k === 0 || k === 9 || j === 0 ? m : '#80532f'); for (const x of [-5, 4]) v.box(x, 0, 5, 1, 7, 1, m); l.box(-8, 0, 0, 16, 3, 10, w).box(-8, 3, 1, 16, 1, 8, '#8f6038').box(-8, 4, 2, 16, 1, 6, '#8f6038'); for (const x of [-5, 4]) l.box(x, 0, 10, 1, 3, 1, m).box(x, 4, 2, 1, 2, 6, m); l.box(-1, -2, 10, 2, 4, 1, '#d6b25a'); const r = rnd(6); for (let i = -6; i < 6; i++) for (let k = -3; k < 3; k++) if (r() < .75) e.box(i, 4, k, 1, 1 + (r() * 3 | 0), 1, ['#62f0e0', '#62f0e0', '#b6fff5', '#7dffa0'][r() * 4 | 0]); g.lid = l.mesh(.28); g.lid.position.set(0, 1.96, -1.4); g.gl = glow(0, 3, .4, 8, '#4af0dc', 0); g.add(v.mesh(.28), g.lid, e.mesh(.28, .1, 1, shine), g.gl); }
{ const g = put('axe', .6), v = new Vox(), x = new Vox(), s = new Vox(); for (let i = -6; i < 6; i++) for (let k = -6; k < 6; k++) { const q = Math.hypot(i + .5, k + .5); if (q < 6) for (let j = 0; j < 7; j++) v.set(i, j, k, j === 6 ? (q < 1.2 || q > 2.4 && q < 3.6 ? '#b98350' : q > 5 ? '#4b3021' : '#d9a670') : (i + j) % 4 ? '#5a3c2b' : '#4b3021'); } v.box(7, 0, -4, 5, 5, 14, (i, j, k) => k === 13 ? '#d9a670' : '#5a3c2b').box(7, 5, -4, 5, 1, 13, '#e9f3f7');
  x.box(-1, 0, -1, 2, 20, 2, (i, j) => j > 15 ? '#4b3021' : '#8d6039').box(-1, 1, 1, 2, 6, 3, '#9fb2bd').box(-1, 0, 4, 2, 8, 2, '#c5d6df').box(-1, -1, 6, 2, 10, 1, '#eefaff').box(-1, 2, -3, 2, 4, 2, '#82949f'); g.ax = new V.Group(); const m = x.mesh(.24); m.position.y = -1.2; g.ax.add(m); g.ax.position.set(0, 2.3, -.4); s.box(0, 0, 0, 1, 4, 1, '#5a3c2b').box(-1, 3, -1, 3, 2, 3, '#4fae6c').box(0, 5, 0, 1, 1, 1, '#7ed08f'); const sp = s.mesh(.28); sp.position.set(-3.2, 0, 2); g.add(v.mesh(.28), g.ax, sp); }
{ const g = put('ice'), v = new Vox(), b = new Vox(), m = new V.MeshLambertMaterial({ vertexColors: true, emissive: C('#1f8fb8'), emissiveIntensity: .55, transparent: true, opacity: .9 }), r = rnd(21); for (const [x, z, w, h, lx, lz] of [[-2, -3, 4, 26, .1, 0], [-7, -1, 3, 17, -.28, .05], [3, 0, 3, 19, .3, .02], [0, 3, 3, 12, .12, .3], [-5, -6, 3, 14, -.18, -.2], [4, -5, 2, 12, .25, -.2], [-9, 3, 2, 8, -.35, .2], [7, 3, 2, 8, .4, .15]]) for (let y = 0; y < h; y++) { const q = Math.max(1, Math.round(w * (1 - Math.max(0, y / h - .55) * 2.1))); v.box(Math.round(x + lx * y), y, Math.round(z + lz * y), q, 1, q, y > h - 3 ? '#e2fbff' : y / h > .5 ? '#9be9ff' : '#5fc3ea'); } g.cr = v.mesh(.3, .08, 1, m); g.cr.castShadow = true; b.box(-3, 0, 10, 6, 5, 6, (i, j) => j === 4 ? '#8a979f' : '#5b666e'); const bt = new Vox(); bt.box(-1, 5, 12, 2, 1, 2, '#ff4b3e'); g.bt = bt.mesh(.3, 0, 1, shine); g.m = m; g.add(g.cr, b.mesh(.3), g.bt, glow(0, 3.5, 0, 15, '#4fd0ff', .45), glow(0, 2, 3.9, 2.6, '#ff5a4a', .6)); }

/* ---- свет ---- */
const hemi = new V.HemisphereLight(C('#5f9db4'), C('#1c3640'), .42); S.add(hemi);
const moon = new V.DirectionalLight(C('#a9d2ff'), 1.0); moon.position.set(-46, 58, 14); moon.target.position.set(0, 0, -8); moon.castShadow = true; moon.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -52, right: 52, top: 44, bottom: -44, near: 5, far: 150 }); moon.shadow.bias = -.0022; moon.shadow.normalBias = .3; S.add(moon, moon.target);
const warm = new V.PointLight(C('#ff9238'), 5.2, 30, 1.5); warm.position.set(-15, 6, -6); const tw = new V.PointLight(C('#ffae5c'), 4, 26, 1.5); tw.position.set(2, 9, -10); const key = new V.PointLight(C('#ffe0b8'), 0, 22, 1.4); S.add(warm, tw, key);

/* ---- небо: звёзды, луна, северное сияние ---- */
const U = { t: { value: 0 }, fog: { value: FOG } };
const sky = new V.Mesh(new V.SphereGeometry(400, 32, 24), new V.ShaderMaterial({ side: V.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}', fragmentShader: `
varying vec3 d;uniform float t;uniform vec3 fog;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 q=normalize(d);float y=q.y,a=atan(q.x,-q.z);
 vec3 c=mix(fog,vec3(.012,.05,.085),smoothstep(0.,.3,y));c=mix(c,vec3(.003,.011,.028),smoothstep(.25,.85,y));
 vec2 g=vec2(a*90.,y*110.);vec2 id=floor(g);float s=h(id);c+=step(.985,s)*smoothstep(.34,.0,length(fract(g)-.5))*(.5+.5*sin(t*1.5+s*900.))*smoothstep(.08,.3,y)*1.1;
 for(int i=0;i<3;i++){float f=float(i);float b=.2+f*.1+.075*sin(a*2.3+t*.09+f*2.1)+.06*n(vec2(a*3.+f*7.,t*.07))-.03;float k=y-b;
  float ray=.35+.65*n(vec2(a*(34.+f*9.)+t*.25,f*3.+t*.12));ray*=.55+.45*n(vec2(a*6.-t*.1,f));float v=smoothstep(-.012,.02,k)*exp(-max(k,0.)*(8.5-f));
  c+=v*ray*mix(vec3(.06,.95,.5),vec3(.34,.16,.85),clamp(k*4.6,0.,1.))*(.85-f*.2)*smoothstep(2.9,1.2,abs(a));}
 vec3 m=normalize(vec3(.62,.46,-.72));float l=dot(q,m);c+=vec3(.95,.97,.9)*smoothstep(.99905,.9992,l)*(.8+.2*n(q.xy*60.))*1.4+vec3(.3,.5,.6)*pow(max(l,0.),260.)*.55;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}` })); sky.renderOrder = 5; sky.frustumCulled = false; S.add(sky);

/* ---- лёд с отражением ---- */
const rt = new V.WebGLRenderTarget(4, 4, { type: V.HalfFloatType }), I = { ...U, r: { value: rt.texture }, res: { value: new V.Vector2() } };
const ice = new V.Mesh(new V.PlaneGeometry(54, 36), new V.ShaderMaterial({ uniforms: I, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `
varying vec3 w;uniform sampler2D r;uniform vec2 res;uniform vec3 fog;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=w.xz;vec2 b=floor(p*2.)/2.;float q=n(p*.9)+.5*n(p*2.7);vec2 uv=gl_FragCoord.xy/res;uv.y=1.-uv.y;uv+=vec2(n(p*1.7)-.5,n(p*1.3+9.)-.5)*.012;
 vec3 R=texture2D(r,uv).rgb*.6+texture2D(r,uv+vec2(0.,.008)).rgb*.2+texture2D(r,uv-vec2(0.,.008)).rgb*.2;vec3 v=normalize(cameraPosition-w);float f=.34+.66*pow(1.-max(v.y,0.),2.2);
 float e=abs(n(p*.34+n(p*.8)*.8)-.5);float cr=smoothstep(.012,.0,e)*.5+smoothstep(.07,.0,e)*.1;float sn=smoothstep(.62,.8,n(p*.3+4.)*.7+.3*h(b));
 vec3 c=mix(vec3(.018,.09,.115)*(.7+.5*q),R,f*(1.-sn*.75))+cr*vec3(.28,.5,.56);c=mix(c,vec3(.42,.56,.64),sn*.5);float d=length(cameraPosition-w);c=mix(c,fog,1.-exp(-.0135*.0135*d*d));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}` })); ice.rotation.x = -Math.PI / 2; ice.position.set(0, .04, 1); ice.renderOrder = 4; S.add(ice);

/* ---- снег ---- */
{ const n = phone ? 900 : 1800, p = new Float32Array(n * 3), r = rnd(2); for (let i = 0; i < n; i++) { p[i * 3] = (r() - .5) * 80; p[i * 3 + 1] = r() * 40; p[i * 3 + 2] = (r() - .5) * 80; } const g = new V.BufferGeometry(); g.setAttribute('position', new V.BufferAttribute(p, 3)); U.px = { value: 1 }; U.c = { value: new V.Vector3() };
  const m = new V.Points(g, new V.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'uniform float t,px;uniform vec3 c;varying float a;void main(){vec3 p=position;float s=fract(p.x*7.3);p.y-=t*(1.1+s);p.x+=sin(t*.5+s*20.)*.9+t*.5;p=mod(p-c+vec3(40.,20.,40.),vec3(80.,40.,80.))-vec3(40.,20.,40.)+c;vec4 v=viewMatrix*vec4(p,1.);gl_PointSize=clamp(px*(.09+.1*s)/-v.z,1.,px*.012);a=smoothstep(1.,5.,-v.z)*smoothstep(46.,14.,-v.z)*.85;gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(.9,.96,1.,a);}' })); m.frustumCulled = false; S.add(m); S.flakes = m; }

/* ---- камера: по кадру на каждую секцию ---- */
const shot = (k, h, d, az, el) => ({ k, t: new V.Vector3(AT[k][0], (k === 'ice' ? 0 : 2) + h, AT[k][1]), d, az, el });
const Q = [{ t: new V.Vector3(0, 9, -10), d: 57, az: 0, el: .085 }, shot('fox', 2, 14.5, .95, .16), shot('home', 5.6, 31, .46, .1), shot('juke', 2.2, 16, .25, .2), shot('tree', 9, 35, -.22, .03), shot('gift', 1.8, 15, -.1, .26), shot('bear', 2.4, 14, -.3, .1), shot('chest', 1.7, 14.5, -.25, .3), shot('axe', 2.2, 15.5, .85, .22), shot('ice', 3.4, 22, .3, .12), { t: new V.Vector3(0, 12, -12), d: 50, az: -.16, el: .03 }];
let W = 0, HH = 0, cur = 0, goal = 0, mx = 0, my = 0, smx = 0, smy = 0, ox = 0, oy = 0; const pos = new V.Vector3(), tgt = new V.Vector3(), pa = new V.Vector3(), pb = new V.Vector3(), shade = document.getElementById('shade'), bar = document.querySelector('.top'), secs = [...document.querySelectorAll('section')];
const place = (q, o) => { const d = q.d * (W / HH < 1 ? (q.k ? 1.32 : 1.25) : 1); return o.set(q.t.x + d * Math.sin(q.az) * Math.cos(q.el), q.t.y + d * Math.sin(q.el), q.t.z + d * Math.cos(q.az) * Math.cos(q.el)); };
function size() { W = innerWidth; HH = innerHeight; const p = Math.min(devicePixelRatio || 1, phone ? 1.6 : 1.5); R.setPixelRatio(p); R.setSize(W, HH, false); cam.aspect = mir.aspect = W / HH; cam.fov = mir.fov = W / HH < 1 ? 46 : 36; const k = phone ? .4 : .5; rt.setSize(Math.round(W * p * k), Math.round(HH * p * k)); I.res.value.set(Math.round(W * p), Math.round(HH * p)); U.px.value = HH * p; scroll(); }
function scroll() { const y = scrollY; let i = 0; while (i < secs.length - 1 && secs[i + 1].offsetTop <= y + 1) i++; const a = secs[i].offsetTop, b = i < secs.length - 1 ? secs[i + 1].offsetTop : a + 1; goal = Math.min(secs.length - 1, i + Math.min(1, (y - a) / (b - a))); }
addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', size); addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } });
const near = (i, w = .75) => Math.max(0, 1 - Math.abs(cur - i) / w), dyn = new V.Vector3();
let frames = 0, slow = 0, last = 0;
function frame(ms) {
  const t = calm ? 4 : ms / 1000, raw = (ms - last) / 1000, dt = Math.min(.05, raw); last = ms; cur += (goal - cur) * (calm ? 1 : 1 - Math.exp(-dt * 4.2)); smx += (mx - smx) * .05; smy += (my - smy) * .05; U.t.value = t;
  const i = Math.min(Q.length - 2, Math.floor(cur)), f = sm(0, 1, cur - i), a = Q[i], b = Q[i + 1]; place(a, pa); place(b, pb); pos.lerpVectors(pa, pb, f); const lift = Math.sin(f * Math.PI) * Math.min(6, pa.distanceTo(pb) * .16); pos.y += lift; tgt.lerpVectors(a.t, b.t, f);
  const d = pos.distanceTo(tgt); pos.x += (Math.sin(t * .17) * .03 + smx * .16) * d; pos.y += (Math.sin(t * .23) * .012 - smy * .06) * d; pos.y = Math.max(pos.y, 1.2, H(Math.round(pos.x), Math.round(pos.z)) + 1.4);
  const fo = Math.min(1, Math.max(0, cur)) * Math.min(1, Math.max(0, Q.length - 1 - cur)), tall = W / HH < 1 || W < 761; ox = tall ? 0 : -.42 * fo; oy = tall ? -.40 * fo + .3 * (1 - fo) : .34 * (1 - fo);
  cam.position.copy(pos); cam.lookAt(tgt); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = ox; cam.projectionMatrix.elements[9] = oy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  mir.position.set(pos.x, -pos.y, pos.z); mir.lookAt(tgt.x, -tgt.y, tgt.z); mir.updateProjectionMatrix(); mir.projectionMatrix.elements[8] = ox; mir.projectionMatrix.elements[9] = -oy; mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert(); U.c.value.copy(pos);
  shade.style.opacity = fo; bar.classList.toggle('on', cur > .6 && cur < Q.length - 1.4);
  dyn.copy(pos).sub(tgt).normalize(); key.position.copy(tgt).addScaledVector(dyn, 7).add(pb.set(-2.5, 4.5, 0)); key.intensity = 1.45 * fo * (.4 + .6 * (1 - Math.sin(f * Math.PI)));
  /* жизнь */ A.fox.tail.rotation.x = Math.sin(t * 2.2) * .12; A.fox.tail.rotation.y = Math.sin(t * 1.7) * .22; A.fox.scale.y = 1 + Math.sin(t * 2) * .008; A.juke.disc.rotation.y = t * 1.6; A.juke.notes.forEach((n, j) => { const k = (t * .16 + j / 5) % 1; n.position.set(Math.sin(k * 6 + j * 2) * 1.2 - .4, 3.8 + k * 5.5, Math.cos(j * 2.1) * .9); n.rotation.y = Math.sin(t + j) * .5; n.scale.setScalar(Math.sin(k * Math.PI) + .001); });
  A.home.smoke.forEach((s, j) => { const k = (t * .07 + j / 6) % 1; s.position.set(3.5 + k * 3 + Math.sin(k * 5 + j) * .5, 14.2 + k * 10, -1.5); s.scale.setScalar(1.6 + k * 5); s.material.opacity = .26 * (1 - k) * Math.min(1, k * 8); });
  A.tree.star.rotation.y = t * .5; warm.intensity = 5.2 + Math.sin(t * 7) * .12 + Math.sin(t * 11.3) * .1; tw.intensity = 4 + Math.sin(t * 1.8) * .35; A.gift.b.forEach((q, j) => q.position.y = Math.max(0, Math.sin(t * 2.4 - j * .9)) * .32 * near(5)); A.bear.arm.rotation.z = -.25 - near(6) * (1.9 + Math.sin(t * 5) * .28);
  const o = sm(.1, .9, near(7, .9)); A.chest.lid.rotation.x = -1.75 * o; A.chest.gl.material.opacity = .75 * o; { const k = near(8), c = t * 1.1 % 1, w = c < .72 ? sm(0, .72, c) : 1 - sm(.72, .86, c); A.axe.ax.rotation.x = Math.PI - .0 + 2.42 - Math.PI - 2.42 + .95 * (-w * k) + .55; }
  const s = near(9); A.ice.m.emissiveIntensity = .5 + .18 * Math.sin(t * 1.6) + .35 * s; A.ice.bt.position.y = -.14 * Math.max(0, Math.sin(t * 2.2)) * s;
  if (frames < 3) R.shadowMap.needsUpdate = true; R.shadowMap.autoUpdate = !phone && fo > .5 && frames % 8 === 0;
  if (frames < 3 || frames % 2 === 0) { ice.visible = false; S.flakes.visible = false; R.setRenderTarget(rt); R.render(S, mir); R.setRenderTarget(null); ice.visible = true; S.flakes.visible = true; } R.shadowMap.autoUpdate = false; R.render(S, cam);
  if (++frames === 2) gl.style.opacity = 1;
  /* слабое устройство: ступенями убавляем чёткость, пока не станет плавно. Паузы неактивного окна не считаем. */
  if (frames > 30 && raw < .2) { slow = raw > .026 ? slow + 1 : Math.max(0, slow - .5); if (slow > 24 && R.getPixelRatio() > .62) { slow = 0; const p = R.getPixelRatio() * .8; R.setPixelRatio(p); R.setSize(W, HH, false); I.res.value.set(Math.floor(W * p), Math.floor(HH * p)); rt.setSize(W * p * .4 | 0, HH * p * .4 | 0); U.px.value = HH * p; } }
}
size(); window.__at = v => { cur = goal = v; frame(4000 + v * 700); }; window.__tri = () => R.info.render.triangles;
if (window.__still) { __at(0); __at(0); __at(0); } else { const loop = ms => { requestAnimationFrame(loop); if (!document.hidden && !gl.lost) frame(ms); }; gl.addEventListener('webglcontextlost', () => { gl.lost = true; gl.style.opacity = 0; }); requestAnimationFrame(loop); }
})();
