/* Headless fight simulation: AI vs AI full match, exercises fighter.js + ai.js. */
global.window = global;
global.localStorage = { getItem: () => null, setItem: () => {} };
const path = require('path').join(__dirname, '..', 'js') + '/';
require(path + 'roster.js');
require(path + 'fighter.js');
require(path + 'ai.js');

const PF = global.PF, F = PF.fightCore;
let fails = 0;
const ok = (c, m) => { if (c) console.log('PASS', m); else { console.error('FAIL', m); fails++; } };

function mkStubFight() {
  return {
    projectiles: [], flames: [], frozen: false, phaseT: 0,
    sfx() {}, shake() {}, burst() {}, floatText() {},
    onHit() {}, onBlock() {}, onParry() {}, onDizzy() {}, onGrab() {}, onSuper() {}, onTaunt() {}
  };
}
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function activeWindow(f) {
  const atk = f.atk; if (!atk) return false;
  const d = atk.d;
  if (f.state === 'attack' || f.state === 'grab') return f.sf >= d.st && f.sf < d.st + d.ac;
  if (f.state === 'special') {
    const arch = f.char.special.arch, st = (f.char.special.params.st) || 10;
    if (arch === 'shockwave') return f.sf >= st && f.sf < st + 6;
    if (arch === 'rush') return f.sf > 5 && f.sf < 26;
    if (arch === 'uppercut') return f.sf >= 5 && f.sf < 20;
    return false;
  }
  if (f.state === 'super') return f.sf >= 20 && f.sf < 50;
  return false;
}
function resolve(f) {
  const [a, b] = f.fighters;
  for (const [att, def] of [[a, b], [b, a]]) {
    if (!activeWindow(att) || def.state === 'ko') continue;
    const box = att.attackBox();
    if (!box || !overlap(box, def.hurtbox())) continue;
    const isMulti = att.state === 'super' || (att.state === 'special' && att.char.special.arch === 'rush');
    if (att.atk.hitDone && !isMulti) continue;
    if (isMulti) {
      const maxHits = att.state === 'super' ? (att.char.super.hits || 5) : (att.char.special.params.hits || 4);
      if (att.atk.hitCount >= maxHits) continue;
      if (att._nextHitT && att.tickN < att._nextHitT) continue;
    }
    let res;
    if (att.state === 'super') res = def.receive({ key: 'super', d: att.atk.d, weight: 2, dmg: Math.round(att.char.super.dmg / att.char.super.hits) }, att, f);
    else if (att.state === 'special') {
      const pr = att.char.special.params, mul = att.atk.ex ? 1.5 : 1;
      res = def.receive({ key: 'special', d: att.atk.d, weight: 2, dmg: Math.round((pr.dmg || 90) * mul) }, att, f);
    } else if (att.state === 'grab') res = def.receive({ key: 'grab', grab: 1, d: att.atk.d, weight: 2, dmg: att.atk.d.dmg }, att, f);
    else res = def.receive({ key: att.atk.key, d: att.atk.d, weight: att.atk.weight, dmg: att.atk.d.dmg }, att, f);
    if (res === 'hit' || res === 'grabbed' || res === 'block') {
      if (isMulti) { att.atk.hitCount = (att.atk.hitCount || 0) + 1; att._nextHitT = att.tickN + 6; }
      else att.atk.hitDone = true;
    }
    if (res === 'parry' && !isMulti) att.atk.hitDone = true;
  }
  for (const pr of f.projectiles) {
    if (pr.dead) continue;
    pr.update(f);
    const target = f.fighters[1 - pr.owner.side];
    if (pr.dead || target.state === 'ko') continue;
    const hb = target.hurtbox();
    if (pr.x + pr.r > hb.x && pr.x - pr.r < hb.x + hb.w && pr.y + pr.r > hb.y && pr.y - pr.r < hb.y + hb.h) {
      target.receive({ key: 'proj', d: { dmg: pr.dmg }, weight: 1, dmg: pr.dmg, slow: pr.slow }, pr.owner, f);
      pr.dead = true;
    }
  }
  f.projectiles = f.projectiles.filter(p => !p.dead);
}

// simulate N matches across every character pairing sample
const roster = PF.roster.CHARS;
let kos = 0, supers = 0, parries = 0, specials = 0, errors = 0, framesTotal = 0;
const pairs = [];
for (let i = 0; i < roster.length; i++) pairs.push([roster[i], roster[(i + 3) % roster.length]]);
for (const [c1, c2] of pairs) {
  const fight = mkStubFight();
  fight.fighters = [new F.Fighter(c1, 0), new F.Fighter(c2, 1)];
  const ais = [new PF.ai.AI(fight.fighters[0], 6, c1.ai), new PF.ai.AI(fight.fighters[1], 6, c2.ai)];
  const origSuper = fight.onSuper; fight.onSuper = f => { supers++; };
  const origParry = fight.onParry; fight.onParry = (d, a) => { parries++; };
  try {
    let frames = 0;
    while (frames < 60 * 240 && fight.fighters.every(fg => fg.hp > 0)) {
      fight.phaseT++;
      fight.fighters.forEach((fg, i) => {
        const inp = fg.state === 'ko' ? PF.ai.mkInp() : ais[i].think(fight.fighters[1 - i], fight);
        fg.update(inp, fight.fighters[1 - i], fight);
        if (fg.state === 'special' && fg.sf === 1) specials++;
      });
      resolve(fight);
      frames++;
    }
    framesTotal += frames;
    if (fight.fighters.some(fg => fg.hp <= 0)) kos++;
    console.log(`  match ${c1.id} vs ${c2.id}: ${frames} frames, hp ${Math.round(fight.fighters[0].hp)}/${Math.round(fight.fighters[1].hp)}`);
  } catch (e) {
    errors++;
    console.error(`  ERROR in ${c1.id} vs ${c2.id}:`, e.stack.split('\n').slice(0, 3).join(' | '));
  }
}
ok(errors === 0, 'no runtime errors across ' + pairs.length + ' AI-vs-AI matches');
ok(kos >= 4, `matches actually end in damage/KO (${kos}/${pairs.length} reached KO before timeout)`);
ok(supers > 0, `supers fired (${supers})`);
ok(specials > 0, `specials fired (${specials})`);
console.log(`parries: ${parries}, total frames: ${framesTotal}`);
console.log(fails === 0 ? 'SIM PASS' : 'SIM FAIL');
process.exit(fails === 0 ? 0 : 1);
