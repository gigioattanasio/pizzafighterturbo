/* Pizza Fighter: Turbo Edition — stage backgrounds.
   8 hi-bit pixel-art stages drawn with cheap canvas primitives (no images).
   Canvas internal resolution 640x360; ctx arrives already camera-transformed,
   so all drawing happens in world space. Parallax is done here via st.camX.
   Shared by game (index.html). */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

/* ---------------------------------------------------------------- helpers */

// Filled rect; c optional (keeps current fillStyle when omitted).
function R(ctx, x, y, w, h, c) {
  if (c !== undefined) ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}

// Deterministic pseudo-random in [0,1) from an integer seed.
// Used to place stars, crowd members, rocks etc. with zero allocation.
function h1(i) {
  const s = Math.sin(i * 127.1 + 13.7) * 43758.5453;
  return s - Math.floor(s);
}

// Parallax offset for a far layer. The contract form is x - st.camX * f;
// we anchor on the default camera center (320) so design coordinates match
// the default view, which is the same thing up to a constant shift.
function poff(st, f) {
  const cam = (st && st.camX != null) ? st.camX : 320;
  return -(cam - 320) * f;
}

function camOf(st) {
  return (st && st.camX != null) ? st.camX : 320;
}

// Additive-ish light glow. Gradient is created once and cached on the stage
// closure (key -> CanvasGradient), so per-frame cost is one fillRect.
// composite is restored to 'source-over' afterwards.
function light(ctx, cache, key, x, y, r, stops, alpha) {
  let g = cache[key];
  if (!g) {
    g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    cache[key] = g;
  }
  ctx.globalCompositeOperation = 'lighter';
  if (alpha != null) ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  if (alpha != null) ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// Sky vertical gradient, cached per stage+variant.
function sky(ctx, cache, key, stops) {
  let g = cache[key];
  if (!g) {
    g = ctx.createLinearGradient(0, -80, 0, 360);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    cache[key] = g;
  }
  R(ctx, -400, -80, 1440, 440, g);
}

// Small blocky crowd person. bounce>0 lifts it, armsUp raises the arms.
function person(ctx, x, y, shirt, skin, bounce, armsUp) {
  const b = bounce || 0;
  R(ctx, x - 5, y - 26 - b, 10, 16, shirt);            // torso
  R(ctx, x - 4, y - 34 - b, 8, 8, skin);               // head
  R(ctx, x - 5, y - 10 - b, 4, 10, '#2b2b33');         // legs
  R(ctx, x + 1, y - 10 - b, 4, 10, '#2b2b33');
  if (armsUp) {
    R(ctx, x - 9, y - 32 - b, 4, 12, shirt);
    R(ctx, x + 5, y - 32 - b, 4, 12, shirt);
  } else {
    R(ctx, x - 8, y - 24 - b, 3, 10, shirt);
    R(ctx, x + 5, y - 24 - b, 3, 10, shirt);
  }
}

// Jagged crack burst centered at (x, y) — used for KO reactions.
function crack(ctx, x, y, c) {
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + h1(i) * 0.5;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * (14 + h1(i + 9) * 18), y + Math.sin(a) * (10 + h1(i + 4) * 14));
  }
  ctx.stroke();
}

/* ------------------------------------------------------------ 1. pizzeria
   "Pizzeria d'o Vico" — quartiere. Wood-fired oven on the left,
   checkered floor, hanging prosciutti, tables, Nonna in the crowd. */
const pizzeria = (function () {
  const C = {}; // gradient cache
  const PAL = [
    { wall: '#8a5a33', wallTop: '#6e4526', brick: '#7c4e2c', floorA: '#e8d9b8', floorB: '#9c3524',
      table: '#5d3a1e', cloth: '#c23b2e', glow: 'rgba(255,150,40,0.55)', lamp: 'rgba(255,220,140,0.35)' }, // giorno
    { wall: '#7a4a30', wallTop: '#5c3620', brick: '#6b4226', floorA: '#d8c39a', floorB: '#8a2f22',
      table: '#4e3018', cloth: '#a83428', glow: 'rgba(255,130,30,0.65)', lamp: 'rgba(255,190,100,0.45)' }, // sera
    { wall: '#4a3024', wallTop: '#38221a', brick: '#43291c', floorA: '#9a8a70', floorB: '#5e211a',
      table: '#33200f', cloth: '#7c2620', glow: 'rgba(255,120,25,0.8)',  lamp: 'rgba(255,170,80,0.5)' }   // notte
  ];
  const SKIN = ['#e8b88a', '#c98d5f', '#a06a3f'];
  const SHIRT = ['#3f6ea5', '#a53f3f', '#3fa55c', '#a58a3f', '#7a3fa5'];

  return {
    id: 'pizzeria',
    name: "Pizzeria d'o Vico",
    sub: 'Quartieri Spagnoli — forno a legna',
    reset(st) {
      // Fresh crowd per fight: 10 tifosi, Nonna is always the one at x=340.
      st.crowd = [];
      for (let i = 0; i < 10; i++) {
        st.crowd.push({
          x: 60 + i * 62 + (h1(i * 3 + 1) - 0.5) * 20,
          ph: h1(i * 7 + 2) * 6.28,
          shirt: SHIRT[i % SHIRT.length],
          skin: SKIN[i % SKIN.length],
          nonna: i === 5
        });
      }
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      // -- base wall (also fills the whole visible area) -------------------
      R(ctx, -400, -80, 1440, 440, p.wall);
      // far layer 1: brick arch pattern (f 0.05)
      let o = poff(st, 0.05);
      ctx.fillStyle = p.brick;
      for (let x = -400 + (o % 48); x < 1040; x += 48) R(ctx, x, -80, 24, 200);
      // far layer 2: shelves with bottles (f 0.2)
      o = poff(st, 0.2);
      for (let x = 260; x <= 760; x += 240) {
        R(ctx, x + o, 108, 150, 8, p.table);
        for (let i = 0; i < 5; i++) {
          R(ctx, x + o + 12 + i * 28, 88, 10, 20, i % 2 ? '#3f6ea5' : '#2e5c33');
          R(ctx, x + o + 14 + i * 28, 82, 6, 6, '#222');
        }
      }
      // hanging prosciutti (f 0.35), swinging gently
      o = poff(st, 0.35);
      for (let i = 0; i < 5; i++) {
        const x = 330 + i * 90 + o, sw = Math.sin(t * 1.2 + i) * 3;
        R(ctx, x - 1, 10, 2, 26, '#3a2a1a');                       // string
        R(ctx, x - 8 + sw, 36, 16, 34, '#8a2f2a');                 // ham body
        R(ctx, x - 5 + sw, 30, 10, 8, '#c9846a');                  // fat cap
      }
      // mid layer: tables with tablecloths (f 0.45)
      o = poff(st, 0.45);
      for (let i = 0; i < 3; i++) {
        const x = 500 + i * 130 + o;
        R(ctx, x, 236, 70, 8, p.cloth);
        R(ctx, x + 6, 244, 6, 46, p.table);
        R(ctx, x + 58, 244, 6, 46, p.table);
      }
      // wood-fired oven, near-static left side (f 0.1)
      o = poff(st, 0.1);
      R(ctx, 20 + o, 140, 190, 160, p.brick);                      // oven body
      R(ctx, 20 + o, 140, 190, 14, p.wallTop);                     // mantel
      R(ctx, 60 + o, 190, 110, 110, '#1c0f08');                    // mouth
      // fire inside: flickering flame tongues
      const fl = Math.sin(t * 9) * 6 + Math.sin(t * 23) * 4;
      R(ctx, 78 + o, 250 - fl * 0.4, 74, 50 + fl * 0.4, '#c33d0e');
      R(ctx, 92 + o, 262 - fl * 0.6, 46, 38 + fl * 0.6, '#f08c1a');
      R(ctx, 106 + o, 276 - fl, 18, 24 + fl, '#ffd75e');
      R(ctx, 20 + o, 140, 14, 160, p.wallTop);                     // oven edge shade
      // hanging sign (player-facing Italian)
      R(ctx, 300 + o, 60, 130, 30, '#20303a');
      ctx.fillStyle = '#ffd75e';
      ctx.font = 'bold 14px monospace';
      ctx.fillText('PIZZERIA', 322 + o, 80);
      // crowd behind the fight line (f 0.6) — bounces, reacts to impact
      o = poff(st, 0.6);
      const crowd = st.crowd || [];
      for (let i = 0; i < crowd.length; i++) {
        const m = crowd[i];
        let b = Math.max(0, Math.sin(t * 3 + m.ph)) * 3;
        let arms = false;
        if (imp > 0.25) { b += imp * (m.nonna ? 14 : 8); arms = true; }
        // Nonna: grey bun + shawl
        person(ctx, m.x + o, 296, m.nonna ? '#5a4a6e' : m.shirt, m.skin, b, arms);
        if (m.nonna) R(ctx, m.x + o - 4, 296 - 38 - b, 8, 4, '#cfcfcf');
      }
      // checkered floor (near, full world coords)
      for (let yy = 300; yy < 360; yy += 20) {
        for (let x = -400; x < 1040; x += 40) {
          const odd = (((x / 40) | 0) + ((yy / 20) | 0)) & 1;
          R(ctx, x + (odd ? 0 : 20), yy, 20, 20, odd ? p.floorA : p.floorB);
          R(ctx, x + (odd ? 20 : 0), yy, 20, 20, odd ? p.floorB : p.floorA);
        }
      }
      // KO reaction: the wall near the KO point cracks, a chair is down
      if (st.ko) {
        crack(ctx, st.koX, 210, '#2b1a10');
        R(ctx, st.koX - 18, 292, 36, 8, p.table);
        R(ctx, st.koX - 22, 284, 6, 10, p.table);
      }
      // fake lighting: oven glow + warm lamp pool, flickers with the fire
      const flick = 0.85 + 0.15 * Math.sin(t * 11) + imp * 0.3;
      light(ctx, C, 'oven', 115, 250, 190, [[0, p.glow], [1, 'rgba(255,120,20,0)']], flick);
      light(ctx, C, 'lamp', 420, 120, 240, [[0, p.lamp], [1, 'rgba(255,200,120,0)']]);
    }
  };
})();

