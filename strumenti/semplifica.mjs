/* Riduce i triangoli di una maglia togliendo gli spigoli che cambiano meno la forma (metrica d'errore quadratica).
   conta(x, y, z) dice quanto è importante una zona: più alto, più dettaglio conservato. */
export function semplifica(posIn, idxIn, obiettivo, conta) {
  const nv = posIn.length / 3, nt = idxIn.length / 3, P = Float64Array.from(posIn), T = Int32Array.from(idxIn), via = new Uint8Array(nt), sporco = new Uint8Array(nt), E = new Float64Array(nt * 4), N = new Float64Array(nt * 3), Q = new Float64Array(nv * 10), inizio = new Int32Array(nv), quanti = new Int32Array(nv);
  let ref = new Int32Array(nt * 3 * 2), nref = 0;
  const agg = (v, a, b, c, d, w) => { const q = v * 10; Q[q] += w * a * a; Q[q + 1] += w * a * b; Q[q + 2] += w * a * c; Q[q + 3] += w * a * d; Q[q + 4] += w * b * b; Q[q + 5] += w * b * c; Q[q + 6] += w * b * d; Q[q + 7] += w * c * c; Q[q + 8] += w * c * d; Q[q + 9] += w * d * d; };
  const normale = (a, b, c, out, o) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1e-30; out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l; return l; };
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], area = normale(a, b, c, N, t * 3), x = N[t * 3], y = N[t * 3 + 1], z = N[t * 3 + 2], d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    const w = (conta ? conta(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]) : 1) * area * 1e5 + 1e-3; for (const v of [a, b, c]) agg(v, x, y, z, d, w);
  }
  const q = new Float64Array(10), R = [0, 0, 0];
  const errore = (x, y, z) => q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y + q[7] * z * z + 2 * q[8] * z + q[9];
  const costo = (i, j) => {
    for (let k = 0; k < 10; k++) q[k] = Q[i * 10 + k] + Q[j * 10 + k];
    const ax = P[i * 3], ay = P[i * 3 + 1], az = P[i * 3 + 2], bx = P[j * 3], by = P[j * 3 + 1], bz = P[j * 3 + 2], l2 = (ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2;
    const det = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]); let best = Infinity;
    const prova = (x, y, z) => { const e = errore(x, y, z); if (e < best) { best = e; R[0] = x; R[1] = y; R[2] = z; } };
    prova((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); prova(ax, ay, az); prova(bx, by, bz);
    if (Math.abs(det) > 1e-9) { const a = -q[3], b = -q[6], c = -q[8], x = (a * (q[4] * q[7] - q[5] * q[5]) - q[1] * (b * q[7] - q[5] * c) + q[2] * (b * q[5] - q[4] * c)) / det, y = (q[0] * (b * q[7] - q[5] * c) - a * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * c - b * q[2])) / det, z = (q[0] * (q[4] * c - b * q[5]) - q[1] * (q[1] * c - b * q[2]) + a * (q[1] * q[5] - q[4] * q[2])) / det; if ((x - (ax + bx) / 2) ** 2 + (y - (ay + by) / 2) ** 2 + (z - (az + bz) / 2) ** 2 < l2 * 1.5) prova(x, y, z); }
    return Math.abs(best) + l2 * 1e-7;
  };
  const stima = t => { let m = Infinity; for (let k = 0; k < 3; k++) m = Math.min(m, E[t * 4 + k] = costo(T[t * 3 + k], T[t * 3 + (k + 1) % 3])); E[t * 4 + 3] = m; };
  for (let t = 0; t < nt; t++) stima(t);
  const collega = () => { quanti.fill(0); for (let t = 0; t < nt; t++) if (!via[t]) for (let k = 0; k < 3; k++) quanti[T[t * 3 + k]]++; let s = 0; for (let v = 0; v < nv; v++) { inizio[v] = s; s += quanti[v]; quanti[v] = 0; } for (let t = 0; t < nt; t++) if (!via[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; ref[inizio[v] + quanti[v]++] = t; } nref = s; };
  /* Uno spigolo si può togliere solo se nessun triangolo vicino si ribalta */
  const ribalta = (x, y, z, i, j) => { for (let r = 0; r < quanti[i]; r++) { const t = ref[inizio[i] + r]; if (via[t]) continue; const s = T[t * 3] === i ? 0 : T[t * 3 + 1] === i ? 1 : 2, a = T[t * 3 + (s + 1) % 3], b = T[t * 3 + (s + 2) % 3]; if (a === j || b === j) continue; let ux = P[a * 3] - x, uy = P[a * 3 + 1] - y, uz = P[a * 3 + 2] - z, vx = P[b * 3] - x, vy = P[b * 3 + 1] - y, vz = P[b * 3 + 2] - z; const l = Math.hypot(ux, uy, uz) || 1e-30, m = Math.hypot(vx, vy, vz) || 1e-30; ux /= l; uy /= l; uz /= l; vx /= m; vy /= m; vz /= m; if (Math.abs(ux * vx + uy * vy + uz * vz) > 0.995) return true; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1e-30; if ((nx * N[t * 3] + ny * N[t * 3 + 1] + nz * N[t * 3 + 2]) / n < 0.3) return true; } return false; };
  /* e solo se i due estremi non condividono altri vicini, per non incollare superfici diverse */
  const vicini = new Int32Array(nv).fill(-1); let giro = 0;
  const pulito = (i, j) => { giro++; for (let r = 0; r < quanti[i]; r++) { const t = ref[inizio[i] + r]; if (!via[t]) for (let k = 0; k < 3; k++) vicini[T[t * 3 + k]] = giro; } let n = 0; for (let r = 0; r < quanti[j]; r++) { const t = ref[inizio[j] + r]; if (!via[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (v !== i && v !== j && vicini[v] === giro) { vicini[v] = -2; n++; } } } return n <= 2; };
  let vivi = nt;
  for (let passo = 0; passo < 140 && vivi > obiettivo; passo++) {
    if (passo % 4 === 0) collega(); sporco.fill(0); const soglia = 1e-9 * (passo + 3) ** 5.5;
    for (let t = 0; t < nt && vivi > obiettivo; t++) {
      if (via[t] || sporco[t] || E[t * 4 + 3] > soglia) continue;
      for (let k = 0; k < 3; k++) {
        if (E[t * 4 + k] > soglia) continue; const i = T[t * 3 + k], j = T[t * 3 + (k + 1) % 3]; costo(i, j); const [x, y, z] = R;
        if (ribalta(x, y, z, i, j) || ribalta(x, y, z, j, i) || !pulito(i, j)) continue;
        P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; for (let m = 0; m < 10; m++) Q[i * 10 + m] += Q[j * 10 + m];
        const da = nref; if (nref + quanti[i] + quanti[j] > ref.length) { const g = new Int32Array(ref.length * 2); g.set(ref); ref = g; }
        for (const v of [i, j]) for (let r = 0; r < quanti[v]; r++) { const u = ref[inizio[v] + r]; if (via[u]) continue; const s = T[u * 3] === v ? 0 : T[u * 3 + 1] === v ? 1 : 2; if (v === j || true) { const a = T[u * 3 + (s + 1) % 3], b = T[u * 3 + (s + 2) % 3]; if (v === j && (a === i || b === i)) { via[u] = 1; vivi--; continue; } if (v === i && (a === j || b === j)) { via[u] = 1; vivi--; continue; } } T[u * 3 + s] = i; sporco[u] = 1; stima(u); ref[nref++] = u; }
        inizio[i] = da; quanti[i] = nref - da; break;
      }
    }
  }
  const nuovo = new Int32Array(nv).fill(-1), pos = [], idx = []; for (let t = 0; t < nt; t++) if (!via[t]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (nuovo[v] < 0) { nuovo[v] = pos.length / 3; pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } idx.push(nuovo[v]); }
  return { pos, idx };
}
