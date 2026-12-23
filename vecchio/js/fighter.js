/* Pizza Fighter: Turbo Edition — fighter state machine + projectiles.
   Logic only (no rendering). All timings in frames @60fps, frame data from roster. */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

const GROUND = 300, GRAV = 0.55, JUMP_VY = -10.5;
const WALK = 2.4, DASH_V = 6.5;
const HP_MAX = 1000, METER_MAX = 300; // meter: 3 notches x 100
const PARRY_WINDOW = 6;
const BOUNDS = [-40, 680];

let UID = 1;

/* ---------------------------------------------------------------- projectile */
class Projectile {
  constructor(o) {
    Object.assign(this, {
      x: 0, y: GROUND - 70, vx: 0, vy: 0, grav: 0, dmg: 60, life: 240,
      r: 14, kind: 'proj_fast', owner: null, char: null, spin: 0,
      slow: 0, burn: 0, hits: 1, ex: false, dead: false, hitSet: null
    }, o);
    this.id = UID++;
    if (this.kind === 'planet') { this.r = 20; }
    if (this.kind === 'blob') { this.r = 12; }
    if (this.ex) this.r *= 1.25;
  }
  update(fight) {
    this.vy += this.grav;
    this.x += this.vx; this.y += this.vy;
    this.spin += 0.25;
    if (--this.life <= 0 || this.x < BOUNDS[0] - 120 || this.x > BOUNDS[1] + 120) this.dead = true;
    // arc shots ignite the ground
    if ((this.kind === 'arc') && this.y >= GROUND - 6) {
      this.dead = true;
      fight.flames.push({ x: this.x, life: 150, dps: this.burn || 20, owner: this.owner });
      fight.sfx('sizzle');
    }
    if (this.kind === 'planet' && this.y >= GROUND - 10) {
      this.dead = true;
      fight.burst(this.x, GROUND, 10, '#e8b84a');
      fight.shake(6);
      fight.sfx('hit2');
    }
  }
}

/* ---------------------------------------------------------------- fighter */
class Fighter {
  constructor(char, side) {
    this.char = char;
    this.side = side;                       // 0 = left player, 1 = right player
    this.x = side === 0 ? 180 : 460;
    this.y = GROUND; this.vx = 0; this.vy = 0;
    this.facing = side === 0 ? 1 : -1;
    this.hp = HP_MAX; this.meter = 0; this.guard = 100; this.stun = 0;
    this.state = 'idle'; this.sf = 0;       // state + frames in state
    this.atk = null;                        // active attack {key,d,hitDone}
    this.hitstop = 0; this.flash = 0; this.parryT = 0;
    this.slowT = 0; this.slowPct = 0;
    this.comboOnMe = 0; this.airHits = 0;
    this.towardPressAt = -99; this.tickN = 0;
    this.wasBlocking = false; this.crouching = false;
    this.wins = 0; this.tauntOK = false; this.tauntVuln = false;
    this.koBounced = false;
    this.stats = { dealt: 0, taken: 0, parries: 0, taunts: 0, maxCombo: 0 };
  }

  get grounded() { return this.y >= GROUND - 0.01; }
  get busy() { return ['attack','special','super','grab','grabbed','hitstun','blockstun','knockdown','ko','dizzy','taunt','parry','intro','win'].includes(this.state); }
  get canAct() { return !this.busy; }
  get girth() { return 0.75 + ((this.char.look && this.char.look.build != null ? this.char.look.build : 0.5)) * 0.75; }
  get scale() { return (this.char.look && this.char.look.scale) || 1; }

  hurtbox() {
    const w = 30 * this.girth * this.scale;
    const h = (this.crouching ? 74 : 112) * this.scale;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }
  attackBox() {
    if (!this.atk) return null;
    const d = this.atk.d, w = this.atk.weight;
    if (this.state === 'special') {
      const pr = this.char.special.params || {};
      if (this.char.special.arch === 'shockwave') {
        if (this.sf < (pr.st || 9) || this.sf > (pr.st || 9) + 6) return null;
        const r = (pr.range || 85) * this.scale;
        return { x: this.x - r, y: this.y - 110 * this.scale, w: r * 2, h: 115 * this.scale, shock: 1 };
      }
      if (this.char.special.arch === 'rush') {
        return { x: this.x + (this.facing > 0 ? 0 : -46), y: this.y - 100 * this.scale, w: 46, h: 100 * this.scale };
      }
      if (this.char.special.arch === 'uppercut') {
        return { x: this.x + (this.facing > 0 ? 0 : -44), y: this.y - 150 * this.scale, w: 44, h: 150 * this.scale };
      }
      return null;
    }
    if (this.state === 'super') {
      if (this.sf < 20) return null;
      return { x: this.x + (this.facing > 0 ? 0 : -70), y: this.y - 120 * this.scale, w: 70, h: 120 * this.scale };
    }
    if (this.state === 'grab') return { x: this.x + (this.facing > 0 ? 0 : -42), y: this.y - 100, w: 42, h: 100, grab: 1 };
    const reach = (30 + w * 12) * this.scale;
    const yTop = this.atk.key[0] === 'c' ? this.y - 46 : this.atk.key[0] === 'a' ? this.y - 100 : this.y - 104;
    const height = this.atk.key[0] === 'c' ? 40 : 56;
    return { x: this.x + (this.facing > 0 ? 6 : -6 - reach), y: yTop, w: reach, h: height };
  }