/* ------------------------------------------------------------ 2. lungomare
   "Lungomare Caracciolo" — sea, Vesuvius, castle, boats, gabbiani. */
const lungomare = (function () {
  const C = {};
  const PAL = [
    { sky: [[0, '#7ec8e8'], [0.7, '#bfe3ee'], [1, '#e8f2e0']], sea: '#2e6e9e', seaD: '#245a82',
      vesu: '#5a6e7a', castle: '#6e5a48', sun: '#fff3c0', glow: 'rgba(255,240,180,0.4)' },   // giorno
    { sky: [[0, '#e8843f'], [0.6, '#c84e6e'], [1, '#5e3a6e']], sea: '#7a4e6e', seaD: '#5e3a5a',
      vesu: '#3a2a44', castle: '#3a2a2a', sun: '#ffd75e', glow: 'rgba(255,160,80,0.5)' },     // tramonto
    { sky: [[0, '#0c1630'], [0.7, '#18244a'], [1, '#24365e']], sea: '#101c38', seaD: '#0c162c',
      vesu: '#080c1c', castle: '#0c1020', sun: '#e8e8d8', glow: 'rgba(200,210,255,0.25)' }    // notte
  ];
  return {
    id: 'lungomare',
    name: 'Lungomare Caracciolo',
    sub: 'Il golfo e il Vesuvio',
    reset(st) {
      st.wave = 0; // KO splash anim timer (seconds since KO, advanced by draw)
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      const night = st.variant === 2;
      sky(ctx, C, 'sky' + st.variant, p.sky);
      // stars at night (far, f 0.02)
      if (night) {
        const o = poff(st, 0.02);
        for (let i = 0; i < 40; i++) {
          const x = -300 + h1(i) * 1240 + o, y = -60 + h1(i + 50) * 140;
          ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
          R(ctx, x, y, 2, 2, '#e8ecff');
        }
        ctx.globalAlpha = 1;
      }
      // sun / moon (f 0.03)
      let o = poff(st, 0.03);
      const sunX = night ? 560 : 500, sunY = night ? 60 : (st.variant === 1 ? 130 : 70);
      R(ctx, sunX - 18 + o, sunY - 18, 36, 36, p.sun);
      // Vesuvius silhouette (f 0.05)
      o = poff(st, 0.05);
      ctx.fillStyle = p.vesu;
      ctx.beginPath();
      ctx.moveTo(-100 + o, 230);
      ctx.lineTo(120 + o, 96); ctx.lineTo(168 + o, 118); ctx.lineTo(196 + o, 92);
      ctx.lineTo(380 + o, 230); ctx.closePath(); ctx.fill();
      if (night) { // crater glow at night
        R(ctx, 150 + o, 100, 30, 6, '#c33d0e');
      }
      // castle silhouette on its pier (f 0.18)
      o = poff(st, 0.18);
      R(ctx, 590 + o, 168, 120, 62, p.castle);
      R(ctx, 590 + o, 156, 18, 14, p.castle);
      R(ctx, 692 + o, 156, 18, 14, p.castle);
      R(ctx, 640 + o, 150, 22, 20, p.castle);
      // sea (f 0.3) with animated wave highlights
      o = poff(st, 0.3);
      R(ctx, -400 + o * 0, 210, 1440, 90, p.sea); // sea band is wide enough to not need offset
      for (let i = 0; i < 26; i++) {
        const wx = -380 + ((i * 97 + t * 24) % 1420);
        const wy = 218 + h1(i + 7) * 70;
        ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + i);
        R(ctx, wx, wy, 26, 2, '#cfe8f0');
      }
      ctx.globalAlpha = 1;
      // boats bobbing on the water (f 0.45)
      o = poff(st, 0.45);
      for (let i = 0; i < 3; i++) {
        const bx = 120 + i * 260 + o + Math.sin(t * 0.7 + i * 2) * 6;
        const by = 236 + Math.sin(t * 1.3 + i) * 3;
        R(ctx, bx - 22, by, 44, 10, i === 1 ? '#a53f3f' : '#e8e0d0');
        R(ctx, bx - 2, by - 22, 3, 22, '#5a4632');
        if (i !== 1) R(ctx, bx + 1, by - 20, 12, 16, '#f0ead8'); // sail
      }
      // gabbiani (f 0.5): flap faster when a big hit lands
      o = poff(st, 0.5);
      const flap = 6 + imp * 18;
      ctx.strokeStyle = night ? '#9aa4c0' : '#f4f4f4';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const gx = -200 + ((t * (30 + i * 6) + i * 210) % 1300) + o;
        const gy = 50 + i * 16 + Math.sin(t * 1.5 + i * 2.4) * 10;
        const w = Math.sin(t * flap + i * 1.7) * 6;
        ctx.beginPath();
        ctx.moveTo(gx - 8, gy + w); ctx.lineTo(gx, gy); ctx.lineTo(gx + 8, gy + w);
        ctx.stroke();
      }
      // promenade (full world coords)
      R(ctx, -400, 300, 1440, 60, '#8a8478');
      R(ctx, -400, 300, 1440, 6, '#a09a8c');
      // railing behind the fighters
      R(ctx, -400, 276, 1440, 4, '#3a4a52');
      for (let x = -400; x < 1040; x += 40) R(ctx, x, 276, 4, 24, '#3a4a52');
      // street lamps; lit at night
      for (let i = 0; i < 4; i++) {
        const lx = -80 + i * 240;
        R(ctx, lx, 196, 5, 104, '#2a3438');
        R(ctx, lx - 6, 190, 17, 8, '#2a3438');
        if (night) light(ctx, C, 'lampg', lx + 2, 200, 90, [[0, 'rgba(255,220,150,0.5)'], [1, 'rgba(255,220,150,0)']], 0.8 + imp * 0.2);
      }
      // KO reaction: a big wave splashes near the KO point
      if (st.ko) {
        for (let i = 0; i < 8; i++) {
          const a = i * 0.785, r = 10 + (t * 60 % 40);
          ctx.globalAlpha = Math.max(0, 0.8 - (t * 60 % 40) / 50);
          R(ctx, st.koX + Math.cos(a) * r, 292 + Math.sin(a) * r * 0.5 - 10, 4, 4, '#dff2f8');
        }
        ctx.globalAlpha = 1;
      }
      // fake lighting: low sun / moon glow over the sea
      light(ctx, C, 'sung', sunX, sunY, 200, [[0, p.glow], [1, 'rgba(255,255,255,0)']]);
    }
  };
})();

