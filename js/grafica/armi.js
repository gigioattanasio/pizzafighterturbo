/* Le armi dei pizzaioli: oggetti piccoli, costruiti da codice. Ogni funzione restituisce un gruppo centrato sull'impugnatura. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE;
const mat = (color, roughness = 0.6, metalness = 0, extra) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const gruppo = (...m) => { const g = new T.Group(); g.add(...m); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
const metti = (m, x = 0, y = 0, z = 0, a = 0, b = 0, c = 0) => { m.position.set(x, y, z); m.rotation.set(a, b, c); return m; };
const caso = s => { let a = s; return () => (a = Math.imul(a ^ a >>> 15, 2246822519) + 0x9e3779b9 | 0, ((a ^ a >>> 13) >>> 0) / 4294967296); };

/* Forbici da pizza dorate: due lame larghe, perno e anelli */
function forbici(apertura = 0.34) {
  const oro = mat('#e0a92e', 0.24, 0.55, { emissive: '#4a2c04' }), acciaio = mat('#f0cf78', 0.16, 0.55, { emissive: '#3c2808' }), meta = e => {
    const s = new T.Shape(); s.moveTo(0, -0.012); s.lineTo(0.05, -0.017); s.quadraticCurveTo(0.15, -0.016, 0.215, 0.004); s.lineTo(0.05, 0.012); s.lineTo(0, 0.012); s.closePath();
    const lama = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.0035, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.001, bevelSegments: 2 }), acciaio); lama.scale.y = e; lama.position.z = e * 0.0032 - 0.002;
    const manico = new T.Mesh(new T.CapsuleGeometry(0.0085, 0.085, 6, 12), oro); metti(manico, -0.045, -0.004 * e, e * 0.0032, 0, 0, Math.PI / 2 - 0.12 * e);
    const anello = new T.Mesh(new T.TorusGeometry(0.03, 0.0072, 12, 32), oro); anello.scale.set(1.25, 0.95, 1); metti(anello, -0.122, -0.017 * e, e * 0.0032);
    const g = new T.Group(); g.add(lama, manico, anello); g.rotation.z = e * apertura; return g; };
  return gruppo(meta(1), meta(-1), metti(new T.Mesh(new T.CylinderGeometry(0.011, 0.011, 0.018, 20), oro), 0, 0, 0, Math.PI / 2));
}

/* Mattone di tufo rosso con tre fori e bordi sbeccati */
function mattone() {
  const s = new T.Shape(), a = 0.118, b = 0.056, r = caso(7), P = []; for (let i = 0; i < 44; i++) { const t = i / 44 * 4, l = t | 0, f = t - l, n = (r() - 0.5) * 0.0035; P.push(l === 0 ? [-a + 2 * a * f, -b + n] : l === 1 ? [a + n, -b + 2 * b * f] : l === 2 ? [a - 2 * a * f, b + n] : [-a + n, b - 2 * b * f]); }
  s.setFromPoints(P.map(p => new T.Vector2(...p))); for (const x of [-0.065, 0, 0.065]) { const h = new T.Path(); h.absarc(x, 0, 0.0185, 0, 7, true); s.holes.push(h); }
  const G = new T.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 18 }); G.translate(0, 0, -0.025);
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#b4502f'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { q.fillStyle = ['#8f3b22', '#c9694a', '#d58a68', '#7a2f1c'][r() * 4 | 0] + '66'; q.beginPath(); q.arc(r() * 256, r() * 256, 1 + r() * 5, 0, 7); q.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 5); return gruppo(new T.Mesh(G, mat('#ffffff', 0.95, 0, { map: t, bumpMap: t, bumpScale: 2 })));
}

