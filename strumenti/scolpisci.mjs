/* Scolpisce i lottatori: volumi fusi fra loro (campi di distanza) → triangoli → maglia semplificata, con ossa, colori e ombre d'angolo.
   Uso: node strumenti/scolpisci.mjs [nome...]   Scrive modelli/<nome>.js. Le misure sono in metri, y in alto, z davanti, x a sinistra. */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { semplifica } from "./semplifica.mjs";
const { hypot, min, max, abs, sin, cos, floor, sqrt, exp, PI } = Math;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = x / rx, b = y / ry, c = z / rz, k0 = sqrt(a * a + b * b + c * c), k1 = sqrt((a / rx) ** 2 + (b / ry) ** 2 + (c / rz) ** 2); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cone = (x, y, z, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - ra - (rb - ra) * t; };
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295; };
const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z); let u = x - i, v = y - j, w = z - k; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w); return mix(mix(mix(h3(i, j, k), h3(i + 1, j, k), u), mix(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), mix(mix(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), mix(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; };
const lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), rgb = s => [1, 3, 5].map(i => (parseInt(s.slice(i, i + 2), 16) / 255) ** 2.2);
/* Pieghe: creste morbide e irregolari lungo una direzione */
const fold = (a, b, c, warp) => { const s = sin(a + noise(a * 0.35, b, c) * warp); return 1 - abs(s) ** 0.7; };

export function lottatore(o) {
  const f = o.grasso, m = o.muscoli, D = [0.62, -0.7846, 0], along = (a, l, dz = 0) => [a[0] + D[0] * l, a[1] + D[1] * l, a[2] + dz];
  const S = [0.182 + 0.022 * f + 0.008 * m, 1.41, -0.012], E = along(S, 0.285), W = along(E, 0.25, 0.012), H = [0.096, 0.9, 0], K = [0.112, 0.5, 0.012], A = [0.118, 0.1, -0.02], C = [0, 1.652, 0.022];
  const torso = (x, y, z) => {
    let d = ell(x, y, z, 0, 1.29, -0.005, 0.15 + 0.015 * m + 0.025 * f, 0.2, 0.104 + 0.02 * f);
    d = smin(d, ell(x, y, z, 0.07, 1.33, 0.058, 0.082, 0.058, 0.046 + 0.012 * m + 0.02 * f), 0.05); d = smin(d, ell(x, y, z, 0.09, 1.33, -0.072, 0.075, 0.1, 0.045), 0.05);
    d = smin(d, ell(x, y, z, 0, 1.085, 0.012 + 0.055 * f, 0.126 + 0.07 * f, 0.17, 0.092 + 0.095 * f), 0.08); d = smin(d, ell(x, y, z, 0, 0.95, -0.005, 0.15 + 0.035 * f, 0.12, 0.112 + 0.03 * f), 0.07);
    d = smin(d, ell(x, y, z, 0.075, 0.92, -0.068, 0.085, 0.095, 0.07), 0.05); return smin(d, cone(x, y, z, [0.035, 1.49, -0.03], [S[0] - 0.02, 1.425, -0.012], 0.045, 0.044), 0.05);
  };
  const g = 1 + 0.18 * m + 0.2 * f;
  const upper = (x, y, z) => { let d = smin(ell(x, y, z, S[0] + 0.012, S[1] - 0.02, S[2], 0.058 * g, 0.074 * g, 0.06 * g), cone(x, y, z, S, E, 0.046 * g, 0.039 * g), 0.04); return smin(smin(d, cone(x, y, z, along(S, 0.11, 0.018), along(S, 0.2, 0.016), 0.037 * g, 0.034 * g), 0.03), cone(x, y, z, along(S, 0.09, -0.02), along(S, 0.19, -0.016), 0.036 * g, 0.03 * g), 0.03); };
  const fore = (x, y, z) => { const q = 0.6 + 0.4 * g; let d = cone(x, y, z, E, along(E, 0.08, 0.004), 0.039 * q, 0.047 * q); d = smin(d, cone(x, y, z, along(E, 0.07, 0.004), W, 0.046 * q, 0.0275 * q), 0.03); return smin(d, cone(x, y, z, along(E, 0.02, 0.022), along(E, 0.13, 0.024), 0.024 * q, 0.019 * q), 0.025); };
  /* Le mani: palmo e dita come catene di segmenti (l = verso le punte, n = verso il palmo, s = verso il pollice) */
  const N = [-0.7846, -0.62, 0], at = (l, n, s) => [W[0] + D[0] * l + N[0] * n, W[1] + D[1] * l + N[1] * n, W[2] + s];
  const LARGHE = [0.031, 0.0105, -0.0105, -0.03], RAGGI = [0.0112, 0.0116, 0.011, 0.0098], catena = (p, r) => p.slice(1).map((q, i) => [at(...p[i]), at(...q), r[i], r[i + 1]]);
  const DITA = {
    pugno: { dita: LARGHE.map((s, i) => { const l = [0.093, 0.097, 0.092, 0.083][i], r = RAGGI[i]; return catena([[l, -0.004, s], [l + 0.004, 0.036, s * 0.96], [l - 0.026, 0.045, s * 0.93], [l - 0.034, 0.024, s * 0.92]], [r, r * 0.95, r * 0.88, r * 0.8]); }), pollice: catena([[0.022, 0.012, 0.03], [0.055, 0.03, 0.05], [0.082, 0.052, 0.032], [0.085, 0.06, 0.008]], [0.0165, 0.0135, 0.012, 0.0098]) },
    aperta: { dita: LARGHE.map((s, i) => { const l = [0.09, 0.094, 0.09, 0.082][i], r = RAGGI[i], k = [0.92, 1, 0.94, 0.76][i]; return catena([[l, -0.002, s], [l + 0.04 * k, 0.003, s * 1.18], [l + 0.066 * k, 0.012, s * 1.26], [l + 0.087 * k, 0.024, s * 1.3]], [r, r * 0.93, r * 0.86, r * 0.76]); }), pollice: catena([[0.022, 0.01, 0.03], [0.05, 0.016, 0.055], [0.078, 0.02, 0.068], [0.1, 0.026, 0.07]], [0.0165, 0.0135, 0.0118, 0.0096]) },
    pigna: { dita: LARGHE.map((s, i) => { const l = [0.09, 0.094, 0.09, 0.082][i], r = RAGGI[i]; return catena([[l, -0.002, s], [l + 0.034, 0.018, s * 0.82], [l + 0.056, 0.036, s * 0.52], [0.166, 0.05, s * 0.3]], [r, r * 0.93, r * 0.86, r * 0.76]); }), pollice: catena([[0.022, 0.012, 0.03], [0.062, 0.045, 0.046], [0.11, 0.066, 0.03], [0.155, 0.064, 0.008]], [0.0165, 0.0135, 0.0118, 0.0096]) }
  };
  const mano = tipo => (x, y, z) => {
    const px = x - W[0], py = y - W[1], pz = z - W[2], c = hypot(px - D[0] * 0.08, py - D[1] * 0.08, pz); if (c > 0.18) return c - 0.13;
    const l = px * D[0] + py * D[1], n = px * N[0] + py * N[1]; let d = ell(l, n, pz, 0.055, 0.004, 0, 0.056, 0.0205, 0.044); d = smin(d, cone(x, y, z, at(-0.03, 0, 0), at(0.04, 0, 0), 0.0262 * (0.6 + 0.4 * g), 0.026), 0.025);
    const { dita, pollice } = DITA[tipo]; let q = 1; for (const F of dita) { let e = 1; for (const s of F) e = smin(e, cone(x, y, z, ...s), 0.004); q = smin(q, e, 0.0035); } d = smin(d, q, 0.009);
    let t = 1; for (const s of pollice) t = smin(t, cone(x, y, z, ...s), 0.006); d = smin(d, t, 0.007);
    for (const s of LARGHE) d = smin(d, hypot(l - 0.09, n + 0.011, pz - s) - 0.0072, 0.012);   // nocche
    return smax(d, -0.03 - l, 0.003);
  };
  const leg = (x, y, z) => { let d = cone(x, y, z, H, K, 0.094 + 0.022 * f + 0.006 * m, 0.056 + 0.006 * f); d = smin(d, cone(x, y, z, K, [0.115, 0.36, -0.02], 0.05, 0.053), 0.04); return smin(d, cone(x, y, z, [0.115, 0.36, -0.02], A, 0.053, 0.034), 0.04); };

  /* ---- il viso, in coordinate della testa ---- */
  const v = o.vecchio, jaw = o.mascella, nose = o.naso, EY = [0.0315, 0.006, 0.0735], gu = max(0.34, o.guance ?? f), la = o.largo || 1, lar = o.narici || 0, bw = 0.0255 * (1 + 0.14 * (o.sorriso || 0));
  /* sotto il naso il viso si può allungare; la bocca sale agli angoli col sorriso */
  const U = y => { const u = y - C[1]; return u < -0.036 ? -0.036 + (u + 0.036) / (o.lungo || 1) : u; }, boccaY = x => -0.0648 + (o.ghigno || 0) * x * 0.12 + (o.sorriso || 0) * x * x * 6.5;
  const face0 = (x, y0, z0) => {
    const y = U(y0), z = z0 - C[2]; if (hypot(x, y + 0.03, z) > 0.27) return hypot(x, y + 0.03, z) - 0.2;
    let d = ell(x, y, z, 0, 0.034, -0.016, 0.0765, 0.088, 0.097); d = smin(d, ell(x, y, z, 0, -0.03, 0.022, 0.06, 0.086, 0.069), 0.03);
    d = smin(d, cone(x, y, z, [0.054 * jaw, -0.055, -0.004], [0.02 * jaw, -0.1, 0.062], 0.015, 0.015), 0.034); d = smin(d, ell(x, y, z, 0, -0.103, 0.071, 0.02 * jaw, 0.014, 0.015), 0.022);
    d = smin(d, ell(x, y, z, 0.046, -0.014, 0.056, 0.021, 0.014, 0.022), 0.022); if (gu > 0.1) { const k = min(1, gu); d = smin(d, ell(x, y, z, 0.043, -0.05, 0.047, 0.022 + 0.008 * k, 0.026 + 0.006 * k, 0.022 + 0.008 * k), 0.03); d = smin(d, ell(x, y, z, 0, -0.122 + 0.012 * (1 - k), 0.035, 0.05 * k, 0.022 * k, 0.04 * k), 0.03); } if (o.sorriso) d = smin(d, ell(x, y, z, 0.041, -0.027, 0.066, 0.017, 0.013, 0.014), 0.018);
    if (v > 0.7 && !o.barba) d = smax(d, -ell(x, y, z, 0.062, -0.047, 0.055, 0.016, 0.026, 0.018), 0.028);
    d = smax(d, -ell(x, y, z, EY[0] + 0.001, EY[1] + 0.001, 0.098, 0.0185, 0.0115, 0.0165), 0.016);   // orbite
    d = smin(d, cone(x, y, z, [0.012, 0.0265, 0.09], [0.05, 0.0285, 0.066], 0.0075, 0.006), 0.014);   // arcata
    d = smin(d, cone(x, y, z, [0, 0.024, 0.086], [0, -0.012, 0.1 + 0.006 * nose], 0.0085, 0.0088 + 0.001 * nose), 0.016); d = smin(d, ell(x, y, z, 0, -0.026, 0.107 + 0.006 * nose, 0.0115 + 0.0015 * nose + 0.0022 * lar, 0.0108 + 0.0008 * lar, 0.0125), 0.011);
    d = smin(d, ell(x, y, z, 0.0135 + 0.0015 * nose + 0.0028 * lar, -0.0305, 0.0965, 0.0075 + 0.001 * lar, 0.0078, 0.0105), 0.006); d = smax(d, -ell(x, y, z, 0.0072, -0.0385, 0.1015, 0.0038, 0.0045, 0.0062), 0.004);
    d = smin(d, ell(x, y, z, 0, -0.063, 0.073, 0.034, 0.024, 0.02), 0.018); const my = boccaY(x);   // bocca
    d = smin(d, ell(x, y, z, 0.007, my + 0.0058, 0.0895, bw * 0.647, 0.0052 - 0.0012 * (o.sorriso || 0), 0.0072), 0.006); d = smin(d, ell(x, y, z, 0, my - 0.0066, 0.0882, bw * 0.725, 0.0062 - 0.0008 * (o.sorriso || 0), 0.0082), 0.006); d = smax(d, -cone(x, y, z, [0, my, 0.0985 - (o.denti ? 0.004 : 0)], [bw, my + 0.001, 0.084], o.denti ? 0.0042 : 0.0021, 0.0018), 0.003);
    d = smax(d, -cone(x, y, z, [0.0195, -0.03, 0.0955], [0.0335 + (bw - 0.0255), -0.066, 0.0815], 0.0026 + 0.0008 * (o.sorriso || 0), 0.0024), 0.011);   // solco del sorriso
    const ex = x - EY[0], ey = y - EY[1], R = hypot(ex, ey, z - EY[2]); let lid = R - 0.0148; const open = max(hypot(ex, ey + 0.0125 - 0.001) - 0.0185, hypot(ex, ey - 0.0138) - 0.0185); lid = smax(lid, -max(open, EY[2] - z), 0.0014); d = min(d < 0.02 ? smin(d, lid, 0.004) : d, lid);
    d = R < 0.0205 && z > EY[2] ? max(d, -max(open - 0.0002, 0.0128 - 0.03, R - 0.03)) : d;
    const a = (z + 0.012) * 0.98 + y * 0.18, b = y * 0.98 - (z + 0.012) * 0.18; let ear = ell(x, b, a, 0.079 + a * -0.32, 0.002, -0.006, 0.0078, 0.0325, 0.0195); ear = smax(ear, -ell(x, b, a, 0.0865 + a * -0.32, 0.004, -0.004, 0.0072, 0.0215, 0.0115), 0.004); ear = smin(ear, cone(x, b, a, [0.081, 0.014, -0.004], [0.081, -0.012, -0.007], 0.0028, 0.0032), 0.003); d = smin(d, ear, 0.006);
    d += v * 0.0013 * (fold(y * 260, x * 9, z * 4, 0.9) - 0.4) * ss(0.032, 0.05, y) * ss(0.02, 0.05, z); d += v * 0.0009 * fold(y * 420 + x * 160, x * 20, 1, 0.7) * ss(0.05, 0.058, x) * ss(0.03, 0.045, z) * ss(0.03, 0.012, abs(y - 0.002));
    return d;
  };
  const face = (x, y, z) => face0(x / la, y, z);
  const neck = (x, y, z) => { x /= o.collo || 1; z = (z + 0.01) / (o.collo || 1) - 0.01; let d = cone(x, y, z, [0, 1.6, -0.004], [0, 1.44, -0.022], 0.052 + 0.008 * g + 0.006 * f, 0.062 + 0.008 * g); d = smin(d, cone(x, y, z, [0.058, 1.6, -0.018], [0.02, 1.455, 0.034], 0.012, 0.011), 0.018); return smin(d, ell(x, y, z, 0, 1.52, 0.045, 0.012, 0.016, 0.013), 0.014); };

  /* ---- i vestiti ---- */
  const armT = (x, y, z) => (x - S[0]) * D[0] + (y - S[1]) * D[1], long = o.maniche === "lunghe", cut = long ? 0.47 : 0.185;
  const sleeve = (x, y, z) => { const t = armT(x, y, z); let d = long ? smin(upper(x, y, z), fore(x, y, z), 0.03) : upper(x, y, z); return d - 0.009 - (long ? 0.005 : 0.013 * ss(0.05, 0.19, t)); };
  const blouse = (x, y, z) => smin(torso(x, y, z) - 0.011 - 0.006 * ss(1.2, 1.0, y), smax(sleeve(x, y, z), armT(x, y, z) - cut, 0.004), 0.035);
  const shirt = (X, y, z) => {
    const x = abs(X); let d = blouse(x, y, z); if (d > 0.05) return d; const t = armT(x, y, z), pit = exp(-(((x - 0.17) / 0.07) ** 2 + ((y - 1.3) / 0.09) ** 2)), waist = ss(1.2, 1.04, y);
    d -= 0.0075 * pit * fold((x * 0.8 + y) * 62, z * 7, X * 3, 1.3) + waist * 0.0062 * fold(y * 58 + X * 14, z * 6, X * 5, 1.8) + 0.0035 * fold(X * 26 + y * 24, z * 5, y * 3, 2.2);
    if (t > 0.02) d -= (long ? 0.0062 * exp(-(((t - 0.285) / 0.075) ** 2)) + 0.004 * ss(0.34, 0.46, t) : 0.0035) * fold(t * 95, z * 14, X, 1.4);
    if (!long && t > 0.16 && x > 0.2) d -= 0.0028 * ss(0.166, 0.17, t);
    if (long && t > 0.43) d -= 0.003 * ss(0.432, 0.436, t);
    if (o.giacca && z > 0) d -= 0.0022 * ss(0.066, 0.0645, X) * ss(-0.12, -0.1, X);
    d = smax(d, 0.968 - y, 0.01); d = smax(d, -(neck(x, y, z) - 0.006), 0.004); if (!long) d = smax(d, -max(upper(x, y, z) - 0.006, 0.155 - t), 0.003); else d = smax(d, -max(fore(x, y, z) - 0.004, 0.42 - t), 0.003);
    return d;
  };
  const collar = (x, y, z) => { x = abs(x); const n = neck(x, y, z), yc = 1.468 - z * 0.42 + (z > 0 ? 0 : 0.012); return hypot(max(abs(n - 0.012) - 0.003, 0), max(abs(y - yc) - (o.giacca ? 0.024 : 0.017), 0)) - 0.0045; };
  /* Bottoni della giacca da cuoco: due file, oppure una sola di lato */
  const bottoni = (X, y, z) => { if (z < 0.02) return 0.05; const x = abs(X), b = blouse(x, y, z), px = o.giacca === 'doppia' ? x - 0.05 : X - 0.05, k = clamp(Math.round((1.385 - y) / 0.075), 0, 4); return smax(hypot(px, y - (1.385 - k * 0.075)) - 0.0088, abs(b - 0.0125) - 0.0032, 0.002); };
  const skirt = (x, y, z) => { const dn = clamp((1.0 - y) / 0.45), th = Math.atan2(x, z), wv = 0.013 * dn * sin(th * 7 + 0.8 + noise(th * 2, y * 3, 0) * 1.2) + 0.006 * dn * sin(th * 15 + 2 + y * 6), rx = 0.178 + 0.052 * f + 0.02 * dn, rz = 0.142 + 0.125 * f - 0.02 * f * dn; return (hypot(x / rx, z / rz) - 1) * min(rx, rz) - wv; };
  const apron = (X, y, z) => {
    const x = abs(X), k = ss(1.04, 0.9, y); if (y > 1.42 || y < 0.93 || z < -0.06) return 0.05; let b = blouse(x, y, z) - 0.0155; b -= 0.0035 * fold(X * 20 + y * 30, y * 5, 2, 1.8) * ss(1.3, 1.1, y);
    const d = abs(k >= 1 ? skirt(X, y, z) : k <= 0 ? b : mix(b, skirt(X, y, z), k)) - 0.0032, w = y > 1.0 ? mix(0.205 + 0.03 * f, 0.105, ss(1.02, 1.3, y)) : 0.3; let r = smax(d, max(x - w, 0.52 - y, y - 1.345, -z + 0.0, 0.985 - y), 0.003);
    const edge = max(abs(x - w + 0.006), 0) ; if (y > 1.02) r -= 0.0014 * ss(0.007, 0.004, edge); if (y > 1.32) r -= 0.0014 * ss(1.33, 1.332, y); if (y < 0.54) r -= 0.0015;
    return r;
  };
  const straps = (X, y, z) => { const x = abs(X), b = blouse(x, y, z); let d = smax(abs(b - 0.0165) - 0.0035, abs(y - 1.0 - (z < 0 ? 0 : 0.0)) - 0.013, 0.003); const xs = mix(0.092, 0.062, ss(1.33, 1.47, y)); if (o.pettorina !== false) d = min(d, smax(abs(b - 0.012) - 0.003, max(abs(x - xs) - 0.0115, 1.325 - y, y - 1.5), 0.002)); if (z < 0) d = min(d, smin(ell(x, y, z, 0.028, 1.0, -0.152 - 0.01 * f, 0.028, 0.016, 0.01), cone(x, y, z, [0.008, 0.995, -0.15 - 0.01 * f], [0.03, 0.86, -0.17], 0.008, 0.01), 0.008)); return d; };
  const kerchief = (x0, y, z) => { const x = abs(x0), n = neck(x, y, z), yc = 1.482 - z * 0.5; let d = hypot(max(abs(n - 0.012) - 0.002, 0), max(abs(y - yc) - 0.013, 0)) - 0.008 - 0.003 * fold(y * 180 + Math.atan2(x0, z) * 5, x0 * 9, z * 9, 1); d = smin(d, ell(x, y, z, 0, 1.445, 0.092, 0.017, 0.015, 0.014), 0.006); return smin(d, smax(cone(x, y, z, [0.006, 1.44, 0.098], [0.036, 1.372, 0.125 + 0.02 * f], 0.007, 0.021), abs(z - 0.103 - (1.44 - y) * (0.33 + 0.25 * f)) - 0.0045 - 0.002 * sin(x0 * 260), 0.004), 0.006); };
  const pants = (X, y, z) => {
    const x = abs(X); let d = smin(torso(x, y, z), leg(x, y, z) , 0.03) - 0.012 - 0.018 * ss(0.5, 0.15, y); if (d > 0.05) return d;
    const kn = exp(-(((y - 0.5) / 0.09) ** 2)), an = ss(0.3, 0.12, y), cr = exp(-(((y - 0.86) / 0.07) ** 2)) * ss(0.13, 0.02, x);
    d -= 0.0085 * kn * fold(y * 60 + z * 22, x * 8, X * 4, 1.6) * (z < 0.02 ? 1 : 0.55) + 0.0105 * an * fold(y * 78 + X * 12, z * 9, X * 6, 1.9) + 0.007 * cr * fold((x + y) * 60, z * 6, X * 3, 1) + 0.0035 * fold(X * 32 + y * 16, z * 9, y * 3, 2); d += 0.002 * ss(0.003, 0.0, abs(x - 0.2 + (0.9 - y) * 0.06) );
    return smax(smax(d, y - 1.02, 0.01), 0.05 + z * 0.12 - y, 0.004);
  };
  const shoe = (x, y, z) => { x = abs(x); const fp = smin(ell(x, 0, z, 0.128, 0, 0.088, 0.047, 1, 0.08), ell(x, 0, z, 0.12, 0, -0.03, 0.037, 1, 0.058), 0.05); let u = smin(ell(x, y, z, 0.127, 0.03, 0.08, 0.044, 0.042, 0.084), ell(x, y, z, 0.12, 0.06, -0.025, 0.037, 0.075, 0.054), 0.06); u = smax(u, 0.02 - y, 0.004); for (let i = 0; i < 4; i++) u = smin(u, cone(x, y, z, [0.104, 0.083 - i * 0.0065, 0.026 + i * 0.016], [0.144, 0.081 - i * 0.0065, 0.028 + i * 0.016], 0.0032, 0.0032), 0.002); u += 0.0014 * ss(0.002, 0, abs(z - 0.108 + (x - 0.127) ** 2 * 6)); return min(u, smax(fp - 0.004, max(y - 0.024, 0.001 - y), 0.004)); };

  /* ---- peli e cappelli ---- */
  const P = p => (x, y, z) => p(x / la, y - C[1], z - C[2]);
  const strand = (a, b, c) => abs(sin(a + noise(b, c, 3) * 2.4));
  const brows = P((X, y, z) => { const x = abs(X), t = clamp((x - 0.011) / 0.042), yc = 0.0275 + 0.0065 * sin(t * 2.4) - 0.004 * t - (o.ghigno ? 0.003 * (1 - t) : 0); return smax(abs(face0(x, y + C[1], z + C[2]) - 0.0012) - 0.0024, hypot(max(abs(x - 0.031) - 0.018, 0), (y - yc)) - (0.0052 + o.ciglia * 0.0022) * (1 - 0.45 * t), 0.002) + 0.0011 * strand(X * 900 + y * 1300, X * 90, y * 60); });
  const hair = P((x0, y, z) => { const x = abs(x0), b = ell(x, y, z, 0, 0.034, -0.016, 0.0765, 0.088, 0.097); let d = min(b, ell(x, y, z, 0, -0.02, -0.02, 0.068, 0.075, 0.082)) - 0.0065 - (o.cappello ? 0 : 0.006) - 0.004 * noise(x0 * 60, y * 40, z * 60) - 0.0014 * noise(x0 * 420, y * 110, z * 420); if (o.lunghi) { const e = smin(d, ell(x, y, z, 0.03, -0.09, -0.045, 0.062, 0.125, 0.05), 0.03); if (y < 0.02) return max(e, z - 0.02); d = e; } const front = z - mix(0.03, 0.075, ss(0.035, 0.075, y)) + 0.012 * ss(0, -0.05, y); return smax(smax(d, max(front, -0.075 - y + max(0, z + 0.03) * 0.75), 0.006), -ell(x, y, z, 0.08, 0.0, -0.014, 0.02, 0.034, 0.022), 0.004); });
  /* Dritti in alto, lati rasati: calotta sottile ai lati, ciocche a punta sopra */
  const ritto = P((x0, y, z) => {
    const x = abs(x0), b = min(ell(x, y, z, 0, 0.034, -0.016, 0.0765, 0.088, 0.097), ell(x, y, z, 0, -0.02, -0.02, 0.068, 0.075, 0.082)), su = ss(0.05, 0.1, y - 0.12 * max(0, -z - 0.03)) * ss(0.078, 0.052, x), l = y - 0.115, p = z - l * 0.45, q = x0 - l * 0.2 * sin(z * 40);
    const ciocca = 1 - abs(sin(q * 210 + 1.7 * noise(q * 50, 2, p * 50))) * 0.55 - abs(sin(p * 170 + 1.7 * noise(q * 45, 7, p * 45))) * 0.55;
    let alto = su * (0.012 + 0.018 * ss(-0.05, 0.05, z) + 0.019 * ciocca);
    if (o.cresta) { /* a spazzola: ciuffi corti ai lati, sempre più alti verso la riga di mezzo, dove si chiudono a punta */
      const c = clamp(1 - x / 0.06), av = ss(-0.09, 0.04, z), l2 = y - 0.115, u = z - l2 * 0.5, w = x0 * (1 + 7 * max(0, l2)), punte = 1 - abs(sin(u * 128 + 1.5 * noise(w * 45, 5, u * 40))) * 0.6 - abs(sin(w * 120 + 1.57 + 1.2 * noise(w * 40, 9, u * 40))) * 0.5;
      alto = ss(0.045, 0.09, y - 0.12 * max(0, -z - 0.03)) * ss(0, 0.22, c) * (0.007 + 0.006 * av + 0.017 * punte * (0.5 + 0.5 * c) + 0.026 * av * c ** 1.7);
    }
    let d = b - 0.0032 - 0.0006 * noise(x0 * 420, y * 200, z * 420) - alto;
    const front = z - mix(0.026, 0.07, ss(0.04, 0.085, y)) + 0.012 * ss(0, -0.05, y) - su * 0.012; return smax(smax(d * (o.cresta ? 0.6 : 0.75), max(front, -0.07 - y + max(0, z + 0.03) * 1.1), 0.004), -ell(x, y, z, 0.08, 0.0, -0.014, 0.02, 0.034, 0.022), 0.004);
  });
  /* Ricci: volume in alto fatto di boccoli, lati sfumati */
  const ricci = P((x0, y, z) => {
    const x = abs(x0), b = min(ell(x, y, z, 0, 0.034, -0.016, 0.0765, 0.088, 0.097), ell(x, y, z, 0, -0.02, -0.02, 0.068, 0.075, 0.082)), pieno = o.ricci > 1 ? 1 : ss(0.04, 0.085, y - 0.25 * max(0, -z - 0.02)) * (1 - 0.5 * ss(0.045, 0.08, x)); let d = b - 0.0035 - 0.02 * pieno * min(1.3, o.ricci);
    if (d < 0.03) { const q = 1 / 0.025, X = x0 * q, Y = y * q, Z = z * q, i = floor(X), j = floor(Y), k = floor(Z); let m1 = 9, gx = 0, gy = 0, gz = 0;
      for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) for (let c = -1; c < 2; c++) { const I = i + a, J = j + e, K = k + c, ox = X - I - 0.2 - 0.6 * h3(I, J, K), oy = Y - J - 0.2 - 0.6 * h3(I + 57, J, K), oz = Z - K - 0.2 - 0.6 * h3(I, J + 91, K), r = hypot(ox, oy, oz); if (r < m1) { m1 = r; gx = ox; gy = oy; gz = oz; } }
      d -= pieno * (0.0165 * (1 - min(1, m1) ** 2) - 0.004 + 0.003 * sin(m1 * 15 + Math.atan2(gy, gx + gz) * 2)); }
    if (o.cappello) d = smax(d, (y - 0.052 - z * 0.12) * 0.8, 0.035); const front = z - mix(0.03, 0.084, ss(0.045, 0.085, y)) + 0.012 * ss(0, -0.05, y); return smax(smax(d * 0.65, max(front, -0.07 - y + max(0, z + 0.03) * 1.1), 0.005), -ell(x, y, z, 0.08, 0.0, -0.014, 0.02, 0.034, 0.022), 0.004);
  });
  /* Frangia liscia che scende di lato da sotto il cappello */
  const frangia = P((x0, y, z) => {
    const b = min(ell(x0, y, z, 0, 0.034, -0.016, 0.0765, 0.088, 0.097), face0(abs(x0), y + C[1], z + C[2])), t = clamp((x0 + 0.062) / 0.125), orlo = mix(0.058, 0.03, t ** 1.3) + 0.0065 * abs(sin(x0 * 95 + y * 30 + 1)) , cio = abs(sin((x0 * 0.9 - y * 0.55) * 210 + noise(x0 * 40, y * 20, 2) * 1.6));
    return smax(b - 0.0055 - 0.0055 * ss(0.03, 0.07, y) - 0.0026 * cio, max(orlo - y, y - 0.11, 0.0 - z), 0.004);
  });
  const denti = P((x0, y0, z) => { const x = abs(x0), y = U(y0 + C[1]), my = boccaY(x) + 0.0006, k = 1 - (x / (bw * 0.96)) ** 2; if (k <= 0) return 0.01; return smax(abs(y - my) - 0.0046 * sqrt(k), abs(z - 0.0885 + 6.5 * x * x) - 0.0032 + 0.0005 * ss(0.0008, 0, abs(((x / 0.0062) % 1) - 0.5) * 0.0062), 0.001); });
  /* Filo colorato lungo l'abbottonatura */
  const filo = (X, y, z) => z < 0 ? 0.05 : smax(abs(X - 0.0655) - 0.0032, abs(blouse(abs(X), y, z) - 0.0145) - 0.0022, 0.0015);
  const orecchino = P((x, y, z) => min(hypot(x - 0.0815, y + 0.0305, z + 0.004) - 0.0044, 0.05));
  const occhiali = P((X, y, z) => {
    const x = abs(X), piano = z - 0.1075 + 5.2 * x * x, qx = abs(x - 0.0335) - 0.0195, qy = abs(y - 0.0025) - 0.0115, r = hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - 0.0055;
    let d = smax(abs(r) - 0.0021 - 0.0008 * ss(0, 0.012, y), abs(piano) - 0.0021, 0.001); d = smin(d, smax(hypot(y - 0.0075, piano) - 0.0024, x - 0.0095, 0.001), 0.002);
    d = min(d, cone(x, y, z, [0.0575, 0.0085, 0.0885], [0.0605, 0.009, 0.083], 0.0031, 0.0029)); d = min(d, cone(x, y, z, [0.0605, 0.009, 0.083], [0.0815, 0.0125, -0.002], 0.0027, 0.0021)); return min(d, cone(x, y, z, [0.0815, 0.0125, -0.002], [0.0815, -0.012, -0.03], 0.0021, 0.0019));
  });
  const beard = P((X, y, z) => {
    const x = abs(X), sk = face0(x, y + C[1], z + C[2]), th = Math.atan2(x, z), g1 = noise(X * 520, y * 130, z * 520) + 0.6 * noise(X * 260 + 9, y * 90, z * 260); let d = 1;
    if (o.baffi) { const t = clamp(x / 0.046), yc = -0.0475 - 0.011 * t * t - 0.004 * t, r = (0.0098 * (1 - 0.75 * t ** 2.4)) * o.baffi; d = hypot((y - yc), z - mix(0.1, 0.082, t * t) - 0.001, max(0, x - 0.044)) - r; d += 0.0016 * strand(y * 700 - x * 420, X * 60, 4) + 0.004 * ss(0.003, 0, x) * 0.7; }
    if (o.barba) { let b = sk - 0.0085 * (o.barbaCorta || 1) - (o.barbaCorta || 1) * 0.0028 * noise(X * 50, y * 40, z * 50) - 0.004 * ss(-0.08, -0.12, y); b = smax(b, max(y + 0.043 - 0.042 * ss(0.05, 0.079, x) + 0.01 * ss(0.05, 0.01, x) , -0.14 * (o.lungo > 1 ? o.lungo : 1) - y, -0.02 - z), 0.006); b = smax(b, -ell(x, y, z, 0.09, 0.0, -0.014, 0.022, 0.042, 0.028), 0.004); b = smax(b, -ell(x, y, z, 0, -0.0665, 0.09, 0.027, 0.0125, 0.03), 0.005); d = smin(d, b + 0.0013 * g1 * (o.barbaCorta || 1), 0.006); if (o.barbaLunga) { const u = clamp((-0.09 - y) / 0.27), onda = 0.004 * abs(sin(X * 120 + y * 26 + 2 * noise(X * 30, y * 14, 1))) + 0.003 * abs(sin(X * 260 - y * 40)); d = smin(d, cone(X + 0.008 * sin(y * 30), y, z * 1.25 - 0.012, [0, -0.1, 0.052], [0, -0.34, 0.125], 0.062, 0.008) - onda * (1 - 0.5 * u), 0.03); } } return d;
  });
  const hat = P((x, y0, z) => {
    if (o.cappello === "cuoco") { const y = y0 - 0.052 - z * 0.12, r = hypot(x, z + 0.012), th = Math.atan2(x, z); let band = smax(abs(hypot(x / 0.93, z + 0.012) - 0.0975) - 0.0035, abs(y - 0.02) - 0.034, 0.003); const pl = 0.0045 * sin(th * 26) * ss(0.05, 0.075, y), bow = 0.098 + 0.034 * ss(0.045, 0.125, y) + 0.008 * noise(th * 1.6, y * 14, 2); let top = max(r - bow - pl, 0.046 - y); top = smax(top, y - 0.175 - 0.014 * noise(x * 16, 1, z * 16) + r * r * 2.2 + 0.006 * fold(th * 6, r * 20, 1, 1), 0.035); return min(band, top * 0.8); }
    if (o.cappello === "falda") { /* feltro a falda stretta, con le due ammaccature davanti */
      const y = y0 - 0.066 - z * 0.1, r = hypot(x / 0.93, (z + 0.008) / 1.13), a = abs(x), alto = 0.108 - 0.022 * exp(-((x / 0.02) ** 2)) * ss(-0.09, 0.02, z) - 0.012 * ss(0.03, 0.1, -z); let c = max(r - mix(0.098, 0.079, ss(0, 0.11, y)) + 0.012 * exp(-(((a - 0.055) / 0.025) ** 2)) * ss(0.02, 0.08, z) * ss(0.03, 0.08, y), -y - 0.002); c = smax(c, y - alto, 0.022); if (y > -0.002 && y < 0.024) c -= 0.0016;
      const curva = 0.014 * ss(0.05, 0.13, a) - 0.013 * ss(0.05, 0.14, z) + 0.006 * ss(0.06, 0.14, -z), br = smax(abs(y - curva) - 0.0026, max(r - 0.14, 0.09 - r), 0.003); return smin(c, br, 0.006) * 0.85; }
    if (o.cappello === "cuffia") { /* cuffia morbida: fascia in fronte e sacca floscia che cade un po' di lato */
      const y = y0 - 0.052 - z * 0.14, th = Math.atan2(x, z), r = hypot(x / 0.95, (z + 0.012)), band = smax(abs(r - 0.0965) - 0.0035, abs(y - 0.012) - 0.02, 0.003), pie = 0.006 * abs(sin(th * 8 + 1.4 * noise(th * 2, y * 18, 3))) * ss(0.03, 0.06, y); let s2 = ell(x + 0.012, y, z, 0, 0.062, -0.022, 0.108, 0.062, 0.114) - pie - 0.004 * noise(x * 40, y * 40, z * 40); s2 = smax(s2, 0.024 - y, 0.01); return smin(band, s2 * 0.85, 0.006); }
    const y = y0 - 0.062 + 0.1 * z; let c = ell(x, y, z, 0, 0.006, -0.004, 0.099, 0.043, 0.121); c = smax(c, -y - 0.004, 0.008); c -= 0.0035 * fold(z * 40 + abs(x) * 26, x * 8, 1, 1.4) * ss(0.02, 0.09, abs(x) + 0.02); c = smin(c, ell(x, y, z, 0, 0.046, -0.006, 0.008, 0.005, 0.008), 0.003); const br = smax(abs(y + 0.006 + 1.6 * x * x + (z - 0.08) * 0.25) - 0.0035, max(hypot(x / 0.082, (z - 0.055) / 0.1) - 1, 0) * 0.08 + (z < 0.06 ? 0.06 - z : 0), 0.004); return smin(c, br, 0.004);
  });

  /* ---- colori ---- */
  const sk = rgb(o.pelle), red = lerp3(sk, [0.62, 0.16, 0.1], 0.42), dark = lerp3(sk, rgb("#3a2c28"), 0.5);
  const skinCol = (X, y, z) => {
    const x = abs(X) / (y > 1.45 ? la : 1), u = U(y), w = z - C[2]; let c = lerp3(sk, sk.map(q => q * 0.78), 0.5 + 0.5 * noise(X * 22, y * 22, z * 22));
    if (y > 1.45) { c = lerp3(c, red, 0.62 * exp(-((hypot(x, u + 0.026, w - 0.11) / 0.022) ** 2)) + 0.4 * exp(-((hypot(x - 0.044, u + 0.03, w - 0.062) / 0.026) ** 2)) + 0.5 * ss(0.074, 0.084, x)); const my = boccaY(x), lip = ss(0.0145, 0.009, abs(u - my + 0.0004)) * ss(bw + 0.0025, bw - 0.0055, x) * ss(0.078, 0.084, w); c = lerp3(c, lerp3(sk, [0.42, 0.09, 0.08], 0.55), lip * 0.75); { if (o.denti) { c = lerp3(c, [0.05, 0.01, 0.01], ss(0.0052, 0.0042, abs(u - my)) * ss(bw + 0.002, bw - 0.002, x) * ss(0.094, 0.0915, w)); } else c = lerp3(c, [0.03, 0.006, 0.006], ss(0.0032, 0.0016, abs(u - my)) * ss(bw + 0.0025, bw - 0.0025, x) * ss(0.074, 0.08, w)); if (o.calvo) c = lerp3(c, dark, 0.3 * ss(0.075, 0.035, u) * ss(-0.05, -0.02, u) * ss(0.045, 0.0, w)); } if (o.stoppia) { const zona = ss(0.004, -0.008, u + 0.04 - 0.04 * ss(0.05, 0.079, x) + 0.004 * noise(X * 90, y * 60, 1)) * ss(-0.04, 0.0, w) * ss(-0.15, -0.12, u) * (1 - lip) * (1 - 0.75 * ss(0.012, 0.004, hypot(x - 0.016, (u + 0.078) * 1.4))), g = 0.62 + 0.38 * noise(X * 420, y * 420, z * 420); c = lerp3(c, rgb(o.peli), clamp(o.stoppia * zona * g)); } c = lerp3(c, dark, 0.5 * o.rasatura * ss(-0.035, -0.055, u) * ss(-0.02, 0.03, w) * (1 - lip) + 0.35 * exp(-((hypot((x - 0.0315) * 0.8, u + 0.008, w - 0.09) / 0.013) ** 2))); }
    else {
      const l = armT(x, y, z) - 0.535; if (l > 0.06) c = lerp3(c, red, 0.35);
      if (o.tatuaggi && l < 0.055) { /* disegni inventati: rose, onde e fasce, con linee scure e ombre sfumate */
        const q = [X * 26 + 5, y * 26, z * 26], a = noise(...q), b = noise(q[0] * 1.9 + 11, q[1] * 1.9, q[2] * 1.9), linea = max(ss(0.07, 0.025, abs(a)), 0.85 * ss(0.08, 0.03, abs(b - 0.12)), 0.8 * ss(0.09, 0.03, abs(sin(l * 60 + a * 3))) * ss(0.1, 0.3, b)), ombra = 0.5 * ss(-0.1, 0.55, a * b + 0.35 * a);
        c = lerp3(c, [0.035, 0.05, 0.06], clamp(max(linea * 0.82, ombra)) * ss(0.055, 0.03, l));
      }
    }
    return c;
  };
  const tint = (hex, amt = 0.12, fr = 9) => { const c = rgb(hex); return (x, y, z) => c.map(q => q * (1 - amt + amt * noise(x * fr, y * fr, z * fr))); };
  const denim = hex => { const c = rgb(hex); return (X, y, z) => { const x = abs(X), w = 0.16 * exp(-(((y - 0.56) / 0.11) ** 2)) * ss(0, 0.05, z) + 0.12 * noise(X * 30, y * 12, z * 30); return lerp3(c, [0.5, 0.5, 0.52], clamp(w * 0.5)); }; };
  const hairs = hex => { const c = rgb(hex); return (x, y, z) => c.map(q => q * (0.75 + 0.45 * noise(x * 170, y * 60, z * 170))); };

  /* Fazzoletto a quadretti, cuffia a disegni, feltro col nastro, giacca col filo, laccio tricolore */
  const quadri = (hex, passo) => { const c = rgb(hex), w = rgb("#efe8da"), q = v => ss(0.2, 0.3, abs(((v / passo) % 1 + 1) % 1 - 0.5)); return (x, y, z) => lerp3(w, c, 0.5 * q(Math.atan2(x, z + 0.02) * 0.075 + (y < 1.44 ? x * 0.8 : 0)) + 0.5 * q(y + z * 0.4)); };
  const disegni = (x, y, z) => { const T = ["#c23028", "#2456a0", "#e8b52c", "#1f8a70", "#1c1c22", "#ea7a2c"].map(rgb), q = 1 / 0.03, X = x * q, Y = y * q, Z = z * q, i = floor(X), j = floor(Y), k = floor(Z); let m1 = 9, h = 0; for (let a = -1; a < 2; a++) for (let e = -1; e < 2; e++) for (let c = -1; c < 2; c++) { const I = i + a, J = j + e, K = k + c, r = hypot(X - I - h3(I, J, K), Y - J - h3(I + 57, J, K), Z - K - h3(I, J + 91, K)); if (r < m1) { m1 = r; h = h3(I + 7, J + 3, K + 5); } } const w = rgb("#ece6da"); return h < 0.3 ? w : lerp3(w, m1 < 0.2 ? rgb("#f4e4b0") : T[floor(h * 97) % 6], ss(0.62, 0.54, m1)); };
  const colCappello = o.cappello === "cuffia" ? disegni : o.cappello === "falda" ? (() => { const a = tint(o.coloreCappello, 0.1), b = rgb(o.nastro); return (x, y, z) => { const u = y - C[1] - 0.066 - (z - C[2]) * 0.1; return u > -0.001 && u < 0.026 && hypot(x / 0.93, (z - C[2] + 0.008) / 1.13) < 0.104 ? b : a(x, y, z); }; })() : tint(o.coloreCappello || "#ffffff");
  const colMaglia = tint(o.maglia, o.giacca ? 0.05 : 0.12);
  const colLacci = (() => { const a = tint(o.grembiule), T = ["#1c7a44", "#efece4", "#c02a26"].map(rgb), qd = o.motivo === "quadretti" ? quadri(o.motivoColore, 0.034) : a; return (x, y, z) => { if (o.tricolore && y > 1.33) { const t = (abs(x) - mix(0.092, 0.062, ss(1.33, 1.47, y))) / 0.0115; return T[t < -0.33 ? 0 : t < 0.33 ? 1 : 2]; } return qd(x, y, z); }; })();
  const colBarba = (() => { const a = hairs(o.peli), b = hairs(o.mosca || o.peli); return (x, y, z) => { const u = U(y); return lerp3(a(x, y, z), b(x, y, z), o.mosca ? max(ss(0.02, 0.012, abs(x)) * ss(-0.1, -0.09, u) * ss(-0.068, -0.076, u), 0.75 * ss(-0.062, -0.054, u) * ss(0.045, 0.03, abs(x))) : 0); }; })();

  const lato = (e, d) => (x, y, z) => x * e > 0 ? d(abs(x), y, z) : 0.03 + abs(x) * 0.3;
  const manica = long ? 0.4 : 0.1, scatolaMano = e => { const c = at(0.085, 0.015, 0.012), r = 0.125; return e > 0 ? [c[0] - r, c[1] - r, c[2] - 0.085, c[0] + r, c[1] + r, c[2] + 0.085] : [-c[0] - r, c[1] - r, c[2] - 0.085, -c[0] + r, c[1] + r, c[2] + 0.085]; };
  const parts = [
    { n: "viso", mat: "pelle", s: (x, y, z) => { x = abs(x); return max(smin(face(x, y, z), neck(x, y, z), 0.022) + 0.014 * ss(1.51, 1.45, y) + (o.barba ? 0.006 * (o.barbaCorta || 1) : 0) * ss(-0.072, -0.088, y - C[1]) * ss(-0.03, 0.01, z - C[2]), 1.43 - y); }, box: [-0.112, 1.43, -0.12, 0.112, 1.79, 0.17], h: 0.0021, tri: 22000, col: skinCol, conta: (x, y, z) => z > 0.05 && y > 1.52 ? 6 : 1 },
    { n: "braccia", mat: "pelle", s: (x, y, z) => { x = abs(x); const t = armT(x, y, z); return smax(smin(upper(x, y, z), fore(x, y, z), 0.03), max(manica - t, t - 0.543), 0.012); }, box: [-0.6, 0.98, -0.1, 0.6, 1.45, 0.1], h: 0.0036, tri: 9000, col: skinCol },
    ...["pugno", "aperta", "pigna"].flatMap(t => [["S", 1], ["D", -1]].map(([l, e]) => ({ n: t + l, tipo: t, mat: "pelle", s: lato(e, mano(t)), box: scatolaMano(e), h: 0.0024, tri: 4200, col: skinCol }))),
    { n: "maglia", mat: "cotone", s: shirt, box: [-0.6, 0.9, -0.22, 0.6, 1.53, 0.34 + max(0, f - 1.25) * 0.2], h: 0.0048, tri: 26000, col: colMaglia, conta: (x, y, z) => abs(armT(abs(x), y, z) - cut) < 0.03 ? 8 : 1 },
    { n: "calzoni", mat: "tela", s: pants, box: [-0.3, 0.02, -0.2, 0.3, 1.04, 0.24], h: 0.0052, tri: 20000, col: denim(o.calzoni) },
    { n: "scarpe", mat: "cuoio", s: shoe, box: [-0.19, -0.01, -0.1, 0.19, 0.16, 0.19], h: 0.0032, tri: 9000, col: (x, y) => y < 0.023 ? rgb("#1a1614") : rgb(o.scarpe) },
  ];
  if (o.taglio === "ritto") { const nero = hairs(o.capelli); parts.push({ n: "capelli", mat: "pelo", s: ritto, box: [-0.11, 1.56, -0.14, 0.11, 1.86, 0.14], h: 0.0019, tri: 20000, col: (x, y, z) => { const u = y - C[1]; return lerp3(lerp3(sk, nero(x, y, z), 0.52), nero(x, y, z), ss(0.0, 0.07, u)); } }); }
  else if (!o.calvo) parts.push({ n: "capelli", mat: "pelo", s: hair, box: [-0.11, 1.4, -0.14, 0.11, 1.8, 0.13], h: 0.0024, tri: 11000, col: hairs(o.capelli) });
  if (o.ricci) { const c = hairs(o.capelli); parts.find(p => p.n === "capelli").s = ricci; Object.assign(parts.find(p => p.n === "capelli"), { box: [-0.13, 1.56, -0.16, 0.13, 1.84, 0.14], h: 0.0021, tri: 24000, col: (x, y, z) => o.ricci > 1 ? c(x, y, z) : lerp3(lerp3(sk, c(x, y, z), 0.6), c(x, y, z), ss(0.0, 0.05, y - C[1])) }); }
  if (o.frangia) parts.push({ n: "frangia", mat: "pelo", s: frangia, box: [-0.1, 1.66, 0.0, 0.1, 1.78, 0.13], h: 0.0014, tri: 9000, col: hairs(o.capelli) });
  if (o.orecchino) parts.push({ n: "orecchino", mat: "cuoio", s: orecchino, box: [0.074, 1.612, 0.008, 0.1, 1.632, 0.03], h: 0.0008, tri: 600, col: () => rgb("#d8a83c") });
  if (o.denti) parts.push({ n: "denti", mat: "cuoio", s: denti, box: [-0.045, 1.56, 0.06, 0.045, 1.61, 0.13], h: 0.0011, tri: 1600, col: () => rgb("#e9e2d2") });
  if (o.filo) parts.push({ n: "filo", mat: "cotone", s: filo, box: [0.05, 1.0, 0.02, 0.08, 1.455, 0.3], h: 0.0016, tri: 5000, col: () => rgb(o.filo) });
  if (o.giacca) parts.push({ n: "bottoni", mat: "cuoio", s: bottoni, box: [-0.075, 1.07, 0.03, 0.075, 1.41, 0.32], h: 0.0018, tri: 2400, col: tint(o.bottoni || "#d9d4c8", 0.02) });
  if (o.occhiali) parts.push({ n: "occhiali", mat: "cuoio", s: occhiali, box: [-0.1, 1.62, -0.03, 0.1, 1.69, 0.14], h: 0.0011, tri: 7000, col: (x, y) => rgb(o.occhialiGiu && y - C[1] < 0.001 ? o.occhialiGiu : o.occhiali) });
  if (!o.passante) parts.push(
    { n: "ciglia", mat: "pelo", s: brows, box: [-0.065, 1.66, 0.05, 0.065, 1.7, 0.14], h: 0.0012, tri: 2600, col: hairs(o.peli) },
    ...(o.pettorina === false ? [] : [{ n: "grembiule", mat: "stoffa", s: apron, box: [-0.32, 0.93, -0.02, 0.32, 1.37, 0.36 + max(0, f - 1.25) * 0.2], h: 0.003, tri: 15000, conta: (x, y) => y > 1.32 || abs(x) > (y > 1.0 ? mix(0.205 + 0.03 * f, 0.105, ss(1.02, 1.3, y)) : 0.3) - 0.014 ? 10 : 1, col: tint(o.motivo === "quadretti" ? "#ffffff" : o.grembiule, 0.05) }]),
    { n: "lacci", mat: "cotone", s: straps, box: [-0.32, 0.83, -0.22, 0.32, 1.5, 0.36 + max(0, f - 1.25) * 0.2], h: o.tricolore ? 0.0025 : 0.0036, tri: o.motivo ? 26000 : 7000, conta: (x, y) => o.tricolore && y > 1.33 ? 8 : 1, col: colLacci });
  parts.push({ n: "collo", mat: "cotone", s: o.fazzoletto ? kerchief : collar, box: [-0.14, 1.33, -0.14, 0.14, 1.56, 0.22], h: 0.0026, tri: o.quadretti ? 14000 : 5000, col: o.quadretti ? quadri(o.fazzoletto, 0.017) : tint(o.fazzoletto || o.maglia) });
  if (o.cappello) parts.push({ n: "cappello", mat: /cuoco|cuffia/.test(o.cappello) ? "cotone" : "lana", s: hat, box: [-0.16, 1.66, -0.19, 0.16, 1.92, 0.2], h: o.passante ? 0.0032 : 0.0026, tri: o.cappello === "cuffia" ? 30000 : 12000, col: colCappello });
  if (o.baffi || o.barba) parts.push({ n: "barba", mat: "pelo", s: beard, box: [-0.105, o.barbaLunga ? 1.29 : 1.47, -0.03, 0.105, 1.67, 0.2], h: 0.0016, tri: o.barbaLunga ? 24000 : o.barba ? 15000 : 4000, col: colBarba });

  /* ---- ossa e pesi ---- */
  const bones = { bacino: [0, 0.95, 0], vita: [0, 1.08, 0], petto: [0, 1.25, 0], collo: [0, 1.47, -0.02], testa: [0, 1.57, 0], mandibola: [0, C[1] - 0.03, C[2] + 0.004], cappello: [0, C[1] + 0.07, C[2] - 0.01], pancia: [0, 1.09, 0.03] };
  const seg = { bacino: [[0, 0.9, 0], [0, 1.02, 0], 0.13], vita: [[0, 1.08, 0.02], [0, 1.18, 0.02], 0.14], petto: [[0, 1.25, 0], [0, 1.42, 0], 0.15], collo: [[0, 1.48, -0.02], [0, 1.55, -0.005], 0.06], testa: [[0, 1.62, 0.02], [0, 1.78, 0], 0.09] };
  for (const [s, e] of [["S", 1], ["D", -1]]) {
    const M = p => [p[0] * e, p[1], p[2]];
    Object.assign(bones, { ["spalla" + s]: M([0.03, 1.43, 0]), ["braccio" + s]: M(S), ["avambraccio" + s]: M(E), ["mano" + s]: M(W), ["coscia" + s]: M(H), ["gamba" + s]: M(K), ["piede" + s]: M(A), ["punta" + s]: M([0.126, 0.02, 0.085]) });
    Object.assign(seg, { ["spalla" + s]: [M([0.09, 1.42, -0.01]), M([S[0] - 0.02, 1.415, -0.01]), 0.058], ["braccio" + s]: [M(along(S, 0.03)), M(E), 0.055], ["avambraccio" + s]: [M(E), M(W), 0.045], ["coscia" + s]: [M([0.1, 0.82, 0]), M(K), 0.08], ["gamba" + s]: [M(K), M([0.118, 0.13, -0.02]), 0.055] });
  }
  const names = Object.keys(bones), rigid = { ciglia: "testa", capelli: "testa", occhiali: "testa", frangia: "testa", orecchino: "testa", denti: "testa" };
  const bocca = (x, y, z) => { x = abs(x) / la; const u = U(y), w = z - C[2], my = boccaY(x); return mix(ss(my + 0.0012, my - 0.0012, u), ss(-0.03, -0.09, u), ss(0.022, 0.036, x)) * ss(0.0, 0.05, w) * ss(-0.16, -0.12, u); };
  const weigh = (n, x, y, z, tipo) => {
    const w = {}, l = x > 0 ? "S" : "D";
    if (n === "viso") { const t = ss(1.49, 1.575, y - z * 0.45), j = bocca(x, y, z) * t; w.testa = t - j; w.mandibola = j; w.collo = (1 - t) * ss(1.42, 1.5, y); w.petto = max(0, 1 - t - w.collo); }
    else if (n === "barba") { const j = bocca(x, y, z); w.testa = 1 - j; w.mandibola = j; }
    else if (n === "cappello") { const t = o.cappello === "cuoco" ? ss(1.78, 1.88, y) : 0; w.cappello = t; w.testa = 1 - t; }
    else if (tipo) w["mano" + l] = 1;
    else if (rigid[n]) { w[rigid[n]] = 1; if (o.lunghi && y < 1.58) { const t = ss(1.58, 1.46, y); w.testa = 1 - t; w.petto = t; } }
    else if (n === "scarpe") { const t = ss(0.06, 0.1, z); w["punta" + l] = t; w["piede" + l] = 1 - t; }
    else if (n === "collo") { const t = ss(1.44, 1.5, y); w.collo = t * 0.8; w.petto = 1 - w.collo; }
    else for (const k in seg) {
      if ((k.endsWith("S") && x < -0.01) || (k.endsWith("D") && x > 0.01)) continue;
      if (n === "calzoni" && /spalla|braccio|petto/.test(k)) continue; if ((n === "grembiule" || n === "lacci" || n === "maglia" || n === "bottoni" || n === "filo" || n === "gonna") && /coscia|gamba/.test(k)) continue;
      if ((n === "grembiule" || n === "lacci" || n === "bottoni" || n === "filo" || n === "gonna") && /braccio/.test(k)) continue; if (n === "maglia" && !long && /avambraccio/.test(k)) continue;
      const [a, b, r] = seg[k]; w[k] = max(0.05, cone(x, y, z, a, b, 0, 0) / r) ** -5;
    }
    if (n === "maglia" || n === "grembiule" || n === "lacci" || n === "bottoni" || n === "filo" || n === "gonna") { const p = 0.85 * exp(-(((y - 1.085) / 0.13) ** 2)) * ss(0.02, 0.13, z) * clamp(f), t = Object.values(w).reduce((a, b) => a + b, 0) || 1; for (const k in w) w[k] *= (1 - p) / t; w.pancia = p; }
    const q = Object.entries(w).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), t = q.reduce((s, e) => s + e[1], 0); return q.map(([k, v]) => [names.indexOf(k), v / t]);
  };
  const inBox = (b, x, y, z, m) => x > b[0] - m && y > b[1] - m && z > b[2] - m && x < b[3] + m && y < b[4] + m && z < b[5] + m;
  const all = (x, y, z, tipo) => { let d = 0.2; for (const p of parts) if ((!p.tipo || p.tipo === (tipo || "pugno")) && inBox(p.box, x, y, z, 0.03)) d = min(d, p.s(x, y, z)); return d; };

  /* La gonna del grembiule: una griglia di punti a riposo, che il gioco muove come stoffa */
  const gonna = () => {
    const CO = 33, RI = 17, p = [], pesi = [];
    for (let j = 0; j < RI; j++) for (let i = 0; i < CO; i++) {
      const y = 1.004 - 0.5 * j / (RI - 1), th = (i / (CO - 1) * 2 - 1) * 1.95, k = ss(1.0, 0.86, y); let r = 0.5;
      const q = t => { const x = t * sin(th), z = t * cos(th); return mix(blouse(abs(x), y, z) - 0.016, skirt(x, y, z), k); };
      r = 0.06; for (; r < 0.5 && q(r) < 0; r += 0.004); let a = r - 0.004, b = r; for (let n = 0; n < 12; n++) { const c = (a + b) / 2; q(c) > 0 ? b = c : a = c; }
      p.push(a * sin(th), y, a * cos(th)); if (j < 2) pesi.push(weigh("gonna", a * sin(th), y, a * cos(th)));
    }
    return { colonne: CO, righe: RI, p: p.map(v => +v.toFixed(4)), pesi: pesi.map(l => l.map(([k, v]) => [k, +v.toFixed(3)])), colore: rgb(o.motivo === "quadretti" ? "#ffffff" : o.grembiule).map(v => +v.toFixed(3)), pancia: [0, 1.085, 0.012 + 0.055 * f, 0.126 + 0.07 * f, 0.17, 0.092 + 0.095 * f], coscia: 0.094 + 0.022 * f + 0.006 * m + 0.016, ginocchio: 0.094 + 0.006 * f };
  };
  return { polso: W, parts, bones, names, weigh, all, gonna, eye: [EY[0] * la, C[1] + EY[1], C[2] + EY[2]] };
}