  enter(state) { this.state = state; this.sf = 0; }

  addMeter(v) { this.meter = Math.max(0, Math.min(METER_MAX, this.meter + v)); }

  /* Start a normal attack from frame data. */
  startAttack(key) {
    const d = this.char.fd[key];
    if (!d) return false;
    this.atk = { key, d, weight: key[1] === 'L' ? 0 : key[1] === 'M' ? 1 : 2, hitDone: false, connected: false };
    this.enter('attack');
    return true;
  }

  startSpecial(ex) {
    this.atk = { key: 'special', d: { st: 8, ac: 8, rc: 20, dmg: 80 }, weight: 2, hitDone: false, connected: false, ex: !!ex, hitCount: 0 };
    this.enter('special');
    this._spSpawned = false;
    if (ex) this.addMeter(-100);
  }

  startSuper() {
    this.addMeter(-METER_MAX);
    this.atk = { key: 'super', d: { st: 20, ac: 20, rc: 20, dmg: this.char.super.dmg }, weight: 3, hitDone: false, connected: false, hitCount: 0 };
    this.enter('super');
  }

  /* Main per-frame update. `inp` is the abstract input frame (human or AI). */
  update(inp, opp, fight) {
    this.tickN++;
    this._lastInp = inp;
    if (this.flash > 0) this.flash -= 0.12;
    if (this.parryT > 0) this.parryT--;
    if (this.slowT > 0) this.slowT--;
    if (this.stun > 0 && this.canAct) this.stun = Math.max(0, this.stun - 0.35);
    this.guard = Math.min(100, this.guard + 0.25);
    const spdMul = this.slowT > 0 ? 1 - this.slowPct / 100 : 1;

    if (this.hitstop > 0) { this.hitstop--; return; }

    // face the opponent when free
    if (this.canAct && this.grounded && opp.state !== 'ko') this.facing = opp.x >= this.x ? 1 : -1;

    // track toward-press for parry
    const toward = this.facing > 0 ? inp.held.r : inp.held.l;
    const away = this.facing > 0 ? inp.held.l : inp.held.r;
    if (toward && !this._prevToward) this.towardPressAt = this.tickN;
    this._prevToward = toward;

    // gravity
    if (!this.grounded) {
      const jg = this.state === 'hitstun' ? GRAV * (1 + this.airHits * 0.18) : GRAV;
      this.vy += jg; this.y += this.vy; this.x += this.vx * spdMul;
      if (this.y >= GROUND) {
        this.y = GROUND; this.vy = 0; this.vx = 0; this.airHits = 0;
        if (this.state === 'hitstun') { this.enter('knockdown'); fight.sfx('land'); fight.burst(this.x, GROUND, 5, '#c8b89a'); }
        else if (this.state === 'jump' || this.state === 'attack') { this.enter('idle'); fight.sfx('land'); }
        else if (this.state !== 'knockdown' && this.state !== 'ko') this.enter('idle');
      }
    }

    switch (this.state) {
      case 'idle': case 'walk': case 'crouch': {
        this.crouching = inp.held.d && this.grounded;
        // jump
        if (inp.held.u && this.grounded) {
          this.vy = JUMP_VY; this.vx = inp.dirX * 3.2; this.enter('jump');
          fight.sfx('jump'); break;
        }
        // dash (double-tap forward/backward)
        if (inp.pressed.dashF) { this.enter('dash'); fight.sfx('dash'); break; }
        if (inp.pressed.dashB) { this.enter('backdash'); fight.sfx('dash'); break; }
        // attacks
        if (this.tryAttacks(inp, opp, fight)) break;
        // grab
        if (inp.grab && this.grounded) { this.enter('grab'); this.atk = { key: 'grab', d: this.char.fd.grab, weight: 2, hitDone: false, connected: false }; break; }
        // taunt
        if (inp.pressed.T && this.grounded) { this.enter('taunt'); this.tauntOK = false; this.tauntVuln = true; fight.sfx('taunt'); break; }
        // movement
        if (this.crouching) { this.state = 'crouch'; this.vx = 0; }
        else if (inp.dirX !== 0) {
          this.state = 'walk';
          this._walkSign = inp.dirX;
          this.x += inp.dirX * WALK * spdMul;
        } else this.state = 'idle';
        break;
      }
      case 'dash':
        this.x += this.facing * DASH_V * spdMul;
        if (this.sf > 13) this.enter('idle');
        if (inp.held.u) { this.vy = JUMP_VY; this.vx = this.facing * 4.5; this.enter('jump'); }
        break;
      case 'backdash':
        this.x -= this.facing * DASH_V * 0.85 * spdMul;
        if (this.sf > 13) this.enter('idle');
        break;
      case 'jump':
        if (this.grounded) break;
        this.tryAttacks(inp, opp, fight);
        break;
      case 'attack': {
        const d = this.atk.d, total = d.st + d.ac + d.rc;
        if (this.sf >= total) { this.enter(this.grounded ? 'idle' : 'jump'); this.atk = null; }
        else if (this.atk.connected && this.grounded) this.tryCancel(inp, opp, fight);
        break;
      }
      case 'special': this.updateSpecial(opp, fight); break;
      case 'super':
        if (this.char.super.style === 'rush') this.x += this.facing * 4;
        if (this.sf >= 60) { this.enter('idle'); this.atk = null; }
        break;
      case 'grab':
        if (this.sf >= 28) { this.enter('idle'); this.atk = null; }
        break;
      case 'blockstun':
        if (this.sf >= (this._bs || 10)) this.enter('idle');
        break;
      case 'hitstun':
        if (this.sf >= (this._hs || 14) && this.grounded) this.enter('idle');
        break;
      case 'parry':
        if (this.sf >= 16) this.enter('idle');
        break;
      case 'dizzy':
        if (this.sf >= 110) { this.enter('idle'); this.stun = 0; }
        break;
      case 'knockdown':
        if (this.sf >= 44) this.enter(this.hp <= 0 ? 'ko' : 'idle');
        break;
      case 'grabbed':
        break; // released by opponent logic
      case 'taunt':
        if (this.sf >= 60) {
          this.enter('idle'); this.tauntVuln = false; this.tauntOK = true;
          // steal 5% meter from the opponent if the taunt completes unpunished
          const steal = Math.min(opp.meter, 15);
          opp.addMeter(-steal); this.addMeter(steal + 8);
          this.stats.taunts++;
          fight.onTaunt(this);
        }
        break;
      case 'ko': break;
      case 'win': case 'intro': break;
    }

    // blocking state bookkeeping
    this.wasBlocking = this.grounded && !this.busy && away;
    this.x = Math.max(BOUNDS[0], Math.min(BOUNDS[1], this.x));
    this.sf++;
  }

