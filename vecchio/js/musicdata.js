/* ============================================================================
 * Pizza Fighter: Turbo Edition — musicdata.js
 * Exposes: PF.songs  (global namespace pattern, no modules, file:// friendly)
 *
 * STEP-SEQUENCER SONG FORMAT
 * --------------------------
 * Each song is a plain object:
 *   {
 *     bpm: <number>,          // tempo in beats per minute
 *     stepsPerBar: 16 | 12,   // sequencer steps per bar
 *                             //   16 = straight 16th-note grid (4/4)
 *                             //   12 = triplet grid (12/8, tarantella feel)
 *     loop: true | false,     // false -> play once, then stop (e.g. victory)
 *     channels: {
 *       bass:  [step, ...],   // sawtooth + lowpass, punchy
 *       lead:  [step, ...],   // square wave with vibrato
 *       arp:   [step, ...],   // triangle pluck
 *       drums: [step, ...]    // 'kick' | 'snare' | 'hat' | 'ohat' | null
 *     }
 *   }
 * Every channel array has the same length: bars * stepsPerBar.
 *
 * A step is one of:
 *   null                        -> rest
 *   <number>                    -> MIDI note number, 1 step long (e.g. 60 = C4)
 *   { n: <number>, l: <steps> } -> MIDI note held for l steps
 *   'kick'|'snare'|'hat'|'ohat' -> drum hit (drums channel only)
 *
 * COMPACT PATTERN HELPERS (used below, local to this file):
 *   N('C#3'|'Fs3'|'Bb2'|'C3') -> MIDI number ('s' = sharp, 'b' = flat)
 *   m('C3 - - Eb3:2 ...')     -> melodic channel array; tokens separated by
 *                                spaces, '|' is ignored (bar readability),
 *                                '-' or '.' = rest, ':l' = note length in steps
 *   d('k - s - k k s - ...')  -> drum channel array; k=kick s=snare h=hat o=ohat
 *   sil(n)                    -> n silent steps
 *   Pattern builders: boom/tb/stb/q4/chug/arpUp/arp4 (see each definition)
 * ========================================================================== */