/* Dalla forma ai triangoli: un vertice per ogni cella attraversata dalla superficie */
function mesh(p) {
  const [x0, y0, z0, x1, y1, z1] = p.box, h = p.h, nx = Math.ceil((x1 - x0) / h) + 2, ny = Math.ceil((y1 - y0) / h) + 2, nz = Math.ceil((z1 - z0) / h) + 2, X = nx + 1, Y = ny + 1, G = new Float32Array(X * Y * (nz + 1)).fill(1), id = (i, j, k) => i + X * (j + Y * k), B = 8;
  for (let k = 0; k <= nz; k += B) for (let j = 0; j <= ny; j += B) for (let i = 0; i <= nx; i += B) {
    const c = p.s(x0 + (i + B / 2) * h, y0 + (j + B / 2) * h, z0 + (k + B / 2) * h), R = B * h * 1.35; if (abs(c) > R + 0.012) { if (c < 0) for (let c2 = k; c2 < min(k + B, nz + 1); c2++) for (let b = j; b < min(j + B, ny + 1); b++) for (let a = i; a < min(i + B, nx + 1); a++) G[id(a, b, c2)] = -1; continue; }
    for (let c2 = k; c2 < min(k + B, nz + 1); c2++) for (let b = j; b < min(j + B, ny + 1); b++) for (let a = i; a < min(i + B, nx + 1); a++) G[id(a, b, c2)] = a && b && c2 && a < nx && b < ny && c2 < nz ? p.s(x0 + a * h, y0 + b * h, z0 + c2 * h) : 1;
  }
  const map = new Int32Array(G.length).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let n = 0, a = 0, b = 0, c = 0; const val = (q) => G[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2 & 1))];
    for (let q = 0; q < 8; q++) for (const e of [1, 2, 4]) { if (q & e) continue; const u = val(q), v = val(q | e); if (u < 0 === v < 0) continue; const t = u / (u - v); n++; a += (q & 1) + (e === 1 ? t : 0); b += (q >> 1 & 1) + (e === 2 ? t : 0); c += (q >> 2 & 1) + (e === 4 ? t : 0); }
    if (n) { map[id(i, j, k)] = pos.length / 3; pos.push(x0 + (i + a / n) * h, y0 + (j + b / n) * h, z0 + (k + c / n) * h); }
  }
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const s = G[id(i, j, k)] < 0; for (const [a, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (s === G[id(i + a[0], j + a[1], k + a[2])] < 0) continue; const q = (d, e) => map[id(i - u[0] * d - v[0] * e, j - u[1] * d - v[1] * e, k - u[2] * d - v[2] * e)], A = q(1, 1), B1 = q(0, 1), C1 = q(0, 0), D1 = q(1, 0); if (min(A, B1, C1, D1) < 0) continue; s ? idx.push(A, B1, C1, A, C1, D1) : idx.push(A, C1, B1, A, D1, C1);
    }
  }
  return { pos, idx };
}

