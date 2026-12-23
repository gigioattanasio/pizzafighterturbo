/* La base di tutti i luoghi e i pezzi in comune: cielo, basolato, mare, balaustra, carretto col forno, tavolini, lucine.
   Qui c'è anche il primo luogo, il lungomare con Mergellina; gli altri stanno in luoghi.js. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE;
const std = (color, roughness = 0.8, x = {}) => new T.MeshStandardMaterial({ color, roughness, ...x });
const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; };
const colore = t => { t.colorSpace = T.SRGBColorSpace; return t; };

/* Il cielo è uno solo per tutti i luoghi: cambiano i colori, il sole, le nuvole e le stelle */
const CIELO = `
uniform vec3 cB, cM, cA, sD, sC; uniform float sK;
vec3 cielo(vec3 d){ float h = clamp(d.y, -.05, 1.); vec3 c = mix(cB, cM, smoothstep(.0, .2, h)); c = mix(c, cA, smoothstep(.12, .6, h)); float k = max(dot(d, normalize(sD)), 0.);
  c += sC * (pow(k, 10.) * .35 + pow(k, 90.) * .7) + sC * 4.4 * sK * smoothstep(.9991, .9995, k); return c; }
`;
const PASSA = 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const V3 = c => new T.Vector3(...c);

/* Un luogo: scenografia ferma (fusa in pochi pezzi alla fine), cose che si muovono, colori del cielo e delle luci.
   Chi eredita definisce static dati = {...} e costruisci(). */
