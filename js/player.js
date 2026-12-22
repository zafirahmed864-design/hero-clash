/* =========================================================================
   HERO CLASH — js/player.js
   Articulated Fighter class (physics, combat, combos, specials, custom
   superhero stats) and tactical AI opponent controller.
   ========================================================================= */
"use strict";

/* =========================================================================
   8. FIGHTER CLASS (Physics, Combat State Machine, Hitboxes, Boss Phase)
   ========================================================================= */
class Fighter {
  constructor(slot, heroId, skinId, startX, facing, isBoss = false, customProfile = null) {
    this.slot = slot; // 'p1' | 'p2'
    this.isBoss = isBoss;
    this.scale = isBoss ? 1.13 : 1.0;

    if (customProfile && customProfile.kind === 'custom') {
      this.heroId = 'custom';
      this.profile = customProfile;
      const styleCfg = CUSTOM_STYLES[customProfile.style] || CUSTOM_STYLES.striker;
      const powCfg = CUSTOM_POWERS[customProfile.power] || CUSTOM_POWERS.plasma;
      this.powerId = powCfg.id;
      this.cfg = {
        id: customProfile.id || 'custom',
        name: (customProfile.name || 'HERO').slice(0, 16).toUpperCase(),
        specialName: powCfg.specialName,
        portraitKey: 'voltPortrait',
        maxHp: styleCfg.maxHp,
        moveSpeed: styleCfg.moveSpeed,
        jumpVel: styleCfg.jumpVel,
        punchDmg: Math.round(10 * styleCfg.dmgMult),
        kickDmg: Math.round(15 * styleCfg.dmgMult),
        specialDmg: Math.round(27 * styleCfg.dmgMult),
        critChance: styleCfg.critChance,
        energyGain: styleCfg.energyGain,
        stats: styleCfg.stats
      };
      this.skin = {
        id: 'custom',
        name: 'Custom',
        armor: customProfile.colors.armor,
        armorDark: customProfile.colors.armorDark,
        trim: customProfile.colors.trim,
        accent: customProfile.colors.accent,
        glow: customProfile.colors.glow,
        skinTone: customProfile.colors.skin || '#d8a47f',
        cape: customProfile.colors.cape || '#1e293b'
      };
    } else {
      this.heroId = (customProfile && (customProfile.kind === 'shade' || customProfile.kind === 'volt')) ? customProfile.kind : heroId;
      this.cfg = Object.assign({ energyGain: 1.0 }, CHARACTERS[this.heroId] || CHARACTERS.volt);
      const baseSkin = (CHARACTERS[this.heroId] || CHARACTERS.volt).skins.find((s) => s.id === skinId) || (CHARACTERS[this.heroId] || CHARACTERS.volt).skins[0];
      this.skin = customProfile && customProfile.colors
        ? Object.assign({}, baseSkin, customProfile.colors, { skinTone: customProfile.colors.skin || '#e0b695' })
        : Object.assign({}, baseSkin, { skinTone: '#e0b695' });
      this.powerId = this.heroId === 'shade' ? 'shadow' : 'lightning';
      this.profile = {
        kind: this.heroId,
        id: this.heroId,
        name: this.cfg.name,
        style: this.heroId === 'shade' ? 'brawler' : 'striker',
        power: this.powerId,
        hair: this.heroId === 'volt' ? 'fin' : 'none',
        face: 'visor',
        mask: this.heroId === 'volt' ? 'helm' : 'cowl',
        costume: this.heroId === 'shade' ? 'regal' : 'tactical',
        colors: {
          armor: this.skin.armor, armorDark: this.skin.armorDark, trim: this.skin.trim,
          accent: this.skin.accent, glow: this.skin.glow, skin: this.skin.skinTone, cape: this.skin.cape
        }
      };
    }

    this.x = startX;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 right, -1 left
    this.onGround = true;

    this.maxHp = this.cfg.maxHp;
    this.hp = this.maxHp;
    this.displayHp = this.maxHp;
    this.energy = 0; // 0..100

    this.state = 'idle'; // idle | walk | jump | block | punch1 | punch2 | kick | special | hit | knockdown | victory
    this.stateTime = 0;
    this.attackHit = false;
    this.comboStep = 0;
    this.comboWindow = 0;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.hitFlash = 0;
    this.invulnTimer = 0;
    this.bossPhase2 = false;
    this.bossBoltCooldown = 4.2;
    this.specialSpawned = false;
    this.walkCycle = 0;
    this.capeWave = Math.random() * 6;
  }

