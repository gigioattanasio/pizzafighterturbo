/* Farina, scintille, sugo, lampi, onde e il portafoglio volante. Una sola maglia di quadratini, aggiornata a ogni fotogramma. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE, MAX = 700, C = s => { const c = new T.Color(s); return [c.r, c.g, c.b]; };
/* Atlante 4 × 1: sbuffo, scintilla, stella d'impatto, anello */
function atlante() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const q = c.getContext('2d'), S = 256; let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const a = r() * 6.3, d = r() * 58, R = 30 + r() * 42, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, g = q.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, S, S); }
  q.save(); q.translate(S + 128, 128); q.scale(1, 0.1); { const g = q.createRadialGradient(0, 0, 0, 0, 0, 122); g.addColorStop(0, '#fff'); g.addColorStop(0.4, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(-128, -1280, 256, 2560); } q.restore();
  q.save(); q.translate(2 * S + 128, 128); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + r() * 0.2, l = 60 + r() * 62, w = 0.05 + r() * 0.07; const g = q.createRadialGradient(0, 0, 8, 0, 0, l); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(a - w) * l, Math.sin(a - w) * l); q.lineTo(Math.cos(a + w) * l, Math.sin(a + w) * l); q.fill(); } { const g = q.createRadialGradient(0, 0, 0, 0, 0, 50); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(-60, -60, 120, 120); } q.restore();
  { const g = q.createRadialGradient(3 * S + 128, 128, 84, 3 * S + 128, 128, 124); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(3 * S, 0, S, S); }
  const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
}
class Effetti {
  constructor(scena) {
    this.v = []; const G = this.G = new T.InstancedBufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); G.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.B = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.D = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); for (const [n, a] of [['posto', this.A], ['colore', this.B], ['forma', this.D]]) { a.setUsage(T.DynamicDrawUsage); G.setAttribute(n, a); }
    /* Alfa premoltiplicato: lo stesso disegno mescola polvere (opaca) e luce (additiva) */
    this.maglia = new T.Mesh(G, new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { m: { value: atlante() } },
      vertexShader: 'attribute vec4 posto, colore, forma; varying vec2 vUv; varying vec4 vC; varying vec2 vF; void main(){ vUv = position.xy * .5 + .5; vC = colore; vF = forma.xy; vec4 p = viewMatrix * vec4(posto.xyz, 1.); float c = cos(forma.z), s = sin(forma.z); vec2 q = position.xy * posto.w; q.x *= forma.w; p.xy += vec2(q.x * c - q.y * s, q.x * s + q.y * c); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform sampler2D m; varying vec2 vUv; varying vec4 vC; varying vec2 vF; void main(){ float a = texture2D(m, vec2((vUv.x + vF.x) / 4., vUv.y)).a * vC.a; gl_FragColor = vec4(vC.rgb * a, a * (1. - vF.y)); }' })); this.maglia.frustumCulled = false; this.maglia.renderOrder = 5; scena.add(this.maglia);
    this.luce = new T.PointLight('#ffd9a0', 0, 5, 1.6); scena.add(this.luce);
    /* Onda a terra della speciale */
    this.onde = []; this.scena = scena; this.palle = new Map(); this.scie = [0, 1].map(() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(9 * 2 * 3), 3)); g.setAttribute('a', new T.BufferAttribute(new Float32Array(18), 1)); const i = []; for (let k = 0; k < 8; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(i); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color('#ffe6c0') } }, vertexShader: 'attribute float a; varying float v; void main(){ v = a; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; varying float v; void main(){ gl_FragColor = vec4(c * v * v * .55, 1.); }' })); m.frustumCulled = false; m.renderOrder = 4; scena.add(m); return m; });
  }
  nuovo(o) { if (this.v.length >= MAX) this.v.shift(); this.v.push(Object.assign({ x: 0, y: 1, z: 0.1, vx: 0, vy: 0, vz: 0, g: 0, att: 0.95, r: 0.1, cr: 0, c: [1, 1, 1], a: 1, vita: 30, t: 0, f: 0, luce: 0, rot: Math.random() * 6.3, vr: 0, largo: 1 }, o)); }
  farina(x, y, n, k = 1, verso = 0, z = 0.1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = (0.006 + Math.random() * 0.028) * k; this.nuovo({ x: x + (Math.random() - 0.5) * 0.1, y: y + (Math.random() - 0.5) * 0.1, z: z + Math.random() * 0.15, vx: Math.cos(a) * v + verso * 0.018 * k, vy: Math.sin(a) * v * 0.8 + 0.006, vz: (Math.random() - 0.3) * 0.01, att: 0.9, r: (0.06 + Math.random() * 0.1) * k, cr: 0.006 * k, c: [0.92, 0.86, 0.78], a: 0.28 + Math.random() * 0.2, vita: 26 + Math.random() * 30, vr: (Math.random() - 0.5) * 0.04 }); } }
  scintille(x, y, n, colore, k = 1, verso = 0) { const c = C(colore).map(v => v * 5); for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * 2.6 + (verso < 0 ? Math.PI : 0), v = (0.05 + Math.random() * 0.12) * k; this.nuovo({ x, y, z: 0.25, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.015, g: 0.0035, att: 0.93, r: 0.05 + Math.random() * 0.05, c, a: 1, vita: 10 + Math.random() * 14, f: 1, luce: 1, segue: 1, largo: 1.6 }); } }
  sugo(x, y, n, verso) { for (let i = 0; i < n; i++) this.nuovo({ x, y, z: 0.15, vx: verso * (0.02 + Math.random() * 0.06), vy: 0.01 + Math.random() * 0.06, vz: (Math.random() - 0.3) * 0.03, g: 0.0045, att: 0.98, r: 0.014 + Math.random() * 0.018, c: [0.5, 0.05, 0.02], a: 3, vita: 34, f: 0 }); }
  lampo(x, y, r, colore, durata = 7, forma = 2) { this.nuovo({ x, y, z: 0.35, r, cr: r * 0.06, c: C(colore).map(v => v * 4), a: 1, vita: durata, f: forma, luce: 1 }); }
  polvere(x, n = 8, k = 1) { for (let i = 0; i < n; i++) { const s = Math.random() < 0.5 ? -1 : 1; this.nuovo({ x: x + s * 0.1, y: 0.05, z: (Math.random() - 0.4) * 0.4, vx: s * (0.008 + Math.random() * 0.025) * k, vy: 0.003 + Math.random() * 0.007, att: 0.92, r: 0.08 * k, cr: 0.006, c: [0.5, 0.42, 0.38], a: 0.26, vita: 24 + Math.random() * 20 }); } }

  evento(e, L) {
    switch (e.tipo) {
      case 'colpo': { const k = 0.6 + 0.3 * e.forza; this.lampo(e.x, e.y, 0.17 * k, e.contro ? '#ffb040' : '#fff0d0', 6 + e.forza); this.lampo(e.x, e.y, 0.13 * k, '#ffcf90', 9, 3); this.scintille(e.x, e.y, 5 + e.forza * 5, '#ffb050', k, e.verso); this.farina(e.x, e.y, 5 + e.forza * 5, k, e.verso); if (e.forza > 1) this.sugo(e.x, e.y, e.forza * 4, e.verso); this.luce.position.set(e.x, e.y + 0.1, 0.8); this.luce.intensity = 5 * k; this.luce.color.set('#ffd9a0'); if (e.ko) { this.farina(e.x, e.y, 26, 1.8, e.verso); this.scintille(e.x, e.y, 30, '#ffd080', 1.6, e.verso); } break; }
      case 'parata': this.lampo(e.x, e.y, 0.2, '#a8d0ff', 6, 3); this.scintille(e.x, e.y, 6, '#a8d0ff', 0.7, -e.verso); this.farina(e.x, e.y, 4, 0.7, e.verso); this.luce.position.set(e.x, e.y, 0.8); this.luce.intensity = 2; this.luce.color.set('#b8d8ff'); break;
      case 'tonfo': this.polvere(e.x, 22, 1.5); this.farina(e.x, 0.15, 10, 1.2); break;
      case 'atterra': this.polvere(e.x, 8); break; case 'salto': case 'scatto': this.polvere(L[e.chi].x, 6, 0.8); break;
      case 'sciolta': this.lampo(e.x, e.y, 0.3, '#a8d0ff', 9, 3); this.scintille(e.x, e.y, 12, '#a8d0ff', 1, 1); this.scintille(e.x, e.y, 12, '#a8d0ff', 1, -1); break;
      case 'onda': this.onda(e.x); this.farina(e.x, 0.25, 34, 1.7); this.polvere(e.x, 26, 1.8); this.luce.position.set(e.x, 0.5, 0.9); this.luce.intensity = 12; this.luce.color.set('#ffb060'); break;
      case 'sfottoRiuscito': this.lampo(L[e.chi].x, 1.2, 0.8, '#ffb040', 16, 3); break;
      case 'proiettileFine': this.rotto(e); if (e.deviato) { this.lampo(e.x, e.y, 0.3, '#a8d0ff', 9, 3); this.scintille(e.x, e.y, 12, '#a8d0ff', 1, 1); } break;
      case 'incendio': this.fiamma(e.x, 0.1, 0.24, 18); this.scintille(e.x, 0.15, 14, '#ff9040', 1); this.polvere(e.x, 8); this.luce.position.set(e.x, 0.4, 0.8); this.luce.intensity = 9; this.luce.color.set('#ff8a3a'); break;
      case 'impastato': this.gocce(e.x, 0.7, 14, 1); this.gocce(e.x, 0.7, 14, -1); break;
    }
  }
  onda(x) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { u: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float u; varying vec2 v; void main(){ float r = length(v), a = atan(v.y, v.x), b = .5 + .5 * sin(a * 9. + sin(a * 5.) * 2.); float o = smoothstep(u - .22, u, r) * smoothstep(u + .05 + .05 * b, u, r); float c = smoothstep(u, 0., r) * .25; gl_FragColor = vec4(mix(vec3(3., 1.1, .25), vec3(4., 3.2, 2.), o) * (o + c) * (1. - u) * 1.4, 1.); }' })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, 0); m.scale.setScalar(3.4); this.scena.add(m); this.onde.push(m); }

  /* Il portafoglio: una pizza piegata in quattro che gira in aria */
  pizza() {
    const g = new T.Group(), crosta = new T.MeshStandardMaterial({ color: '#c98a45', roughness: 0.8 }), pasta = new T.MeshStandardMaterial({ color: '#e8c080', roughness: 0.85 }), rosso = new T.MeshStandardMaterial({ color: '#b02a12', roughness: 0.45 }), bianco = new T.MeshStandardMaterial({ color: '#f4ecd8', roughness: 0.5 });
    for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.012, 14, 1, false, 0, Math.PI / 2), i % 2 ? rosso : pasta); f.position.y = i * 0.015; f.rotation.y = (i % 2) * 0.05; g.add(f); const b = new T.Mesh(new T.TorusGeometry(0.19, 0.017 + (i % 2) * 0.003, 8, 16, Math.PI / 2), crosta); b.rotation.x = -Math.PI / 2; b.rotation.z = -Math.PI / 2 + (i % 2) * 0.05; b.scale.x = 1; b.position.y = i * 0.015; g.add(b); }
    for (const [x, z] of [[0.06, 0.07], [0.12, 0.05], [0.05, 0.13]]) { const m = new T.Mesh(new T.SphereGeometry(0.022, 8, 6), bianco); m.scale.y = 0.4; m.position.set(x, 0.055, z); g.add(m); } g.traverse(o => { if (o.isMesh) o.castShadow = true; }); const p = new T.Group(); g.position.set(-0.08, -0.02, -0.08); p.add(g); p.scale.setScalar(1.15); return p;
  }
  oggetto(as) { const A = PF.armi, D = PF.pizzaioli && PF.pizzaioli.DEDICHE, k = { impasto: 1.7, fiocco: 1.65, mattone: 1.5, dedica: 1.15, pianeta: 1.35 }[as]; if (!k) return this.pizza(); const m = as === 'dedica' ? A.pizza(D[this.dedica = ((this.dedica === undefined ? -1 : this.dedica) + 1) % D.length], 0.22) : A[as](as === 'fiocco' ? this.raso = ((this.raso === undefined ? -1 : this.raso) + 1) % A.RASO.length : undefined), g = new T.Group(); m.scale.setScalar(as === 'impasto' ? 1 : k); g.add(m); return g; }
  gocce(x, y, n, verso) { for (let i = 0; i < n; i++) this.nuovo({ x: x + (Math.random() - 0.5) * 0.15, y: y - 0.08, z: 0.12, vx: verso * Math.random() * 0.02, vy: Math.random() * 0.02, vz: 0.01 * Math.random(), g: 0.004, att: 0.98, r: 0.02 + Math.random() * 0.03, c: [0.86, 0.78, 0.62], a: 2, vita: 30 }); }
  fiamma(x, y, r, n) { for (let i = 0; i < n; i++) this.nuovo({ x: x + (Math.random() - 0.5) * r, y, z: 0.1 + (Math.random() - 0.5) * 0.2, vx: (Math.random() - 0.5) * 0.006, vy: 0.012 + Math.random() * 0.02, att: 0.96, r: r * (0.7 + Math.random() * 0.6), cr: -r * 0.03, c: Math.random() < 0.5 ? [2.6, 0.8, 0.12] : [2.4, 1.5, 0.4], a: 0.55, vita: 14 + Math.random() * 10, luce: 1 }); }
  polveruccia(x, y) { this.nuovo({ x, y, z: 0, r: 0.07, cr: 0.004, c: [0.6, 0.32, 0.22], a: 0.25, vita: 16 }); }
  brucia(p) { const k = Math.min(1, (p.fuoco.vita - p.t) / 20); this.fiamma(p.x + (Math.random() - 0.5) * p.fuoco.largo * 1.5, 0.05, 0.13 * k + 0.03, 2); this.luce.position.set(p.x, 0.4, 0.8); this.luce.intensity = 3.2 * k; this.luce.color.set('#ff8a3a'); }
  /* cosa resta quando un oggetto lanciato arriva */
  rotto(e) {
    switch (e.aspetto) {
      case 'impasto': this.gocce(e.x, e.y, 26, Math.random() < 0.5 ? 1 : -1); this.farina(e.x, e.y, 12, 1.1); break;
      case 'mattone': for (let i = 0; i < 22; i++) this.nuovo({ x: e.x, y: e.y, z: 0.1, vx: (Math.random() - 0.5) * 0.12, vy: 0.02 + Math.random() * 0.08, vz: (Math.random() - 0.3) * 0.03, g: 0.0055, att: 0.98, r: 0.02 + Math.random() * 0.035, c: [0.48, 0.16, 0.08], a: 3, vita: 40 }); for (let i = 0; i < 8; i++) this.nuovo({ x: e.x, y: e.y, z: 0, vx: (Math.random() - 0.5) * 0.04, vy: Math.random() * 0.02, att: 0.9, r: 0.12, cr: 0.008, c: [0.6, 0.36, 0.28], a: 0.3, vita: 30 }); break;
      case 'pianeta': for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = 0.02 + Math.random() * 0.06; this.nuovo({ x: e.x, y: e.y, z: 0.1, vx: Math.cos(a) * v, vy: Math.sin(a) * v, att: 0.93, r: 0.03 + Math.random() * 0.05, cr: -0.001, c: i % 3 ? [2.2, 1, 3] : [3, 2, 0.7], a: 0.8, vita: 26, luce: 1 }); } this.sugo(e.x, e.y, 14, 1); this.sugo(e.x, e.y, 14, -1); break;
      case 'fiocco': for (let i = 0; i < 26; i++) this.nuovo({ x: e.x, y: e.y, z: 0.12, vx: (Math.random() - 0.5) * 0.11, vy: 0.015 + Math.random() * 0.065, vz: (Math.random() - 0.3) * 0.03, g: 0.0028, att: 0.95, r: 0.018 + Math.random() * 0.022, c: C(PF.armi.RASO[i % 3]), a: 3, vita: 40 + Math.random() * 16, vr: (Math.random() - 0.5) * 0.4, largo: 1.8 }); this.farina(e.x, e.y, 8, 0.9); break;
      default: this.sugo(e.x, e.y, 16, -1); this.sugo(e.x, e.y, 16, 1); this.farina(e.x, e.y, 14, 1.2);
    }
  }
  proiettili(lista) {
    const vivi = new Set(); for (const p of lista) { const as = p.fuoco ? 'fuoco' : p.m.aspetto; if (as === 'fuoco') { this.brucia(p); continue; } vivi.add(p.id); let m = this.palle.get(p.id); if (!m) { m = this.oggetto(as); m.traverse(o => o.layers.set(1)); this.palle.set(p.id, m); this.scena.add(m); } m.position.set(p.x, p.y + Math.sin(p.t * 0.2) * 0.02, 0.05); if (as === 'impasto') { m.rotation.set(0, 0, p.t * -0.12 * Math.sign(p.vx)); m.scale.set(1.7 + 0.25 * Math.sin(p.t * 0.5), 1.7 - 0.25 * Math.sin(p.t * 0.5), 1.7); if (p.t % 4 === 0) this.gocce(p.x, p.y, 1, -Math.sign(p.vx)); continue; }
      /* il fiocco sfarfalla mentre vola */
      if (as === 'fiocco') { m.rotation.set(0.15 * Math.sin(p.t * 0.31), 0.7 * Math.sin(p.t * 0.17), Math.sign(p.vx) * (0.25 - p.t * 0.02) + 0.28 * Math.sin(p.t * 0.26)); if (p.t % 3 === 0) this.nuovo({ x: p.x, y: p.y, z: -0.05, r: 0.1, cr: 0.002, c: [1, 0.86, 0.72], a: 0.14, vita: 14 }); continue; }
      if (as === 'pianeta') { m.rotation.set(0.35, p.t * 0.14, 0.2 * Math.sin(p.t * 0.1)); if (p.t % 2 === 0) this.nuovo({ x: p.x - Math.sign(p.vx) * 0.1, y: p.y + (Math.random() - 0.5) * 0.12, z: -0.05, vx: -p.vx * 0.15, r: 0.09, cr: -0.002, c: Math.random() < 0.5 ? [1.6, 0.7, 2.6] : [2.6, 1.6, 0.5], a: 0.35, vita: 22, luce: 1 }); continue; }
      if (as === 'mattone') { m.rotation.set(0.3, 0.3, p.t * -0.3 * Math.sign(p.vx)); if (p.t % 2 === 0) this.polveruccia(p.x, p.y); continue; }
      /* all'andata la dedica si legge, al ritorno la pizza gira su sé stessa */
      if (as === 'dedica') { const via = p.m.ritorna; m.rotation.set(-0.25, Math.sin(p.t * 0.12) * 0.35, p.t > via ? (p.t - via) * 0.35 * Math.sign(p.m.velocita) : Math.sin(p.t * 0.2) * 0.08); if (p.t % 2 === 0) this.nuovo({ x: p.x, y: p.y, z: -0.05, r: 0.14, cr: 0.003, c: [1, 0.85, 0.6], a: 0.16, vita: 14 }); continue; }
      m.rotation.set(0.5, p.t * -0.55 * Math.sign(p.vx), 0.25); if (p.t % 2 === 0) this.nuovo({ x: p.x - Math.sign(p.vx) * 0.12, y: p.y, z: 0.05, r: 0.09, cr: 0.004, c: [0.95, 0.8, 0.6], a: 0.22, vita: 16 }); if (p.t % 3 === 0) this.sugo(p.x, p.y, 1, -Math.sign(p.vx) * 0.4); }
    for (const [k, m] of this.palle) if (!vivi.has(k)) { this.scena.remove(m); this.palle.delete(k); }
  }
  scia(i, punti) {
    const m = this.scie[i], P = m.geometry.attributes.position, A = m.geometry.attributes.a, n = punti.length; m.visible = n > 2; if (n < 3) return;
    for (let k = 0; k < 9; k++) { const j = Math.min(k, n - 1), p = punti[j], q = punti[Math.min(n - 1, j + 1)], o = punti[Math.max(0, j - 1)]; let dx = q[0] - o[0], dy = q[1] - o[1]; const l = Math.hypot(dx, dy) || 1, w = 0.075 * (j / n); P.setXYZ(k * 2, p[0] - dy / l * w, p[1] + dx / l * w, p[2]); P.setXYZ(k * 2 + 1, p[0] + dy / l * w, p[1] - dx / l * w, p[2]); const a = Math.min(1, l * 6) * j / n; A.setX(k * 2, a); A.setX(k * 2 + 1, a); } P.needsUpdate = A.needsUpdate = true;
  }
  passo() {
    this.luce.intensity *= 0.78; for (const o of this.onde) { o.material.uniforms.u.value += 0.045; if (o.material.uniforms.u.value >= 1) { this.scena.remove(o); o.geometry.dispose(); o.material.dispose(); o.finita = true; } } this.onde = this.onde.filter(o => !o.finita);
    for (const p of this.v) { p.t++; p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy -= p.g; p.vx *= p.att; p.vy *= p.att; p.vz *= p.att; p.r += p.cr; p.rot += p.vr; if (p.y < 0.02 && p.g) { p.y = 0.02; p.vy *= -0.2; p.vx *= 0.5; } if (p.segue) p.rot = Math.atan2(p.vy, p.vx); } this.v = this.v.filter(p => p.t < p.vita); this.scrivi();
  }
  scrivi() { let i = 0; for (const p of this.v) { const u = 1 - p.t / p.vita; this.A.setXYZW(i, p.x, p.y, p.z, p.r); this.B.setXYZW(i, ...p.c, Math.min(1, p.a) * (p.a > 1 ? Math.min(1, u * 4) : u)); this.D.setXYZW(i, p.f, p.luce, p.rot, p.largo); i++; } this.G.instanceCount = i; this.A.needsUpdate = this.B.needsUpdate = this.D.needsUpdate = true; }
  pulisci() { this.v.length = 0; this.scrivi(); this.proiettili([]); for (const o of this.onde) this.scena.remove(o); this.onde.length = 0; }
}
PF.Effetti = Effetti;
})();
