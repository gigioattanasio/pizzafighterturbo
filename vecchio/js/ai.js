/* Pizza Fighter: Turbo Edition — CPU opponent.
   8 difficulty levels with per-character personalities; no input reading below level 7. */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

function mkInp() {
  return {
    held: { l: 0, r: 0, u: 0, d: 0, L: 0, M: 0, H: 0, SP: 0, T: 0 },
    pressed: {}, grab: false, dirX: 0, dirY: 0,
    qcf: false, qcf2: false, dd: false, assist: true
  };
}

class AI {
  constructor(fighter, level, personality) {
    this.f = fighter;
    this.level = Math.max(1, Math.min(9, level | 0));
    this.pers = personality || { aggro: 0.5, spam: 0.3, defense: 0.5, taunt: 0.3 };
    this.plan = null; this.planT = 0;
    this.reaction = Math.max(4, 26 - this.level * 2.6); // frames to react
    this.reactT = 0;
    this.inp = mkInp();
    this.pressQueue = [];
    this.dashMemory = 0;
  }

  /* Called every frame; returns an input frame for the fighter. */
  think(opp, fight) {
    const f = this.f, inp = mkInp();
    const dist = Math.abs(opp.x - f.x);
    const dir = opp.x > f.x ? 1 : -1;
    const toward = dir > 0 ? 'r' : 'l', away = dir > 0 ? 'l' : 'r';
    const lvl = this.level;
    const readsInputs = lvl >= 7 || f.char.boss; // high levels / boss read inputs
    // finalize: derive dirX/dirY from held directions before returning
    const fin = o => { o.dirX = (o.held.r ? 1 : 0) - (o.held.l ? 1 : 0); o.dirY = (o.held.d ? 1 : 0) - (o.held.u ? 1 : 0); this.inp = o; return o; };

    // flush one-shot presses queued earlier
    for (const k of ['L', 'M', 'H', 'SP', 'T']) {
      if (this.pressQueue[0] === k) { inp.pressed[k] = 1; this.pressQueue.shift(); }
    }

    if (!f.canAct || f.state === 'taunt' || fight.frozen) return fin(inp);

    // --- defensive reactions ---
    const oppAttacking = opp.state === 'attack' || opp.state === 'special' || opp.state === 'super';
    const threatClose = dist < 110;
    if (oppAttacking && threatClose && this.reactT <= 0) {
      const roll = Math.random();
      const defSkill = this.pers.defense * (0.4 + lvl * 0.075);
      if (roll < defSkill * 0.35 && lvl >= 3) {
        inp.held[toward] = 1; // parry attempt (tap toward)
      } else if (roll < defSkill) {
        inp.held[away] = 1;   // block
        const od = opp.atk && opp.atk.d;
        if ((od && od.low) || (!readsInputs && Math.random() < 0.3)) inp.held.d = 1;
        this.reactT = this.reaction; return fin(inp);
      }
      this.reactT = this.reaction;
    }
    if (this.reactT > 0) this.reactT--;

    // incoming projectiles: block or jump at higher levels
    let projThreat = null;
    for (const pr of fight.projectiles)
      if (pr.owner !== f && !pr.dead && Math.abs(pr.x - f.x) < 150 && Math.sign(pr.vx || (opp.x - f.x)) === -dir) projThreat = pr;
    if (projThreat && lvl >= 2 && Math.random() < 0.3 + lvl * 0.07) {
      if (lvl >= 6 && Math.random() < 0.4) { inp.held.u = 1; inp.held[toward] = 1; }
      else inp.held[away] = 1;
      return fin(inp);
    }

    // --- planning ---
    this.planT--;
    if (this.planT <= 0 || !this.plan) {
      this.plan = this.choosePlan(dist, opp, fight);
      this.planT = 14 + Math.random() * (30 - lvl * 2);
    }

    switch (this.plan) {
      case 'approach':
        inp.held[toward] = 1;
        if (dist < 60) this.plan = 'attack';
        break;
      case 'retreat':
        inp.held[away] = 1;
        break;
      case 'attack': {
        if (dist > 52) { inp.held[toward] = 1; break; }
        const w = Math.random();
        const key = lvl >= 5 && w < 0.25 ? 'H' : w < 0.55 ? 'M' : 'L';
        inp.pressed[key] = 1;
        // crouching mixups at mid levels
        if (lvl >= 4 && Math.random() < 0.35) inp.held.d = 1;
        // chain cancel into special
        if (lvl >= 5 && f.atk && f.atk.connected && Math.random() < 0.5) {
          inp.qcf = true; inp.pressed.M = 1;
        }
        this.plan = Math.random() < this.pers.aggro ? 'attack' : 'retreat';
        this.planT = 8 + Math.random() * 10;
        break;
      }
      case 'special': {
        const wantsSuper = f.meter >= 300 && Math.random() < 0.7;
        const wantsEx = f.meter >= 100 && Math.random() < 0.4;
        inp.assist = true; inp.pressed.SP = 1;
        if (wantsEx && !wantsSuper) inp.held.H = 1;
        this.plan = 'approach'; this.planT = 20;
        break;
      }
      case 'jumpin':
        inp.held.u = 1; inp.held[toward] = 1;
        if (!f.grounded) { inp.pressed[Math.random() < 0.5 ? 'M' : 'H'] = 1; this.plan = 'attack'; this.planT = 12; }
        break;
      case 'grab':
        if (dist < 55) { inp.grab = true; this.plan = 'retreat'; this.planT = 16; }
        else inp.held[toward] = 1;
        break;
      case 'taunt':
        if (dist > 220 && Math.random() < this.pers.taunt) { inp.pressed.T = 1; }
        this.plan = 'approach'; this.planT = 25;
        break;
    }

    // boss extra cruelty: punish recovery, anti-air on jump
    if (f.char.boss) {
      if (opp.state === 'attack' && opp.atk && opp.sf > opp.atk.d.st + opp.atk.d.ac && dist < 90) {
        inp.pressed.H = 1; inp.held[away] = 0; inp.held[toward] = 1;
      }
      if (!opp.grounded && dist < 130 && Math.random() < 0.4) {
        inp.assist = true; inp.pressed.SP = 1; // planet rain as anti-air
      }
    }

    return fin(inp);
  }

  choosePlan(dist, opp, fight) {
    const lvl = this.level, p = this.pers;
    const r = Math.random();
    // taunt when far and feeling it
    if (dist > 260 && r < p.taunt * 0.4 && lvl >= 3) return 'taunt';
    // spam specials for projectile-happy personalities
    const arch = this.f.char.special && this.f.char.special.arch;
    const isZoner = ['proj_fast', 'proj_heavy', 'blob', 'arc', 'planet'].includes(arch);
    if (isZoner && dist > 160 && r < p.spam * (0.3 + lvl * 0.08)) return 'special';
    if (this.f.meter >= 300 && dist < 200 && r < 0.25 + lvl * 0.05) return 'special'; // fires super via assist
    // grab mix
    if (dist < 70 && r > 0.85 && lvl >= 4) return 'grab';
    // jump-ins
    if (dist > 90 && dist < 220 && r < p.aggro * 0.25 && lvl >= 2) return 'jumpin';
    // walk in or hang back
    if (r < p.aggro * (0.5 + lvl * 0.06)) return dist > 70 ? 'approach' : 'attack';
    return Math.random() < 0.5 ? 'retreat' : 'approach';
  }

  /* Sfottò duel: does the CPU pick the right comeback? */
  answersSfotto() {
    return Math.random() < 0.25 + this.level * 0.075;
  }
}

PF.ai = { AI, mkInp };
})();