(function () {
  'use strict';
  const PF = (window.PF = window.PF || {});

  /* ---------- note names ---------- */
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function N(name) {
    const mm = /^([A-Ga-g])([#sb])?(-?\d+)$/.exec(name);
    if (!mm) return 60;
    let s = SEMI[mm[1].toUpperCase()];
    if (mm[2] === '#' || mm[2] === 's') s += 1;
    else if (mm[2] === 'b') s -= 1;
    return 12 * (parseInt(mm[3], 10) + 1) + s; // C4 = 60
  }

  /* ---------- tokenizers ---------- */
  function toks(s) {
    return s.split(/[\s|]+/).filter(Boolean);
  }
  // melodic pattern string -> step array
  function m(s) {
    return toks(s).map(function (tok) {
      if (tok === '-' || tok === '.') return null;
      let note = tok, l = 1;
      const i = tok.indexOf(':');
      if (i > 0) {
        note = tok.slice(0, i);
        l = parseInt(tok.slice(i + 1), 10) || 1;
      }
      const n = N(note);
      return l > 1 ? { n: n, l: l } : n;
    });
  }
  // drum pattern string -> step array
  function d(s) {
    const map = { k: 'kick', s: 'snare', h: 'hat', o: 'ohat' };
    return toks(s).map(function (t) {
      if (t === '-' || t === '.') return null;
      return map[t.toLowerCase()] || null;
    });
  }
  function sil(n) {
    const a = [];
    for (let i = 0; i < n; i++) a.push(null);
    return a;
  }

  /* ---------- pattern builders ---------- */
  // 16-step oom-pah: root/fifth bounce on 8ths (one bar)
  function boom(r, f) { return m((r + ' - ' + f + ' - ').repeat(4)); }
  // 12-step tarantella bounce: long root + fifth hit, x4 (one bar)
  function tb(r, f) { return m((r + ':2 - ' + f + ' ').repeat(4)); }
  // 12-step stately pulse: dotted root, dotted fifth, x2 (one bar)
  function stb(r, f) { return m((r + ':3 - - ' + f + ':3 - - ').repeat(2)); }
  // 16-step quarter-note roots (one bar)
  function q4(r) { return m((r + ' - - - ').repeat(4)); }
  // 16-step driving 8ths on one note (one bar)
  function chug(r) { return m((r + ' - ').repeat(8)); }
  // 12-step up-down arpeggio a b c e c b, x2 (one bar)
  function arpUp(a, b, c, e) { return m((a + ' ' + b + ' ' + c + ' ' + e + ' ' + c + ' ' + b + ' ').repeat(2)); }
  // 16-step straight arpeggio a b c e, x4 (one bar)
  function arp4(a, b, c, e) { return m((a + ' ' + b + ' ' + c + ' ' + e + ' ').repeat(4)); }

  /* ============================ THE SONGS ============================ */
  PF.songs = {

    /* ---- title: epic-goofy tournament fanfare, C major, 8 bars ---- */
    title: {
      bpm: 132, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('C4 - - - E4 - - - G4 - - - C5:4 - - -')
          .concat(m('B4 - - - G4 - - - E4 - - - G4:4 - - -'))
          .concat(m('A4 - - - F4 - - - D4 - - - F4:4 - - -'))
          .concat(m('G4 - E4 - C4 - E4 - G4 - C5 - B4:4 - - -'))
          .concat(m('C5 - - - B4 - - - A4 - - - G4:4 - - -'))
          .concat(m('A4 - - - B4 - - - C5 - - - D5:4 - - -'))
          .concat(m('E5:4 - - - D5:4 - - - C5:4 - - - G4 - - -'))
          .concat(m('C5:8 - - - - - - - G4:4 - - - - - - -')),
        bass: boom('C2', 'G2').concat(boom('G2', 'D3'), boom('F2', 'C3'), boom('C2', 'G2'),
          boom('F2', 'C3'), boom('G2', 'D3'), boom('C2', 'G2'), boom('C2', 'G2')),
        arp: sil(64)
          .concat(m('F4 - A4 - C5 - F5 - F4 - A4 - C5 - F5 -'))
          .concat(m('G4 - B4 - D5 - G5 - G4 - B4 - D5 - G5 -'))
          .concat(m('C4 - E4 - G4 - C5 - C4 - E4 - G4 - C5 -'))
          .concat(m('C4 - E4 - G4 - C5 - E4 - G4 - C5 - E5 -')),
        drums: d('k - h - s - h - k - k - s - h -').concat(
          d('k - h - s - h - k - k - s - h -'),
          d('k - h - s - h - k - k - s - h -'),
          d('k - h - s - h - k - k - s - h -'),
          d('k - h - s - h - k - k - s - h -'),
          d('k - h - s - h - k - k - s - h -'),
          d('k - h - s - h - k - k - s - h -'),
          d('k - h - s - h - k h k h s s s s'))
      }
    },

    /* ---- pizzeria: fast tarantella, D minor, 12/8, 8 bars ---- */
    pizzeria: {
      bpm: 165, stepsPerBar: 12, loop: true,
      channels: {
        lead: m('D5:2 - C5 D5:2 - A4 F4:2 - A4 D5:2 - -')
          .concat(m('E5:2 - D5 C5:2 - D5 E5:2 - C5 A4:2 - -'))
          .concat(m('Bb4:2 - A4 G4:2 - A4 Bb4:2 - G4 D4:2 - -'))
          .concat(m('A4:2 - G4 A4:2 - E4 Cs4:2 - E4 A4:2 - -'))
          .concat(m('F5:2 - E5 D5:2 - C5 D5:2 - A4 F4:2 - -'))
          .concat(m('G5:2 - F5 E5:2 - D5 E5:2 - Bb4 G4:2 - -'))
          .concat(m('A5:2 - G5 Fs5:2 - E5 D5:2 - Cs5 D5:2 - E5'))
          .concat(m('F5:2 - E5 D5:2 - C5 A4:3 - - D5:2 - -')),
        bass: tb('D2', 'A2').concat(tb('D2', 'A2'), tb('G2', 'D3'), tb('A2', 'E3'),
          tb('D2', 'A2'), tb('G2', 'D3'), tb('A2', 'E3'), tb('D2', 'A2')),
        arp: m('D4 F4 A4 D5 A4 F4 D4 F4 A4 D5 A4 F4')
          .concat(m('D4 F4 A4 D5 A4 F4 D4 F4 A4 D5 A4 F4'))
          .concat(m('G4 Bb4 D5 G5 D5 Bb4 G4 Bb4 D5 G5 D5 Bb4'))
          .concat(m('A4 Cs5 E5 A5 E5 Cs5 A4 Cs5 E5 A5 E5 Cs5'))
          .concat(m('F4 A4 D5 F5 D5 A4 F4 A4 D5 F5 D5 A4'))
          .concat(m('G4 Bb4 D5 G5 D5 Bb4 G4 Bb4 D5 G5 D5 Bb4'))
          .concat(m('A4 Cs5 E5 A5 E5 Cs5 A4 Cs5 E5 A5 E5 Cs5'))
          .concat(m('D4 F4 A4 D5 F5 A5 D6 - - - - -')),
        drums: d('k - - s - s k - - s - s').concat(
          d('k - - s - s k - - s - s'),
          d('k - - s - s k - - s - s'),
          d('k - - s - s k - - s - s'),
          d('k - - s - s k - - s - s'),
          d('k - - s - s k - - s - s'),
          d('k - - s - s k - - s - s'),
          d('k - - s - s k s k s s s'))
      }
    },

    /* ---- lungomare: swaying neomelodico by the sea, G major, 12/8, 8 bars ---- */
    lungomare: {
      bpm: 140, stepsPerBar: 12, loop: true,
      channels: {
        lead: m('B4:2 - A4 G4:2 - A4 B4:2 - D5 B4:2 - -')
          .concat(m('C5:2 - B4 A4:2 - B4 C5:2 - E5 C5:2 - -'))
          .concat(m('D5:2 - C5 B4:2 - C5 D5:2 - A4 Fs4:2 - -'))
          .concat(m('G4:2 - A4 B4:2 - D5 G5:3 - - - - -'))
          .concat(m('E5:2 - D5 B4:2 - D5 E5:2 - B4 G4:2 - -'))
          .concat(m('E5:2 - D5 C5:2 - D5 E5:2 - C5 A4:2 - -'))
          .concat(m('Fs5:2 - E5 D5:2 - C5 B4:2 - C5 D5:2 - -'))
          .concat(m('D5:2 - C5 B4:2 - A4 G4:3 - - - - -')),
        bass: tb('G2', 'D3').concat(tb('C3', 'G3'), tb('D3', 'A3'), tb('G2', 'D3'),
          tb('E2', 'B2'), tb('C3', 'G3'), tb('D3', 'A3'), tb('G2', 'D3')),
        arp: arpUp('G3', 'B3', 'D4', 'G4').concat(
          arpUp('C4', 'E4', 'G4', 'C5'),
          arpUp('D4', 'Fs4', 'A4', 'D5'),
          arpUp('G3', 'B3', 'D4', 'G4'),
          arpUp('E4', 'G4', 'B4', 'E5'),
          arpUp('C4', 'E4', 'G4', 'C5'),
          arpUp('D4', 'Fs4', 'A4', 'D5'),
          arpUp('G3', 'B3', 'D4', 'G4')),
        drums: d('k - - s - - k - - s - -').concat(
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - s k - s - s s'))
      }
    },

    /* ---- reggia: stately palace pizzica, F major, 12/8, 8 bars ---- */
    reggia: {
      bpm: 135, stepsPerBar: 12, loop: true,
      channels: {
        lead: m('A4:2 - F4 C5:2 - A4 F4:2 - G4 A4:2 - -')
          .concat(m('Bb4:2 - A4 G4:2 - F4 D4:2 - E4 F4:2 - -'))
          .concat(m('G4:2 - A4 G4:2 - E4 C4:2 - D4 E4:2 - -'))
          .concat(m('F4:2 - G4 A4:2 - C5 F5:3 - - - - -'))
          .concat(m('D5:2 - C5 A4:2 - F4 D4:2 - E4 F4:2 - -'))
          .concat(m('D5:2 - C5 Bb4:2 - A4 G4:2 - A4 Bb4:2 - -'))
          .concat(m('C5:2 - Bb4 A4:2 - G4 E4:2 - G4 C5:2 - -'))
          .concat(m('A4:2 - G4 F4:2 - E4 F4:3 - - - - -')),
        bass: stb('F2', 'C3').concat(stb('Bb2', 'F3'), stb('C3', 'G3'), stb('F2', 'C3'),
          stb('D3', 'A3'), stb('Bb2', 'F3'), stb('C3', 'G3'), stb('F2', 'C3')),
        arp: arpUp('F3', 'C4', 'F4', 'A4').concat(
          arpUp('Bb3', 'F4', 'Bb4', 'D5'),
          arpUp('C4', 'G4', 'C5', 'E5'),
          arpUp('F3', 'C4', 'F4', 'A4'),
          arpUp('D4', 'F4', 'A4', 'D5'),
          arpUp('Bb3', 'F4', 'Bb4', 'D5'),
          arpUp('C4', 'G4', 'C5', 'E5'),
          arpUp('F3', 'C4', 'F4', 'A4')),
        drums: d('k - - s - - k - - s - -').concat(
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - - k - - s - -'),
          d('k - - s - s k k - s s s'))
      }
    },

    /* ---- metro: funky underground groove, E minor, 4/4, 4 bars ---- */
    metro: {
      bpm: 100, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('- - - - E4:2 - - - - - - - G4:2 - - -')
          .concat(m('- - - - A4:2 - - - - - - - G4:2 - - -'))
          .concat(m('- - - - C5:2 - - - - - - - B4:2 - - -'))
          .concat(m('B4 - - - A4 - - - G4 - - - B4:4 - - -')),
        bass: m('E2 - - E3 - E2 - - G2 - - A2 Bb2 - B2 -')
          .concat(m('E2 - - E3 - E2 - - A2 - - G2 - B2 - -'))
          .concat(m('C3 - - C4 - C3 - - D3 - - E3 - - - -'))
          .concat(m('E2 - - E3 - E2 - - G2 - A2 - Bb2 - B2 -')),
        arp: arp4('E3', 'G3', 'B3', 'E4').concat(
          arp4('E3', 'G3', 'B3', 'E4'),
          arp4('C4', 'E4', 'G4', 'C5'),
          m('E4 B4 G4 E4 E4 B4 G4 E4 E4 B4 G4 E4 E4 B4 G4 E4')),
        drums: d('k - - k - - s - k - - k - - s h').concat(
          d('k - - k - - s - k - - k - - s h'),
          d('k - - k - - s - k - - k - - s h'),
          d('k - - k - - s - k - k - s s s s'))
      }
    },

    /* ---- cratere: dark dramatic volcanic tarantella, A minor/phrygian, 12/8, 4 bars ---- */
    cratere: {
      bpm: 150, stepsPerBar: 12, loop: true,
      channels: {
        lead: m('A4:2 - C5 B4:2 - A4 G4:2 - A4 B4:2 - -')
          .concat(m('C5:2 - D5 C5:2 - B4 A4:2 - B4 C5:2 - -'))
          .concat(m('D5:2 - C5 Bb4:2 - A4 G4:2 - A4 Bb4:2 - -'))
          .concat(m('A4:2 - E4 Fs4:2 - G4 A4:3 - - - - -')),
        bass: m('A1:2 - A2 - A1:2 - A2 - A1:2 - A2 -')
          .concat(m('A1:2 - A2 - A1:2 - A2 - A1:2 - A2 -'))
          .concat(m('Bb1:2 - Bb2 - Bb1:2 - Bb2 - Bb1:2 - Bb2 -'))
          .concat(m('A1:2 - A2 - B1:2 - Bb1:2 - A1:2 - E2:2 -')),
        arp: m('A3 E4 A4 E4 A4 C5 A4 C5 E5 C5 E5 A5')
          .concat(m('A3 E4 A4 E4 A4 C5 A4 C5 E5 C5 E5 A5'))
          .concat(m('Bb3 F4 Bb4 F4 Bb4 D5 Bb4 D5 F5 D5 F5 Bb5'))
          .concat(m('A3 E4 A4 B3 E4 B4 Bb3 F4 Bb4 A3 E4 A4')),
        drums: d('k - - s - - k - k - s -').concat(
          d('k - - s - - k - k - s -'),
          d('k - - s - - k - k - s -'),
          d('k - - s - - k - k k s s'))
      }
    },

    /* ---- mercato: night-market groove, D minor, laid-back, 4 bars ---- */
    mercato: {
      bpm: 95, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('- - - - F4:2 - - - E4:2 - - - D4:2 - - -')
          .concat(m('- - - - A4:2 - - - G4:2 - - - F4:2 - - -'))
          .concat(m('- - - - Bb4:2 - - - A4:2 - - - G4:2 - - -'))
          .concat(m('A4:2 - - - G4:2 - - - F4:2 - E4:2 - D4:2 - - -')),
        bass: m('D2:3 - - - - - - - A2:3 - - - - - - -')
          .concat(m('D2:3 - - - - - - - A2:3 - - - - - - -'))
          .concat(m('G2:3 - - - - - - - D3:3 - - - - - - -'))
          .concat(m('D2:3 - - - - - - - E2:2 - F2:2 - Fs2:2 - - -')),
        arp: arp4('D4', 'F4', 'A4', 'C5').concat(
          arp4('D4', 'F4', 'A4', 'C5'),
          arp4('G4', 'Bb4', 'D5', 'F5'),
          m('D4 F4 A4 C5 D4 F4 A4 C5 E4 G4 B4 D5 Fs4 A4 Cs5 E5')),
        drums: d('k - - - - - - k - - s - - - - h').concat(
          d('k - - - - - - k - - s - - - - h'),
          d('k - - - - - - k - - s - - - - h'),
          d('k - - - - - - k - - s - - h h h'))
      }
    },

    /* ---- tir: driving trucker rock, E, 4 bars ---- */
    tir: {
      bpm: 150, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('E4:2 - - - G4:2 - - - A4:2 - - - G4:2 - E4:2 -')
          .concat(m('E4:2 - - - G4:2 - - - B4:2 - - - A4:2 - G4:2 -'))
          .concat(m('A4:2 - - - C5:2 - - - D5:2 - - - C5:2 - A4:2 -'))
          .concat(m('B4:2 - - - B4:2 - - - D5:2 - C5:2 - B4:4 - - -')),
        bass: chug('E2').concat(chug('E2'), chug('A2'),
          m('B2 - B2 - B2 - B2 - A2 - A2 - B2 - B2 -')),
        arp: arp4('E3', 'B3', 'E4', 'B3').concat(
          arp4('E3', 'B3', 'E4', 'B3'),
          arp4('A3', 'E4', 'A4', 'E4'),
          arp4('B3', 'Fs4', 'B4', 'Fs4')),
        drums: d('k - - - s - - - k - k - s - - -').concat(
          d('k - - - s - - - k - k - s - - -'),
          d('k - - - s - - - k - k - s - - -'),
          d('k - - - s - - - k - k - s - s s'))
      }
    },

    /* ---- orbitale: spacey slow float, A minor add9, 4 bars ---- */
    orbitale: {
      bpm: 110, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('E5:8 - - - - - - - C5:8 - - - - - - -')
          .concat(m('A5:8 - - - - - - - G5:8 - - - - - - -'))
          .concat(m('C6:8 - - - - - - - B5:8 - - - - - - -'))
          .concat(m('A5:16 - - - - - - - - - - - - - - -')),
        bass: m('A2:8 - - - - - - - E2:8 - - - - - - -')
          .concat(m('F2:8 - - - - - - - C3:8 - - - - - - -'))
          .concat(m('C3:8 - - - - - - - G2:8 - - - - - - -'))
          .concat(m('A2:8 - - - - - - - E2:8 - - - - - - -')),
        arp: arp4('A4', 'C5', 'E5', 'B5').concat(
          arp4('F4', 'A4', 'C5', 'G5'),
          arp4('C5', 'E5', 'G5', 'D6'),
          arp4('A4', 'C5', 'E5', 'B5')),
        drums: d('k - - - - - - - - k - - - - - -').concat(
          d('k - - - - - - - - k - - - - - -'),
          d('k - - - - - - - - k - - - - - h'),
          d('k - - - - - - - - k - - - h - h'))
      }
    },

    /* ---- boss: menacing SNK-boss theme, dissonant, driving, 4 bars ---- */
    boss: {
      bpm: 150, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('E4:2 - - - B4:2 - - - Bb4:2 - - - A4:2 - B4:2 -')
          .concat(m('E5:2 - - - D5:2 - - - C5:2 - - - B4:4 - - -'))
          .concat(m('F4:2 - - - C5:2 - - - B4:2 - - - Bb4:2 - B4:2 -'))
          .concat(m('E4:2 - Fs4:2 - G4:2 - Bb4:2 - B4:4 - - - - - - -')),
        bass: chug('E2').concat(chug('E2'), chug('F2'),
          m('E2 - E2 - F2 - F2 - Fs2 - Fs2 - B2 - B2 -')),
        arp: arp4('E3', 'B3', 'E4', 'B3').concat(
          arp4('E3', 'B3', 'E4', 'B3'),
          arp4('F3', 'C4', 'F4', 'C4'),
          m('E3 B3 F3 C4 Fs3 Cs4 G3 D4 B3 Fs4 B4 - - - - -')),
        drums: d('k - k - s - k - k - k - s - s s').concat(
          d('k - k - s - k - k - k - s - s s'),
          d('k - k - s - k - k - k - s - s s'),
          d('k - k - s - k - k k k k s s s s'))
      }
    },

    /* ---- victory: short fanfare, plays once, C major, 4 bars ---- */
    victory: {
      bpm: 140, stepsPerBar: 16, loop: false,
      channels: {
        lead: m('C5 - - G4 - - A4 - B4 - - - C5:4 - - -')
          .concat(m('D5 - - B4 - - C5 - D5 - - - E5:4 - - -'))
          .concat(m('F5 - E5 - D5 - C5 - D5 - E5 - C5:4 - - -'))
          .concat(m('C5:8 - - - - - - - G4:4 - - - C5:2 - - -')),
        bass: q4('C3').concat(q4('G2'),
          m('F3 - - - F3 - - - C3 - - - C3 - - -'),
          m('C3 - - - G2 - - - C3:4 - - - - - - -')),
        arp: sil(48)
          .concat(m('C5 E5 G5 C6 - - - - - - - - - - - -')),
        drums: d('k - - - s - - - k - - - s - - -').concat(
          d('k - - - s - - - k - - - s - - -'),
          d('k - - - s - - - k - - - s - - -'),
          d('k - - - s - - - k s k s k - - -'))
      }
    },

    /* ---- funeral: comic funeral march, C minor, very slow, 4 bars ---- */
    funeral: {
      bpm: 70, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('G4:3 - - - C4:3 - - - Eb4:2 - D4:2 - C4:4 - - -')
          .concat(m('Eb4:3 - - - D4:3 - - - C4:2 - B3:2 - C4:4 - - -'))
          .concat(m('G4:3 - - - Ab4:3 - - - G4:2 - F4:2 - Eb4:4 - - -'))
          .concat(m('D4:3 - - - Eb4:3 - - - C4:6 - - - - - - -')),
        bass: m('C2:3 - - - - - - - G2:3 - - - - - - -')
          .concat(m('C2:3 - - - - - - - G2:3 - - - - - - -'))
          .concat(m('F2:3 - - - - - - - C3:3 - - - - - - -'))
          .concat(m('G2:3 - - - - - - - C2:6 - - - - - - -')),
        arp: sil(64),
        drums: d('k - - h - - s - - - h - k - h -').concat(
          d('k - - h - - s - - - h - k - h -'),
          d('k - - h - - s - - - h - k - h -'),
          d('k - - h - - s - - - h - k - h h'))
      }
    },

    /* ---- select: upbeat character-select groove, C, 4 bars ---- */
    select: {
      bpm: 120, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('- - E4 - G4 - - A4 - G4 - - E4 - - -')
          .concat(m('- - E4 - G4 - - A4 - C5 - - A4:2 - - -'))
          .concat(m('- - D4 - F4 - - G4 - F4 - - D4 - - -'))
          .concat(m('E4 - D4 - C4 - D4 - E4:4 - - - - - - -')),
        bass: m('C2 - - C2 - - G2 - C2 - - C2 - - G2 -')
          .concat(m('C2 - - C2 - - G2 - C2 - - C2 - - G2 -'))
          .concat(m('F2 - - F2 - - C3 - F2 - - F2 - - C3 -'))
          .concat(m('G2 - - G2 - - D3 - G2 - - G2 - - D3 -')),
        arp: sil(16)
          .concat(m('C5 - G4 - E5 - C5 - G5 - E5 - C5 - G4 -'))
          .concat(sil(16))
          .concat(m('G4 - D5 - B4 - G5 - D5 - B4 - G4 - D4 -')),
        drums: d('k - - h - - s - h - k - - - s h').concat(
          d('k - - h - - s - h - k - - - s h'),
          d('k - - h - - s - h - k - - - s h'),
          d('k - - h - - s - h - k - s s s s'))
      }
    },

    /* ---- sfotto: tense-but-silly duel theme, E minor + tritone, 4 bars ---- */
    sfotto: {
      bpm: 140, stepsPerBar: 16, loop: true,
      channels: {
        lead: m('E4:2 - - - - - - - B4 - - - Bb4:2 - - -')
          .concat(m('G4:2 - - - - - - - Fs4 - - - F4:2 - - -'))
          .concat(m('E4:2 - - - - - B4 - - - Bb4 - - - A4 -'))
          .concat(m('E4 - Fs4 - G4 - Bb4 - B4:4 - - - - - - -')),
        bass: m('E2 - E2 - E2 - E2 - E2 - E2 - Bb2 - Bb2 -')
          .concat(m('E2 - E2 - E2 - E2 - E2 - E2 - Bb2 - Bb2 -'))
          .concat(m('E2 - E2 - E2 - E2 - E2 - E2 - Bb2 - Bb2 -'))
          .concat(m('E2 - E2 - Bb2 - Bb2 - E2 - E2 - B2 - B2 -')),
        arp: arp4('E3', 'G3', 'Bb3', 'E4').concat(
          arp4('E3', 'G3', 'B3', 'E4'),
          arp4('E3', 'G3', 'Bb3', 'E4'),
          arp4('E3', 'Fs3', 'B3', 'E4')),
        drums: d('k - - - - - s - - - k - - - s -').concat(
          d('k - - - - - s - - - k - - - s -'),
          d('k - - - - - s - - - k - - - s -'),
          d('k - - k - - s - k - k k s - s s'))
      }
    }
  };
})();