/* ------------------------------------------------------------ 3. reggia
   "Reggia di Caserta" — baroque facade, animated fountains, gardens. */
const reggia = (function () {
  const C = {};
  const PAL = [
    { sky: [[0, '#8ec8e8'], [1, '#e8e0c0']], fac: '#d8c8a0', facD: '#b8a880', roof: '#8a5a3a',
      hedge: '#2e5c2e', hedgeD: '#22482240', gravel: '#c8b898', water: '#7ec8e8', glow: 'rgba(255,230,160,0.4)' }, // giorno
    { sky: [[0, '#e8a03f'], [1, '#c86e5e']], fac: '#c8a878', facD: '#a08858', roof: '#6e4228',
      hedge: '#2a4a26', hedgeD: '#1e3a1e', gravel: '#b89878', water: '#c8a06e', glow: 'rgba(255,200,100,0.55)' }, // dorato
    { sky: [[0, '#141c38'], [1, '#2c3a5e']], fac: '#5e5a50', facD: '#46423a', roof: '#2c241c',
      hedge: '#14240f', hedgeD: '#0e1a0c', gravel: '#4a4438', water: '#2c4a6e', glow: 'rgba(255,220,140,0.5)' }  // notte
  ];
  return {
    id: 'reggia',
    name: 'Reggia di Caserta',
    sub: 'Giardini reali e fontane',
    reset(st) {
      st.petals = []; // KO leaf burst particles
      for (let i = 0; i < 14; i++) st.petals.push({ a: h1(i) * 6.28, v: 30 + h1(i + 4) * 70, s: 2 + h1(i + 8) * 3 });
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      sky(ctx, C, 'sky' + st.variant, p.sky);
      // far layer: the palace facade, symmetrical (f 0.06)
      let o = poff(st, 0.06);
      R(ctx, 120 + o, 60, 400, 180, p.fac);
      R(ctx, 300 + o, 30, 40, 34, p.fac);                       // central attic
      R(ctx, 120 + o, 52, 400, 10, p.roof);                     // roofline
      ctx.fillStyle = p.facD;
      for (let r = 0; r < 3; r++)                               // window grid
        for (let c = 0; c < 9; c++)
          R(ctx, 140 + c * 42 + o, 78 + r * 52, 18, 34);
      R(ctx, 296 + o, 176, 48, 64, p.facD);                     // central portal
      R(ctx, 120 + o, 60, 8, 180, p.facD);                      // edge shade
      // gardens: symmetrical hedges and cone trees (f 0.3)
      o = poff(st, 0.3);
      for (let i = 0; i < 4; i++) {
        const hx = -100 + i * 260 + o;
        R(ctx, hx, 250, 140, 40, p.hedge);
        R(ctx, hx, 250, 140, 6, p.hedgeD);
      }
      for (let i = 0; i < 3; i++) {
        const tx = 180 + i * 200 + o;
        ctx.fillStyle = p.hedge;
        ctx.beginPath();
        ctx.moveTo(tx, 190); ctx.lineTo(tx - 18, 252); ctx.lineTo(tx + 18, 252);
        ctx.closePath(); ctx.fill();
        R(ctx, tx - 3, 252, 6, 12, '#4a3620');
      }
      // fountains (f 0.55): jets surge on impact
      o = poff(st, 0.55);
      for (let f = 0; f < 2; f++) {
        const fx = 200 + f * 260 + o;
        R(ctx, fx - 46, 268, 92, 24, p.facD);                   // basin
        R(ctx, fx - 38, 272, 76, 12, p.water);                  // water
        const jet = 26 + Math.sin(t * 4 + f * 2) * 6 + imp * 22;
        R(ctx, fx - 3, 268 - jet, 6, jet, p.water);
        for (let d = 0; d < 5; d++) {                           // spray droplets
          const dx = (d - 2) * 7, dy = 268 - jet + Math.abs(Math.sin(t * 6 + d)) * 10;
          R(ctx, fx + dx, dy, 3, 3, '#dff2f8');
        }
      }
      // gravel ground (full world coords)
      R(ctx, -400, 300, 1440, 60, p.gravel);
      R(ctx, -400, 300, 1440, 5, p.facD);
      for (let i = 0; i < 60; i++) R(ctx, -400 + h1(i) * 1440, 310 + h1(i + 30) * 44, 3, 2, p.facD);
      // KO reaction: hedge leaves burst near the KO point
      if (st.ko && st.petals) {
        for (let i = 0; i < st.petals.length; i++) {
          const pt = st.petals[i], d = (t * pt.v) % 90;
          ctx.globalAlpha = Math.max(0, 1 - d / 90);
          R(ctx, st.koX + Math.cos(pt.a) * d, 260 + Math.sin(pt.a) * d * 0.6 + d * 0.4, pt.s, pt.s, '#3a6e2e');
        }
        ctx.globalAlpha = 1;
      }
      // fake lighting: golden royal glow over the facade
      light(ctx, C, 'gold', 320, 90, 320, [[0, p.glow], [1, 'rgba(255,220,140,0)']]);
    }
  };
})();

