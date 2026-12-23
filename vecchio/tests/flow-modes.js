/* Headless test: versus, training, survival mode flows. */
const handlers = { keydown: [], keyup: [] };
function mkCtx() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      return typeof t[k] !== 'undefined' ? t[k] : () => {};
    },
    set(t, k, v) { t[k] = v; return true; }
  });
}
function mkCanvas() { return { width: 640, height: 360, getContext: mkCtx, style: {} }; }
const store = {};
global.window = global;
global.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
global.document = {
  createElement: tag => tag === 'canvas' ? mkCanvas() : { style: {}, dataset: {}, classList: { add() {}, remove() {} }, addEventListener() {}, appendChild() {}, click() {}, querySelectorAll: () => [] },
  getElementById: () => mkCanvas(), body: { appendChild() {}, classList: { toggle() {} } },
  readyState: 'complete', addEventListener() {}
};
global.navigator = { getGamepads: () => [] };
global.location = { search: '' };
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = () => {};
global.addEventListener = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
global.Image = function () { return { set src(v) { this.onload && this.onload(); } }; };
global.Blob = function () {};
global.URL = { createObjectURL: () => '', revokeObjectURL() {} };

const path = require('path').join(__dirname, '..', 'js') + '/';
for (const f of ['roster', 'storage', 'sprites', 'musicdata', 'audio', 'stages', 'input', 'fighter', 'ai', 'game'])
  require(path + f + '.js');
const PF = global.PF;
PF.input.init(); PF.game.init();
const ctx = mkCtx();
const G = PF.game.G;
let fails = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { console.error('FAIL', m); fails++; } };
function run(n) { for (let i = 0; i < n; i++) { PF.game.update(); PF.game.draw(ctx); } }
function key(code) {
  handlers.keydown.forEach(h => h({ code, repeat: false, preventDefault() {} }));
  run(2);
  handlers.keyup.forEach(h => h({ code, preventDefault() {} }));
  run(1);
}

try {
  run(40); key('Enter'); run(5); // title->menu

  // ---- VERSUS (menu idx 1) ----
  key('KeyS'); key('Enter'); run(5);
  ok(G.scene === 'select' && G.sel.mode === 'versus', 'versus select');
  key('KeyJ'); run(3); key('Comma'); run(3); // P1 + P2 confirm
  ok(G.scene === 'sfotto', 'versus -> sfottò');
  run(200); key('Comma'); run(200); key('Enter'); run(60); // P2 answers + advance
  ok(G.scene === 'vs' || G.scene === 'fight', 'versus sfottò -> fight (scene=' + G.scene + ')');
  run(200);
  let guard = 0;
  while (G.scene === 'fight' && guard < 400) {
    guard++; run(30);
    const f = G.fight;
    if (f.phase === 'fight' && f.phaseT > 130) f.fighters[1].hp = -1;
    if (f.phase === 'matchEnd') key('Enter');
  }
  ok(G.scene === 'select', 'versus match end -> back to select (scene=' + G.scene + ')');

  // ---- back to menu via title: jump straight ----
  PF.game.setScene("menu"); G.menuIdx = 0; run(5);

  // ---- ALLENAMENTO (menu idx 2) ----
  key('KeyS'); key('KeyS'); key('Enter'); run(5);
  ok(G.scene === 'select' && G.sel.mode === 'allenamento', 'training select');
  key('KeyJ'); run(5);
  ok(G.scene === 'vs' || G.scene === 'fight', 'training starts directly (scene=' + G.scene + ')');
  run(300);
  ok(G.scene === 'fight' && G.fight.mode === 'allenamento', 'training fight running');
  key('Digit2'); run(5); // toggle hitboxes
  key('Digit1'); run(5); // cycle dummy
  key('KeyI'); run(10); // exit
  ok(G.scene === 'menu', 'training exit -> menu (scene=' + G.scene + ')');

  // ---- SOPRAVVIVENZA (menu idx 3) ----
  G.menuIdx = 0; key("KeyS"); key("KeyS"); key("KeyS"); key("Enter"); run(5);
  ok(G.scene === 'select' && G.sel.mode === 'sopravvivenza', 'survival select');
  key('KeyJ'); run(5);
  ok(G.scene === 'sfotto', 'survival first sfottò');
  run(400); key('Enter'); run(100);
  guard = 0;
  let fights = 0, lastScore = -1;
  while (G.scene !== 'ending' && guard < 800) {
    guard++; run(30);
    const f = G.fight;
    if (G.scene === 'fight' && f) {
      if (G.survival.score !== lastScore) { lastScore = G.survival.score; fights++; }
      if (f.phase === 'fight' && f.phaseT > 130) {
        if (G.survival.score < 2) f.fighters[1].hp = -1; // win two
        else f.fighters[0].hp = -1;                      // then lose
      }
      if (f.phase === 'matchEnd') key('Enter');
    }
  }
  ok(G.scene === 'ending' && G.endInfo.kind === 'survival', 'survival ends with score screen');
  ok(G.endInfo.score === 2, 'survival score counts wins (score=' + G.endInfo.score + ')');
} catch (e) {
  fails++;
  console.error('EXCEPTION:', e.stack.split('\n').slice(0, 6).join('\n'));
}
console.log(fails === 0 ? 'MODES PASS' : 'MODES FAIL');
process.exit(fails === 0 ? 0 : 1);