/* Impacchetta: posizioni a 16 bit, normali e colori a 8 bit, tutto compresso dentro uno script che si carica anche da file:// */
function esporta(o, nome) {
  const L = lottatore(o), t0 = Date.now(), pezzi = []; let off = 0, tris = 0;
  const metti = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = off; pezzi.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { pezzi.push(Buffer.alloc(pad)); off += pad; } return [at, a.length]; };
  const testa = { ossa: Object.fromEntries(Object.entries(L.bones).map(([k, v]) => [k, v.map(q => +q.toFixed(5))])), occhio: L.eye, scala: 32000, parti: [] }; if (!o.passante) testa.gonna = L.gonna(); if (o.occhiali) testa.occhiali = o.largo || 1; if (o.motivo) testa.motivo = [o.motivo, o.motivoColore];
  for (const p of L.parts) {
    if (o.passante) { if (p.tipo && p.tipo !== "aperta") continue; p.h *= 2.2; p.tri = Math.round(p.tri * 0.1); }
    const grezza = mesh(p); const { pos, idx } = semplifica(grezza.pos, grezza.idx, p.tri, p.conta); const n = pos.length / 3; if (n > 65535) throw new Error("troppi vertici");
    const P = new Int16Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), e = p.h * (p.mat === "pelo" ? 1.4 : 0.7);
    for (let i = 0; i < n; i++) {
      let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const grad = () => { const a = p.s(x + e, y, z) - p.s(x - e, y, z), b = p.s(x, y + e, z) - p.s(x, y - e, z), c = p.s(x, y, z + e) - p.s(x, y, z - e), l = hypot(a, b, c) || 1; return [a / l, b / l, c / l, l / (2 * e)]; };
      let [a, b, c, l] = grad(); { const d = clamp(p.s(x, y, z) / max(l, 0.5), -p.h * 0.5, p.h * 0.5); x -= a * d; y -= b * d; z -= c * d; [a, b, c] = grad(); }
      P.set([x, y, z].map(v => Math.round(v * testa.scala / 2)), i * 3); N.set([a, b, c].map(v => Math.round(v * 127)), i * 4);
      const giunta = p.tipo || p.n === 'braccia' ? ss(0.05, 0.02, abs((abs(x) - L.polso[0]) * 0.62 - (y - L.polso[1]) * 0.7846)) : 0; let occ = 0; for (const [t, w] of [[0.006, 1.6], [0.014, 1], [0.03, 0.7], [0.06, 0.4]]) occ += w * max(0, t - L.all(x + a * t, y + b * t, z + c * t, p.tipo)) / t;
      C.set([...p.col(x, y, z).map(v => Math.round(sqrt(clamp(v)) * 255)), Math.round(clamp(1 - occ * 0.3 * (1 - giunta), 0.12, 1) * 255)], i * 4);   // radice quadrata: più precisione nei toni scuri
      const w = L.weigh(p.n, x, y, z, p.tipo); let resto = 255; w.forEach(([k, v], q) => { const b8 = q === w.length - 1 ? resto : Math.min(resto, Math.round(v * 255)); SI[i * 4 + q] = k; SW[i * 4 + q] = b8; resto -= b8; });
    }
    tris += idx.length / 3; testa.parti.push({ n: p.n, tipo: p.tipo, mat: p.mat, pos: metti(P), nor: metti(N), col: metti(C), si: metti(SI), sw: metti(SW), idx: metti(new Uint16Array(idx)) });
    if (!o.passante) console.log("  " + p.n.padEnd(10), String(grezza.idx.length / 3).padStart(7), "→", idx.length / 3, "triangoli");
  }
  const dati = zlib.gzipSync(Buffer.concat(pezzi), { level: 9 }).toString("base64"), file = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "modelli", nome + ".js");
  fs.writeFileSync(file, `/* Generato da strumenti/scolpisci.mjs: non modificare a mano */\n((globalThis.PF = globalThis.PF || {}).modelli = PF.modelli || {})[${JSON.stringify(nome)}] = { testa: ${JSON.stringify(testa)}, dati: "${dati}" };\n`);
  console.log(nome, tris, "triangoli,", (fs.statSync(file).size / 1e6).toFixed(1), "MB,", ((Date.now() - t0) / 1000).toFixed(0), "s");
}

