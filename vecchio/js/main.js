/* Pizza Fighter: Turbo Edition — boot + fixed-timestep main loop. */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  PF.input.init();
  PF.game.init();

  // audio needs a user gesture; init on first input
  const wake = () => {
    PF.audio.init();
    PF.audio.setMusicVol(PF.game.G.opts.musicVol);
    PF.audio.setSfxVol(PF.game.G.opts.sfxVol);
    PF.audio.setMuted(PF.game.G.opts.muted);
  };
  window.addEventListener('keydown', wake, { once: true });
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('touchstart', wake, { once: true });

  // global mute toggle
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyM') {
      PF.game.G.opts.muted = PF.audio.toggleMute();
      PF.storage.saveOpts(PF.game.G.opts);
    }
  });

  // fixed timestep: 60 fps logic, render every rAF
  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0;
  let errCount = 0, lastErr = '';
  window.addEventListener('error', e => { errCount += 5; lastErr = e.message || 'errore sconosciuto'; });
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = now - last;
    last = now;
    if (dt > 250) dt = 250; // avoid spiral of death after tab switch
    acc += dt;
    try {
      while (acc >= STEP) { PF.game.update(); acc -= STEP; }
      PF.game.draw(ctx);
      if (errCount > 0) errCount--;
    } catch (e) {
      errCount += 5; lastErr = e.message || String(e);
      acc = 0; // drop backlog so the loop never locks up
      if (typeof console !== 'undefined') console.error(e);
    }
    // visible crash overlay: a freeze must never be silent
    if (errCount > 20) {
      ctx.fillStyle = 'rgba(10,4,8,.92)'; ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
      ctx.fillText('ERRORE DI GIOCO', 320, 140);
      ctx.fillStyle = '#f5efe0'; ctx.font = 'bold 11px monospace';
      const msg = String(lastErr).slice(0, 60);
      ctx.fillText(msg, 320, 175);
      ctx.fillText('Ricarica la pagina. Se persiste, segnala questo messaggio.', 320, 200);
    }
    // fps meter (dev: ?fps in URL)
    if (location.search.includes('fps')) {
      fpsN++; const t = performance.now();
      if (t - fpsT >= 1000) { fps = fpsN; fpsN = 0; fpsT = t; }
      ctx.fillStyle = '#0f0'; ctx.font = '10px monospace'; ctx.textAlign = 'left';
      ctx.fillText(fps + ' fps', 4, 356);
    }
  }
  let fps = 0, fpsN = 0, fpsT = performance.now();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
})();
