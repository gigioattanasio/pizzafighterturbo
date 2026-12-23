/* Lungomare al tramonto: basolato, balaustra, mare, Vesuvio, castello, il carretto col forno acceso, tavolini, lucine e pubblico. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE;
const caso = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(11);
const std = (color, roughness = 0.8, x = {}) => new T.MeshStandardMaterial({ color, roughness, ...x });
const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; };
const colore = t => { t.colorSpace = T.SRGBColorSpace; return t; };

const CIELO = `
vec3 cielo(vec3 d){ float h = clamp(d.y, -.05, 1.); vec3 basso = vec3(1., .47, .2), medio = vec3(.62, .27, .33), alto = vec3(.1, .1, .26);
  vec3 c = mix(basso, medio, smoothstep(.0, .2, h)); c = mix(c, alto, smoothstep(.12, .6, h)); vec3 s = normalize(vec3(.34, .085, -1.)); float k = max(dot(d, s), 0.);
  c += vec3(1., .5, .18) * (pow(k, 10.) * .35 + pow(k, 90.) * .7) + vec3(4., 2.4, 1.1) * smoothstep(.9991, .9995, k); return c; }
`;
class Arena {
  constructor(scena, renderer) {
    this.s = scena; this.t = 0; this.fiamme = []; this.gruppo = new T.Group(); scena.add(this.gruppo); this.uTempo = { value: 0 };
    this.cielo(); this.luci(renderer); this.suolo(); this.mare(); this.orizzonte(); this.balaustra(); this.carretto(); this.tavolini(); this.lucine(); this.gruppo.traverse(o => { if (o.isMesh && o.userData.ombra) o.castShadow = o.receiveShadow = true; });
  }
  m(g, mat, x = 0, y = 0, z = 0, ombra = true) { const o = new T.Mesh(g, mat); o.position.set(x, y, z); o.userData.ombra = ombra; this.gruppo.add(o); return o; }
  cielo() {
    const m = new T.Mesh(new T.SphereGeometry(90, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { t: this.uTempo }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: PF.RUMORE + CIELO + `uniform float t; varying vec3 d; void main(){ vec3 q = normalize(d), c = cielo(q); vec2 p = q.xz / (q.y + .12); float n = 0., a = .5; vec3 r = vec3(p * vec2(.7, 2.4) + vec2(t * .004, 0.), t * .006); for (int i = 0; i < 5; i++) { n += a * vn(r); r *= 2.1; a *= .5; }
        float nube = smoothstep(.5, .78, n) * smoothstep(.02, .12, q.y); c = mix(c, mix(vec3(1.3, .55, .32), vec3(.3, .17, .3), smoothstep(.05, .42, q.y + n * .12)), nube * .8); gl_FragColor = vec4(c, 1.); }` })); m.renderOrder = -10; this.gruppo.add(m);
  }
  luci(R) {
    const e = new T.Scene(); e.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: CIELO + 'varying vec3 d; void main(){ vec3 q = normalize(d); vec3 c = q.y > 0. ? cielo(q) * vec3(.8, .85, 1.1) : vec3(.16, .1, .08); c += vec3(3., 2.4, 1.9) * smoothstep(.93, .99, dot(q, normalize(vec3(-.5, .55, .7)))); gl_FragColor = vec4(c, 1.); }' })));
    const g = new T.PMREMGenerator(R); this.s.environment = g.fromScene(e, 0.02).texture; this.s.environmentIntensity = 0.62; g.dispose();
    const k = this.chiave = new T.DirectionalLight('#ffe6cc', 2.7); k.position.set(-2.4, 4.6, 4.4); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -3.6, right: 3.6, top: 3.2, bottom: -2.2, near: 1, far: 14 }); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.012; k.shadow.radius = 3;
    const r = new T.DirectionalLight('#ff8a45', 4.6); r.position.set(3.6, 2.2, -4.4); const f = new T.DirectionalLight('#7f9cff', 1.3); f.position.set(-4, 2, -3); this.s.add(k, k.target, r, f);
  }
  suolo() {
    const S = 2048, disegna = bump => (q) => { const r = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7); q.fillStyle = bump ? '#1a1a1a' : '#17120f'; q.fillRect(0, 0, S, S);
      for (let y = 0; y < 12; y++) for (let x = -(y % 2) * 120; x < S;) { const l = 200 + r() * 140, v = 50 + r() * 34, a = 3 + r() * 3; const g = q.createLinearGradient(x, y * 170, x + l, y * 170 + 165); if (bump) { const h = 165 + r() * 60; g.addColorStop(0, `rgb(${h},${h},${h})`); g.addColorStop(1, `rgb(${h - 30},${h - 30},${h - 30})`); } else { g.addColorStop(0, `rgb(${v * 1.1},${v},${v * 0.95})`); g.addColorStop(1, `rgb(${v * 0.92},${v * 0.86},${v * 0.86})`); } q.fillStyle = g; q.beginPath(); q.roundRect(x + a, y * 170.67 + a, l - a * 2, 168 - a * 2, 14 + r() * 14); q.fill(); x += l; }
      for (let i = 0; i < 26000; i++) { q.fillStyle = `rgba(${r() > 0.5 ? '255,235,215' : '0,0,0'},${r() * (bump ? 0.14 : 0.09)})`; const s = 1 + r() * 6; q.fillRect(r() * S, r() * S, s, s * (0.5 + r())); } if (!bump) for (let i = 0; i < 60; i++) { const x = r() * S, y = r() * S, R = 60 + r() * 160, g = q.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(10,6,4,${0.1 + r() * 0.2})`); g.addColorStop(1, 'rgba(10,6,4,0)'); q.fillStyle = g; q.fillRect(x - R, y - R, R * 2, R * 2); } };
    const a = colore(tela(S, S, disegna(0))), b = tela(S, S, disegna(1)); for (const t of [a, b]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(4.4, 2.1); t.anisotropy = 16; }
    const m = new T.MeshPhysicalMaterial({ map: a, bumpMap: b, bumpScale: 5, roughness: 0.62, roughnessMap: b, specularIntensity: 0.9 }); const o = this.m(new T.PlaneGeometry(22, 9.6), m, 0, 0, 1.6); o.rotation.x = -Math.PI / 2; this.suoloMat = m;
  }
  mare() {
    const o = this.m(new T.PlaneGeometry(170, 84), new T.ShaderMaterial({ uniforms: { t: this.uTempo }, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: PF.RUMORE + CIELO + `uniform float t; varying vec3 w; void main(){ vec3 v = normalize(w - cameraPosition); float l = length(w - cameraPosition); vec2 p = w.xz; float e = .02; float k = 1. / (1. + l * .035);
        vec3 n = vec3(0.); for (int i = 0; i < 4; i++) { float f = pow(1.9, float(i)); vec3 q = vec3(p * vec2(.5, 1.5) * f, t * (.35 + .2 * float(i))); float h = vn(q); n.x += (vn(q + vec3(.1, 0., 0.)) - h) / f; n.z += (vn(q + vec3(0., .1, 0.)) - h) / f; } n = normalize(vec3(n.x * 3. * k, 1., n.z * 4. * k));
        vec3 r = reflect(v, n); r.y = abs(r.y); float F = .06 + .94 * pow(1. - max(dot(-v, n), 0.), 4.); vec3 c = mix(vec3(.02, .035, .07), cielo(r) * .9, F); c = mix(c, vec3(.95, .5, .3), smoothstep(30., 85., l) * .45); gl_FragColor = vec4(c, 1.); }` }), 0, -2.2, -46, false); o.rotation.x = -Math.PI / 2;
  }
  orizzonte() {
    const profilo = (punti, col, z, y = -2.2) => { const s = new T.Shape(); s.moveTo(punti[0][0], -1); for (const p of punti) s.lineTo(...p); s.lineTo(punti[punti.length - 1][0], -1); const m = this.m(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: col }), 0, y, z, false); return m; };
    const v = []; for (let i = 0; i <= 80; i++) { const x = -40 + i, a = 14.2 * Math.exp(-(((x - 9) / 9.5) ** 2)), b = 11.6 * Math.exp(-(((x + 3) / 7.5) ** 2)), base = 2.3 * Math.exp(-((x / 34) ** 2)); let y = Math.max(a, b) + base; if (Math.abs(x - 9) < 3) y = Math.min(y, 14.9 - Math.abs(x - 9) * 0.1 + Math.sin(x * 3) * 0.12); v.push([x * 1.25, y * 0.92 + Math.sin(x * 1.7) * 0.12]); } profilo(v, '#8a4650', -74); 
    const costa = []; for (let i = 0; i <= 60; i++) costa.push([-60 + i * 2, 1.0 + caso() * 0.9]); profilo(costa, '#4a2c3c', -66);
    { const n = 150, g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([-55 + caso() * 110, -1.9 + caso() * 2.0, -65], i * 3); g.setAttribute('position', new T.BufferAttribute(p, 3)); this.gruppo.add(new T.Points(g, new T.PointsMaterial({ color: new T.Color('#ffc070').multiplyScalar(2.6), size: 0.28 }))); }
    /* Il castello sull'acqua */
    const c = std('#7a4a34', 0.95), G = new T.Group(); for (const [x, y, z, w, h, d] of [[0, 1.5, 0, 9, 5, 5], [-3, 3.2, 0.5, 4, 7, 4.4], [3.4, 2.4, 0.4, 3.4, 6, 4], [6.6, 0.4, 0, 6, 2.6, 4], [-6.5, 0.6, 0.4, 5, 3, 4]]) { const b = new T.Mesh(new T.BoxGeometry(w, h, d), c); b.position.set(x, y, z); G.add(b); } const f = new T.MeshBasicMaterial({ color: new T.Color('#ffb860').multiplyScalar(2) }); for (let i = 0; i < 16; i++) { const b = new T.Mesh(new T.PlaneGeometry(0.28, 0.5), f); b.position.set(-5 + caso() * 11, 1.2 + caso() * 3.4, 2.75); G.add(b); } G.position.set(-19, -2.4, -34); this.gruppo.add(G);
    /* Barche */
    for (const [x, z, k] of [[5.5, -17, 1], [12, -24, 1.3], [-4, -20, 0.9]]) { const s = new T.Shape(); s.moveTo(-1, 0.35); s.quadraticCurveTo(0, 0.1, 1.1, 0.42); s.quadraticCurveTo(0.7, -0.3, 0, -0.32); s.quadraticCurveTo(-0.7, -0.3, -1, 0.35); const b = this.m(new T.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false }), std('#3e5f7a', 0.7), x, -2.0, z, false); b.scale.setScalar(k); (this.barche = this.barche || []).push(b); }
  }
  balaustra() {
    const pietra = std('#a8968a', 0.9, { bumpMap: tela(256, 256, (q, w, h) => { q.fillStyle = '#999'; q.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { q.fillStyle = `rgba(${caso() > 0.5 ? 255 : 0},${0},0,${caso() * 0.2})`; q.fillRect(caso() * w, caso() * h, 2 + caso() * 6, 2 + caso() * 4); } }), bumpScale: 1 });
    this.m(new T.BoxGeometry(22, 0.2, 0.42), pietra, 0, 0.1, -3.05); this.m(new T.BoxGeometry(22, 0.13, 0.4), pietra, 0, 0.98, -3.05); this.m(new T.BoxGeometry(22, 0.05, 0.3), pietra, 0, 0.89, -3.05);
    const p = [[0.075, 0], [0.075, 0.05], [0.04, 0.08], [0.055, 0.13], [0.085, 0.22], [0.08, 0.32], [0.045, 0.44], [0.035, 0.52], [0.055, 0.56], [0.04, 0.6], [0.075, 0.63], [0.075, 0.68]].map(v => new T.Vector2(...v)), g = new T.LatheGeometry(p, 12), posti = []; for (let x = -10.6; x <= 10.6; x += 0.29) { const k = Math.round(x / 3.6) * 3.6; if (Math.abs(x - k) > 0.36) posti.push(x); }
    const I = new T.InstancedMesh(g, pietra, posti.length), M = new T.Matrix4(); posti.forEach((x, i) => I.setMatrixAt(i, M.makeTranslation(x, 0.2, -3.05))); I.receiveShadow = true; this.gruppo.add(I); for (let x = -10.8; x < 11; x += 3.6) { this.m(new T.BoxGeometry(0.42, 1.06, 0.46), pietra, x, 0.53, -3.05); }
    /* Lampioni */
    const ferro = std('#1c2220', 0.45, { metalness: 0.7 }), globo = new T.MeshBasicMaterial({ color: new T.Color('#ffd49a').multiplyScalar(3.2) }); for (const x of [-7.2, 0, 7.2]) { this.m(new T.CylinderGeometry(0.045, 0.075, 3.1, 10), ferro, x, 2.6, -3.05); this.m(new T.CylinderGeometry(0.13, 0.17, 0.3, 10), ferro, x, 1.2, -3.05); for (const s of [-1, 1]) { const b = this.m(new T.TorusGeometry(0.24, 0.02, 6, 12, Math.PI), ferro, x + s * 0.24, 4.05, -3.05); b.rotation.z = Math.PI; this.m(new T.SphereGeometry(0.15, 16, 12), globo, x + s * 0.48, 4.22, -3.05, false); } }
    for (const x of [-7.2, 7.2]) { const l = new T.PointLight('#ffc080', 9, 9, 1.8); l.position.set(x, 3.9, -2.6); this.s.add(l); }
  }
  carretto() {
    const X = -4.35, Z = -2.05, legno = std('#5a3520', 0.75), rosso = std('#a02a1e', 0.6), mattone = std('#8a4a34', 0.9, { bumpMap: tela(256, 128, (q, w, h) => { q.fillStyle = '#222'; q.fillRect(0, 0, w, h); q.fillStyle = '#ddd'; for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) q.fillRect(x * 32 + (y % 2) * 16 + 2, y * 16 + 2, 28, 12); }), bumpScale: 3 });
    this.m(new T.BoxGeometry(2.7, 0.8, 1.1), legno, X, 0.62, Z); this.m(new T.BoxGeometry(2.8, 0.07, 1.25), std('#cfc6b8', 0.35), X, 1.05, Z); for (let i = 0; i < 7; i++) this.m(new T.BoxGeometry(0.32, 0.6, 0.03), i % 2 ? std('#e8ddc6', 0.7) : rosso, X - 1.14 + i * 0.38, 0.62, Z + 0.565);
    for (const s of [-1, 1]) { const r = this.m(new T.TorusGeometry(0.33, 0.045, 8, 24), legno, X + s * 0.85, 0.34, Z + 0.68); for (let i = 0; i < 4; i++) { const q = this.m(new T.BoxGeometry(0.62, 0.035, 0.035), legno, X + s * 0.85, 0.34, Z + 0.68); q.rotation.z = i * Math.PI / 4; } }
    /* Forno a cupola con la bocca accesa */
    const c = this.m(new T.SphereGeometry(0.58, 28, 16, 0, 6.3, 0, Math.PI / 2), mattone, X - 0.6, 1.08, Z - 0.02); c.scale.y = 1.12; this.m(new T.CylinderGeometry(0.1, 0.12, 0.9, 12), std('#3a2a24', 0.8), X - 0.75, 2.05, Z - 0.15); const arco = this.m(new T.TorusGeometry(0.25, 0.055, 8, 20, Math.PI), std('#c9b8a4', 0.8), X - 0.5, 1.12, Z + 0.545); arco.rotation.y = 0.1;
    const fuoco = this.fuoco = this.m(new T.CircleGeometry(0.25, 24, 0, Math.PI), new T.ShaderMaterial({ uniforms: { t: this.uTempo }, vertexShader: 'varying vec2 v; void main(){ v = position.xy * 4.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: PF.RUMORE + 'uniform float t; varying vec2 v; void main(){ float n = vn(vec3(v.x * 3., v.y * 2. - t * 2.6, t * .8)) * .65 + vn(vec3(v.x * 7., v.y * 5. - t * 4., 3.)) * .35; float f = smoothstep(.15, .9, n + .55 - v.y * .75); vec3 c = mix(vec3(.12, .02, .005), vec3(3.4, 1.1, .16), f); c = mix(c, vec3(5., 3.4, 1.3), smoothstep(.75, 1.15, n + .5 - v.y)); gl_FragColor = vec4(c, 1.); }' }), X - 0.5, 1.12, Z + 0.56, false); fuoco.rotation.y = 0.1;
    this.luceForno = new T.PointLight('#ff7a2a', 10, 5, 1.7); this.luceForno.position.set(X - 0.4, 1.35, Z + 1.0); this.s.add(this.luceForno);
    /* Tenda a strisce */
    for (const x of [-1.3, 1.3]) this.m(new T.CylinderGeometry(0.025, 0.025, 1.75, 8), legno, X + x, 1.9, Z + 0.5); const strisce = colore(tela(512, 64, (q) => { for (let i = 0; i < 16; i++) { q.fillStyle = i % 2 ? '#efe6d2' : '#b02c20'; q.fillRect(i * 32, 0, 32, 64); } })); const t = this.m(new T.PlaneGeometry(3.1, 1.55, 30, 6), std('#fff', 0.85, { map: strisce, side: T.DoubleSide }), X, 2.86, Z + 0.05); t.rotation.x = -1.12; { const p = t.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / 3.1 + 0.5) * Math.PI * 16) * 0.012 + Math.sin((p.getY(i) / 1.55 + 0.5) * Math.PI) * 0.09); t.geometry.computeVertexNormals(); }
    const insegna = colore(tela(1024, 200, (q, w, h) => { q.fillStyle = '#14261c'; q.fillRect(0, 0, w, h); q.strokeStyle = '#d8b25a'; q.lineWidth = 8; q.strokeRect(14, 14, w - 28, h - 28); q.fillStyle = '#ffe9b8'; q.font = 'italic bold 104px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('Pizze a portafoglio', w / 2, h / 2 + 4); })); this.m(new T.BoxGeometry(2.3, 0.44, 0.05), [legno, legno, legno, legno, std('#fff', 0.6, { map: insegna, emissive: '#ffffff', emissiveMap: insegna, emissiveIntensity: 0.5 }), legno], X, 2.42, Z + 0.78);
    /* Pizze, farina e basilico sul banco */
    for (const [x, k] of [[0.25, 1], [0.72, 0.9]]) { this.m(new T.CylinderGeometry(0.17 * k, 0.17 * k, 0.02, 24), std('#b43a1c', 0.5), X + x, 1.105, Z + 0.28); const b = this.m(new T.TorusGeometry(0.17 * k, 0.025, 8, 24), std('#c98e4e', 0.8), X + x, 1.11, Z + 0.28); b.rotation.x = Math.PI / 2; } for (let i = 0; i < 3; i++) { const s = this.m(new T.LatheGeometry([[0, 0], [0.15, 0], [0.185, 0.05], [0.18, 0.2], [0.15, 0.31], [0.05, 0.37], [0.045, 0.39], [0.085, 0.45], [0, 0.44]].map(p => new T.Vector2(...p)), 18), std('#a8906a', 0.95), X + 1.62 + i * 0.3, 0, Z - 0.15 + (i % 2) * 0.26); s.scale.set(1, 0.85 + (i % 2) * 0.15, 0.85); s.rotation.y = i; }
  }
  tavolini() {
    const legno = std('#4a3020', 0.7), quadri = colore(tela(256, 256, (q) => { q.fillStyle = '#efe8da'; q.fillRect(0, 0, 256, 256); q.fillStyle = '#b8302acc'; for (let i = 0; i < 8; i++) { q.globalAlpha = 0.62; q.fillRect(i * 32, 0, 16, 256); q.fillRect(0, i * 32, 256, 16); } })); quadri.wrapS = quadri.wrapT = T.RepeatWrapping; const tovaglia = std('#fff', 0.9, { map: quadri });
    for (const [x, z] of [[3.5, -2.15], [5.6, -2.0]]) { this.m(new T.CylinderGeometry(0.42, 0.42, 0.03, 28), tovaglia, x, 0.76, z); const f = this.m(new T.CylinderGeometry(0.42, 0.48, 0.26, 28, 1, true), tovaglia, x, 0.63, z); f.material.side = T.DoubleSide; this.m(new T.CylinderGeometry(0.03, 0.03, 0.74, 8), legno, x, 0.37, z); this.m(new T.CylinderGeometry(0.2, 0.24, 0.04, 16), legno, x, 0.02, z); this.m(new T.CylinderGeometry(0.035, 0.045, 0.2, 12), std('#2c5a34', 0.15), x + 0.12, 0.87, z); const v = this.m(new T.CylinderGeometry(0.022, 0.03, 0.09, 10), new T.MeshBasicMaterial({ color: new T.Color('#ffb050').multiplyScalar(2.4) }), x - 0.08, 0.82, z + 0.1, false); this.fiamme.push(v);
      for (const s of [-1, 1]) { const X = x + s * 0.68; this.m(new T.BoxGeometry(0.36, 0.03, 0.36), legno, X, 0.45, z); this.m(new T.BoxGeometry(0.03, 0.5, 0.36), legno, X + s * 0.17, 0.7, z); for (const a of [-1, 1]) for (const b of [-1, 1]) this.m(new T.BoxGeometry(0.03, 0.45, 0.03), legno, X + a * 0.15, 0.22, z + b * 0.15); } }
    const g = new T.ConeGeometry(1.25, 0.5, 8, 1, true), o = this.m(g, std('#a83224', 0.85, { side: T.DoubleSide, flatShading: true }), 5.6, 2.5, -2.1); this.m(new T.CylinderGeometry(0.03, 0.03, 2.6, 8), legno, 5.6, 1.35, -2.1);
  }
  lucine() {
    const p = [], pali = [[-9, 3.6], [-3.6, 4.1], [1.6, 3.8], [6.2, 4.2], [11, 3.7]]; for (let k = 0; k < 4; k++) { const [a, ya] = pali[k], [b, yb] = pali[k + 1], pts = []; for (let i = 0; i <= 15; i++) { const u = i / 15, y = ya + (yb - ya) * u - 0.62 * 4 * u * (1 - u); pts.push(new T.Vector3(a + (b - a) * u, y, -2.3)); if (i < 15) p.push([a + (b - a) * u, y - 0.06, -2.3]); } this.gruppo.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: '#1a1210' }))); }
    const I = this.bulbi = new T.InstancedMesh(new T.SphereGeometry(0.045, 10, 8), new T.MeshBasicMaterial({ color: '#fff' }), p.length), M = new T.Matrix4(), cols = ['#ffc46a', '#ff8a4a', '#ffe0a0', '#ffb050'].map(c => new T.Color(c).multiplyScalar(3.4)); p.forEach((q, i) => { I.setMatrixAt(i, M.makeTranslation(...q)); I.setColorAt(i, cols[i % 4]); }); this.gruppo.add(I);
  }
  /* Il pubblico: quattro corpi scolpiti come i lottatori, ripetuti e vestiti in modo diverso */
  pubblico() {
    this.gente = []; const posti = [[-2.45, -2.35, 'passante3'], [-1.75, -2.55, 'passante2'], [-1.0, -2.4, 'passante1'], [0.55, -2.5, 'passante4'], [1.25, -2.35, 'passante3'], [1.95, -2.55, 'passante2'], [2.62, -2.45, 'passante1'], [-6.6, -2.3, 'passante4'], [4.6, -2.6, 'passante3'], [7.0, -2.4, 'passante2'], [-3.1, -2.75, 'passante4'], [6.4, -2.7, 'passante1']];
    posti.forEach(([x, z, n], i) => { const m = new PF.Modello(n, { ombra: true, scala: { mano: 1, testa: 1.02, piede: 1 } }); m.gruppo.position.set(x, 0, z); m.giro.rotation.y = -Math.atan2(x * 0.7, 3); m.gruppo.scale.setScalar(0.93 + caso() * 0.1); if (n === 'passante2') m.gruppo.scale.multiplyScalar(0.93); this.gruppo.add(m.gruppo); this.gente.push({ m, fase: caso() * 6.3, vel: 0.9 + caso() * 0.5, tipo: i % 3, P: null, entusiasmo: 0 }); });
  }
  posaGente(g, eccitato) {
    const o = this.t * g.vel, e = g.entusiasmo += ((eccitato ? 1 : 0) - g.entusiasmo) * (eccitato ? 0.12 : 0.02), r = Math.sin(o * 1.6 + g.fase), salta = Math.max(0, Math.sin(o * 9 + g.fase)) * e, su = e * (g.tipo === 0 ? 0.62 : g.tipo === 1 ? 0.5 : 0.2);
    const b = [{ mS: [0.16, 1.12, 0.26], mD: [-0.16, 1.1, 0.28] }, { mS: [0.27, 0.9, 0.06], mD: [-0.2, 1.38, 0.24] }, { mS: [0.26, 0.92, 0.08], mD: [-0.26, 0.92, 0.08] }][g.tipo], applaude = g.tipo === 2 ? e : 0, ap = Math.sin(o * 22 + g.fase) * 0.06;
    const mS = [b.mS[0] * (1 - applaude) + (0.1 + ap) * applaude, b.mS[1] + su + applaude * 0.18 + r * 0.02, b.mS[2] + applaude * 0.24], mD = [b.mD[0] * (1 - applaude) - (0.1 + ap) * applaude, b.mD[1] + su + applaude * 0.18 - r * 0.02, b.mD[2] + applaude * 0.24];
    return PF.pose.compila(g.m.sch, { a: [r * 0.02, 0.945 + salta * 0.05, 0], b: [0, r * 4, r * 1.5], s: [3 + e * 3, r * 6, r * 2], t: [4 - e * 6, Math.sin(o * 0.7 + g.fase) * 16 * (1 - e), 0], mS, mD, gS: 10, gD: 10, fS: [0.13, salta * 0.05, 0.02, salta * 14, 12], fD: [-0.13, salta * 0.05, 0.0, salta * 14, -12], bocca: e * 0.9, mani: g.tipo === 1 && e < 0.3 ? 'aa' : 'aa' });
  }
  passo(dt, eccitato, centro) {
    this.t += dt; this.uTempo.value = this.t; const f = 0.8 + 0.2 * Math.sin(this.t * 11) * Math.sin(this.t * 7.3) + 0.1 * Math.sin(this.t * 23); this.luceForno.intensity = 11 * f; for (const v of this.fiamme) v.scale.y = 0.9 + 0.25 * f; if (this.barche) this.barche.forEach((b, i) => { b.position.y = -2 + Math.sin(this.t * 0.9 + i * 2) * 0.06; b.rotation.z = Math.sin(this.t * 0.7 + i) * 0.03; });
    this.chiave.position.x = -2.4 + centro; this.chiave.target.position.x = centro; if (this.gente) { this.turno = ((this.turno || 0) + 1) % 2; this.gente.forEach((g, i) => { if (i % 2 === this.turno) g.m.posa(this.posaGente(g, eccitato)); }); }
  }
}
PF.Arena = Arena;
})();
