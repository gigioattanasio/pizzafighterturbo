/* Una finestra sul guasto per chi gioca col telefono: si accende aggiungendo ?diagnosi all'indirizzo, altrimenti non fa niente.
   Scrive in alto cosa sta succedendo. Se la pagina muore, alla riapertura racconta l'ultima cosa che faceva. Resta tutto sul telefono: non si spedisce niente. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, CHIAVE = 'pft2-diagnosi';
const D = PF.diagnosi = {
  /* lo stato del gioco in due righe */
  riga(G, A, extra = {}) {
    const S = G.scena, m = (G.misure || []).slice(-60), media = k => m.length ? (m.reduce((s, x) => s + x[k], 0) / m.length).toFixed(1) : '-', i = S ? S.R.info.memory : {}, a = A ? A.stato : {};
    return `${G.stato}${G.attesa ? ' (aspetta)' : ''} · ${G.dove || (S && S.arena.id) || '-'} · ${extra.fps ?? '-'} al secondo · ogni ${media(0)} ms, conti ${media(1)} ms\n`
      + `disegno ${S ? S.W + '×' + S.H : '-'} · luoghi ${S ? S.arena.fatti.size : 0} · lottatori ${Object.keys(G.modelli || {}).length} · immagini ${i.textures ?? '-'} · forme ${i.geometries ?? '-'} · audio ${a.ctx || 'spento'}${a.voluta ? ' ' + a.voluta + (a.suona ? '' : ' (muto)') : ''}`;
  },
  /* la volta prima è finita bene? Chi esce o ricarica lascia scritto «uscita»; se manca, la pagina è stata chiusa di colpo */
  prima(p) { return !p ? '' : `${p.uscita ? 'Volta scorsa: uscita normale' : 'VOLTA SCORSA: PAGINA CHIUSA DI COLPO'} dopo ${p.secondi} s\n${p.riga}\n${(p.fatti || []).join('\n')}`; },
};
if (!globalThis.location || !/[?&]diagnosi\b/.test(location.search)) return;
const nasce = performance.now(), fatti = [], secondi = () => Math.round((performance.now() - nasce) / 1000); let vecchia = null, giri = 0, ultimo = nasce, fps = 0, fermo = false, uscita = false;
try { vecchia = JSON.parse(localStorage.getItem(CHIAVE)); } catch (_) { /* si va avanti senza */ }
const segna = t => { fatti.push(`${secondi()} s: ${String(t).slice(0, 160)}`); if (fatti.length > 6) fatti.shift(); scrivi(); };
const riga = () => { try { return PF.gioco ? D.riga(PF.gioco, PF.audio, { fps }) : 'si carica'; } catch (e) { return 'riga: ' + e.message; } };
const scrivi = () => { try { localStorage.setItem(CHIAVE, JSON.stringify({ secondi: secondi(), riga: riga(), fatti, uscita })); } catch (_) { /* idem */ } };
addEventListener('error', e => segna('errore ' + (e.message || 'file che manca ' + ((e.target && e.target.src) || ''))), true); addEventListener('unhandledrejection', e => segna('promessa ' + ((e.reason && e.reason.message) || e.reason)));
for (const t of ['webglcontextlost', 'webglcontextrestored']) addEventListener(t, () => segna(t === 'webglcontextlost' ? 'SCHEDA GRAFICA PERSA' : 'scheda grafica ritrovata'), true);
document.addEventListener('visibilitychange', () => segna(document.hidden ? 'in secondo piano' : 'di nuovo davanti')); addEventListener('pagehide', () => { uscita = true; scrivi(); }); addEventListener('pageshow', () => { uscita = false; });
const conta = () => { giri++; ultimo = performance.now(); if (fermo) { fermo = false; segna('il disegno riparte'); } requestAnimationFrame(conta); }; requestAnimationFrame(conta);
const p = document.createElement('pre'); p.style.cssText = 'position:fixed;z-index:99;left:50%;top:0;transform:translateX(-50%);margin:0;padding:4px 8px;max-width:96vw;white-space:pre-wrap;font:10px/1.3 ui-monospace,Menlo,monospace;color:#fff;background:rgba(0,0,0,.72);pointer-events:none'; document.body.append(p);
setInterval(() => { fps = giri; giri = 0; if (!fermo && !document.hidden && performance.now() - ultimo > 2000) { fermo = true; segna('IL DISEGNO È FERMO, la pagina è viva'); } scrivi(); p.textContent = `${secondi()} s · ${riga()}${fatti.length ? '\n' + fatti.join('\n') : ''}${vecchia && secondi() < 25 ? '\n— ' + D.prima(vecchia) : ''}`; }, 1000);
})();