  tryAttacks(inp, opp, fight) {
    const air = !this.grounded, cr = this.crouching;
    // assist / arcade specials first
    const wantSuperArcade = inp.qcf2 && (inp.pressed.L || inp.pressed.M || inp.pressed.H);
    const wantSuperAssist = inp.assist && inp.pressed.SP && this.meter >= METER_MAX;
    const wantExArcade = inp.qcf && inp.pressed.H && this.meter >= 100;
    const wantExAssist = inp.assist && inp.pressed.SP && inp.held.H && this.meter >= 100;
    const wantSpArcade = inp.qcf && (inp.pressed.L || inp.pressed.M);
    const wantSpAssist = inp.assist && inp.pressed.SP;
    if (this.meter >= METER_MAX && (wantSuperArcade || wantSuperAssist)) { this.startSuper(); fight.onSuper(this); return true; }
    if (wantExArcade || wantExAssist) { this.startSpecial(true); fight.sfx('whoosh3'); return true; }
    if (wantSpArcade || wantSpAssist) { this.startSpecial(false); fight.sfx('whoosh2'); return true; }
    const pick = inp.pressed.H ? 'H' : inp.pressed.M ? 'M' : inp.pressed.L ? 'L' : null;
    if (!pick) return false;
    const key = (air ? 'a' : cr ? 'c' : 's') + pick;
    const ok = this.startAttack(key);
    if (ok) fight.sfx('whoosh' + (this.atk.weight + 1));
    return ok;
  }