class Luogo {
  constructor() {
    this.t = 0; this.fiamme = []; this.vivi = []; this.gruppo = new T.Group(); this.uTempo = { value: 0 }; this.caso = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(this.dati.seme || 11);
    const c = this.dati.cielo; this.uCielo = { t: this.uTempo, cB: { value: V3(c.basso) }, cM: { value: V3(c.medio) }, cA: { value: V3(c.alto) }, sD: { value: V3(c.sole || [0, -1, 0]) }, sC: { value: V3(c.luce || [0, 0, 0]) }, sK: { value: c.disco === undefined ? 1 : c.disco }, nK: { value: c.nubi === undefined ? 0.8 : c.nubi }, nC: { value: V3(c.nubeChiara || [1.3, 0.55, 0.32]) }, nS: { value: V3(c.nubeScura || [0.3, 0.17, 0.3]) }, st: { value: c.stelle || 0 } };
    this.costruisci(); this.finisci();
  }
  get dati() { return this.constructor.dati; }
  m(g, mat, x = 0, y = 0, z = 0, ombra = true) { const o = new T.Mesh(g, mat); o.position.set(x, y, z); o.userData.ombra = ombra; (this.dentro || this.gruppo).add(o); return o; }
  /* scatola con la trama a misura di metro */
  b(mat, w, h, d, x, y, z, ombra = true) { const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, q = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < 24; i++) u.setXY(i, u.getX(i) * q[i >> 2][0], u.getY(i) * q[i >> 2][1]); return this.m(g, mat, x, y, z, ombra); }
  c(mat, r1, r2, h, x, y, z, n = 14, ombra = true) { return this.m(new T.CylinderGeometry(r1, r2, h, n), mat, x, y, z, ombra); }
  /* un oggetto composto: dentro fai() le posizioni partono da qui */
  insieme(x, y, z, giro, k, fai) { const prima = this.dentro, G = new T.Group(); G.position.set(x, y, z); G.rotation.y = giro; G.scale.setScalar(k); (prima || this.gruppo).add(G); this.dentro = G; fai(G); this.dentro = prima; return G; }
  vivo(o, f) { o.traverse(q => { q.userData.vivo = true; }); if (f) this.vivi.push(f); return o; }
  /* Fonde tutto quello che sta fermo: un disegno per materiale invece di centinaia */
  finisci() {
    this.gruppo.updateMatrixWorld(true); const lotti = new Map(), via = [];
    this.gruppo.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.userData.vivo || o.material.isShaderMaterial || Array.isArray(o.material) || !o.geometry.attributes.uv) { if (o.isMesh && o.userData.ombra) o.castShadow = o.receiveShadow = true; return; } const k = o.material.uuid + !!o.userData.ombra; if (!lotti.has(k)) lotti.set(k, []); lotti.get(k).push(o); via.push(o); });
    const v = new T.Vector3(), N = new T.Matrix3();
    for (const l of lotti.values()) {
      let nv = 0, ni = 0; for (const o of l) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; } const P = new Float32Array(nv * 3), R = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let a = 0, b = 0;
      for (const o of l) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; N.getNormalMatrix(o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(P, (a + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(R, (a + i) * 3); U[(a + i) * 2] = u.getX(i); U[(a + i) * 2 + 1] = u.getY(i); } if (g.index) for (let i = 0; i < g.index.count; i++) I[b++] = g.index.getX(i) + a; else for (let i = 0; i < p.count; i++) I[b++] = a + i; a += p.count; }
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(R, 3)); G.setAttribute('uv', new T.BufferAttribute(U, 2)); G.setIndex(new T.BufferAttribute(I, 1)); const M = new T.Mesh(G, l[0].material); M.castShadow = M.receiveShadow = !!l[0].userData.ombra; M.userData.fuso = true; this.gruppo.add(M);
    }
    for (const o of via) { o.removeFromParent(); o.geometry.dispose(); }
  }
  cielo() {
    const m = new T.Mesh(new T.SphereGeometry(120, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: this.uCielo, vertexShader: PASSA,
      fragmentShader: PF.RUMORE + CIELO + `uniform float t, nK, st; uniform vec3 nC, nS; varying vec3 d; float cc(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main(){ vec3 q = normalize(d), c = cielo(q); vec2 p = q.xz / (q.y + .12); float n = 0., a = .5; vec3 r = vec3(p * vec2(.7, 2.4) + vec2(t * .004, 0.), t * .006); for (int i = 0; i < 5; i++) { n += a * vn(r); r *= 2.1; a *= .5; }
        if (st > 0.) { float via = 0., b = .5; vec3 z = q * 3. + 4.; for (int i = 0; i < 5; i++) { via += b * vn(z); z *= 2.2; b *= .5; } float fascia = exp(-pow(dot(q, normalize(vec3(.55, .62, .3))) * 3.2, 2.)); c += st * fascia * (vec3(.34, .16, .5) * smoothstep(.35, .8, via) + vec3(.5, .3, .22) * smoothstep(.55, .9, via) * .7);
          for (int k = 0; k < 3; k++) { float s = 90. + float(k) * 70.; vec3 g = q * s, u = floor(g), f = fract(g) - .5; float h = cc(u + float(k) * 7.); float lum = step(.975 - fascia * .02, h) * smoothstep(.34, .0, length(f)) * (.6 + .4 * sin(t * (1. + h * 40.) + h * 90.)); c += st * lum * mix(vec3(.7, .8, 1.5), vec3(1.6, 1.2, .8), fract(h * 57.)) * 1.7; } }
        float nube = smoothstep(.5, .78, n) * smoothstep(.02, .12, q.y); c = mix(c, mix(nC, nS, smoothstep(.05, .42, q.y + n * .12)), nube * nK); gl_FragColor = vec4(c, 1.); }` })); m.renderOrder = -10; this.gruppo.add(m); return m;
  }
  /* La luce d'ambiente viene dallo stesso cielo, più un riquadro morbido davanti ai lottatori */
  riflessi(R) {
    const e = new T.Scene(), g = new T.PMREMGenerator(R), a = this.dati.terra || [0.16, 0.1, 0.08], k = this.dati.riquadro || [3, 2.4, 1.9]; const o = new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...this.uCielo, terra: { value: V3(a) }, riq: { value: V3(k) } }, vertexShader: PASSA, fragmentShader: CIELO + 'uniform vec3 terra, riq; varying vec3 d; void main(){ vec3 q = normalize(d); vec3 c = q.y > 0. ? cielo(q) * vec3(.8, .85, 1.1) : terra; c += riq * smoothstep(.93, .99, dot(q, normalize(vec3(-.5, .55, .7)))); gl_FragColor = vec4(c, 1.); }' })); e.add(o); const r = g.fromScene(e, 0.02); g.dispose(); o.geometry.dispose(); o.material.dispose(); return r;
  }
  passo(dt, eccitato) { this.t += dt; this.uTempo.value = this.t; this.guizzo = 0.8 + 0.2 * Math.sin(this.t * 11) * Math.sin(this.t * 7.3) + 0.1 * Math.sin(this.t * 23); for (const v of this.fiamme) v.scale.y = 0.9 + 0.25 * this.guizzo; for (const f of this.vivi) f(this.t, dt, eccitato); }
  /* Le tele dipinte passano subito alla scheda grafica e poi si svuotano. Ogni luogo ne ha per 40-70 MB, che Safari tiene in più copie
     e libera tardi: dopo qualche incontro si superava il miliardo di byte e l'iPhone chiudeva la pagina */
  consegna(R) {
    const tele = new Set(); this.gruppo.traverse(o => { for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && t.image && t.image.getContext) { R.initTexture(t); tele.add(t.image); } } }); for (const c of tele) c.width = c.height = 0;
  }
  libera() { this.gruppo.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } }); if (this.ambiente) this.ambiente.dispose(); }
  suolo({ w = 22, h = 9.6, z = 1.6, tinta = '#ffffff', lucido = 0.62 } = {}) {
    const S = 2048, disegna = bump => (q) => { const r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7); q.fillStyle = bump ? '#1a1a1a' : '#17120f'; q.fillRect(0, 0, S, S);
      for (let y = 0; y < 12; y++) for (let x = -(y % 2) * 120; x < S;) { const l = 200 + r() * 140, v = 50 + r() * 34, a = 3 + r() * 3; const g = q.createLinearGradient(x, y * 170, x + l, y * 170 + 165); if (bump) { const h = 165 + r() * 60; g.addColorStop(0, `rgb(${h},${h},${h})`); g.addColorStop(1, `rgb(${h - 30},${h - 30},${h - 30})`); } else { g.addColorStop(0, `rgb(${v * 1.1},${v},${v * 0.95})`); g.addColorStop(1, `rgb(${v * 0.92},${v * 0.86},${v * 0.86})`); } q.fillStyle = g; q.beginPath(); q.roundRect(x + a, y * 170.67 + a, l - a * 2, 168 - a * 2, 14 + r() * 14); q.fill(); x += l; }
      for (let i = 0; i < 26000; i++) { q.fillStyle = `rgba(${r() > 0.5 ? '255,235,215' : '0,0,0'},${r() * (bump ? 0.045 : 0.09)})`; const s = 1 + r() * 6; q.fillRect(r() * S, r() * S, s, s * (0.5 + r())); } if (!bump) for (let i = 0; i < 60; i++) { const x = r() * S, y = r() * S, R = 60 + r() * 160, g = q.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(10,6,4,${0.1 + r() * 0.2})`); g.addColorStop(1, 'rgba(10,6,4,0)'); q.fillStyle = g; q.fillRect(x - R, y - R, R * 2, R * 2); } };
    const a = colore(tela(S, S, disegna(0))), b = tela(S, S, disegna(1)); for (const t of [a, b]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / 5, h / 4.57); t.anisotropy = 16; }
    const m = new T.MeshPhysicalMaterial({ map: a, color: tinta, bumpMap: b, bumpScale: 5, roughness: lucido, roughnessMap: b, specularIntensity: 0.9 }); /* da lontano il bagnato si spegne: altrimenti i riflessi sfarfallano nella sfocatura */ m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 1., .92 * smoothstep(6.2, 10., length(vViewPosition)));'); }; m.customProgramCacheKey = () => 'basolato'; const o = this.m(new T.PlaneGeometry(w, h), m, 0, 0, z); o.rotation.x = -Math.PI / 2; this.suoloMat = m; return o;
  }
  mare() {
    const o = this.m(new T.PlaneGeometry(170, 84), new T.ShaderMaterial({ uniforms: this.uCielo, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: PF.RUMORE + CIELO + `uniform float t; varying vec3 w; void main(){ vec3 v = normalize(w - cameraPosition); float l = length(w - cameraPosition); vec2 p = w.xz; float e = .02; float k = 1. / (1. + l * .035);
        vec3 n = vec3(0.); for (int i = 0; i < 4; i++) { float f = pow(1.9, float(i)); vec3 q = vec3(p * vec2(.5, 1.5) * f, t * (.35 + .2 * float(i))); float h = vn(q); n.x += (vn(q + vec3(.1, 0., 0.)) - h) / f; n.z += (vn(q + vec3(0., .1, 0.)) - h) / f; } n = normalize(vec3(n.x * 3. * k, 1., n.z * 4. * k));
        vec3 r = reflect(v, n); r.y = abs(r.y); float F = .06 + .94 * pow(1. - max(dot(-v, n), 0.), 4.); vec3 c = mix(vec3(.02, .035, .07), cielo(r) * .9, F); c = mix(c, cB * .95, smoothstep(30., 85., l) * .45); gl_FragColor = vec4(c, 1.); }` }), 0, -2.2, -46, false); o.rotation.x = -Math.PI / 2;
  }
  /* Profilo di montagna o collina: punti [x, y] su un piano lontano */
  profilo(punti, col, z, y = -2.2) { const s = new T.Shape(); s.moveTo(punti[0][0], -3); for (const p of punti) s.lineTo(...p); s.lineTo(punti[punti.length - 1][0], -3); return this.m(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: col }), 0, y, z, false); }
  /* Il Vesuvio come si vede dal lungomare: a sinistra il Somma, a destra il Gran Cono */
  vesuvio(x0, col, z, k = 1) { const v = []; for (let i = 0; i <= 80; i++) { const x = -40 + i, a = 14.2 * Math.exp(-(((x - 9) / 9.5) ** 2)), b = 11.6 * Math.exp(-(((x + 3) / 7.5) ** 2)), base = 2.3 * Math.exp(-((x / 34) ** 2)); let y = Math.max(a, b) + base; if (Math.abs(x - 9) < 3) y = Math.min(y, 14.9 - Math.abs(x - 9) * 0.1 + Math.sin(x * 3) * 0.12); v.push([x0 + x * 1.25 * k, (y * 0.92 + Math.sin(x * 1.7) * 0.12) * k]); } return this.profilo(v, col, z); }
  puntiLuce(n, x0, x1, y0, y1, z, col = '#ffc070', forza = 2.6, size = 0.28) { const g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([x0 + this.caso() * (x1 - x0), y0 + this.caso() * (y1 - y0), z + this.caso() * 0.4], i * 3); g.setAttribute('position', new T.BufferAttribute(p, 3)); const o = new T.Points(g, new T.PointsMaterial({ color: new T.Color(col).multiplyScalar(forza), size })); this.gruppo.add(o); return o; }
  /* Barca col suo albero: dondola */
  barca(x, z, k, col, albero = 0) {
    const G = new T.Group(), s = new T.Shape(); s.moveTo(-1, 0.35); s.quadraticCurveTo(0, 0.1, 1.1, 0.42); s.quadraticCurveTo(0.7, -0.3, 0, -0.32); s.quadraticCurveTo(-0.7, -0.3, -1, 0.35); G.add(new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false }), std(col, 0.6))); if (albero) { const a = new T.Mesh(new T.CylinderGeometry(0.018, 0.028, albero, 6), std('#d8d2c8', 0.5)); a.position.set(0.1, albero / 2, 0.35); const c = new T.Mesh(new T.BoxGeometry(0.75, 0.2, 0.42), std('#e8e2d6', 0.6)); c.position.set(-0.15, 0.36, 0.35); const v = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.9, 6), std('#2e4a6a', 0.8)); v.rotation.z = Math.PI / 2; v.position.set(-0.38, 0.72, 0.35); G.add(a, c, v); }
    G.position.set(x, -2, z); G.scale.setScalar(k); G.rotation.y = (this.caso() - 0.5) * 0.9; this.gruppo.add(this.vivo(G)); const f = this.caso() * 6; this.vivi.push(t => { G.position.y = -2 + Math.sin(t * 0.9 + f) * 0.06; G.rotation.z = Math.sin(t * 0.7 + f) * 0.025; }); return G;
  }
  balaustra(lampioni = [-7.2, 0, 7.2]) {
    const pietra = std('#a8968a', 0.9, { bumpMap: tela(256, 256, (q, w, h) => { q.fillStyle = '#999'; q.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { q.fillStyle = `rgba(${this.caso() > 0.5 ? 255 : 0},${0},0,${this.caso() * 0.2})`; q.fillRect(this.caso() * w, this.caso() * h, 2 + this.caso() * 6, 2 + this.caso() * 4); } }), bumpScale: 1 });
    this.m(new T.BoxGeometry(22, 0.2, 0.42), pietra, 0, 0.1, -3.05); this.m(new T.BoxGeometry(22, 0.13, 0.4), pietra, 0, 0.98, -3.05); this.m(new T.BoxGeometry(22, 0.05, 0.3), pietra, 0, 0.89, -3.05);
    const p = [[0.075, 0], [0.075, 0.05], [0.04, 0.08], [0.055, 0.13], [0.085, 0.22], [0.08, 0.32], [0.045, 0.44], [0.035, 0.52], [0.055, 0.56], [0.04, 0.6], [0.075, 0.63], [0.075, 0.68]].map(v => new T.Vector2(...v)), g = new T.LatheGeometry(p, 12), posti = []; for (let x = -10.6; x <= 10.6; x += 0.29) { const k = Math.round(x / 3.6) * 3.6; if (Math.abs(x - k) > 0.36) posti.push(x); }
    const I = new T.InstancedMesh(g, pietra, posti.length), M = new T.Matrix4(); posti.forEach((x, i) => I.setMatrixAt(i, M.makeTranslation(x, 0.2, -3.05))); I.receiveShadow = true; this.gruppo.add(I); for (let x = -10.8; x < 11; x += 3.6) { this.m(new T.BoxGeometry(0.42, 1.06, 0.46), pietra, x, 0.53, -3.05); }
    /* Lampioni */
    const ferro = std('#1c2220', 0.45, { metalness: 0.7 }), globo = new T.MeshBasicMaterial({ color: new T.Color('#ffd49a').multiplyScalar(3.2) }); for (const x of lampioni) { this.m(new T.CylinderGeometry(0.045, 0.075, 3.1, 10), ferro, x, 2.6, -3.05); this.m(new T.CylinderGeometry(0.13, 0.17, 0.3, 10), ferro, x, 1.2, -3.05); for (const s of [-1, 1]) { const b = this.m(new T.TorusGeometry(0.24, 0.02, 6, 12, Math.PI), ferro, x + s * 0.24, 4.05, -3.05); b.rotation.z = Math.PI; this.m(new T.SphereGeometry(0.15, 16, 12), globo, x + s * 0.48, 4.22, -3.05, false); } }
  }
  carretto() {
    const X = -4.35, Z = -2.05, legno = std('#5a3520', 0.75), rosso = std('#a02a1e', 0.6), mattone = std('#8a4a34', 0.9, { bumpMap: tela(256, 128, (q, w, h) => { q.fillStyle = '#222'; q.fillRect(0, 0, w, h); q.fillStyle = '#ddd'; for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) q.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12); }), bumpScale: 3 });
    this.m(new T.BoxGeometry(2.7, 0.8, 1.1), legno, X, 0.62, Z); this.m(new T.BoxGeometry(2.8, 0.07, 1.25), std('#cfc6b8', 0.35), X, 1.05, Z); for (let i = 0; i < 7; i++) this.m(new T.BoxGeometry(0.32, 0.6, 0.03), i % 2 ? std('#e8ddc6', 0.7) : rosso, X - 1.14 + i * 0.38, 0.62, Z + 0.565);
    for (const s of [-1, 1]) { const r = this.m(new T.TorusGeometry(0.33, 0.045, 8, 24), legno, X + s * 0.85, 0.34, Z + 0.68); for (let i = 0; i < 4; i++) { const q = this.m(new T.BoxGeometry(0.62, 0.035, 0.035), legno, X + s * 0.85, 0.34, Z + 0.68); q.rotation.z = i * Math.PI / 4; } }
    /* Forno a cupola con la bocca accesa */
    const c = this.m(new T.SphereGeometry(0.58, 28, 16, 0, 6.3, 0, Math.PI / 2), mattone, X - 0.6, 1.08, Z - 0.02); c.scale.y = 1.12; this.m(new T.CylinderGeometry(0.1, 0.12, 0.9, 12), std('#3a2a24', 0.8), X - 0.75, 2.05, Z - 0.15); const arco = this.m(new T.TorusGeometry(0.25, 0.055, 8, 20, Math.PI), std('#c9b8a4', 0.8), X - 0.5, 1.12, Z + 0.545); arco.rotation.y = 0.1;
    const fuoco = this.fuoco = this.m(new T.CircleGeometry(0.25, 24, 0, Math.PI), new T.ShaderMaterial({ uniforms: { t: this.uTempo }, vertexShader: 'varying vec2 v; void main(){ v = position.xy * 4.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: PF.RUMORE + 'uniform float t; varying vec2 v; void main(){ float n = vn(vec3(v.x * 3., v.y * 2. - t * 2.6, t * .8)) * .65 + vn(vec3(v.x * 7., v.y * 5. - t * 4., 3.)) * .35; float f = smoothstep(.15, .9, n + .55 - v.y * .75); vec3 c = mix(vec3(.12, .02, .005), vec3(3.4, 1.1, .16), f); c = mix(c, vec3(5., 3.4, 1.3), smoothstep(.75, 1.15, n + .5 - v.y)); gl_FragColor = vec4(c, 1.); }' }), X - 0.5, 1.12, Z + 0.56, false); fuoco.rotation.y = 0.1;
    /* Tenda a strisce */
    for (const x of [-1.3, 1.3]) this.m(new T.CylinderGeometry(0.025, 0.025, 1.75, 8), legno, X + x, 1.9, Z + 0.5); const strisce = colore(tela(512, 64, (q) => { for (let i = 0; i < 16; i++) { q.fillStyle = i % 2 ? '#efe6d2' : '#b02c20'; q.fillRect(i * 32, 0, 32, 64); } })); const t = this.m(new T.PlaneGeometry(3.1, 1.55, 30, 6), std('#fff', 0.85, { map: strisce, side: T.DoubleSide }), X, 2.86, Z + 0.05); t.rotation.x = -1.12; { const p = t.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 3.1 + 0.5) * Math.PI * 16) * 0.012 + Math.sin((p.getY(i) / 1.55 + 0.5) * Math.PI) * 0.09); t.geometry.computeVertexNormals(); }
    const insegna = colore(tela(1024, 200, (q, w, h) => { q.fillStyle = '#14261c'; q.fillRect(0, 0, w, h); q.strokeStyle = '#d8b25a'; q.lineWidth = 8; q.strokeRect(14, 14, w - 28, h - 28); q.fillStyle = '#ffe9b8'; q.font = 'italic bold 104px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('Pizze a portafoglio', w / 2, h / 2 + 4); })); this.m(new T.BoxGeometry(2.3, 0.44, 0.05), [legno, legno, legno, legno, std('#fff', 0.6, { map: insegna, emissive: '#ffffff', emissiveMap: insegna, emissiveIntensity: 0.5 }), legno], X, 2.42, Z + 0.78);
    /* Pizze, farina e basilico sul banco */
    for (const [x, k] of [[0.25, 1], [0.72, 0.9]]) { this.m(new T.CylinderGeometry(0.17 * k, 0.17 * k, 0.02, 24), std('#b43a1c', 0.5), X + x, 1.105, Z + 0.28); const b = this.m(new T.TorusGeometry(0.17 * k, 0.025, 8, 24), std('#c98e4e', 0.8), X + x, 1.11, Z + 0.28); b.rotation.x = Math.PI / 2; } for (let i = 0; i < 3; i++) { const s = this.m(new T.LatheGeometry([[0, 0], [0.15, 0], [0.185, 0.05], [0.18, 0.2], [0.15, 0.31], [0.05, 0.37], [0.045, 0.39], [0.085, 0.45], [0, 0.44]].map(p => new T.Vector2(...p)), 18), std('#a8906a', 0.95), X + 1.62 + i * 0.3, 0, Z - 0.15 + (i % 2) * 0.26); s.scale.set(1, 0.85 + (i % 2) * 0.15, 0.85); s.rotation.y = i; }
  }
  tavolini() {
    const legno = std('#4a3020', 0.7), quadri = colore(tela(256, 256, (q) => { q.fillStyle = '#efe8da'; q.fillRect(0, 0, 256, 256); q.fillStyle = '#b8302acc'; for (let i = 0; i < 8; i++) { q.globalAlpha = 0.62; q.fillRect(i * 32, 0, 16, 256); q.fillRect(0, i * 32, 256, 16); } })); quadri.wrapS = quadri.wrapT = T.RepeatWrapping; const tovaglia = std('#fff', 0.9, { map: quadri });
    for (const [x, z] of [[3.5, -2.15], [5.6, -2.0]]) { this.m(new T.CylinderGeometry(0.42, 0.42, 0.03, 28), tovaglia, x, 0.76, z); const f = this.m(new T.CylinderGeometry(0.42, 0.48, 0.26, 28, 1, true), tovaglia, x, 0.63, z); f.material.side = T.DoubleSide; this.m(new T.CylinderGeometry(0.03, 0.03, 0.74, 8), legno, x, 0.37, z); this.m(new T.CylinderGeometry(0.2, 0.24, 0.04, 16), legno, x, 0.02, z); this.m(new T.CylinderGeometry(0.035, 0.045, 0.2, 12), std('#2c5a34', 0.15), x + 0.12, 0.87, z); const v = this.m(new T.CylinderGeometry(0.022, 0.03, 0.09, 10), new T.MeshBasicMaterial({ color: new T.Color('#ffb050').multiplyScalar(2.4) }), x - 0.08, 0.82, z + 0.1, false); v.userData.vivo = true; this.fiamme.push(v);
      for (const s of [-1, 1]) { const X = x + s * 0.68; this.m(new T.BoxGeometry(0.36, 0.03, 0.36), legno, X, 0.45, z); this.m(new T.BoxGeometry(0.03, 0.5, 0.36), legno, X + s * 0.17, 0.7, z); for (const a of [-1, 1]) for (const b of [-1, 1]) this.m(new T.BoxGeometry(0.03, 0.45, 0.03), legno, X + a * 0.15, 0.22, z + b * 0.15); } }
    const g = new T.ConeGeometry(1.25, 0.5, 8, 1, true), o = this.m(g, std('#a83224', 0.85, { side: T.DoubleSide, flatShading: true }), 5.6, 2.5, -2.1); this.m(new T.CylinderGeometry(0.03, 0.03, 2.6, 8), legno, 5.6, 1.35, -2.1);
  }
  lucine() {
    const p = [], pali = [[-9, 3.6], [-3.6, 4.1], [1.6, 3.8], [6.2, 4.2], [11, 3.7]]; for (let k = 0; k < 4; k++) { const [a, ya] = pali[k], [b, yb] = pali[k + 1], pts = []; for (let i = 0; i <= 15; i++) { const u = i / 15, y = ya + (yb - ya) * u - 0.62 * 4 * u * (1 - u); pts.push(new T.Vector3(a + (b - a) * u, y, -2.3)); if (i < 15) p.push([a + (b - a) * u, y - 0.06, -2.3]); } this.gruppo.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: '#1a1210' }))); }
    const I = this.bulbi = new T.InstancedMesh(new T.SphereGeometry(0.045, 10, 8), new T.MeshBasicMaterial({ color: '#fff' }), p.length), M = new T.Matrix4(), cols = ['#ffc46a', '#ff8a4a', '#ffe0a0', '#ffb050'].map(c => new T.Color(c).multiplyScalar(3.4)); p.forEach((q, i) => { I.setMatrixAt(i, M.makeTranslation(...q)); I.setColorAt(i, cols[i % 4]); }); this.gruppo.add(I);
  }
}

/* ---------------- Mergellina ---------------- */
class Mergellina extends Luogo {
  costruisci() {
    this.cielo(); this.suolo(); this.mare(); this.balaustra([-3.6, 3.6]); this.carretto(); this.tavolini(); this.lucine(); const r = this.caso;
    /* La collina di Posillipo scende da destra verso il capo, a sinistra il sole sul mare */
    const cresta = x => x < -30 ? 0 : 1.2 + 14.5 * Math.pow(Math.max(0, Math.min(1, (x + 30) / 62)), 0.85) + Math.sin(x * 0.35) * 0.35 + Math.sin(x * 0.9 + 1) * 0.2, giu = x => 1.1 + 6.5 * Math.pow(Math.max(0, Math.min(1, (x + 16) / 50)), 0.8) + Math.sin(x * 0.5) * 0.25;
    const linea = (f, da, a, frastaglia) => { const p = []; for (let x = da; x <= a; x += 0.5) p.push([x, f(x) + r() * frastaglia]); return p; }; this.profilo(linea(cresta, -30, 46, 0.35), '#70403f', -72); this.profilo(linea(giu, -16, 42, 0.45), '#4d2f33', -60);
    /* Le case arrampicate: scatole pastello con le finestre accese */
    const fin = colore(tela(64, 64, q => { q.fillStyle = '#000'; q.fillRect(0, 0, 64, 64); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { q.fillStyle = r() < 0.2 ? ['#ffce86', '#ffb060', '#ffe2b0'][r() * 3 | 0] : '#120a0a'; q.fillRect(x * 16 + 4, y * 16 + 3, 8, 9); } })), G = new T.BoxGeometry(1, 1, 1);
    const case_ = (n, f, z, da, a, su, scala, luce) => { const I = new T.InstancedMesh(G, std('#fff', 0.95, { emissive: '#ffffff', emissiveMap: fin, emissiveIntensity: luce }), n), M = new T.Matrix4(), Q = new T.Quaternion(), c = new T.Color(), pal = ['#c98f70', '#d8a988', '#b8705a', '#e0c0a0', '#a8605a', '#cfa27a']; for (let i = 0; i < n; i++) { const x = da + r() * (a - da), h = (0.7 + r() * 1.3) * scala, w = (0.8 + r() * 1.5) * scala, y = f(x) * (0.06 + r() * su); I.setMatrixAt(i, M.compose(new T.Vector3(x, y - 2.2 + h / 2, z + r() * 0.8), Q, new T.Vector3(w, h, 0.6))); I.setColorAt(i, c.set(pal[r() * 6 | 0]).multiplyScalar(0.42 + r() * 0.3)); } this.gruppo.add(I); };
    case_(270, cresta, -71, -22, 44, 0.8, 1.25, 0.7); case_(230, giu, -59, -12, 40, 0.8, 1.05, 0.9);
    /* pini e macchie di verde fra le case */
    const verde = (n, f, z, da, a) => { const I = new T.InstancedMesh(new T.IcosahedronGeometry(0.9, 1), std('#fff', 1), n), M = new T.Matrix4(), Q = new T.Quaternion(), c = new T.Color(); for (let i = 0; i < n; i++) { const x = da + r() * (a - da), k = 0.45 + r() * 0.55; I.setMatrixAt(i, M.compose(new T.Vector3(x, f(x) * (0.15 + r() * 0.85) - 2.1, z + 0.9), Q, new T.Vector3(k * 1.7, k * 0.8, k * 0.5))); I.setColorAt(i, c.set(['#3a3f2c', '#4a4a30', '#2f3a30'][r() * 3 | 0])); } this.gruppo.add(I); }; verde(80, x => cresta(x) * 0.93, -71, -24, 44); verde(75, x => giu(x) * 0.9, -59, -13, 40); this.puntiLuce(90, -10, 36, -1.9, -1.5, -58, '#ffb060', 3.2, 0.3);
    /* Il porticciolo: barche a vela ormeggiate in fila */
    for (const [z, n, da, a, k] of [[-15, 6, -8, 8, 1.1], [-20, 8, -11, 11, 1.25], [-27, 9, -13, 16, 1.5]]) for (let i = 0; i < n; i++) this.barca(da + (a - da) * (i + r() * 0.5) / n, z - r() * 1.5, k, ['#e6e0d4', '#d9d3c6', '#34506e', '#8e2f26'][r() * 4 | 0], 2.6 + r() * 1.5);
    const molo = std('#5a4238', 0.95); this.b(molo, 30, 0.3, 1, 4, -1.9, -30, false); for (let i = 0; i < 9; i++) { this.c(std('#1c2220', 0.5), 0.03, 0.04, 1.7, -9 + i * 3.2, -0.9, -30, 6, false); this.m(new T.SphereGeometry(0.13, 8, 6), new T.MeshBasicMaterial({ color: new T.Color('#ffc88a').multiplyScalar(2.6) }), -9 + i * 3.2, 0, -30, false); }
  }
}
Mergellina.dati = { nome: 'Lungomare, Mergellina', seme: 11, cielo: { basso: [1, 0.47, 0.2], medio: [0.62, 0.27, 0.33], alto: [0.1, 0.1, 0.26], sole: [-0.27, 0.075, -1], luce: [1, 0.5, 0.18] }, nebbia: ['#c8684a', 45, 170],
  chiave: ['#ffe6cc', 2.7, -2.4, 4.6, 4.4], dietro: ['#ff8a45', 4.6, -3.6, 2.2, -4.4], freddo: ['#7f9cff', 1.3, 4, 2, -3], punti: [['#ffc080', 8, 9, -3.6, 3.9, -2.4], ['#ffc080', 8, 9, 3.6, 3.9, -2.4], ['#ff7a2a', 11, 5, -4.75, 1.35, -1.05, true]],
  gente: [[-2.45, -2.35, 'passante3'], [-1.75, -2.55, 'passante2'], [-1.0, -2.4, 'passante1'], [0.55, -2.5, 'passante4'], [1.25, -2.35, 'passante3'], [1.95, -2.55, 'passante2'], [2.62, -2.45, 'passante1'], [-6.6, -2.3, 'passante4'], [4.6, -2.6, 'passante3'], [7.0, -2.4, 'passante2'], [-3.1, -2.75, 'passante4'], [6.4, -2.7, 'passante1']] };

/* ---------------- chi tiene insieme tutto ---------------- */
/* Luci e pubblico sono sempre gli stessi e cambiano solo posto e colore: così passare da un luogo all'altro non fa ricompilare i lottatori.
   Restano in memoria gli ultimi tre luoghi visitati. */
class Arena {
  constructor(scena, renderer) {
    this.s = scena; this.R = renderer; this.fatti = new Map(); this.gente = null; this.id = null; scena.fog = new T.Fog('#000', 40, 160);
    const k = this.chiave = new T.DirectionalLight(); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -3.6, right: 3.6, top: 3.2, bottom: -2.2, near: 1, far: 14 }); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.012; k.shadow.radius = 3; this.dietro = new T.DirectionalLight(); this.freddo = new T.DirectionalLight(); this.punti = [0, 1, 2].map(() => new T.PointLight('#fff', 0, 5, 1.7)); scena.add(k, k.target, this.dietro, this.freddo, ...this.punti); this.vai('mergellina');
  }
  /* true se il luogo è già pronto: chi non vuole scatti può controllare prima di chiedere */
  pronto(id) { return this.fatti.has(id); }
  vai(id) {
    if (!PF.luoghi[id]) id = 'mergellina'; if (this.id === id) return this.luogo; if (this.luogo) this.s.remove(this.luogo.gruppo);
    let l = this.fatti.get(id); this.fatti.delete(id); if (!l) { l = new PF.luoghi[id](); l.ambiente = l.riflessi(this.R); l.consegna(this.R); } this.fatti.set(id, l); /* sul telefono la memoria è poca: un luogo in meno da tenere pronto */ while (this.fatti.size > (PF.tocco && PF.tocco.attivo ? 2 : 3)) { const [k, v] = this.fatti.entries().next().value; this.fatti.delete(k); v.libera(); }
    this.id = id; this.luogo = l; this.s.add(l.gruppo); const d = l.dati, metti = (o, [col, forza, x, y, z]) => { o.color.set(col); o.intensity = forza; o.position.set(x, y, z); };
    metti(this.chiave, d.chiave); metti(this.dietro, d.dietro); metti(this.freddo, d.freddo); this.punti.forEach((p, i) => { const q = d.punti[i]; if (!q) { p.intensity = 0; return; } p.color.set(q[0]); p.intensity = q[1]; p.distance = q[2]; p.position.set(q[3], q[4], q[5]); }); this.s.environment = l.ambiente.texture; this.s.environmentIntensity = d.ambiente || 0.62; this.s.fog.color.set(d.nebbia[0]); this.s.fog.near = d.nebbia[1]; this.s.fog.far = d.nebbia[2]; this.disponi(); return l;
  }
  /* Il telefono si è ripreso la scheda grafica (app in secondo piano, memoria finita): disegni e riflessi dei luoghi sono persi, si rifanno */
  rifai() { const id = this.id; if (this.luogo) this.s.remove(this.luogo.gruppo); for (const l of this.fatti.values()) l.libera(); this.fatti.clear(); this.id = this.luogo = null; this.vai(id); }
  /* Il pubblico: quattro corpi scolpiti come i lottatori, ripetuti e vestiti in modo diverso */
  pubblico() {
    const N = ['passante3', 'passante2', 'passante1', 'passante4', 'passante3', 'passante2', 'passante1', 'passante4', 'passante3', 'passante2', 'passante4', 'passante1'], r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(23);
    this.gente = N.map((n, i) => { const m = new PF.Modello(n, { ombra: true, scala: { mano: 1, testa: 1.02, piede: 1 } }); m.gruppo.scale.setScalar(0.93 + r() * 0.1); if (n === 'passante2') m.gruppo.scale.multiplyScalar(0.93); this.s.add(m.gruppo); return { m, n, fase: r() * 6.3, vel: 0.9 + r() * 0.5, tipo: i % 3, entusiasmo: 0 }; }); this.disponi();
  }
  disponi() { if (!this.gente) return; const posti = [...this.luogo.dati.gente]; for (const g of this.gente) { const i = posti.findIndex(p => p[2] === g.n), p = i < 0 ? null : posti.splice(i, 1)[0]; g.m.gruppo.visible = g.qui = !!p; if (p) { g.m.gruppo.position.set(p[0], p[3] || 0, p[1]); g.m.giro.rotation.y = -Math.atan2(p[0] * 0.7, 3); } } }
  posaGente(g, eccitato) {
    const o = this.t * g.vel, e = g.entusiasmo += ((eccitato ? 1 : 0) - g.entusiasmo) * (eccitato ? 0.12 : 0.02), r = Math.sin(o * 1.6 + g.fase), salta = Math.max(0, Math.sin(o * 9 + g.fase)) * e, su = e * (g.tipo === 0 ? 0.62 : g.tipo === 1 ? 0.5 : 0.2);
    const b = [{ mS: [0.16, 1.12, 0.26], mD: [-0.16, 1.1, 0.28] }, { mS: [0.27, 0.9, 0.06], mD: [-0.2, 1.38, 0.24] }, { mS: [0.26, 0.92, 0.08], mD: [-0.26, 0.92, 0.08] }][g.tipo], applaude = g.tipo === 2 ? e : 0, ap = Math.sin(o * 22 + g.fase) * 0.06;
    const mS = [b.mS[0] * (1 - applaude) + (0.1 + ap) * applaude, b.mS[1] + su + applaude * 0.18 + r * 0.02, b.mS[2] + applaude * 0.24], mD = [b.mD[0] * (1 - applaude) - (0.1 + ap) * applaude, b.mD[1] + su + applaude * 0.18 - r * 0.02, b.mD[2] + applaude * 0.24];
    return PF.pose.compila(g.m.sch, { a: [r * 0.02, 0.945 + salta * 0.05, 0], b: [0, r * 4, r * 1.5], s: [3 + e * 3, r * 6, r * 2], t: [4 - e * 6, Math.sin(o * 0.7 + g.fase) * 16 * (1 - e), 0], mS, mD, gS: 10, gD: 10, fS: [0.13, salta * 0.05, 0.02, salta * 14, 12], fD: [-0.13, salta * 0.05, 0.0, salta * 14, -12], bocca: e * 0.9, mani: g.tipo === 1 && e < 0.3 ? 'aa' : 'aa' });
  }
  passo(dt, eccitato, centro) {
    const l = this.luogo, d = l.dati; l.passo(dt, eccitato); this.t = l.t; d.punti.forEach((q, i) => { if (q[6]) this.punti[i].intensity = q[1] * l.guizzo; }); this.chiave.position.x = d.chiave[2] + centro; this.chiave.target.position.x = centro;
    if (this.gente) { this.turno = ((this.turno || 0) + 1) % 2; this.gente.forEach((g, i) => { if (g.qui && i % 2 === this.turno) g.m.posa(this.posaGente(g, eccitato)); }); }
  }
}
Object.assign(PF, { Arena, Luogo, luoghi: { mergellina: Mergellina }, pittore: { std, tela, colore, CIELO, PASSA } });
})();
