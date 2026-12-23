/* Dai file in modelli/ a un lottatore disegnabile: maglie con ossa, materiali con grana nello shader, occhi, palpebre. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE;

async function apri(nome) {
  const m = PF.modelli[nome]; if (m.pezzi) return m; const b = atob(m.dati), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); m.dati = null;
  m.pezzi = await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return m;
}

/* ---- materiali ---- */
const RUMORE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + 1.), f.x), f.y), f.z); }
/* onda di trama che svanisce quando è più fine di un pixel: niente sfarfallio da lontano */
float tr(float x){ return sin(x) * clamp(1.6 - fwidth(x) * .9, 0., 1.); }
float gr(vec3 p, float k){ return (vn(p * k) - .5) * clamp(1.5 - length(fwidth(p)) * k * 1.1, 0., 1.); }
`;
const GRANA = {
  pelle: { h: 'gr(p, 420.) * .0003 + gr(p, 150.) * .0004', r: 0.52, s: 0.9 }, cotone: { h: '(tr(p.x * 1500. + p.z * 900.) * tr(p.y * 1500.)) * .00007 + gr(p, 90.) * .0008 + gr(p, 34.) * .0016', r: 0.86, s: 0.4, velluto: 0.3 },
  stoffa: { h: '(tr(p.x * 1500. + p.z * 900.) * tr(p.y * 1500.)) * .00007 + gr(p, 70.) * .0009 + gr(p, 26.) * .003', r: 0.9, s: 0.35, velluto: 0.25 },
  tela: { h: 'tr((p.x + p.z + p.y * .8) * 1300.) * .00012 + gr(p, 120.) * .0006 + gr(p, 30.) * .0014', r: 0.82, s: 0.5 }, cuoio: { h: 'gr(p, 260.) * .0003', r: 0.34, s: 1 },
  pelo: { h: 'gr(p * vec3(3., 1., 3.), 260.) * .0011 + gr(p * vec3(3., 1., 3.), 90.) * .0016', r: 0.5, s: 0.8 }, lana: { h: 'tr((p.x + abs(fract(p.z * 28.) - .5) * .05) * 900.) * .0002 + gr(p, 300.) * .0006', r: 0.95, s: 0.2, velluto: 0.3 }
};
/* Disegni dei grembiuli, calcolati per pixel: u gira intorno al corpo, v sale */
const MOTIVI = {
  quadretti: '{ vec2 q = vec2(atan(vRest.x, vRest.z) * .2, vRest.y) / .036, w = max(fwidth(q), vec2(.02)), f = smoothstep(.25 - w, .25 + w, abs(fract(q) - .5)); f = mix(f, vec2(.5), clamp(w * 2. - .3, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, uMotivo, (f.x + f.y) * .5); }',
  stelle: '{ vec2 q = vec2(atan(vRest.x, vRest.z) * .2, vRest.y) / .05, i = floor(q), c = fract(q) - .5 - .6 * (vec2(h31(vec3(i, 1.)), h31(vec3(i, 2.))) - .5); float a = atan(c.y, c.x), r = length(c) * (1. + .55 * cos(a * 5.)), g = .07 + .13 * h31(vec3(i, 3.)), n = vn(vRest * 11.); diffuseColor.rgb += vec3(.12, .02, .2) * smoothstep(.45, .8, n); diffuseColor.rgb = mix(diffuseColor.rgb, uMotivo, smoothstep(g + .03, g, r)); }'
};
function materiale(tipo, comuni, stoffaLibera, motivo) {
  const g = GRANA[tipo], m = new T.MeshPhysicalMaterial({ roughness: g.r, metalness: 0, specularIntensity: g.s, side: stoffaLibera ? T.DoubleSide : T.FrontSide, ...(g.velluto ? { sheen: g.velluto, sheenRoughness: 0.6, sheenColor: new T.Color('#ffffff') } : {}) });
  m.customProgramCacheKey = () => tipo + (stoffaLibera ? '-libera' : '') + (motivo || '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, comuni);
    s.vertexShader = `attribute vec4 tinta; ${stoffaLibera ? 'attribute vec3 riposo;' : ''} varying vec3 vRest; varying vec4 vTinta;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvRest = ${stoffaLibera ? 'riposo' : 'position'}; vTinta = tinta;`);
    s.fragmentShader = 'varying vec3 vRest; varying vec4 vTinta; uniform float uLampo, uLividi; uniform vec3 uLampoColore, uMotivo;\n' + RUMORE + s.fragmentShader
      .replace('#include <color_fragment>', `diffuseColor.rgb *= vTinta.rgb * vTinta.rgb; float vAo = vTinta.a; ${tipo === 'stoffa' && motivo ? MOTIVI[motivo] : ''}
      ${tipo === 'stoffa' ? `{ vec3 p = vRest; float g1 = vn(p * vec3(13., 10., 5.)) * .6 + vn(p * 34.) * .28 + vn(p * 110.) * .12; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .83, .76), .4 * smoothstep(.58, .84, g1));
        vec3 c = p * 15. + vec3(4., 0., 9.); float m1 = vn(c) + .16 * (vn(p * 70.) - .5) + .07 * (vn(p * 210.) - .5), sugo = smoothstep(.775, .83, m1) * smoothstep(1.26, 1.1, p.y) * smoothstep(.2, .45, diffuseColor.g); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.5, .09, .035), vec3(.3, .025, .012), smoothstep(.83, .95, m1)), .78 * sugo); }` : ''}
      ${tipo === 'pelle' ? `{ float testa = step(1.5, vRest.y); vec3 q = vRest - vec3(0., 1.655, .1); float l = smoothstep(.55, .75, vn(vRest * 45. + 3.)) * smoothstep(.1, .03, length(q * vec3(1., 1.1, .8))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .045, .05), l * testa * uLividi * .7); }` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 p = vRest; float h = ${g.h}; vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), r1 = cross(b, normal), r2 = cross(normal, a); float dt = dot(a, r1); vec3 gd = sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2); vec3 nn = abs(dt) * normal - gd; float ln = length(nn); if (ln > 1e-14) normal = nn / ln; }`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo * vAo; reflectedLight.directDiffuse *= mix(.5, 1., vAo); reflectedLight.directSpecular *= vAo;
      ${tipo === 'pelle' ? '{ float f = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.5); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(.55, .16, .08) * f * .35 * vAo; reflectedLight.indirectDiffuse *= mix(vec3(1.25, .92, .85), vec3(1.), vAo); }' : ''}`)
      .replace('#include <opaque_fragment>', 'outgoingLight = clamp(outgoingLight + uLampoColore * uLampo, 0., 14.);\n#include <opaque_fragment>');
  };
  return m;
}