  /* Chain cancel: L -> M -> H -> special -> super, only after connecting. */
  tryCancel(inp, opp, fight) {
    const curTier = this.atk.d.cancel || (this.atk.key === 'special' ? 4 : 0);
    if (this.atk.key !== 'special' && this.atk.key !== 'super') {
      if ((inp.qcf2 && (inp.pressed.L || inp.pressed.M || inp.pressed.H)) || (inp.assist && inp.pressed.SP && this.meter >= METER_MAX)) {
        if (this.meter >= METER_MAX) { this.startSuper(); fight.onSuper(this); return; }
      }
      if ((inp.qcf && (inp.pressed.L || inp.pressed.M || inp.pressed.H)) || (inp.assist && inp.pressed.SP)) {
        this.startSpecial(this.meter >= 100 && (inp.pressed.H || inp.held.H)); fight.sfx('whoosh2'); return;
      }
    }
    const pick = inp.pressed.H ? 'H' : inp.pressed.M ? 'M' : inp.pressed.L ? 'L' : null;
    if (!pick) return;
    const key = 's' + pick;
    const nextTier = this.char.fd[key].cancel || 1;
    if (nextTier > curTier) { this.startAttack(key); fight.sfx('whoosh' + (this.atk.weight + 1)); }
  }

  updateSpecial(opp, fight) {
    const sp = this.char.special, pr = sp.params || {}, ex = this.atk.ex;
    const mul = ex ? (this.char.ex.dmgMul || 1.5) : 1;
    if (!this._spSpawned && this.sf >= (pr.st || 10)) {
      this._spSpawned = true;
      const dir = this.facing;
      switch (sp.arch) {
        case 'proj_fast': case 'proj_heavy': {
          const n = ex && sp.arch === 'proj_fast' ? 3 : 1;
          for (let i = 0; i < n; i++)
            fight.projectiles.push(new Projectile({
              kind: sp.arch, x: this.x + dir * 26, y: this.y - 70 - i * 14,
              vx: dir * (pr.speed || 6), dmg: (pr.dmg || 60) * mul / (n > 1 ? 1.6 : 1),
              owner: this, char: this.char, ex
            }));
          fight.sfx('whoosh2');
          break;
        }
        case 'blob':
          fight.projectiles.push(new Projectile({
            kind: 'blob', x: this.x + dir * 26, y: this.y - 60,
            vx: dir * (pr.speed || 3), vy: -2, grav: 0.08,
            dmg: (pr.dmg || 45) * mul, slow: pr.slow || 45, owner: this, char: this.char, ex
          }));
          break;
        case 'arc':
          fight.projectiles.push(new Projectile({
            kind: 'arc', x: this.x + dir * 26, y: this.y - 80,
            vx: dir * (pr.speed || 6), vy: -7, grav: 0.32,
            dmg: (pr.dmg || 80) * mul, burn: (pr.burn || 25) * mul, owner: this, char: this.char, ex
          }));
          break;
        case 'planet': {
          const n = Math.round((pr.count || 5) * (ex ? 1.6 : 1));
          for (let i = 0; i < n; i++)
            fight.projectiles.push(new Projectile({
              kind: 'planet', x: opp.x + (Math.random() * 220 - 110), y: -40 - i * 90 - Math.random() * 60,
              vx: 0, vy: (pr.speed || 5) * 0.6, grav: 0.12,
              dmg: (pr.dmg || 55) * mul, owner: this, char: this.char, ex
            }));
          fight.sfx('super');
          break;
        }
        case 'shockwave':
          fight.shake(8); fight.sfx('hit3');
          fight.burst(this.x + dir * 30, this.y - 60, 16, '#ffd76a');
          break;
        case 'rush': case 'uppercut': break; // handled by hitbox
      }
    }
    if (sp.arch === 'rush' && this.sf > 4 && this.sf < 4 + 20) this.x += this.facing * (pr.speed || 7) * (this.slowT > 0 ? 0.6 : 1);
    if (sp.arch === 'uppercut' && this.sf === 6) { this.vy = -8; this.y -= 2; }
    const total = sp.arch === 'rush' ? 40 : sp.arch === 'uppercut' ? 40 : (pr.st || 10) + 24;
    if (this.sf >= total && this.grounded) { this.enter('idle'); this.atk = null; }
  }