/* Pizza intera, vista dall'alto lungo +z; con una scritta di crema, se richiesta */
function pizza(scritta, raggio = 0.2) {
  const c = document.createElement('canvas'), L = c.width = c.height = 1024, q = c.getContext('2d'), r = caso(scritta ? 21 : 5), m = L / 2; q.fillStyle = '#c8391a'; q.fillRect(0, 0, L, L);
  const chiazza = (x, y, d, col) => { q.fillStyle = col; q.beginPath(); for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, e = d * (0.75 + r() * 0.5); q.lineTo(x + Math.cos(a) * e, y + Math.sin(a) * e); } q.closePath(); q.fill(); };
  for (let i = 0; i < 420; i++) chiazza(r() * L, r() * L, 10 + r() * 34, ['#d9512a', '#b02a12', '#e2703a', '#9e2410'][r() * 4 | 0] + '55'); q.filter = 'blur(5px)'; for (let i = 0; i < (scritta ? 7 : 26); i++) { const a = r() * 7, d = (scritta ? 330 : 90 + r() * 260); chiazza(m + Math.cos(a) * d, m + Math.sin(a) * d, 34 + r() * 30, '#f6ecd2'); } q.filter = 'none';
  const foglia = (x, y, g, k) => { q.save(); q.translate(x, y); q.rotate(g); q.fillStyle = '#2f6b26'; q.beginPath(); q.moveTo(-k, 0); q.quadraticCurveTo(0, -k * 0.75, k, 0); q.quadraticCurveTo(0, k * 0.75, -k, 0); q.fill(); q.strokeStyle = '#7fae5c'; q.lineWidth = 4; q.beginPath(); q.moveTo(-k * 0.9, 0); q.lineTo(k * 0.8, 0); q.stroke(); q.restore(); };
  if (scritta) { foglia(m - 55, 800, 0.3, 62); foglia(m + 60, 806, -0.35, 62); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; const righe = scritta.split('\n'), h = 175; righe.forEach((t, i) => { let k = 190; do q.font = `900 ${k -= 4}px "Arial Rounded MT Bold","Trebuchet MS",sans-serif`; while (q.measureText(t).width > 660); const y = m - 40 + (i - (righe.length - 1) / 2) * h; q.strokeStyle = '#7a1c0a88'; q.lineWidth = 34; q.strokeText(t, m + 5, y + 9); q.strokeStyle = q.fillStyle = '#fbf4e2'; q.lineWidth = 16; q.strokeText(t, m, y); q.fillText(t, m, y); }); }
  else for (let i = 0; i < 6; i++) foglia(m + Math.cos(i * 1.05) * (130 + 90 * (i % 2)), m + Math.sin(i * 1.05) * (130 + 90 * (i % 2)), i * 1.7, 62);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const disco = new T.Mesh(new T.CircleGeometry(raggio * 0.88, 64), mat('#ffffff', 0.45, 0, { map: t })); disco.position.z = 0.008;
  const G = new T.TorusGeometry(raggio * 0.9, raggio * 0.115, 18, 110), p = G.attributes.position, C = new Float32Array(p.count * 3), col = new T.Color(), v = new T.Vector3();
  const onde = Array.from({ length: 9 }, () => [r() * 6.28, 2 + (r() * 16 | 0), r()]), bolle = Array.from({ length: 26 }, () => [r() * 6.28, r() * 0.9 + 0.2, 0.05 + r() * 0.1]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.y, v.x), d = Math.hypot(v.x, v.y), su = Math.atan2(v.z, d - raggio * 0.9); let g = 1; for (const [f, n, w] of onde) g += 0.05 * w * Math.sin(a * n + f); let br = 0; for (const [b, u, w] of bolle) { const da = Math.atan2(Math.sin(a - b), Math.cos(a - b)), k = Math.exp(-((da / w) ** 2) - (((su - u) / 0.6) ** 2)); g += 0.16 * k; br = Math.max(br, k); } const D = raggio * 0.9 + (d - raggio * 0.9) * g; p.setXYZ(i, Math.cos(a) * D, Math.sin(a) * D, v.z * g * 0.95); col.set('#e2ab62').lerp(new T.Color('#a8662c'), 0.5 + 0.5 * Math.sin(a * 11 + su * 2)).lerp(new T.Color('#2c170c'), Math.min(1, Math.max(0, br * 1.7 - 0.5))); C.set([col.r, col.g, col.b], i * 3); }
  G.setAttribute('color', new T.BufferAttribute(C, 3)); G.computeVertexNormals(); const sotto = metti(new T.Mesh(new T.CircleGeometry(raggio * 0.92, 48), mat('#c99150', 0.9)), 0, 0, -0.004, Math.PI);
  return gruppo(disco, sotto, new T.Mesh(G, mat('#ffffff', 0.8, 0, { vertexColors: true })));
}

