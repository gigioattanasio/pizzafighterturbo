/* ============================================================================
 * Pizza Fighter: Turbo Edition — audio.js
 * Exposes: PF.audio  (global namespace pattern, no modules, file:// friendly)
 *
 * 100% synthesized WebAudio: no audio files.
 * Consumes the step-sequencer songs defined in musicdata.js (PF.songs).
 *
 * API:
 *   PF.audio.init()               create/resume AudioContext (call from a user
 *                                 gesture; safe to call repeatedly)
 *   PF.audio.setMusicVol(v)       0..1
 *   PF.audio.setSfxVol(v)         0..1
 *   PF.audio.setMuted(bool)
 *   PF.audio.toggleMute()         returns new muted state
 *   PF.audio.muted()              -> bool
 *   PF.audio.playSong(id)         start looping a PF.songs id (unknown id = no-op)
 *   PF.audio.stopSong()
 *   PF.audio.setIntensity(on)     adaptive mode: +12% tempo, +1 semitone
 *   PF.audio.koBend()             choke: pitch/tempo bend down ~0.8s, then stop
 *   PF.audio.sfx(name)            one-shot synthesized effects
 *   PF.audio.sting(name)          short musical jingles (announcer replacement)
 *
 * Music scheduler: "A Tale of Two Clocks" — setInterval(25ms) schedules steps
 * ~0.12s ahead on the AudioContext clock. Music and SFX use separate gain
 * buses into a master gain -> gentle compressor -> destination.
 * ========================================================================== */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});

  /* ---------------- state ---------------- */
  let ctx = null;
  let master = null;     // mute switch
  let musicBus = null;   // music volume
  let sfxBus = null;     // sfx volume
  let noiseBuf = null;   // one shared white-noise buffer
  let musicVol = 0.7;
  let sfxVol = 0.8;
  let isMuted = false;
  let intense = false;   // adaptive intensity flag
  let cur = null;        // current song state (null = stopped)

  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));

  /* ---------------- init / graph ---------------- */
  function init() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 20;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);

    master = ctx.createGain();
    master.gain.value = isMuted ? 0 : 1;
    master.connect(comp);

    musicBus = ctx.createGain();
    musicBus.gain.value = musicVol;
    musicBus.connect(master);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = sfxVol;
    sfxBus.connect(master);

    // one shared 2s white-noise buffer, reused by every noise-based sound
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    if (ctx.state === 'suspended') ctx.resume();
  }

  /* ---------------- volume / mute ---------------- */
  function setMusicVol(v) {
    musicVol = clamp01(v);
    if (musicBus) musicBus.gain.value = musicVol;
  }
  function setSfxVol(v) {
    sfxVol = clamp01(v);
    if (sfxBus) sfxBus.gain.value = sfxVol;
  }
  function setMuted(b) {
    isMuted = !!b;
    if (master) master.gain.value = isMuted ? 0 : 1;
  }
  function toggleMute() {
    setMuted(!isMuted);
    return isMuted;
  }
  function muted() {
    return isMuted;
  }

  /* ---------------- primitive voices ---------------- */
  // Filtered noise burst. Returns the source node (for scheduler tracking).
  function nz(t, dur, ftype, f0, f1, q, peak, dest) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = ftype;
    f.Q.value = q || 1;
    f.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
    return s;
  }
  // Oscillator blip with pitch envelope and fast-attack/decay gain envelope.
  function tone(t, dur, type, f0, f1, peak, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  /* ---------------- music voices (tracked, so songs can stop cleanly) ---------------- */
  function track(nodes, until) {
    if (cur) cur.sched.push({ nodes: nodes, until: until });
  }
  // bass: sawtooth through a lowpass, punchy decay
  function playBass(midi, t, dur) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(midiHz(midi), t);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    f.Q.value = 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.34, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.03);
    track([o], t + dur + 0.03);
  }
  // lead: square wave with gentle vibrato, sustained until note end
  function playLead(midi, t, dur) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(midiHz(midi), t);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const lg = ctx.createGain();
    lg.gain.value = 20; // cents of detune depth
    lfo.connect(lg); lg.connect(o.detune);
    const g = ctx.createGain();
    const rel = Math.max(0.012, dur - 0.04);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.20, t + 0.012);
    g.gain.setValueAtTime(0.20, t + rel);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicBus);
    o.start(t); lfo.start(t);
    o.stop(t + dur + 0.03); lfo.stop(t + dur + 0.03);
    track([o, lfo], t + dur + 0.03);
  }
  // arp: triangle pluck, always short
  function playArp(midi, t, dur) {
    dur = Math.min(dur, 0.16);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(midiHz(midi), t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.03);
    track([o], t + dur + 0.03);
  }
  // drums: kick = sine 150->40Hz; snare/hat = shared noise through filters
  function playDrum(kind, t) {
    if (kind === 'kick') {
      track([tone(t, 0.16, 'sine', 150, 40, 0.85, musicBus)], t + 0.22);
    } else if (kind === 'snare') {
      const a = nz(t, 0.14, 'bandpass', 1800, null, 0.9, 0.5, musicBus);
      const b = tone(t, 0.09, 'triangle', 190, 120, 0.3, musicBus);
      track([a, b], t + 0.2);
    } else if (kind === 'ohat') {
      track([nz(t, 0.14, 'highpass', 7000, null, 1, 0.2, musicBus)], t + 0.2);
    } else { // 'hat'
      track([nz(t, 0.05, 'highpass', 7000, null, 1, 0.22, musicBus)], t + 0.12);
    }
  }

  /* ---------------- step scheduler ---------------- */
  function stepDur(song) {
    // step seconds = bar seconds / stepsPerBar, bar = 4 beats at bpm
    return 240 / (song.bpm * song.stepsPerBar) / (intense ? 1.12 : 1);
  }
  function playMelodic(desc, t, sd, tp, fn) {
    if (desc == null || typeof desc === 'string') return;
    const n = (typeof desc === 'number' ? desc : desc.n) + tp;
    const l = typeof desc === 'number' ? 1 : desc.l || 1;
    fn(n, t, l * sd * 0.92);
  }
  function scheduleStep(st, i, t, bendP) {
    const ch = st.song.channels;
    const sd = stepDur(st.song);
    const tp = (intense ? 1 : 0) - bendP * 12; // intensity up 1 semitone, KO bend slides down
    if (ch.drums) {
      const hit = ch.drums[i];
      if (typeof hit === 'string') playDrum(hit, t);
    }
    if (ch.bass) playMelodic(ch.bass[i], t, sd, tp, playBass);
    if (ch.lead) playMelodic(ch.lead[i], t, sd, tp, playLead);
    if (ch.arp) playMelodic(ch.arp[i], t, sd, tp, playArp);
  }
  function tick() {
    if (!cur || !ctx) return;
    const now = ctx.currentTime;
    // drop references to nodes that already finished
    cur.sched = cur.sched.filter((e) => e.until > now - 0.05);
    let bendP = 0;
    if (cur.bend) bendP = Math.min(1, (now - cur.bend.t0) / cur.bend.dur);
    if (cur.bend && bendP >= 1) { stopSong(); return; }
    while (cur.nextTime < now + 0.12) {
      scheduleStep(cur, cur.step, cur.nextTime, bendP);
      let sd = stepDur(cur.song);
      if (cur.bend) sd *= 1 + bendP * 3; // choke: tempo drags as pitch falls
      cur.nextTime += sd;
      cur.step++;
      if (cur.step >= cur.total) {
        if (cur.song.loop === false) {
          // natural end of a non-looping song: stop scheduling, let tails ring
          clearInterval(cur.timer);
          cur = null;
          return;
        }
        cur.step = 0;
      }
    }
  }
  function playSong(id) {
    if (!ctx) return;
    const song = PF.songs && PF.songs[id];
    if (!song) return; // unknown id: no-op
    stopSong();
    let total = 0;
    for (const k in song.channels) {
      const chArr = song.channels[k];
      if (chArr && chArr.length > total) total = chArr.length;
    }
    cur = {
      song: song,
      step: 0,
      total: total,
      nextTime: ctx.currentTime + 0.06,
      sched: [],
      bend: null,
      timer: setInterval(tick, 25)
    };
  }
  function stopSong() {
    if (!cur) return;
    clearInterval(cur.timer);
    for (const e of cur.sched) {
      for (const n of e.nodes) {
        try { n.stop(0); } catch (_) { /* already stopped */ }
        try { n.disconnect(); } catch (_) { /* already disconnected */ }
      }
    }
    cur = null;
  }
  function setIntensity(on) {
    intense = !!on; // read live by the scheduler: no restart, no glitch
  }
  function koBend() {
    if (!ctx || !cur || cur.bend) return;
    cur.bend = { t0: ctx.currentTime, dur: 0.8 };
  }

  /* ---------------- SFX one-shots ---------------- */
  const SFX = {
    // filtered noise sweeps, light/medium/heavy
    whoosh1: (t) => nz(t, 0.16, 'bandpass', 500, 3200, 2.5, 0.32),
    whoosh2: (t) => nz(t, 0.24, 'bandpass', 350, 2600, 2.5, 0.4),
    whoosh3: (t) => nz(t, 0.33, 'bandpass', 220, 1900, 2, 0.5),
    // impacts: body thump + noise burst, 3 weights
    hit1: (t) => { tone(t, 0.12, 'sine', 170, 60, 0.7); nz(t, 0.09, 'bandpass', 1400, 600, 1, 0.45); },
    hit2: (t) => { tone(t, 0.16, 'sine', 150, 50, 0.85); nz(t, 0.12, 'bandpass', 1100, 450, 1, 0.55); },
    hit3: (t) => { tone(t, 0.22, 'sine', 130, 42, 1.0); nz(t, 0.16, 'bandpass', 900, 300, 1, 0.65); tone(t, 0.1, 'square', 90, 55, 0.25); },
    // dull blocked thud
    block: (t) => { tone(t, 0.09, 'sine', 190, 95, 0.5); nz(t, 0.05, 'lowpass', 800, null, 1, 0.3); },
    // metallic ring: high cluster, fast decay
    parry: (t) => {
      [2489, 3136, 3951].forEach((f, i) =>
        tone(t + i * 0.005, 0.2, 'triangle', f * (1 + (Math.random() - 0.5) * 0.01), null, 0.16));
      nz(t, 0.08, 'highpass', 6000, null, 1, 0.12);
    },
    // round bell, FM-ish: modulator index decays away
    bell: (t) => {
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const mg = ctx.createGain();
      const g = ctx.createGain();
      car.frequency.value = 740;
      mod.frequency.value = 740 * 1.4;
      mg.gain.setValueAtTime(500, t);
      mg.gain.exponentialRampToValueAtTime(1, t + 0.7);
      mod.connect(mg); mg.connect(car.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      car.connect(g); g.connect(sfxBus);
      car.start(t); mod.start(t);
      car.stop(t + 1.15); mod.stop(t + 1.15);
    },
    // THE pizza slap: wet smack + pitch drop. The most important sound in the game.
    slap: (t) => {
      nz(t, 0.14, 'lowpass', 2600, 300, 1, 0.6);      // wet body
      nz(t, 0.06, 'bandpass', 950, null, 4, 0.5);     // smack transient
      tone(t, 0.13, 'square', 360, 70, 0.3);          // comedic pitch drop
    },
    // oven sizzle: bright noise with amplitude flutter
    sizzle: (t) => {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 3500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 23;
      const lg = ctx.createGain();
      lg.gain.value = 0.07;
      lfo.connect(lg); lg.connect(g.gain);
      s.connect(f); f.connect(g); g.connect(sfxBus);
      s.start(t); s.stop(t + 0.55);
      lfo.start(t); lfo.stop(t + 0.55);
    },
    // crowd "oooh": band-passed noise swell with formant sweep
    crowd: (t) => {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf; s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.Q.value = 1.5;
      f.frequency.setValueAtTime(480, t);
      f.frequency.linearRampToValueAtTime(1000, t + 0.4);
      f.frequency.linearRampToValueAtTime(650, t + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      s.connect(f); f.connect(g); g.connect(sfxBus);
      s.start(t); s.stop(t + 1.0);
    },
    dash: (t) => nz(t, 0.12, 'bandpass', 800, 2600, 2, 0.3),
    jump: (t) => tone(t, 0.15, 'square', 300, 700, 0.2),
    land: (t) => { tone(t, 0.1, 'sine', 110, 45, 0.5); nz(t, 0.05, 'lowpass', 600, null, 1, 0.2); },
    // wobbling two-tone dizzy
    dizzy: (t) => {
      const o = ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = 600;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 8;
      const lg = ctx.createGain();
      lg.gain.value = 90;
      lfo.connect(lg); lg.connect(o.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.03);
      g.gain.setValueAtTime(0.22, t + 0.55);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g); g.connect(sfxBus);
      o.start(t); o.stop(t + 0.75);
      lfo.start(t); lfo.stop(t + 0.75);
    },
    grab: (t) => { nz(t, 0.07, 'lowpass', 1200, 300, 1, 0.4); tone(t, 0.08, 'square', 150, 90, 0.3); },
    // raspberry-ish comedic blip: fluttered square with falling pitch
    taunt: (t) => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(170, t);
      o.frequency.linearRampToValueAtTime(110, t + 0.3);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 27;
      const lg = ctx.createGain();
      lg.gain.value = 0.35;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.4, t + 0.01);
      g.gain.setValueAtTime(0.4, t + 0.26);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(sfxBus);
      o.start(t); o.stop(t + 0.36);
      lfo.start(t); lfo.stop(t + 0.36);
    },
    // rising charge + boom
    super: (t) => {
      tone(t, 0.55, 'sawtooth', 180, 1250, 0.22);
      nz(t, 0.55, 'bandpass', 300, 2500, 1.5, 0.15);
      const t2 = t + 0.55;
      tone(t2, 0.4, 'sine', 120, 35, 0.9);
      nz(t2, 0.45, 'lowpass', 3200, 150, 1, 0.6);
    },
    ko: (t) => {
      tone(t, 0.5, 'sine', 130, 30, 1.0);
      nz(t, 0.55, 'lowpass', 2400, 140, 1, 0.7);
      tone(t, 0.2, 'square', 95, 50, 0.3);
    },
    perfect: (t) => [72, 76, 79, 84].forEach((n, i) => tone(t + i * 0.07, 0.18, 'triangle', midiHz(n), null, 0.22)),
    select: (t) => tone(t, 0.06, 'square', 700, null, 0.2),
    confirm: (t) => { tone(t, 0.06, 'square', 660, null, 0.22); tone(t + 0.08, 0.09, 'square', 880, null, 0.22); },
    cancel: (t) => tone(t, 0.12, 'square', 440, 280, 0.2),
    count: (t) => tone(t, 0.045, 'square', 950, null, 0.22),
    meter: (t) => tone(t, 0.03, 'square', 1450, null, 0.12)
  };
  function sfx(name) {
    if (!ctx || !noiseBuf) return;
    const fn = SFX[name];
    if (fn) fn(ctx.currentTime + 0.001);
  }

  /* ---------------- stings (announcer-replacing jingles) ---------------- */
  function snote(t, dur, type, midi, peak) {
    tone(t, dur, type, midiHz(midi), null, peak == null ? 0.25 : peak);
  }
  const STING = {
    // round intro: rising 3-note motif over a thump
    round: (t) => {
      tone(t, 0.15, 'sine', 150, 40, 0.7);
      snote(t, 0.12, 'square', 67);
      snote(t + 0.14, 0.12, 'square', 72);
      snote(t + 0.28, 0.3, 'square', 76);
    },
    // punchy 2-note "GO"
    fight: (t) => {
      snote(t, 0.1, 'square', 48, 0.35);
      snote(t + 0.12, 0.28, 'square', 55, 0.35);
      tone(t + 0.12, 0.2, 'sawtooth', midiHz(60), null, 0.15);
      nz(t + 0.12, 0.12, 'lowpass', 2000, 400, 1, 0.4);
    },
    // dramatic KO hit: detuned low saws + crash
    ko: (t) => {
      tone(t, 0.5, 'sawtooth', midiHz(40), midiHz(38), 0.3);
      tone(t, 0.5, 'sawtooth', midiHz(41), null, 0.22);
      tone(t, 0.45, 'sine', 120, 30, 0.9);
      nz(t, 0.4, 'lowpass', 2500, 150, 1, 0.6);
    },
    // sparkly ascending arpeggio
    perfect: (t) => [76, 80, 83, 86, 90].forEach((n, i) => snote(t + i * 0.06, 0.2, 'triangle', n, 0.2)),
    // time up: three descending notes, last one held
    timeup: (t) => {
      snote(t, 0.16, 'square', 74);
      snote(t + 0.18, 0.16, 'square', 72);
      snote(t + 0.36, 0.4, 'square', 67);
    }
  };
  function sting(name) {
    if (!ctx || !noiseBuf) return;
    const fn = STING[name];
    if (fn) fn(ctx.currentTime + 0.02);
  }

  /* ---------------- public API ---------------- */
  PF.audio = {
    init: init,
    setMusicVol: setMusicVol,
    setSfxVol: setSfxVol,
    setMuted: setMuted,
    toggleMute: toggleMute,
    muted: muted,
    playSong: playSong,
    stopSong: stopSong,
    setIntensity: setIntensity,
    koBend: koBend,
    sfx: sfx,
    sting: sting
  };
})();