  resetForRound(startX, facing, keepEnergy = 0) {
    this.x = startX;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.onGround = true;
    this.hp = this.maxHp;
    this.displayHp = this.maxHp;
    this.energy = keepEnergy;
    this.state = 'idle';
    this.stateTime = 0;
    this.attackHit = false;
    this.comboStep = 0;
    this.comboWindow = 0;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.hitFlash = 0;
    this.invulnTimer = 0;
    this.bossPhase2 = false;
    this.specialSpawned = false;
  }

  isBusy() {
    return ['punch1', 'punch2', 'kick', 'special', 'hit', 'knockdown', 'victory'].includes(this.state);
  }

  canAct() {
    return ['idle', 'walk', 'jump', 'block'].includes(this.state);
  }

  setState(next) {
    if (this.state === next) return;
    this.state = next;
    this.stateTime = 0;
    this.attackHit = false;
    this.specialSpawned = false;
  }

  startJump() {
    if (!this.onGround || this.isBusy()) return false;
    this.vy = -this.cfg.jumpVel;
    this.onGround = false;
    this.setState('jump');
    Effects.spawnDust(this.x, GROUND_Y, 0, 5);
    Sound.jump();
    return true;
  }

  startPunch() {
    if (this.state === 'punch1' && this.stateTime > 0.12 && this.comboWindow > 0) {
      this.setState('punch2');
      this.comboStep = 2;
      this.comboWindow = 0.34;
      this.vx = this.facing * 185;
      return true;
    }
    if (!this.canAct()) return false;
    this.setState('punch1');
    this.comboStep = 1;
    this.comboWindow = 0.36;
    this.vx = this.facing * 115;
    return true;
  }

  startKick() {
    if (this.state === 'punch2' && this.stateTime > 0.14 && this.comboWindow > 0) {
      this.setState('kick');
      this.comboStep = 3;
      this.comboWindow = 0;
      this.vx = this.facing * 240;
      return true;
    }
    if (!this.canAct() && !(this.state === 'punch1' && this.stateTime > 0.14)) return false;
    this.setState('kick');
    this.comboStep = this.onGround ? 1 : 2;
    this.comboWindow = 0;
    this.vx = this.facing * (this.onGround ? 165 : 195);
    return true;
  }

  startSpecial() {
    if (this.energy < 100 || !this.canAct()) return false;
    this.energy = 0;
    this.setState('special');
    this.vx = 0;
    this.invulnTimer = 0.28;
    Sound.special(this.heroId);
    Effects.flash(this.skin.accent, 0.26);
    Effects.shake(7, 0.22);
    Effects.spawnSparks(this.x, this.y - 80 * this.scale, this.skin.glow, 18, 360);
    if (this.heroId === 'volt') {
      Effects.triggerSkyBolt(this.x, this.skin.glow);
      Effects.spawnText(this.x, this.y - 165 * this.scale, 'THUNDER SURGE', '#7dd3fc', 22, 0.85);
    } else {
      Effects.spawnText(this.x, this.y - 165 * this.scale, 'SHADOW RIFT', '#fca5a5', 22, 0.85);
    }
    return true;
  }