const normale = { grasso: 0.2, muscoli: 0.2, vecchio: 0, mascella: 1, naso: 1, ciglia: 1, rasatura: 0.2, baffi: 0, barba: 0, pelle: "#cf9670", peli: "#2a1c14", capelli: "#2a1c14", maniche: "corte", maglia: "#557", grembiule: "#ffffff", calzoni: "#2c3444", scarpe: "#2a2220", passante: true };
const PERSONAGGI = {
  porzione: { grasso: 0.08, muscoli: 0.5, vecchio: 0.3, mascella: 1.02, naso: 1.0, narici: 0.9, guance: 0.1, lungo: 1.22, sorriso: 0.9, ciglia: 0.5, rasatura: 0.45, baffi: 0, barba: 0, pelle: "#d79c7a", peli: "#1c1411", capelli: "#17120f", taglio: "ritto", cresta: true, maniche: "corte", maglia: "#a82a20", grembiule: "#e2dac8", calzoni: "#2c2f38", scarpe: "#2a1a12", fazzoletto: "#e8e2d2" },
  tramontoscuro: { grasso: 1.55, muscoli: 0.6, vecchio: 0.6, mascella: 1.24, naso: 1.3, narici: 1.5, guance: 0.85, largo: 1.05, collo: 1.08, lungo: 1.0, sorriso: 0.55, ciglia: 0, rasatura: 0.55, baffi: 0, barba: 0, pelle: "#c98f6d", peli: "#4a3c34", capelli: "#4a3c34", calvo: true, occhiali: "#0d0d10", maniche: "lunghe", maglia: "#d6d0c0", grembiule: "#6e2320", calzoni: "#3a3430", scarpe: "#1c1613" },
  capuozzo: { grasso: 0.62, muscoli: 1, vecchio: 0.3, mascella: 1.12, naso: 1.1, narici: 0.8, guance: 0.5, largo: 1.03, collo: 1.08, lungo: 1.05, sorriso: 1.25, denti: true, ciglia: 0.8, rasatura: 0, baffi: 0.85, barba: 1, barbaCorta: 0.9, pelle: "#d39a78", peli: "#3a2519", mosca: "#6a4a34", capelli: "#3a2417", ricci: 1, orecchino: true, maniche: "corte", maglia: "#e6e2d8", pettorina: false, grembiule: "#2c5638", calzoni: "#2b3550", scarpe: "#e0dcd2", fazzoletto: "#b8201f", quadretti: true },
  martucciello: { grasso: 1.75, muscoli: 1.1, vecchio: 0.75, mascella: 1.3, naso: 1.2, narici: 1.2, guance: 0.95, largo: 1.09, collo: 1.2, lungo: 1.04, sorriso: 0.1, ciglia: 0.1, rasatura: 0.2, baffi: 0.65, barba: 1, barbaCorta: 0.6, pelle: "#dba888", peli: "#cfc8bd", mosca: "#8a8078", capelli: "#bbb", calvo: true, tatuaggi: true, maniche: "corte", maglia: "#1d1d21", grembiule: "#6a432a", calzoni: "#26262b", scarpe: "#17130f" },
  sustanco: { grasso: 0.85, muscoli: 0.4, vecchio: 0, mascella: 1.12, naso: 1.0, narici: 1.0, guance: 1, largo: 1.07, collo: 1.06, lungo: 0.97, sorriso: 1.3, denti: true, ciglia: 0.35, rasatura: 0.3, baffi: 0, barba: 0, pelle: "#d8a07c", peli: "#1a120e", capelli: "#1a120e", cappello: "cuffia", maniche: "lunghe", giacca: "doppia", maglia: "#e4dfd2", grembiule: "#33353a", calzoni: "#23252b", scarpe: "#1c1613" },
  pepe: { grasso: 0, muscoli: 0.3, vecchio: 0.85, mascella: 0.98, naso: 1.15, narici: 0.5, guance: 0, largo: 0.95, lungo: 1.16, sorriso: 0, ciglia: 0.2, rasatura: 0.3, baffi: 0.6, barba: 1, barbaCorta: 0.5, pelle: "#d29b7b", peli: "#b5aea6", mosca: "#5a5048", capelli: "#999", calvo: true, occhiali: "#2f4fa8", occhialiGiu: "#8a919c", maniche: "lunghe", giacca: "lato", filo: "#1c2748", maglia: "#ece8de", pettorina: false, grembiule: "#1f2a44", calzoni: "#2a2a30", scarpe: "#1c1613" },
  forgillo: { grasso: 0, muscoli: 0.35, vecchio: 0.35, mascella: 1.0, naso: 1.1, narici: 0.6, guance: 0.05, largo: 0.97, lungo: 1.2, sorriso: 1.15, denti: true, ciglia: 0.6, rasatura: 0.35, baffi: 0, barba: 0, pelle: "#dba27f", peli: "#17110e", capelli: "#130f0d", taglio: "ritto", occhiali: "#0a0a0c", maniche: "lunghe", giacca: "lato", maglia: "#ece8de", grembiule: "#e8e0d4", motivo: "quadretti", motivoColore: "#b81c1c", tricolore: true, calzoni: "#25262c", scarpe: "#1c1613" },
  tigriello: { grasso: 0.02, muscoli: 0.65, vecchio: 0.1, mascella: 1.14, naso: 1.0, narici: 0.7, guance: 0.05, largo: 1.0, lungo: 1.08, sorriso: -0.1, ciglia: 0.7, rasatura: 0.5, stoppia: 0.85, baffi: 0, barba: 0, pelle: "#d59a78", peli: "#2a1b13", capelli: "#22150f", frangia: true, cappello: "falda", coloreCappello: "#6b6644", nastro: "#2e2a20", maniche: "lunghe", giacca: "lato", maglia: "#e8e4da", pettorina: false, grembiule: "#93492f", calzoni: "#3a3a40", scarpe: "#4a2e1c" },
  cosmico: { grasso: 0.3, muscoli: 1.3, vecchio: 1, mascella: 1.1, naso: 1.7, narici: 1.2, guance: 0.2, largo: 1.0, lungo: 1.1, sorriso: 0, ghigno: 0.5, ciglia: 1.6, rasatura: 0, baffi: 1.25, barba: 1.4, barbaLunga: true, pelle: "#9a86d6", peli: "#e4dcf8", capelli: "#e4dcf8", ricci: 1.3, cappello: "cuoco", coloreCappello: "#3b2470", maniche: "lunghe", giacca: "doppia", bottoni: "#e0b040", maglia: "#1c1236", grembiule: "#35206a", motivo: "stelle", motivoColore: "#ffe9a8", calzoni: "#140c28", scarpe: "#0c0818" },
  passante1: { ...normale, grasso: 0.9, baffi: 1, maglia: "#3f6f8f", calzoni: "#4a4238" },
  passante2: { ...normale, grasso: 0.05, muscoli: 0, lunghi: true, rasatura: 0, maniche: "lunghe", maglia: "#b0413a", calzoni: "#27304a", capelli: "#3a1f14" },
  passante3: { ...normale, vecchio: 1, barba: 1, baffi: 0.8, capelli: "#b8b0a4", peli: "#c4bcb0", maniche: "lunghe", maglia: "#7a7f58", calzoni: "#3a342e", cappello: "coppola", coloreCappello: "#5a5148" },
  passante4: { ...normale, muscoli: 0.9, pelle: "#a9714c", maglia: "#e0c25a", calzoni: "#3b4a63" }
};
const scelti = process.argv.slice(2); for (const n of scelti.length ? scelti : Object.keys(PERSONAGGI)) esporta(PERSONAGGI[n], n);
