/* Smoke test: data integrity across Pizza Fighter modules (node, no browser). */
global.window = global;
global.localStorage = { getItem: () => null, setItem: () => {}, };
global.document = {
  createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })) }), width: 0, height: 0 }),
  body: { appendChild() {}, classList: { toggle() {} } }
};
global.navigator = { getGamepads: () => [] };
const path = require('path').join(__dirname, '..', 'js') + '/';
require(path + 'roster.js');
require(path + 'storage.js');
require(path + 'musicdata.js');
require(path + 'stages.js');

const PF = global.PF;
let fails = 0;
const ok = (cond, msg) => { if (cond) console.log('PASS', msg); else { console.error('FAIL', msg); fails++; } };

// roster
const chars = PF.roster.CHARS;
ok(chars.length === 7, '7 default characters (6 + boss)');
ok(chars.filter(c => c.boss).length === 1, 'exactly one boss');
ok(PF.roster.selectable().length === 6, '6 selectable');

// frame data validation
chars.forEach(c => {
  const errs = PF.roster.validateChar(c);
  ok(errs.length === 0, `${c.id} passes validation${errs.length ? ': ' + errs.join('; ') : ''}`);
  ok(PF.roster.ARCHETYPES.some(a => a.id === c.special.arch), `${c.id} special archetype '${c.special.arch}' exists`);
});

// sfottò matrix: every char vs every other char
const ids = chars.map(c => c.id);
let missing = [];
for (const a of ids) for (const t of ids) {
  if (a === t) continue;
  const e = PF.roster.getInsult(a, t);
  if (!e || !e.i || !e.ok || !e.n1 || !e.n2) missing.push(a + '->' + t);
}
ok(missing.length === 0, 'sfottò matrix complete (42 pairs)' + (missing.length ? ' missing: ' + missing : ''));

// songs
const needSongs = ['title', 'pizzeria', 'lungomare', 'reggia', 'metro', 'cratere', 'mercato', 'tir', 'orbitale', 'boss', 'victory', 'funeral', 'select', 'sfotto'];
const songs = PF.songs || {};
const missSongs = needSongs.filter(k => !songs[k]);
ok(missSongs.length === 0, 'all songs present' + (missSongs.length ? ' missing: ' + missSongs : ''));

// stages
ok(Array.isArray(PF.stages) && PF.stages.length === 8, '8 stages');
const stageIds = PF.stages.map(s => s.id);
ok(needSongs.slice(1, 9).every(id => stageIds.includes(id)), 'stage ids match song ids');
ok(typeof PF.stages.byId === 'function' && PF.stages.byId('pizzeria'), 'stages.byId works');

// storage round-trip
const imp = PF.storage.importJSON(JSON.stringify({ chars: [] }));
ok(imp && typeof imp.ok === 'boolean', 'importJSON handles empty roster');

console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILURES`);
process.exit(fails === 0 ? 0 : 1);