/* Pala da forno: manico lungo verso +x, paletta forata in fondo */
function pala() {
  const legno = mat('#a8743e', 0.7), ferro = mat('#c9ccd2', 0.32, 0.5, { side: T.DoubleSide }), s = new T.Shape(), R = 0.15; s.absarc(0, 0, R, 0.42, Math.PI * 2 - 0.42, false); s.closePath();
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = i * 0.044, y = j * 0.044; if (Math.hypot(x, y) > R - 0.045) continue; const h = new T.Path(); h.ellipse(0, 0, 0.0145, 0.0065, 0, 6.283, true, 0); s.holes.push(new T.Path(h.getPoints(14).map(p => new T.Vector2(p.x + x, p.y + y)))); }
  const f = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false }), ferro); metti(f, 0.86, 0, -0.0015, 0, 0, Math.PI);
  return gruppo(f, metti(new T.Mesh(new T.CylinderGeometry(0.0125, 0.0135, 1.2, 16), legno), 0.12, 0, 0, 0, 0, Math.PI / 2), metti(new T.Mesh(new T.CylinderGeometry(0.0155, 0.0155, 0.07, 16), ferro), 0.7, 0, 0, 0, 0, Math.PI / 2));
}

/* Impasto molto idratato: una massa molle e bitorzoluta, con bolle d'aria e un lembo che si stira */
function impasto() {
  const G = new T.SphereGeometry(0.1, 56, 36), p = G.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.1, y = p.getY(i) / 0.1, z = p.getZ(i) / 0.1, k = 1 + 0.1 * Math.sin(x * 4 + 1) * Math.sin(z * 4.5) + 0.07 * Math.sin(y * 6 + x * 3) + 0.05 * Math.sin(z * 9 + y * 5), lembo = Math.max(0, -x - 0.25) ** 1.6; p.setXYZ(i, (x * 1.15 - lembo * 0.75) * k * 0.1, (y * 0.74 * (1 - lembo * 0.45) - lembo * 0.12) * k * 0.1, z * 1.05 * (1 - lembo * 0.4) * k * 0.1); } G.computeVertexNormals();
  const m = new T.MeshPhysicalMaterial({ color: '#e6d3a8', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5 }), g = [new T.Mesh(G, m)]; for (const [x, y, z, r] of [[0.05, 0.05, 0.055, 0.026], [-0.02, 0.058, 0.05, 0.019], [0.085, 0.01, 0.05, 0.021], [0.02, 0.0, 0.094, 0.024], [0.03, 0.06, -0.05, 0.024]]) g.push(metti(new T.Mesh(new T.SphereGeometry(r, 20, 14), m), x, y, z)); return gruppo(...g);
}