/* ------------------------------------------------------------ 4. metro
   "Metro Toledo" — blue mosaic station, escalator glow, LED panels,
   a train that rushes past in the foreground every few seconds. */
const metro = (function () {
  const C = {};
  const PAL = [
    { wall: '#1c3a6e', tileA: '#2c5aa5', tileB: '#1a4a8a', glowT: '#7ec8ff', floor: '#3a3f4a',
      led: '#0a0e14', esc: 'rgba(140,200,255,0.35)', train: '#e8e8e8', stripe: '#e8a03f', amb: 1.0 },  // giorno
    { wall: '#162e5a', tileA: '#244a8a', tileB: '#163e78', glowT: '#5aa8e8', floor: '#32363f',
      led: '#0a0e14', esc: 'rgba(120,180,255,0.4)', train: '#d8d8d8', stripe: '#e8a03f', amb: 0.85 },  // sera
    { wall: '#0e1e3e', tileA: '#1a3a6e', tileB: '#102e5c', glowT: '#3a8ac8', floor: '#282c34',
      led: '#060a10', esc: 'rgba(100,160,255,0.5)', train: '#c8c8c8', stripe: '#d89030', amb: 0.7 }    // notte
  ];
  return {
    id: 'metro',
    name: 'Metro Toledo',
    sub: "La stazione più blu d'Europa",
    reset(st) {
      st.trainOff = h1(7) * 5; // per-fight phase so the train cycle varies
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      // mosaic wall: base + tiles (far, f 0.05)
      R(ctx, -400, -80, 1440, 440, p.wall);
      let o = poff(st, 0.05);
      for (let yy = -80; yy < 300; yy += 24) {
        for (let x = -400; x < 1040; x += 24) {
          const k = ((x / 24) | 0) + ((yy / 24) | 0);
          // light wells radiating from the "crater" of the station
          const dx = x - 320 - o, dy = yy - 100;
          const d = Math.sqrt(dx * dx + dy * dy);
          const c = ((k & 1) ? p.tileA : p.tileB);
          ctx.globalAlpha = Math.max(0.35, 1 - d / 700) * p.amb;
          R(ctx, x + (o % 24), yy, 22, 22, c);
        }
      }
      ctx.globalAlpha = 1;
      // the famous light crater (f 0.05)
      ctx.fillStyle = p.glowT;
      ctx.beginPath(); ctx.arc(320 + o, 100, 44, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#dff2ff';
      ctx.beginPath(); ctx.arc(320 + o, 100, 26, 0, 6.3); ctx.fill();
      // escalator shaft of light on the right (f 0.15)
      o = poff(st, 0.15);
      ctx.fillStyle = p.esc;
      ctx.beginPath();
      ctx.moveTo(700 + o, -80); ctx.lineTo(820 + o, -80);
      ctx.lineTo(700 + o, 300); ctx.lineTo(600 + o, 300);
      ctx.closePath(); ctx.fill();
      // LED panels (f 0.3): scrolling dot text, flicker on impact
      o = poff(st, 0.3);
      for (let pn = 0; pn < 2; pn++) {
        const px = 60 + pn * 440 + o, py = 150;
        R(ctx, px, py, 120, 26, p.led);
        R(ctx, px - 2, py - 2, 124, 2, '#3a4a5a');
        const flickOn = imp > 0.4 ? (Math.sin(t * 47 + pn) > -0.6) : true;
        if (flickOn) {
          const scroll = (t * 40 + pn * 60) % 24;
          for (let i = 0; i < 14; i++) {
            const on = h1(i * 3 + pn * 17 + ((t * 2) | 0)) > 0.45;
            if (on) R(ctx, px + 6 + ((i * 8 - scroll + 120) % 116), py + 8 + (i % 2) * 8, 5, 5, pn ? '#ffb02e' : '#3ae8c8');
          }
        }
      }
      // platform (full world coords)
      R(ctx, -400, 300, 1440, 60, p.floor);
      R(ctx, -400, 296, 1440, 5, '#e8c83f');                    // safety line
      for (let x = -400; x < 1040; x += 60) R(ctx, x, 330, 30, 2, '#2a2e36');
      // ceiling strip lights; they dip when a big hit lands
      for (let i = 0; i < 6; i++) {
        const lx = -200 + i * 220;
        const dim = imp > 0.5 && (i & 1) ? 0.3 : 1;
        R(ctx, lx, -70, 90, 6, dim < 1 ? '#5a6a7a' : '#dff2ff');
        light(ctx, C, 'strip', lx + 45, -60, 110, [[0, 'rgba(160,200,255,0.22)'], [1, 'rgba(160,200,255,0)']], dim * p.amb);
      }
      // KO reaction: a broken fixture near the KO point spits sparks
      if (st.ko) {
        const kx = st.koX;
        for (let i = 0; i < 6; i++) {
          const a = h1(i + ((t * 10) | 0)) * 6.28, d = 6 + h1(i + 3) * 18;
          ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 30 + i);
          R(ctx, kx + Math.cos(a) * d, 120 + Math.abs(Math.sin(a)) * 60, 2, 2, '#ffe89a');
        }
        ctx.globalAlpha = 1;
        R(ctx, kx - 4, 60, 8, 50, '#2a3440');                   // dangling cable
      }
      // foreground train: rushes past every ~9 s (full world coords, in front)
      const cyc = (t + (st.trainOff || 0)) % 9;
      if (cyc < 1.1) {
        const tx = -700 + (cyc / 1.1) * 2400;
        R(ctx, tx, 120, 620, 210, p.train);
        R(ctx, tx, 120, 620, 18, p.stripe);
        R(ctx, tx, 240, 620, 20, p.stripe);
        ctx.fillStyle = '#14202c';
        for (let i = 0; i < 7; i++) R(ctx, tx + 30 + i * 84, 152, 60, 70);
        for (let i = 0; i < 10; i++) R(ctx, tx - 40 - i * 26, 160, 16, 3, 'rgba(255,255,255,0.35)'); // speed streaks
      }
      // fake lighting: the crater's blue light well
      light(ctx, C, 'crater', 320, 100, 260, [[0, 'rgba(120,190,255,0.4)'], [1, 'rgba(120,190,255,0)']], 0.8 + imp * 0.2);
    }
  };
})();

