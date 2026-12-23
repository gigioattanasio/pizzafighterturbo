/* Salva i ritratti dei lottatori in ritratti/*.webp, fotografati dal gioco stesso.
   1. node strumenti/ritratti.mjs            resta in ascolto su 127.0.0.1:8139 e si chiude quando li ha ricevuti tutti
   2. nella console del gioco aperto da localhost:  await PF.gioco.salvaRitratti() */
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dove = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ritratti'); fs.mkdirSync(dove, { recursive: true });
const s = http.createServer((q, r) => { r.setHeader('Access-Control-Allow-Origin', 'http://localhost:8137'); r.setHeader('Access-Control-Allow-Headers', '*'); r.setHeader('Access-Control-Allow-Private-Network', 'true'); const id = q.url.slice(1); if (q.method !== 'POST') return r.end(); if (id === 'fine') { r.end(); s.close(); process.exit(0); } if (!/^[a-z]{3,20}$/.test(id)) { r.statusCode = 400; return r.end(); } const p = []; q.on('data', d => p.push(d)); q.on('end', () => { fs.writeFileSync(path.join(dove, id + '.webp'), Buffer.concat(p)); console.log(id, Buffer.concat(p).length); r.end(); }); }).listen(8139, '127.0.0.1');
