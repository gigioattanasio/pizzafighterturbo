/* Pizza Fighter: Turbo Edition — input: keyboard, gamepad, touch pad.
   8-frame input buffer + arcade motion detection (qcf, double-qcf, dd). */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

const BUFFER = 8;          // frames an attack press stays valid
const MOTION_WINDOW = 26;  // frames of direction history scanned for motions

const KEYMAP = [
  { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS', L: 'KeyJ', M: 'KeyK', H: 'KeyL', SP: 'KeyU', T: 'KeyI' },
  { l: 'ArrowLeft', r: 'ArrowRight', u: 'ArrowUp', d: 'ArrowDown', L: 'Comma', M: 'Period', H: 'Slash', SP: 'KeyM', T: 'KeyN' }
];
const START_KEYS = ['Enter'];

const keys = {};
const players = [mkState(), mkState()];
const facing = [1, -1];
let touchUI = null;

function mkState() {
  return {
    held: { l: 0, r: 0, u: 0, d: 0, L: 0, M: 0, H: 0, SP: 0, T: 0 },
    pressed: {}, pressedAt: {},
    hist: [], // recent directions (numpad notation, facing-relative)
    padHeld: {}
  };
}

function init() {
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    keys[e.code] = 1;
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Slash','Comma','Period'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = 0; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  buildTouchUI();
}

/* ------------------------------------------------------------- touch pad */
function buildTouchUI() {
  if (!('ontouchstart' in window)) return;
  const wrap = document.createElement('div');
  wrap.id = 'touchpad';
  wrap.innerHTML =
    '<div class="tp-cluster tp-left">' +
    '<button data-k="u" class="tp-btn tp-up">▲</button>' +
    '<button data-k="l" class="tp-btn">◀</button>' +
    '<button data-k="d" class="tp-btn tp-down">▼</button>' +
    '<button data-k="r" class="tp-btn">▶</button>' +
    '</div>' +
    '<div class="tp-cluster tp-right">' +
    '<button data-k="L" class="tp-btn">L</button>' +
    '<button data-k="M" class="tp-btn">M</button>' +
    '<button data-k="H" class="tp-btn">H</button>' +
    '<button data-k="SP" class="tp-btn tp-sp">SP</button>' +
    '<button data-k="T" class="tp-btn">T</button>' +
    '</div>';
  document.body.appendChild(wrap);
  touchUI = { held: {} };
  wrap.querySelectorAll('.tp-btn').forEach(btn => {
    const k = btn.dataset.k;
    const on = e => { e.preventDefault(); touchUI.held[k] = 1; btn.classList.add('on'); };
    const off = e => { e.preventDefault(); touchUI.held[k] = 0; btn.classList.remove('on'); };
    btn.addEventListener('touchstart', on, { passive: false });
    btn.addEventListener('touchend', off, { passive: false });
    btn.addEventListener('touchcancel', off, { passive: false });
  });
}

/* ------------------------------------------------------------- gamepad */
function padState(idx) {
  const out = {};
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[idx];
    if (!gp) return out;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const b = i => gp.buttons[i] && gp.buttons[i].pressed;
    out.l = b(14) || ax < -0.4; out.r = b(15) || ax > 0.4;
    out.u = b(12) || ay < -0.5; out.d = b(13) || ay > 0.4;
    out.L = b(2); out.M = b(3); out.H = b(5) || b(1);
    out.SP = b(0); out.T = b(7) || b(6); out.start = b(9);
  } catch (e) {}
  return out;
}

/* ------------------------------------------------------------- frame poll */
let startPressedFlag = false, prevStart = false;

function poll() {
  for (let p = 0; p < 2; p++) {
    const st = players[p], map = KEYMAP[p], pad = padState(p);
    const src = {};
    for (const k of ['l', 'r', 'u', 'd', 'L', 'M', 'H', 'SP', 'T']) {
      let v = keys[map[k]] || (pad[k] ? 1 : 0) || 0;
      if (p === 0 && touchUI && touchUI.held[k]) v = 1;
      src[k] = v ? 1 : 0;
    }
    for (const k in src) {
      if (src[k] && !st.held[k]) { st.pressed[k] = 1; st.pressedAt[k] = 0; }
      st.held[k] = src[k];
    }
    // direction history (facing-relative numpad notation)
    const f = facing[p];
    const x = (st.held.r ? 1 : 0) - (st.held.l ? 1 : 0);
    const y = (st.held.d ? 1 : 0) - (st.held.u ? 1 : 0);
    let dir = 5;
    const fx = x * f;
    if (y > 0) dir = fx > 0 ? 3 : fx < 0 ? 1 : 2;
    else if (y < 0) dir = fx > 0 ? 9 : fx < 0 ? 7 : 8;
    else dir = fx > 0 ? 6 : fx < 0 ? 4 : 5;
    if (st.hist[st.hist.length - 1] !== dir) {
      st.hist.push(dir);
      if (st.hist.length > MOTION_WINDOW) st.hist.shift();
    }
  }
  // start is edge-triggered so holding it can't skip multiple screens
  const cur = START_KEYS.some(k => keys[k]) || !!padState(0).start || !!padState(1).start;
  if (cur && !prevStart) startPressedFlag = true;
  prevStart = cur;
}

/* Advance buffer ages once per game tick (call after all reads). */
function tick() {
  for (const st of players) {
    for (const k in st.pressedAt) {
      st.pressedAt[k]++;
      if (st.pressedAt[k] > BUFFER) { delete st.pressed[k]; delete st.pressedAt[k]; }
    }
  }
  startPressedFlag = false;
}

function get(p) {
  const st = players[p];
  return {
    held: st.held,
    pressed: st.pressed,
    grab: !!(st.pressed.L && st.held.M) || !!(st.pressed.M && st.held.L),
    dirX: (st.held.r ? 1 : 0) - (st.held.l ? 1 : 0),
    dirY: (st.held.d ? 1 : 0) - (st.held.u ? 1 : 0)
  };
}

function startPressed() {
  for (const p of players) if (p.pressed.start) return true;
  return startPressedFlag;
}

function setFacing(p, f) { facing[p] = f >= 0 ? 1 : -1; }

/* Motion detection over direction history: 'qcf' (236), 'qcb' (214), 'dd' (22), 'qcf2' (236 236). */
function motion(p, name) {
  const h = players[p].hist;
  function hasSeq(seq) {
    let i = 0;
    for (let n = h.length - 1; n >= 0 && i < seq.length; n--) if (h[n] === seq[i]) i++;
    return i === seq.length;
  }
  switch (name) {
    case 'qcf': return hasSeq([6, 2]) && h.indexOf(3) !== -1 || hasSeq([6, 3, 2].reverse());
    case 'qcf2': {
      const joined = h.join(',');
      return (joined.match(/2/g) || []).length >= 2 && hasSeq([6, 2]) && h.filter(d => d === 6).length >= 2;
    }
    case 'dd': return hasSeq([2, 2]);
    case 'qcb': return hasSeq([4, 2]);
    default: return false;
  }
}

/* Consume buffered presses so one press = one action. */
function consume(p, k) { delete players[p].pressed[k]; delete players[p].pressedAt[k]; }
function clearMotion(p) { players[p].hist.length = 0; }

/* Drop all buffered presses (used on scene changes so held keys don't leak through). */
function flush() {
  for (const st of players) { st.pressed = {}; st.pressedAt = {}; st.hist.length = 0; }
  startPressedFlag = false;
}

PF.input = { init, poll, tick, get, startPressed, setFacing, motion, consume, clearMotion, flush, BUFFER };
})();