/* ------------------------------------------------------------ 5. cratere
   "Cratere del Vesuvio" — lava pools with underlight, falling ash, smoke. */
const cratere = (function () {
  const C = {};
  const PAL = [
    { sky: [[0, '#6e5a4a'], [1, '#3a2c24']], rim: '#2c2018', rock: '#3a2c22', rockD: '#241a12',
      lava: '#e8580e', lavaHot: '#ffb02e', smoke: '#5a4e44', glow: 'rgba(255,110,20,0.5)' },  // giorno
    { sky: [[0, '#4a2c2c'], [1, '#241418']], rim: '#1c1010', rock: '#2c1a14', rockD: '#180e0c',
      lava: '#f06010', lavaHot: '#ffc02e', smoke: '#3a2a24', glow: 'rgba(255,100,15,0.65)' }, // tramonto
    { sky: [[0, '#0e0a14'], [1, '#1c0e0e']], rim: '#0a060a', rock: '#160e0c', rockD: '#0c0706',
      lava: '#ff6a10', lavaHot: '#ffd02e', smoke: '#1c1414', glow: 'rgba(255,110,10,0.8)' }   // notte
  ];
  const POOLS = [[-60, 336, 150], [300, 342, 190], [640, 334, 130]]; // x, y, w
  return {
    id: 'cratere',
    name: 'Cratere del Vesuvio',
    sub: 'Attenzione: lava viva',
    reset(st) {
      st.ash = [];
      for (let i = 0; i < 50; i++) {
        st.ash.push({ x: -400 + h1(i) * 1440, y: -80 + h1(i + 60) * 440,
                      vy: 14 + h1(i + 20) * 26, vx: (h1(i + 40) - 0.5) * 14, s: h1(i + 80) > 0.7 ? 3 : 2 });
      }
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      sky(ctx, C, 'sky' + st.variant, p.sky);
      // far crater rim (f 0.06)
      let o = poff(st, 0.06);
      ctx.fillStyle = p.rim;
      ctx.beginPath();
      ctx.moveTo(-400 + o, 300);
      ctx.lineTo(-180 + o, 150); ctx.lineTo(-60 + o, 210); ctx.lineTo(140 + o, 120);
      ctx.lineTo(320 + o, 190); ctx.lineTo(520 + o, 110); ctx.lineTo(760 + o, 220);
      ctx.lineTo(1040 + o, 150); ctx.lineTo(1040 + o, 300); ctx.closePath(); ctx.fill();
      // smoke columns rising from the rim (f 0.12)
      o = poff(st, 0.12);
      for (let s = 0; s < 3; s++) {
        const sx = 100 + s * 240 + o;
        for (let i = 0; i < 5; i++) {
          const sy = 160 - ((t * 22 + i * 34 + s * 50) % 170);
          const r = 10 + i * 4;
          ctx.globalAlpha = Math.max(0, 0.5 - i * 0.09);
          ctx.fillStyle = p.smoke;
          ctx.beginPath(); ctx.arc(sx + Math.sin(t + i) * 8, sy, r, 0, 6.3); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      // mid rocks (f 0.35)
      o = poff(st, 0.35);
      for (let i = 0; i < 8; i++) {
        const rx = -300 + i * 190 + h1(i) * 60 + o, rw = 50 + h1(i + 5) * 60, rh = 26 + h1(i + 9) * 30;
        R(ctx, rx, 300 - rh, rw, rh, p.rock);
        R(ctx, rx, 300 - rh, rw, 5, p.rockD);
      }
      // ground (full world coords) with glowing cracks
      R(ctx, -400, 300, 1440, 60, p.rock);
      for (let i = 0; i < 10; i++) {
        const cx = -380 + h1(i + 11) * 1400, cy = 306 + h1(i + 21) * 20;
        const pulse = 0.5 + 0.5 * Math.sin(t * 3 + i * 2);
        ctx.globalAlpha = 0.3 + 0.4 * pulse;
        R(ctx, cx, cy, 20 + h1(i) * 30, 2, p.lava);
      }
      ctx.globalAlpha = 1;
      // lava pools in the foreground, bubbling
      for (let i = 0; i < POOLS.length; i++) {
        const pl = POOLS[i];
        R(ctx, pl[0], pl[1], pl[2], 360 - pl[1], p.lava);
        R(ctx, pl[0], pl[1], pl[2], 3, p.lavaHot);
        for (let b = 0; b < 3; b++) { // bubbles
          const bx = pl[0] + ((t * 18 + b * 53 + i * 31) % pl[2]);
          const pop = Math.sin(t * 5 + b * 2 + i);
          if (pop > 0.3) R(ctx, bx, pl[1] + 4 + b * 4, 5, 4, p.lavaHot);
        }
      }
      // falling ash (zero-alloc: st.ash created in reset, mutated in place)
      const ash = st.ash || [];
      ctx.fillStyle = '#8a7e74';
      for (let i = 0; i < ash.length; i++) {
        const a = ash[i];
        a.y += a.vy * 0.016; a.x += a.vx * 0.016;
        if (a.y > 360) { a.y = -80; a.x = -400 + h1(i + ((t | 0) % 60)) * 1440; }
        R(ctx, a.x, a.y, a.s, a.s);
      }
      // KO reaction: lava eruption near the KO point
      if (st.ko) {
        for (let i = 0; i < 12; i++) {
          const sp = (t * 90 + i * 23) % 70;
          ctx.globalAlpha = Math.max(0, 1 - sp / 70);
          R(ctx, st.koX - 20 + h1(i) * 40 + Math.sin(i * 3) * sp * 0.4, 300 - sp, 4, 4, i % 2 ? p.lavaHot : p.lava);
        }
        ctx.globalAlpha = 1;
      }
      // fake lighting: underlight from the pools, breathing with the bubbles
      for (let i = 0; i < POOLS.length; i++) {
        const pl = POOLS[i];
        light(ctx, C, 'pool' + i, pl[0] + pl[2] / 2, pl[1], pl[2] * 1.4,
              [[0, p.glow], [1, 'rgba(255,90,10,0)']], 0.75 + 0.25 * Math.sin(t * 4 + i * 2) + imp * 0.2);
      }
    }
  };
})();

/* ------------------------------------------------------------ 6. mercato
   "Porta Nolana di Notte" — night market: stalls, string lights,
   flickering neon (PASTA FRESCA), puddle reflections. */
const mercato = (function () {
  const C = {};
  const PAL = [
    { sky: [[0, '#1c1230'], [1, '#2c1c3a']], bld: '#120c1c', win: '#e8c83f', awnA: '#a53f3f', awnB: '#e8e0d0',
      stall: '#4a3620', road: '#1c1a24', neon: '#ff4ea0', neon2: '#3ae8c8' },  // notte viola
    { sky: [[0, '#0c1424'], [1, '#18243a']], bld: '#0a0e18', win: '#ffd75e', awnA: '#3f6ea5', awnB: '#e8e0d0',
      stall: '#3a2c1c', road: '#161a22', neon: '#ff4ea0', neon2: '#3ae8c8' },  // notte blu
    { sky: [[0, '#2c1c1c'], [1, '#3a2424']], bld: '#180e0e', win: '#ffb02e', awnA: '#a57a3f', awnB: '#e8e0d0',
      stall: '#4a3018', road: '#201a1a', neon: '#ff5e3a', neon2: '#ffe83a' }   // notte calda
  ];
  return {
    id: 'mercato',
    name: 'Porta Nolana di Notte',
    sub: 'Bancarelle e neon',
    reset(st) {
      st.sparkSeed = (h1(99) * 100) | 0;
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      sky(ctx, C, 'sky' + st.variant, p.sky);
      // far buildings with lit windows (f 0.06)
      let o = poff(st, 0.06);
      for (let b = 0; b < 6; b++) {
        const bx = -300 + b * 260 + o, bh = 120 + h1(b) * 90;
        R(ctx, bx, 250 - bh, 200, bh + 50, p.bld);
        for (let w = 0; w < 8; w++) {
          if (h1(b * 31 + w) > 0.55)
            R(ctx, bx + 16 + (w % 4) * 44, 250 - bh + 14 + ((w / 4) | 0) * 40, 14, 18, p.win);
        }
      }
      // stalls with striped awnings (f 0.4)
      o = poff(st, 0.4);
      for (let s = 0; s < 4; s++) {
        const sx = -80 + s * 250 + o;
        for (let k = 0; k < 6; k++) R(ctx, sx + k * 22, 176, 22, 16, k & 1 ? p.awnA : p.awnB); // awning
        R(ctx, sx - 4, 192, 140, 6, p.stall);
        R(ctx, sx, 198, 132, 60, p.stall);
        // goods on the counter
        R(ctx, sx + 10, 214, 30, 18, '#c84e3a');
        R(ctx, sx + 48, 218, 26, 14, '#e8c83f');
        R(ctx, sx + 82, 212, 34, 20, '#3fa55c');
        R(ctx, sx + 6, 258, 5, 42, p.stall); R(ctx, sx + 120, 258, 5, 42, p.stall);
      }
      // hanging string lights (f 0.25), catenary sag
      o = poff(st, 0.25);
      for (let row = 0; row < 2; row++) {
        const y0 = 96 + row * 40;
        for (let i = 0; i <= 20; i++) {
          const x = -200 + i * 64 + o;
          const sag = Math.sin((i / 20) * Math.PI * 6 + row) * 6 + 8;
          ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3 + i + row * 2);
          R(ctx, x, y0 + sag, 4, 5, i % 3 ? '#ffd75e' : '#ff9a5e');
        }
      }
      ctx.globalAlpha = 1;
      // neon signs (f 0.5): flicker; impact makes them strobe
      o = poff(st, 0.5);
      const fl = Math.sin(t * 11) + Math.sin(t * 5.7 + 2) + (imp > 0.35 ? Math.sin(t * 53) * 1.6 : 0);
      const neonOn = fl > -1.1;
      R(ctx, 480 + o, 118, 168, 34, '#0a0a12');
      if (neonOn) {
        ctx.fillStyle = p.neon;
        ctx.font = 'bold 16px monospace';
        ctx.fillText('PASTA FRESCA', 494 + o, 141);
        light(ctx, C, 'neon', 560 + o, 134, 120, [[0, 'rgba(255,78,160,0.35)'], [1, 'rgba(255,78,160,0)']], 0.6 + imp * 0.4);
      } else {
        ctx.fillStyle = '#4a2438';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('PASTA FRESCA', 494 + o, 141);
      }
      // second neon: vertical arrow sign
      const on2 = Math.sin(t * 7 + 1) > -0.8;
      R(ctx, 150 + o, 130, 26, 70, '#0a0a12');
      if (on2) {
        R(ctx, 158 + o, 140, 10, 40, p.neon2);
        R(ctx, 154 + o, 182, 18, 10, p.neon2);
      }
      // wet road + puddle reflections (full world coords)
      R(ctx, -400, 300, 1440, 60, p.road);
      R(ctx, -400, 300, 1440, 3, '#2c2836');
      for (let i = 0; i < 6; i++) {
        const px = -200 + i * 220 + h1(i) * 60, pw = 60 + h1(i + 3) * 50;
        ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 2 + i);
        R(ctx, px, 318 + h1(i + 6) * 20, pw, 10, i % 2 ? p.neon : p.win); // smeared color
        ctx.globalAlpha = 0.1 + 0.04 * Math.sin(t * 2.7 + i * 2);
        R(ctx, px + 6, 330 + h1(i + 9) * 14, pw - 12, 8, '#cfe8ff');
      }
      ctx.globalAlpha = 1;
      // KO reaction: a string light snaps near the KO point and spits sparks
      if (st.ko) {
        const kx = st.koX;
        ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(kx - 30, 96); ctx.quadraticCurveTo(kx, 150, kx + 6, 128); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const sd = h1(i + (st.sparkSeed || 0) + ((t * 8) | 0));
          ctx.globalAlpha = 0.4 + 0.6 * sd;
          R(ctx, kx + 6 + (sd - 0.5) * 30, 128 + h1(i + 40) * 26, 2, 3, '#ffe89a');
        }
        ctx.globalAlpha = 1;
      }
      // fake lighting: warm pool of light under the string lights
      light(ctx, C, 'warm', 320, 140, 380, [[0, 'rgba(255,200,110,0.22)'], [1, 'rgba(255,200,110,0)']]);
    }
  };
})();