  /* Apply an incoming hit. Returns 'parry'|'block'|'hit'|'grabbed'. */
  receive(attack, attacker, fight) {
    const d = attack.d;
    // parry: pressed toward within the window, not in blockstun/hitstun
    const parried = (this.tickN - this.towardPressAt) <= PARRY_WINDOW && this.canAct && this.grounded && !this.wasBlocking;
    if (parried && this.state !== 'parry') {
      this.enter('parry'); this.parryT = 14; this.addMeter(18);
      this.stats.parries++;
      fight.onParry(this, attacker);
      return 'parry';
    }
    const li = this._lastInp || { held: {} };
    const awayHeld = this.facing > 0 ? li.held.l : li.held.r;
    const blocking = (this.wasBlocking || (this.grounded && !this.busy && awayHeld)) && !attack.unblockable;
    const blockLow = blocking && !!li.held.d;
    const blockedCorrectly = blocking && !(d.low && !blockLow) && !(d.ovh && blockLow);
    let dmg = attack.dmg != null ? attack.dmg : d.dmg;
    // punished while taunting: double damage
    if (this.state === 'taunt') { dmg *= 2; this.tauntVuln = false; }
    // counter hit
    const counter = this.state === 'attack' && this.atk && this.sf < this.atk.d.st;
    if (counter) dmg = Math.round(dmg * 1.25);

    if (attack.grab || (d && this.state !== 'hitstun' && attack.key === 'grab')) {
      if (blocking || !this.grounded || this.state === 'parry') { /* whiff */ }
      else {
        this.hp -= dmg; this.stats.taken += dmg; attacker.stats.dealt += dmg;
        this.enter('knockdown'); this.vy = -6; this.vx = attacker.facing * 4;
        this.y = Math.min(this.y, GROUND); this.flash = 1;
        fight.onGrab(attacker, this, dmg);
        return 'grabbed';
      }
    }

    if (blockedCorrectly) {
      const chip = Math.max(1, Math.round(dmg * 0.1));
      this.hp -= chip; this.stats.taken += chip;
      this.guard -= dmg * 0.35;
      this._bs = 8 + (attack.weight || 1) * 3 + (d.adv < -6 ? 2 : 0);
      this.enter('blockstun');
      this.x += attacker.facing * 2;
      attacker.atk && (attacker.atk.connected = true);
      this.addMeter(4); attacker.addMeter(6);
      fight.onBlock(this, attacker, chip);
      if (this.guard <= 0) { // guard crush
        this.guard = 40; this.enter('dizzy');
        fight.onDizzy(this);
      }
      return 'block';
    }
    // clean hit
    this.hp -= dmg; this.stats.taken += dmg; attacker.stats.dealt += dmg;
    this.flash = 1;
    this.stun += dmg * 0.28 + (attack.weight || 1) * 4;
    this.addMeter(8); attacker.addMeter(12);
    if (attacker.atk) attacker.atk.connected = true;
    const w = attack.weight || 1;
    if (this.stun >= 100 && this.hp > 0) { this.enter('dizzy'); this.stun = 0; fight.onDizzy(this); }
    else if (!this.grounded || d.kd || d.sweep || w >= 3 || attack.forceKd) {
      this.enter('hitstun'); this._hs = 30;
      this.vy = Math.min(this.vy, -5 - w); this.vx = attacker.facing * (2 + w);
      this.y -= 1; this.airHits++;
    } else {
      this.enter('hitstun');
      this._hs = w === 0 ? 11 : w === 1 ? 15 : 22;
      this.x += attacker.facing * (2 + w * 1.5);
    }
    if (attack.slow) { this.slowT = 200; this.slowPct = attack.slow; }
    fight.onHit(attacker, this, dmg, { counter, weight: w });
    return 'hit';
  }

  /* Sprite animation for the current state. */
  anim() {
    switch (this.state) {
      case 'idle': return 'idle';
      case 'walk': return (this.facing > 0 ? this.vxSign() >= 0 : this.vxSign() <= 0) ? 'walkF' : 'walkB';
      case 'crouch': return 'crouch';
      case 'dash': return 'dash';
      case 'backdash': return 'backdash';
      case 'jump': return this.vy < 0 ? 'jump' : 'fall';
      case 'attack': return 'atk' + this.atk.key.toUpperCase();
      case 'special': return 'special';
      case 'super': return 'super';
      case 'grab': return 'grab';
      case 'grabbed': return 'hitH';
      case 'blockstun': return this.crouching ? 'blockC' : 'block';
      case 'hitstun': return this.airHits > 0 || !this.grounded ? 'hitH' : (this._hs > 15 ? 'hitH' : 'hitL');
      case 'parry': return 'parry';
      case 'dizzy': return 'dizzy';
      case 'knockdown': return 'knockdown';
      case 'ko': return 'ko';
      case 'win': return 'win';
      case 'taunt': return 'taunt';
      case 'intro': return 'intro';
      default: return 'idle';
    }
  }
  vxSign() { return this._walkSign || 1; }
}

PF.fightCore = { Fighter, Projectile, GROUND, HP_MAX, METER_MAX, PARRY_WINDOW, BOUNDS };
})();