function occhio(colore) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#e4dad0'; q.fillRect(0, 0, 512, 256);
  const r = q.createRadialGradient(128, 128, 10, 128, 128, 40); r.addColorStop(0, '#1a0d06'); r.addColorStop(0.3, colore); r.addColorStop(0.75, colore); r.addColorStop(0.95, '#140a06'); r.addColorStop(1, '#140a0600'); q.fillStyle = r; q.beginPath(); q.arc(128, 128, 40, 0, 7); q.fill(); q.fillStyle = '#050302'; q.beginPath(); q.arc(128, 128, 16, 0, 7); q.fill();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.SphereGeometry(0.0131, 24, 16), new T.MeshPhysicalMaterial({ map: t, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }));
}

/* ---- il lottatore a schermo ---- */
class Modello {
  constructor(nome, { iride = '#5a3418', scala, ombra = true } = {}) {
    const { testa, pezzi } = PF.modelli[nome]; this.testa = testa; this.sch = new PF.pose.Scheletro(testa.ossa, scala);
    this.uniformi = { uLampo: { value: 0 }, uLampoColore: { value: new T.Color('#ffb070') }, uLividi: { value: 0 }, uMotivo: { value: new T.Color(testa.motivo ? testa.motivo[1] : '#fff') } }; const motivo = testa.motivo && testa.motivo[0];
    /* specchio: verso in cui guarda; giro: rotazione intorno a sé */
    this.gruppo = new T.Group(); this.giro = new T.Group(); this.giro.rotation.y = Math.PI / 2; this.gruppo.add(this.giro); this.giro.add(this.sch.radice);
    const B = this.sch.B, nomi = this.sch.nomi, inverse = nomi.map(n => new T.Matrix4().makeTranslation(...testa.ossa[n].map(v => -v))); this.scheletro = new T.Skeleton(nomi.map(n => B[n]), inverse); this.inverse = Object.fromEntries(nomi.map((n, i) => [n, inverse[i]]));
    const mat = {}; this.mani = { S: {}, D: {} }; this.maglie = [];
    for (const p of testa.parti) {
      const G = new T.BufferGeometry(), i16 = new Int16Array(pezzi, ...p.pos), pos = new Float32Array(i16.length); for (let i = 0; i < pos.length; i++) pos[i] = i16[i] * 2 / testa.scala;
      G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('normal', new T.BufferAttribute(new Int8Array(pezzi, ...p.nor), 4, true)); G.setAttribute('tinta', new T.BufferAttribute(new Uint8Array(pezzi, ...p.col), 4, true));
      G.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(pezzi, ...p.si), 4)); G.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(pezzi, ...p.sw), 4, true)); G.setIndex(new T.BufferAttribute(new Uint16Array(pezzi, ...p.idx), 1));
      const m = new T.SkinnedMesh(G, mat[p.mat] = mat[p.mat] || materiale(p.mat, this.uniformi, false, p.mat === 'stoffa' ? motivo : undefined)); m.castShadow = ombra; m.receiveShadow = true; m.frustumCulled = false; m.bind(this.scheletro, new T.Matrix4()); this.sch.radice.add(m); this.maglie.push(m);
      if (p.tipo) { this.mani[p.n.slice(-1)][p.tipo[0] === 'p' && p.tipo === 'pigna' ? 'c' : p.tipo[0]] = m; m.visible = false; }
    }
    this.occhi = []; this.palpebre = [];
    if (testa.gonna) {
      const pelle = new T.MeshPhysicalMaterial({ color: '#000', roughness: 0.6 }); { const t = testa.parti[0], c = new Uint8Array(pezzi, ...t.col); let n = 0, r = 0, g = 0, b = 0; for (let i = 0; i < c.length; i += 64) { r += (c[i] / 255) ** 2; g += (c[i + 1] / 255) ** 2; b += (c[i + 2] / 255) ** 2; n++; } pelle.color.setRGB(r / n * 0.85, g / n * 0.8, b / n * 0.8); }
      for (const e of [1, -1]) {
        const p = new T.Vector3(testa.occhio[0] * e, testa.occhio[1], testa.occhio[2] - 0.0002).sub(this.sch.riposo.testa), o = occhio(iride); o.position.copy(p); B.testa.add(o); this.occhi.push(o);
        const l = new T.Mesh(new T.SphereGeometry(0.0142, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), pelle); l.position.copy(p); B.testa.add(l); this.palpebre.push(l);
      }
      if (testa.occhiali) for (const e of [1, -1]) { const s = new T.Shape(), w = 0.0215, h = 0.0135; s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h); s.lineTo(-w, h); const l = new T.Mesh(new T.ShapeGeometry(s), new T.MeshPhysicalMaterial({ color: '#10181c', transparent: true, opacity: 0.16, roughness: 0.04, depthWrite: false })); l.position.set(0.0335 * testa.occhiali * e, testa.occhio[1] - 0.0035, testa.occhio[2] + 0.0282).sub(this.sch.riposo.testa); l.rotation.y = e * 0.33; l.renderOrder = 2; B.testa.add(l); }
      this.gonna = new PF.Gonna(this, materiale('stoffa', this.uniformi, true, motivo));
    }
  }
  /* mani: due lettere, sinistra e destra */
  mostraMani(m) { for (const [i, s] of [[0, 'S'], [1, 'D']]) for (const k in this.mani[s]) this.mani[s][k].visible = k === (m[i] in this.mani[s] ? m[i] : 'a'); }
  posa(P, extra = {}) {
    this.sch.applica(P, extra); this.mostraMani(P.mani || 'pp'); const c = PF.pose.CANALI, chiusi = Math.max(P[c.occhi[0]], extra.battito || 0);
    for (const l of this.palpebre) l.rotation.x = -0.35 + chiusi * 1.75; for (const o of this.occhi) o.rotation.set(extra.guarda ? extra.guarda[0] : 0, extra.guarda ? extra.guarda[1] : 0, 0);
    this.gruppo.updateMatrixWorld(true);
  }
}
PF.apriModello = apri; PF.Modello = Modello; PF.RUMORE = RUMORE;
})();