/* ------------------------------------------------------------ 7. tir
   "Tangenziale (Tetto di un TIR)" — the fight rides a moving truck roof.
   Everything scrolls left at road speed; the roof is the ground at y=300. */
const tir = (function () {
  const C = {};
  const SPEED = 260; // px/s road speed
  const PAL = [
    { sky: [[0, '#8ec8e8'], [1, '#d8e8e0']], city: '#6e7a8a', cityD: '#5a6676', hill: '#4a6e4a',
      rail: '#9aa2aa', roof: '#5a6068', roofD: '#464c54', lamp: '#3a4048' },   // giorno
    { sky: [[0, '#e8843f'], [1, '#8a4e5e']], city: '#3a3444', cityD: '#2c2836', hill: '#2e3a2e',
      rail: '#6e6a72', roof: '#4a4a52', roofD: '#3a3a42', lamp: '#2c2c34' },   // tramonto
    { sky: [[0, '#0c1224'], [1, '#1c2438']], city: '#10141f', cityD: '#0c1018', hill: '#0e1410',
      rail: '#3a3e46', roof: '#34383f', roofD: '#282c33', lamp: '#22242c' }    // notte
  ];
  return {
    id: 'tir',
    name: 'Tangenziale (Tetto di un TIR)',
    sub: 'In corsa verso Napoli',
    reset(st) {
      st.signIdx = 0;
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      const cam = camOf(st);
      // scroll = road motion + camera parallax contribution
      const sFar = t * SPEED * 0.1 + cam * 0.06;
      const sMid = t * SPEED * 0.35 + cam * 0.2;
      const sNear = t * SPEED + cam * 0.5;
      sky(ctx, C, 'sky' + st.variant, p.sky);
      // hills (slowest, f ~0.1)
      ctx.fillStyle = p.hill;
      ctx.beginPath();
      ctx.moveTo(-400, 240);
      for (let x = -400; x <= 1040; x += 80)
        ctx.lineTo(x, 240 - 30 * Math.sin((x + sFar) * 0.008) - 18 * Math.sin((x + sFar) * 0.021));
      ctx.lineTo(1040, 300); ctx.lineTo(-400, 300); ctx.closePath(); ctx.fill();
      // city skyline, tiled every 400 px (f ~0.2 effective)
      const offC = -((sFar * 2) % 400);
      for (let bx = offC - 400; bx < 1040; bx += 400) {
        for (let b = 0; b < 5; b++) {
          const bw = 50 + h1(b) * 40, bh = 50 + h1(b + 10) * 80;
          R(ctx, bx + b * 78, 250 - bh, bw, bh + 50, b & 1 ? p.city : p.cityD);
          if (st.variant === 2) // lit windows at night
            for (let w = 0; w < 4; w++)
              if (h1(b * 7 + w) > 0.5) R(ctx, bx + b * 78 + 8 + w * 14, 250 - bh + 12, 6, 8, '#e8c83f');
        }
      }
      // lamp posts whipping by (f ~0.35)
      const offL = -((sMid) % 300);
      for (let x = offL - 300; x < 1040; x += 300) {
        R(ctx, x, 120, 5, 180, p.lamp);
        R(ctx, x, 120, 30, 5, p.lamp);
        if (st.variant === 2)
          light(ctx, C, 'lampT', x + 28, 128, 70, [[0, 'rgba(255,220,150,0.4)'], [1, 'rgba(255,220,150,0)']]);
      }
      // green road signs (f ~0.35): "NAPOLI" with arrow
      const offS = -((sMid * 1.6) % 700);
      for (let x = offS - 700; x < 1040; x += 700) {
        R(ctx, x, 96, 6, 120, '#5a6068');
        R(ctx, x - 50, 60, 130, 44, '#0e6e3a');
        R(ctx, x - 50, 60, 130, 44 - 36, '#0a5a30');
        ctx.fillStyle = '#f0f0e8';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('NAPOLI', x - 38, 88);
        R(ctx, x + 52, 78, 20, 5, '#f0f0e8');       // arrow body
        R(ctx, x + 66, 72, 5, 17, '#f0f0e8');       // arrow head (up = straight on)
      }
      // guardrail, fast (f ~1.0 relative to road)
      const offG = -((sNear) % 48);
      R(ctx, -400, 258, 1440, 10, p.rail);
      R(ctx, -400, 256, 1440, 3, '#c8ccd2');
      ctx.fillStyle = p.rail;
      for (let x = offG - 48; x < 1040; x += 48) R(ctx, x, 268, 6, 32);
      // speed streaks on the asphalt strip behind the truck
      R(ctx, -400, 290, 1440, 10, '#22262c');
      for (let i = 0; i < 8; i++) {
        const lx = -400 + ((i * 211 - sNear * 1.4) % 1440 + 1440) % 1440;
        R(ctx, lx, 293, 60, 2, '#3a4048');
      }
      // ---- the truck roof: this is the ground at y=300 -------------------
      const jolt = imp > 0.1 ? Math.sin(t * 40) * imp * 2 : 0; // visual shake only
      R(ctx, -400, 300, 1440, 60, p.roof);
      R(ctx, -400, 300, 1440, 4, '#7a828c');                   // roof edge highlight
      ctx.fillStyle = p.roofD;
      for (let x = -400; x < 1040; x += 16) R(ctx, x, 304, 3, 52); // corrugation
      for (let x = -392; x < 1040; x += 64) R(ctx, x, 306 + jolt, 4, 4, '#8a929c'); // rivets
      // cab wind deflector peeking on the right
      R(ctx, 860, 236 + jolt, 60, 64, '#a5281e');
      R(ctx, 860, 236 + jolt, 60, 8, '#c83a2e');
      // straps flapping at the rear
      for (let i = 0; i < 3; i++) {
        const sx = -320 + i * 26;
        const sw = Math.sin(t * 18 + i * 2) * 8;
        R(ctx, sx, 300 + jolt, 5, 30 + sw * 0.5, '#c8a03f');
      }
      // KO reaction: a dent and scratches where the loser landed
      if (st.ko) {
        ctx.fillStyle = p.roofD;
        ctx.beginPath(); ctx.ellipse(st.koX, 308, 30, 6, 0, 0, 6.3); ctx.fill();
        crack(ctx, st.koX, 306, '#22262c');
      }
      // fake lighting: headlights glare sweeping from below at night,
      // warm sun wash by day
      if (st.variant === 2)
        light(ctx, C, 'head', 320 + Math.sin(t * 0.9) * 200, 380, 300,
              [[0, 'rgba(255,240,200,0.28)'], [1, 'rgba(255,240,200,0)']], 0.8 + imp * 0.2);
      else
        light(ctx, C, 'sunT', 480, 40, 340, [[0, 'rgba(255,230,170,0.25)'], [1, 'rgba(255,230,170,0)']]);
    }
  };
})();

