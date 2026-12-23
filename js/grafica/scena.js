/* Tutto quello che si vede: inquadratura, due passate di disegno (sfondo sfocato, lottatori nitidi), bagliori e colore finale. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE;
const VERT = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const passata = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });

class Scena {
  constructor(tela) {
    const R = this.R = new T.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping; R.autoClear = false; R.info.autoReset = false;
    this.fondo = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 16 / 9, 0.1, 200); this.arena = new PF.Arena(this.fondo, R); this.gente = false;
    /* I lottatori stanno nella stessa scena (stesse luci e ombre) ma su un altro strato */
    this.effetti = new PF.Effetti(this.fondo); this.strato(this.effetti.maglia); for (const s of this.effetti.scie) this.strato(s);
    /* Le ombre dei lottatori servono già nella passata dello sfondo, dove i lottatori non si disegnano:
       questo oggetto minuscolo, primo della lista, accende il loro strato solo mentre si calcolano le ombre */
    const spia = new T.Mesh(new T.PlaneGeometry(0.001, 0.001), new T.MeshBasicMaterial()); spia.position.y = -1; spia.castShadow = true; spia.frustumCulled = false; spia.onBeforeShadow = (r, o, camera) => camera.layers.enable(1); this.fondo.children.unshift(spia); spia.parent = this.fondo;
    this.fondo.traverse(o => { if (o.isLight) o.layers.enableAll(); });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera();
    this.C = { x: 0, y: 1.25, d: 5.2, sx: 0, sy: 0, scossa: 0, zoom: 0, giro: 0 }; this.bersagli(); this.qualita = 1;
  }
  strato(o) { o.traverse(q => q.layers.set(1)); return o; }
  bersagli() {
    const mk = (o = {}) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, ...o }); this.sf = mk({ samples: 4, depthTexture: new T.DepthTexture(4, 4) }); this.nit = mk({ samples: 4 }); this.b1 = mk({ depthBuffer: false }); this.b2 = mk({ depthBuffer: false }); this.bl = [0, 1, 2, 3].map(() => [mk({ depthBuffer: false }), mk({ depthBuffer: false })]);
    this.mSfoca = passata({ m: { value: null }, d: { value: null }, px: { value: new T.Vector2() }, n: { value: new T.Vector2() } }, `uniform sampler2D m, d; uniform vec2 px, n; varying vec2 v; float z(vec2 u){ float q = texture2D(d, u).x; return n.x * n.y / (n.y - q * (n.y - n.x)); }
      void main(){ vec3 c = vec3(0.); float w = 0.; for (int i = 0; i < 28; i++) { float a = float(i) * 2.39996, r = sqrt(float(i) + .5) / 5.3; vec2 u = v + vec2(cos(a), sin(a)) * r * px; vec3 q = clamp(texture2D(m, u).rgb, 0., 2.6); float k = smoothstep(.0, 1.2, z(u) - n.z) + .02; k *= 1. + dot(q, vec3(.25)); c += q * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`.replace('uniform vec2 px, n;', 'uniform vec2 px; uniform vec3 n;'));
    this.mSfoca.uniforms.n.value = new T.Vector3(); this.mFondo = passata({ a: { value: null }, b: { value: null }, d: { value: null }, n: { value: this.mSfoca.uniforms.n.value } }, 'uniform sampler2D a, b, d; uniform vec3 n; varying vec2 v; void main(){ float q = texture2D(d, v).x, z = n.x * n.y / (n.y - q * (n.y - n.x)); gl_FragColor = vec4(mix(clamp(texture2D(a, v).rgb, 0., 14.), texture2D(b, v).rgb, smoothstep(.2, 1.7, z - n.z)), 1.); }');
    this.mGiu = passata({ m: { value: null }, px: { value: new T.Vector2() }, soglia: { value: 0 } }, 'uniform sampler2D m; uniform vec2 px; uniform float soglia; varying vec2 v; void main(){ vec3 c = (texture2D(m, v + px * vec2(.5, .5)).rgb + texture2D(m, v + px * vec2(-.5, .5)).rgb + texture2D(m, v + px * vec2(.5, -.5)).rgb + texture2D(m, v - px * .5).rgb) * .25; float l = max(c.r, max(c.g, c.b)); c *= soglia > 0. ? smoothstep(soglia, soglia * 2.2, l) : 1.; gl_FragColor = vec4(clamp(c, 0., 12.), 1.); }');
    this.mGau = passata({ m: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D m; uniform vec2 d; varying vec2 v; void main(){ vec3 c = texture2D(m, v).rgb * .227; c += (texture2D(m, v + d * 1.385).rgb + texture2D(m, v - d * 1.385).rgb) * .316; c += (texture2D(m, v + d * 3.231).rgb + texture2D(m, v - d * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }');
    this.mFine = passata({ m: { value: null }, a: { value: null }, b: { value: null }, c: { value: null }, e: { value: null }, lampo: { value: 0 }, grigio: { value: 0 }, t: { value: 0 }, luce: { value: 1.04 } }, `uniform sampler2D m, a, b, c, e; uniform float lampo, grigio, t, luce; varying vec2 v;
      vec3 aces(vec3 x){ mat3 i = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), o = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = i * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(o * x, 0., 1.); }
      void main(){ vec3 q = clamp(texture2D(m, v).rgb, 0., 14.), g = texture2D(a, v).rgb * .3 + texture2D(b, v).rgb * .3 + texture2D(c, v).rgb * .25 + texture2D(e, v).rgb * .25; q += g * .42; vec2 u = v - .5; q *= 1. - dot(u, u) * .62; q = aces(q * luce * 1.6); float l = dot(q, vec3(.3, .59, .11));
        q = mix(q, q * vec3(.94, .98, 1.08), smoothstep(.45, 0., l) * .8); q = mix(vec3(l), q, 1.1 - grigio * .8); q = mix(q, vec3(1., .95, .88), lampo); q = pow(q, vec3(1. / 2.2)); q += (fract(sin(dot(v + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .014; gl_FragColor = vec4(q, 1.); }`);
  }
  misura(w, h, px) {
    this.R.setPixelRatio(1); const W = Math.round(w * px), H = Math.round(h * px); this.R.setSize(W, H, false); this.W = W; this.H = H; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.sf.setSize(W, H); this.nit.setSize(W, H); this.b1.setSize(W >> 1, H >> 1); this.b2.setSize(W >> 1, H >> 1); this.bl.forEach((p, i) => p.forEach(q => q.setSize(Math.max(2, W >> (i + 2)), Math.max(2, H >> (i + 2)))));
  }
  passa(mat, dst) { this.quad.material = mat; this.R.setRenderTarget(dst); this.R.render(this.qs, this.qc); }

  /* Inquadratura: tiene dentro tutti e due, si avvicina quando lottano stretti, trema con i colpi */
  inquadra(L, modo, t, dt) {
    const C = this.C, k = 1 - Math.pow(0.0015, dt); let x = 0, y = 1.18, d = 5.4, giro = 0;
    if (L) { const s = Math.abs(L[0].x - L[1].x), a = this.cam.aspect; x = (L[0].x + L[1].x) / 2; d = Math.max(4.35, (s + 2.0) / (2 * Math.tan(15 * Math.PI / 180) * Math.min(a, 2))); y = 1.14 + Math.max(L[0].y, L[1].y) * 0.22 + (d - 4.35) * 0.05; const lim = Math.max(0, 5.6 - d * 0.5); x = Math.max(-lim, Math.min(lim, x)); }
    if (modo.tipo === 'titolo') { x = Math.sin(t * 0.12) * 0.35; d = 4.7; y = 1.28; giro = Math.sin(t * 0.1) * 0.14; x -= 0.0; }
    if (modo.tipo === 'primoPiano') { x = modo.x; d = modo.d || 2.7; y = modo.y || 1.32; giro = modo.giro || 0; }
    C.x += (x - C.x) * k; C.y += (y - C.y) * k; C.d += (d - C.d) * k * 0.7; C.giro += (giro - C.giro) * k * 0.6; C.scossa *= Math.pow(0.0008, dt); C.zoom *= Math.pow(0.004, dt);
    const q = C.scossa, sx = Math.sin(t * 71) * q, sy = Math.sin(t * 83 + 1) * q, D = C.d * (1 - C.zoom), c = this.cam; c.position.set(C.x + Math.sin(C.giro) * D + sx, C.y + 0.16 + sy, Math.cos(C.giro) * D); c.lookAt(C.x + sx * 0.6, C.y - 0.06 + sy * 0.6, 0); c.fov = 30; c.updateMatrixWorld();
  }
  colpo(forza) { this.C.scossa = Math.min(0.05, this.C.scossa + 0.007 * forza * forza * 0.6); this.C.zoom = Math.min(0.07, this.C.zoom + 0.012 * forza); }

  disegna(t) {
    const R = this.R, c = this.cam, n = this.mSfoca.uniforms.n.value; R.info.reset(); n.set(c.near, c.far, Math.abs(c.position.z) + 0.75);
    this.fondo.background = null; c.layers.set(0); R.setRenderTarget(this.sf); R.clear(); this.ombre(true); R.render(this.fondo, c);
    this.mSfoca.uniforms.m.value = this.sf.texture; this.mSfoca.uniforms.d.value = this.sf.depthTexture; this.mSfoca.uniforms.px.value.set(0.0062 / c.aspect * 1.78 * 0.5625 * 1.4, 0.0062 * 1.4); this.passa(this.mSfoca, this.b1);
    this.mFondo.uniforms.a.value = this.sf.texture; this.mFondo.uniforms.b.value = this.b1.texture; this.mFondo.uniforms.d.value = this.sf.depthTexture; R.setRenderTarget(this.nit); R.clear(); this.passa(this.mFondo, this.nit);
    c.layers.set(1); this.ombre(false); R.render(this.fondo, c); c.layers.enableAll();
    let da = this.nit.texture, w = this.W, h = this.H; this.bl.forEach(([p, q], i) => { this.mGiu.uniforms.m.value = da; this.mGiu.uniforms.px.value.set(2 / w, 2 / h); this.mGiu.uniforms.soglia.value = i ? 0 : 0.95; this.passa(this.mGiu, p); for (const [src, dst, x, y] of [[p, q, 1 / p.width, 0], [q, p, 0, 1 / p.height]]) { this.mGau.uniforms.m.value = src.texture; this.mGau.uniforms.d.value.set(x, y); this.passa(this.mGau, dst); } da = p.texture; w = p.width; h = p.height; });
    const u = this.mFine.uniforms; u.m.value = this.nit.texture; [u.a.value, u.b.value, u.c.value, u.e.value] = this.bl.map(p => p[0].texture); u.t.value = t % 7; this.passa(this.mFine, null); u.lampo.value *= 0.8;
  }
  /* Le ombre si calcolano una volta sola per immagine */
  ombre(si) { this.R.shadowMap.autoUpdate = si; }
}
PF.Scena = Scena;
})();