/* Fiocco di raso: due cappi, due code tagliate a coda di rondine e il nodo. "n" sceglie il colore */
const RASO = ['#d4182f', '#f2b01e', '#f4ece0'];
function nastro(punti, largo, m) {                                 // striscia che segue "punti"; largo(k) = mezza larghezza, in verticale
  const P = [], I = [], n = punti.length; punti.forEach(([x, y, z], k) => { const w = largo(k / (n - 1)); P.push(x, y + w, z, x, y - w, z); if (k) { const a = k * 2; I.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new T.Mesh(g, m);
}
function fiocco(n = 0) {
  const m = new T.MeshPhysicalMaterial({ color: RASO[n % RASO.length], roughness: 0.34, sheen: 1, sheenRoughness: 0.3, sheenColor: new T.Color('#ffffff'), side: T.DoubleSide }), pezzi = [];
  for (const s of [-1, 1]) {
    pezzi.push(nastro(Array.from({ length: 33 }, (_, k) => { const a = k / 32 * Math.PI * 2; return [s * (0.012 + 0.078 * (1 - Math.cos(a))), 0.014 * (1 - Math.cos(a)), 0.05 * Math.sin(a) * (0.55 + 0.45 * Math.sin(a / 2))]; }), k => 0.017 + 0.044 * Math.sin(Math.PI * k) ** 0.8, m));
    const S = new T.Shape(); S.moveTo(-0.014, 0); S.lineTo(0.014, 0); S.lineTo(0.036, -0.17); S.lineTo(0, -0.14); S.lineTo(-0.036, -0.17); S.closePath(); const g = new T.ShapeGeometry(S, 8), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, 0.012 * Math.sin(p.getY(k) * 40)); g.computeVertexNormals(); pezzi.push(metti(new T.Mesh(g, m), s * 0.012, -0.008, 0.012, 0.1, 0, s * 0.42));
  }
  const nodo = new T.Mesh(new T.SphereGeometry(0.026, 20, 14), m); nodo.scale.set(0.85, 1.15, 0.95); pezzi.push(metti(nodo, 0, 0, 0.012)); return gruppo(...pezzi);
}

/* Pizza a portafoglio: piegata in quattro */
function portafoglio() { const s = new T.Shape(); s.moveTo(0, 0); s.absarc(0, 0, 0.17, 0, Math.PI / 2, false); s.closePath(); const strati = []; for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, curveSegments: 24 }), mat(i % 2 ? '#d8a05a' : '#e0ae68', 0.8)); strati.push(metti(f, -0.07, -0.07, i * 0.012 - 0.02)); if (i < 3) { const b = new T.Mesh(new T.TorusGeometry(0.168, 0.008, 8, 24, Math.PI / 2), mat('#c2341a', 0.4)); strati.push(metti(b, -0.07, -0.07, i * 0.012 - 0.008)); } } const o = new T.Mesh(new T.TorusGeometry(0.163, 0.016, 12, 30, Math.PI / 2), mat('#c98a45', 0.8)); strati.push(metti(o, -0.07, -0.07, 0.022)); return gruppo(...strati); }

/* Pianeta-pizza del boss: un mondo di pomodoro con l'anello di cornicione */
function pianeta(raggio = 0.11) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'), r = caso(3); q.fillStyle = '#c23a1c'; q.fillRect(0, 0, 512, 256); for (let i = 0; i < 90; i++) { q.fillStyle = ['#f3e6c4', '#e2703a', '#8e2412', '#f3e6c4'][r() * 4 | 0] + 'cc'; q.beginPath(); q.ellipse(r() * 512, r() * 256, 6 + r() * 26, 4 + r() * 10, r() * 3, 0, 7); q.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return gruppo(new T.Mesh(new T.SphereGeometry(raggio, 40, 28), mat('#ffffff', 0.5, 0, { map: t, emissive: '#ff7a3a', emissiveIntensity: 0.25, emissiveMap: t })), metti(new T.Mesh(new T.TorusGeometry(raggio * 1.6, raggio * 0.16, 12, 64), mat('#e2ab62', 0.7, 0, { emissive: '#5a2a08' })), 0, 0, 0, 1.25, 0.3)); }

PF.armi = { forbici, mattone, pizza, pala, impasto, fiocco, RASO, portafoglio, pianeta };
})();