/* ------------------------------------------------------------ 8. orbitale
   "Stazione Orbitale FORNO-1" — boss stage. Window on the Earth, blinking
   consoles, a floating pizza slice in zero-g, warning lights. */
const orbitale = (function () {
  const C = {};
  const PAL = [
    { hull: '#3a4250', hullD: '#2a303c', deck: '#4a5260', deckD: '#363c48',
      earth: '#2e6ec8', land: '#3fa55c', cloud: '#e8f0f4', atm: 'rgba(120,190,255,0.5)',
      warn: '#c83a2e', alert: 0 },                                            // orbita diurna
    { hull: '#2a303c', hullD: '#1e242e', deck: '#343c48', deckD: '#262c36',
      earth: '#1a3a6e', land: '#1e5c2e', cloud: '#8aa4b8', atm: 'rgba(80,140,220,0.4)',
      warn: '#a52e24', alert: 0 },                                            // eclissi
    { hull: '#3c2a2a', hullD: '#2c1e1e', deck: '#483636', deckD: '#362828',
      earth: '#244a7a', land: '#2e6e3a', cloud: '#b8c4cc', atm: 'rgba(255,90,60,0.35)',
      warn: '#ff3a2e', alert: 1 },                                            // ALLARME ROSSO
  ];
  return {
    id: 'orbitale',
    name: 'Stazione Orbitale FORNO-1',
    sub: 'Scontro finale — quota 400 km',
    reset(st) {
      st.stars = [];
      for (let i = 0; i < 110; i++)
        st.stars.push({ x: -400 + h1(i) * 1440, y: -80 + h1(i + 130) * 380, b: 0.3 + h1(i + 260) * 0.7, s: h1(i + 390) > 0.85 ? 2 : 1 });
    },
    draw(ctx, t, st) {
      const p = PAL[st.variant] || PAL[0];
      const imp = st.impact || 0;
      const alert = p.alert || st.ko; // red alert variant, or after the KO
      // space (f 0.02 — nearly fixed)
      R(ctx, -400, -80, 1440, 440, '#04060c');
      const stars = st.stars || [];
      const oS = poff(st, 0.02);
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        ctx.globalAlpha = s.b * (0.5 + 0.5 * Math.sin(t * 2.5 + i));
        R(ctx, s.x + oS, s.y, s.s, s.s, '#e8ecff');
      }
      ctx.globalAlpha = 1;
      // Earth through the window (f 0.05), slowly drifting cloud bands
      const oE = poff(st, 0.05);
      const ex = 320 + oE, ey = 150;
      ctx.fillStyle = p.earth;
      ctx.beginPath(); ctx.arc(ex, ey, 105, 0, 6.3); ctx.fill();
      ctx.fillStyle = p.land; // continents (blocky, drifting very slowly)
      const drift = (t * 2) % 40;
      ctx.beginPath(); ctx.arc(ex - 40 + drift * 0.3, ey - 20, 26, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 30 - drift * 0.2, ey + 30, 20, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(ex + 55, ey - 45, 14, 0, 6.3); ctx.fill();
      ctx.fillStyle = p.cloud;
      for (let i = 0; i < 5; i++) {
        const cx = ex - 90 + ((t * 4 + i * 45) % 180);
        ctx.globalAlpha = 0.7;
        R(ctx, cx, ey - 50 + i * 24, 34, 6);
      }
      ctx.globalAlpha = 1;
      light(ctx, C, 'atm', ex, ey, 150, [[0, 'rgba(0,0,0,0)'], [0.72, p.atm], [1, 'rgba(120,190,255,0)']], 0.9);
      // station hull: window frame, panels, rivets (f 0.15)
      const oH = poff(st, 0.15);
      ctx.fillStyle = p.hull;
      R(ctx, -400 + oH, -80, 1440, 26);                        // top frame
      R(ctx, -400 + oH, 206, 1440, 30);                        // bottom frame
      R(ctx, -400 + oH, -80, 90, 316);                         // left pillar
      R(ctx, 710 + oH, -80, 330, 316);                         // right pillar
      ctx.fillStyle = p.hullD;
      for (let x = -380 + oH; x < 1040; x += 40) { R(ctx, x, -74, 4, 4); R(ctx, x, 214, 4, 4); }
      R(ctx, -400 + oH, 198, 1440, 8);
      // side consoles with blinking LEDs (f 0.3)
      const oC = poff(st, 0.3);
      for (let side = 0; side < 2; side++) {
        const bx = side ? 640 + oC : -120 + oC;
        R(ctx, bx, 200, 90, 100, p.hullD);
        R(ctx, bx + 8, 208, 74, 30, '#0c141c');                // screen
        ctx.fillStyle = alert && Math.sin(t * 10) > 0 ? '#ff5e4e' : '#3ae8c8';
        R(ctx, bx + 14, 214, 40 + Math.sin(t * 3 + side) * 12, 4);
        R(ctx, bx + 14, 224, 26 + Math.cos(t * 2 + side) * 10, 4);
        for (let i = 0; i < 6; i++) {                          // LED row
          const on = Math.sin(t * (4 + i) + side * 3 + i) > 0;
          R(ctx, bx + 12 + i * 12, 248, 6, 6, on ? (i % 3 ? '#3ae86e' : p.warn) : '#222a30');
        }
      }
      // deck (full world coords)
      R(ctx, -400, 300, 1440, 60, p.deck);
      R(ctx, -400, 300, 1440, 5, '#5e6878');
      for (let x = -400; x < 1040; x += 80) R(ctx, x, 320, 40, 3, p.deckD);
      // hazard stripes at deck edges
      for (let i = 0; i < 12; i++) {
        R(ctx, -400 + i * 20, 344, 10, 10, i & 1 ? '#c8a03f' : '#22262c');
        R(ctx, 880 + i * 20, 344, 10, 10, i & 1 ? '#c8a03f' : '#22262c');
      }
      // the floating pizza slice, zero-g (foreground, full world coords)
      const px = 480 + Math.sin(t * 0.7) * 24, py = 130 + Math.cos(t * 0.9) * 14;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.sin(t * 0.5) * 0.6);
      ctx.fillStyle = '#e8c83f';
      ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(-18, -14); ctx.lineTo(18, -14); ctx.closePath(); ctx.fill();
      R(ctx, -20, -20, 40, 8, '#c8843f');                      // crust
      R(ctx, -8, -6, 7, 7, '#c83a2e');                         // pepperoni
      R(ctx, 4, 2, 7, 7, '#c83a2e');
      ctx.restore();
      // KO reaction: the window cracks near the KO point + klaxon flash
      if (st.ko) {
        crack(ctx, st.koX, 150, '#cfe8f4');
        if (Math.sin(t * 12) > 0) {
          ctx.globalAlpha = 0.18;
          R(ctx, -400, -80, 1440, 440, '#ff2e1e');
          ctx.globalAlpha = 1;
        }
      }
      // warning beacons: rotating red glows (alert) or calm blue wash
      if (alert) {
        const ph = Math.sin(t * 6);
        light(ctx, C, 'warnL', 80, 20, 220, [[0, 'rgba(255,60,40,0.5)'], [1, 'rgba(255,60,40,0)']], 0.4 + 0.6 * Math.max(0, ph));
        light(ctx, C, 'warnR', 700, 20, 220, [[0, 'rgba(255,60,40,0.5)'], [1, 'rgba(255,60,40,0)']], 0.4 + 0.6 * Math.max(0, -ph));
      } else {
        light(ctx, C, 'calm', 320, 100, 380, [[0, 'rgba(120,170,255,0.18)'], [1, 'rgba(120,170,255,0)']], 0.8 + imp * 0.2);
      }
    }
  };
})();

/* ---------------------------------------------------------------- exports */
PF.stages = [pizzeria, lungomare, reggia, metro, cratere, mercato, tir, orbitale];
const _byId = {};
for (let i = 0; i < PF.stages.length; i++) _byId[PF.stages[i].id] = PF.stages[i];
PF.stages.byId = function (id) { return _byId[id] || null; };
})();