  getHurtbox() {
    const w = 66 * this.scale;
    const h = 148 * this.scale;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  getActiveHitbox() {
    if (this.attackHit) return null;
    if (this.state === 'punch1' && this.stateTime >= 0.08 && this.stateTime <= 0.19) {
      return {
        x: this.facing === 1 ? this.x + 12 : this.x - 108 * this.scale,
        y: this.y - 122 * this.scale,
        w: 96 * this.scale,
        h: 42 * this.scale,
        dmg: this.cfg.punchDmg,
        kbX: 195, kbY: -40, type: 'punch', hitstop: 0.042
      };
    }
    if (this.state === 'punch2' && this.stateTime >= 0.09 && this.stateTime <= 0.21) {
      return {
        x: this.facing === 1 ? this.x + 14 : this.x - 118 * this.scale,
        y: this.y - 126 * this.scale,
        w: 104 * this.scale,
        h: 46 * this.scale,
        dmg: this.cfg.punchDmg + 4,
        kbX: 255, kbY: -120, type: 'punch', hitstop: 0.052
      };
    }
    if (this.state === 'kick' && this.stateTime >= 0.11 && this.stateTime <= 0.27) {
      const finisher = this.comboStep >= 3;
      return {
        x: this.facing === 1 ? this.x + 10 : this.x - 134 * this.scale,
        y: this.y - 110 * this.scale,
        w: 124 * this.scale,
        h: 56 * this.scale,
        dmg: this.cfg.kickDmg + (finisher ? 5 : 0),
        kbX: finisher ? 420 : 320, kbY: finisher ? -270 : -150,
        type: 'kick', hitstop: finisher ? 0.075 : 0.058,
        bonusCrit: !this.onGround || finisher ? 0.25 : 0
      };
    }
    return null;
  }

  spawnSpecialAttack(opponent) {
    const pow = this.powerId || (this.heroId === 'shade' ? 'shadow' : 'lightning');
    const pCfg = CUSTOM_POWERS[pow] || CUSTOM_POWERS.lightning;
    if (pow === 'shadow' && opponent) {
      const blinkTarget = opponent.x - this.facing * 125;
      this.x = Math.max(STAGE_LEFT + 32, Math.min(STAGE_RIGHT - 32,
        Math.abs(blinkTarget - this.x) < 380 ? blinkTarget : this.x + this.facing * 240));
      Effects.spawnAfterimage(this);
    }
    Effects.projectiles.push({
      owner: this.slot,
      power: pow,
      heroId: pow === 'shadow' ? 'shade' : 'volt',
      x: this.x + this.facing * 48 * this.scale,
      y: this.y - 88 * this.scale,
      vx: this.facing * pCfg.speed,
      w: pow === 'shadow' ? 132 : 118,
      h: pow === 'shadow' ? 112 : 62,
      dmg: this.cfg.specialDmg * (this.isBoss ? 1.15 : 1.0),
      kbX: 520,
      kbY: -320,
      color: this.skin.accent,
      glow: this.skin.glow,
      life: 1.4,
      hit: false
    });
    Effects.spawnSparks(this.x + this.facing * 28, this.y - 84, this.skin.glow, 18, 420);
  }

  takeHit(rawDmg, kbX, kbY, fromFacing, attacker, isSpecial = false, bonusCrit = 0) {
    if (this.invulnTimer > 0 || this.state === 'knockdown') return { landed: false };

    const blocking = this.state === 'block' && this.onGround && !isSpecial;
    const critRoll = Math.random() < (attacker.cfg.critChance + bonusCrit);
    let dmg = rawDmg * (this.slot === 'p1' ? Game.getEnemyDmgMult() : 1.0);
    let isCrit = false;

    if (blocking) {
      dmg = Math.max(1, Math.round(dmg * 0.22));
      this.hp = Math.max(0, this.hp - dmg);
      this.vx = fromFacing * (kbX * 0.34);
      this.energy = Math.min(100, this.energy + 9);
      attacker.energy = Math.min(100, attacker.energy + 6);
      Sound.block();
      Effects.spawnSparks(this.x - fromFacing * 28, this.y - 98 * this.scale, '#e2e8f0', 9, 260);
      Effects.spawnText(this.x, this.y - 150 * this.scale, 'BLOCKED', '#cbd5e1', 19, 0.58);
      return { landed: true, blocked: true, dmg, isCrit: false };
    }

    if (critRoll && !isSpecial) {
      dmg *= 1.6;
      isCrit = true;
    } else if (isSpecial) {
      isCrit = true;
    }

    dmg = Math.max(1, Math.round(dmg));
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 0.14;
    this.energy = Math.min(100, this.energy + 10);
    attacker.energy = Math.min(100, attacker.energy + (isSpecial ? 0 : 14));

    attacker.comboCount++;
    attacker.comboResetTimer = 1.6;

    // Apply knockback & state
    this.vx = fromFacing * kbX;
    if (this.hp <= 0) {
      this.vy = -420;
      this.onGround = false;
      this.setState('knockdown');
      this.invulnTimer = 2.0;
    } else if (isSpecial || kbY <= -240) {
      this.vy = kbY;
      this.onGround = false;
      this.setState('hit');
    } else {
      this.setState('hit');
    }

    // Boss Phase 2 enrage below 50% HP
    if (this.isBoss && !this.bossPhase2 && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.bossPhase2 = true;
      this.energy = Math.min(100, this.energy + 55);
      Effects.triggerSkyBolt(this.x, '#f87171');
      Effects.shake(11, 0.35);
      Effects.flash('#dc2626', 0.35);
      Effects.spawnText(this.x, this.y - 190 * this.scale, 'OVERLORD RAGE!', '#fca5a5', 28, 1.3);
    }

    // Audio & VFX
    if (isCrit) {
      Sound.crit();
      Effects.shake(isSpecial ? 12 : 8.5, 0.22);
      Effects.flash(isSpecial ? attacker.skin.glow : '#fde047', 0.18);
      Effects.spawnSparks(this.x, this.y - 96 * this.scale, attacker.skin.glow, 20, 480);
      Effects.spawnText(this.x, this.y - 165 * this.scale, `-${dmg} CRIT!`, '#fde047', 30, 0.85);
    } else {
      if (kbX > 280) Sound.kick(); else Sound.punch();
      Effects.shake(kbX > 280 ? 5.5 : 3.5, 0.12);
      Effects.spawnSparks(this.x, this.y - 96 * this.scale, attacker.skin.accent, 11, 320);
      Effects.spawnText(this.x, this.y - 148 * this.scale, `-${dmg}`, '#f8fafc', 22, 0.65);
    }

    if (attacker.comboCount >= 2) {
      Effects.spawnText(attacker.x, attacker.y - 188 * attacker.scale, `${attacker.comboCount} HIT COMBO`, '#38bdf8', 22, 0.9);
    }

    return { landed: true, blocked: false, dmg, isCrit };
  }

  update(dt, opponent) {
    this.stateTime += dt;
    this.capeWave += dt * (this.state === 'walk' || !this.onGround ? 12 : 5.5);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboWindow > 0) this.comboWindow = Math.max(0, this.comboWindow - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboCount = 0;
    }

    // Smooth delayed white damage trail
    if (this.displayHp > this.hp) {
      this.displayHp = Math.max(this.hp, this.displayHp - dt * 56);
    } else {
      this.displayHp = this.hp;
    }

    // Auto face opponent when able
    if (this.canAct() && opponent && Math.abs(opponent.x - this.x) > 12) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    // Special projectile spawn frame
    if (this.state === 'special' && !this.specialSpawned && this.stateTime >= 0.22) {
      this.specialSpawned = true;
      this.spawnSpecialAttack(opponent);
    }

    // Trail afterimages during special or rapid knockback
    if ((this.state === 'special' || Math.abs(this.vx) > 460) && Math.floor(this.stateTime * 28) % 2 === 0) {
      Effects.spawnAfterimage(this);
    }

    // Boss Phase 2 ambient sky lightning strike
    if (this.isBoss && this.bossPhase2 && Game.roundState === 'fighting') {
      this.bossBoltCooldown -= dt;
      if (this.bossBoltCooldown <= 0) {
        this.bossBoltCooldown = 4.6;
        const strikeX = opponent.x;
        Effects.triggerSkyBolt(strikeX, '#f87171');
        Effects.spawnText(strikeX, 240, 'STORM BOLT', '#fca5a5', 18, 0.7);
        if (Math.abs(opponent.x - strikeX) < 70 && opponent.onGround && opponent.state !== 'block') {
          opponent.takeHit(9, 140, -180, opponent.x >= this.x ? 1 : -1, this, false, 0);
        }
      }
    }

    // State duration endings
    if (this.state === 'punch1' && this.stateTime >= 0.26) this.setState(this.onGround ? 'idle' : 'jump');
    else if (this.state === 'punch2' && this.stateTime >= 0.30) this.setState(this.onGround ? 'idle' : 'jump');
    else if (this.state === 'kick' && this.stateTime >= 0.38) this.setState(this.onGround ? 'idle' : 'jump');
    else if (this.state === 'special' && this.stateTime >= 0.56) this.setState(this.onGround ? 'idle' : 'jump');
    else if (this.state === 'hit' && this.stateTime >= 0.30 && this.onGround) this.setState('idle');

    // Physics integration
    if (!this.onGround) {
      this.vy += GRAVITY * dt;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Horizontal friction
    if (this.state !== 'walk') {
      const drag = this.onGround ? 12 : 2.2;
      this.vx *= Math.max(0, 1 - drag * dt);
    }

    // Ground landing
    if (this.y >= GROUND_Y) {
      const wasAir = !this.onGround;
      this.y = GROUND_Y;
      this.vy = 0;
      this.onGround = true;
      if (wasAir) {
        Effects.spawnDust(this.x, GROUND_Y, 0, 5);
        if (this.state === 'jump') this.setState('idle');
      }
    }

    // Stage boundaries
    if (this.x < STAGE_LEFT) { this.x = STAGE_LEFT; if (this.vx < 0) this.vx = 0; }
    if (this.x > STAGE_RIGHT) { this.x = STAGE_RIGHT; if (this.vx > 0) this.vx = 0; }

    if (this.state === 'walk') {
      this.walkCycle += dt * 11;
    } else {
      this.walkCycle += dt * 2;
    }
  }
}

/* =========================================================================
   9. INTELLIGENT TACTICAL AI CONTROLLER
   ========================================================================= */
const AI = {
  thinkTimer: 0,
  intent: 'approach',
  blockHold: 0,
  retreatHold: 0,

  reset() {
    this.thinkTimer = 0.2;
    this.intent = 'approach';
    this.blockHold = 0;
    this.retreatHold = 0;
  },

  update(dt, ai, player, diffCfg, levelCfg) {
    if (!ai.canAct()) return;

    const blockChance = Math.min(0.84, diffCfg.blockChance + levelCfg.aiBoost * 0.35);
    const aggro = Math.min(0.95, diffCfg.aggro + levelCfg.aiBoost * 0.25);
    const reaction = Math.max(0.08, diffCfg.reaction - levelCfg.aiBoost * 0.08);
    const comboChance = Math.min(0.9, diffCfg.comboChance + levelCfg.aiBoost * 0.25);
    const specialChance = Math.min(0.95, diffCfg.specialChance + levelCfg.aiBoost * 0.25);

    const dist = Math.abs(player.x - ai.x);
    const incomingProj = Effects.projectiles.find((p) => p.owner === 'p1' && !p.hit && Math.abs(p.x - ai.x) < 280 && Math.sign(p.vx) === Math.sign(ai.x - p.x));

    // React to incoming projectile by jumping over it
    if (incomingProj && ai.onGround && Math.random() < blockChance + 0.15) {
      ai.startJump();
      ai.vx = ai.facing * ai.cfg.moveSpeed * 0.55;
      return;
    }

    // Reactive block when player swings close
    const playerSwinging = ['punch1', 'punch2', 'kick', 'special'].includes(player.state);
    if (this.blockHold > 0) {
      this.blockHold -= dt;
      ai.setState('block');
      ai.vx = 0;
      return;
    }
    if (playerSwinging && dist < 165 && ai.onGround && Math.random() < blockChance * 0.45) {
      this.blockHold = 0.28 + Math.random() * 0.18;
      ai.setState('block');
      ai.vx = 0;
      return;
    }

    // Chain combo continuation
    if (ai.state === 'punch1' && ai.comboWindow > 0 && dist < 130 && Math.random() < comboChance) {
      ai.startPunch();
      return;
    }
    if (ai.state === 'punch2' && ai.comboWindow > 0 && dist < 140 && Math.random() < comboChance) {
      ai.startKick();
      return;
    }

    // Retreat timer
    if (this.retreatHold > 0) {
      this.retreatHold -= dt;
      ai.vx = -ai.facing * ai.cfg.moveSpeed * 0.8;
      ai.setState('walk');
      return;
    }

    this.thinkTimer -= dt;
    if (this.thinkTimer <= 0) {
      this.thinkTimer = reaction + Math.random() * 0.16;

      if (ai.energy >= 100 && dist > 110 && dist < 560 && Math.random() < specialChance) {
        ai.startSpecial();
        return;
      }

      if (dist > 145) {
        const roll = Math.random();
        if (roll < 0.14 && ai.onGround) {
          ai.startJump();
          ai.vx = ai.facing * ai.cfg.moveSpeed * 0.92;
          return;
        }
        this.intent = 'approach';
      } else {
        // In fighting range
        if (Math.random() < aggro) {
          if (player.state === 'hit' || Math.random() < 0.58) {
            ai.startPunch();
          } else {
            ai.startKick();
          }
          return;
        } else if (ai.hp < ai.maxHp * 0.35 && Math.random() < 0.45) {
          this.retreatHold = 0.45;
          return;
        } else {
          this.intent = 'space';
        }
      }
    }

    // Execute movement intent
    if (this.intent === 'approach' && dist > 112) {
      ai.vx = ai.facing * ai.cfg.moveSpeed * (0.86 + levelCfg.aiBoost * 0.18);
      if (ai.onGround) ai.setState('walk');
    } else if (this.intent === 'space' && dist < 110) {
      ai.vx = -ai.facing * ai.cfg.moveSpeed * 0.65;
      if (ai.onGround) ai.setState('walk');
    } else {
      ai.vx = 0;
      if (ai.onGround && ai.state !== 'idle') ai.setState('idle');
    }
  }
};
