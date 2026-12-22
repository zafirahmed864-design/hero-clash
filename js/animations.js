/* =========================================================================
   HERO CLASH — js/animations.js
   Particles, arena weather, lighting, screen shake, floating damage text,
   and articulated 2D superhero Canvas Renderer.
   ========================================================================= */
"use strict";

/* =========================================================================
   7. PARTICLE, PROJECTILE & FLOATING TEXT POOL
   ========================================================================= */
const Effects = {
  particles: [],
  texts: [],
  projectiles: [],
  afterimages: [],
  rain: [],
  shakeTime: 0,
  shakePower: 0,
  flashAlpha: 0,
  flashColor: '#ffffff',
  lightningBolt: null,
  bannerText: '',
  bannerSub: '',
  bannerTimer: 0,
  bannerColor: '#ffffff',

  initRain() {
    this.rain = [];
    for (let i = 0; i < 85; i++) {
      this.rain.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        len: 14 + Math.random() * 18,
        speed: 780 + Math.random() * 340,
        alpha: 0.14 + Math.random() * 0.22
      });
    }
  },

  reset() {
    this.particles.length = 0;
    this.texts.length = 0;
    this.projectiles.length = 0;
    this.afterimages.length = 0;
    this.shakeTime = 0;
    this.shakePower = 0;
    this.flashAlpha = 0;
    this.lightningBolt = null;
  },

  shake(power, dur = 0.18) {
    if (power > this.shakePower || this.shakeTime <= 0) {
      this.shakePower = power;
      this.shakeTime = dur;
    }
  },

  flash(color, alpha = 0.32) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  },

  showBanner(text, sub = '', color = '#f8fafc', dur = 1.25) {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerColor = color;
    this.bannerTimer = dur;
  },

  spawnText(x, y, text, color = '#ffffff', size = 24, life = 0.85) {
    this.texts.push({ x, y, text, color, size, life, maxLife: life, vy: -72 });
  },

  spawnSparks(x, y, color, count = 12, speed = 420) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 2.5 + Math.random() * 4,
        color,
        life: 0.22 + Math.random() * 0.28,
        maxLife: 0.5,
        type: 'spark',
        gravity: 780
      });
    }
  },

  spawnDust(x, y, dir = 0, count = 6) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      this.particles.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - 4,
        vx: dir * (60 + Math.random() * 140) + (Math.random() - 0.5) * 80,
        vy: -25 - Math.random() * 65,
        size: 6 + Math.random() * 10,
        color: 'rgba(203, 213, 225, 0.55)',
        life: 0.28 + Math.random() * 0.22,
        maxLife: 0.5,
        type: 'dust',
        gravity: -20
      });
    }
  },

  spawnAfterimage(fighter) {
    if (this.afterimages.length > 18) this.afterimages.shift();
    this.afterimages.push({
      x: fighter.x,
      y: fighter.y,
      facing: fighter.facing,
      state: fighter.state,
      stateTime: fighter.stateTime,
      color: fighter.skin.accent,
      scale: fighter.scale,
      life: 0.22,
      maxLife: 0.22
    });
  },

  triggerSkyBolt(targetX, color = '#7dd3fc') {
    const pts = [];
    let cx = targetX + (Math.random() - 0.5) * 90;
    pts.push({ x: cx, y: 0 });
    const segs = 10;
    for (let i = 1; i < segs; i++) {
      cx += (Math.random() - 0.5) * 62;
      pts.push({ x: cx, y: (GROUND_Y / segs) * i });
    }
    pts.push({ x: targetX, y: GROUND_Y });
    this.lightningBolt = { pts, color, life: 0.24, maxLife: 0.24 };
  },

  update(dt, arena) {
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) this.shakePower = 0;
    }
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.9);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.lightningBolt) {
      this.lightningBolt.life -= dt;
      if (this.lightningBolt.life <= 0) this.lightningBolt = null;
    } else if (arena && arena.lightning && Math.random() < dt * 0.28) {
      this.triggerSkyBolt(160 + Math.random() * (WORLD_W - 320), '#fca5a5');
    }

    // Arena Weather & Atmosphere (rain, snow, embers, sparks, fireflies, stars)
    const weather = arena ? arena.weather : 'rain';
    for (let i = 0; i < this.rain.length; i++) {
      const r = this.rain[i];
      if (weather === 'rain') {
        r.x -= r.speed * 0.14 * dt;
        r.y += r.speed * dt;
        if (r.y > GROUND_Y + 40) { r.y = -30 - Math.random() * 80; r.x = Math.random() * (WORLD_W + 180); }
      } else if (weather === 'snow') {
        r.x += Math.sin(r.y * 0.02 + i) * 38 * dt - 42 * dt;
        r.y += (85 + (i % 5) * 18) * dt;
        if (r.y > GROUND_Y + 20) { r.y = -18; r.x = Math.random() * WORLD_W; }
      } else if (weather === 'embers' || weather === 'sparks') {
        r.x += Math.sin(r.y * 0.03 + i) * 52 * dt;
        r.y -= (weather === 'embers' ? 120 : 165) * (0.6 + (i % 4) * 0.2) * dt;
        if (r.y < -20) { r.y = GROUND_Y + Math.random() * 30; r.x = Math.random() * WORLD_W; }
      } else if (weather === 'firefly' || weather === 'stars' || weather === 'cyber') {
        r.x += Math.sin(Date.now() * 0.001 + i) * (weather === 'stars' ? 10 : 26) * dt;
        r.y += Math.cos(Date.now() * 0.0013 + i * 1.4) * (weather === 'stars' ? 6 : 20) * dt;
        if (r.x < 0) r.x = WORLD_W;
        if (r.x > WORLD_W) r.x = 0;
      }
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'spark' && p.y > GROUND_Y) {
        p.y = GROUND_Y;
        p.vy *= -0.4;
        p.vx *= 0.65;
      }
    }

    // Afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    // Floating combat text
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const tx = this.texts[i];
      tx.life -= dt;
      if (tx.life <= 0) { this.texts.splice(i, 1); continue; }
      tx.y += tx.vy * dt;
      tx.vy *= 0.92;
    }
  }
};

/* =========================================================================
   10. HIGH-CRAFT CANVAS RENDERER (Arenas, Articulated Superheroes, VFX)
   ========================================================================= */
const Renderer = {
  canvas: null,
  ctx: null,
  dpr: 1,
  viewW: 1280,
  viewH: 720,
  scaleX: 1,
  offsetX: 0,
  offsetY: 0,

  init() {
    this.viewW = WORLD_W;
    this.viewH = WORLD_H;
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.resize();
    window.addEventListener('resize', () => this.resize());
  },

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.max(1, Math.floor(w * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(h * this.dpr));
    this.viewW = w;
    this.viewH = h;
    // Cover-like fit preserving full 1280x720 fighting floor vertically
    const fitScale = Math.min(w / WORLD_W, h / WORLD_H);
    const coverScale = Math.max(w / WORLD_W, h / WORLD_H);
    // Blend slightly so widescreen & mobile both see complete arena nicely
    this.scale = fitScale + (coverScale - fitScale) * 0.15;
    if (w / h > 1.8) this.scale = h / WORLD_H;
    this.offsetX = (w - WORLD_W * this.scale) * 0.5;
    this.offsetY = (h - WORLD_H * this.scale) * 0.5;
  },

  drawBackground(ctx, arena, time, camShiftX) {
    const img = Assets.images[arena.assetKey];
    if (img) {
      // Slight overscan cover with parallax from fighter midpoint
      const iw = img.naturalWidth || 16;
      const ih = img.naturalHeight || 9;
      const targetW = WORLD_W + 120;
      const targetH = WORLD_H;
      const ratio = Math.max(targetW / iw, targetH / ih);
      const dw = iw * ratio;
      const dh = ih * ratio;
      ctx.drawImage(img, (WORLD_W - dw) * 0.5 - camShiftX * 0.4, WORLD_H - dh, dw, dh);
    } else {
      // Procedural Neon City fallback (ensures gorgeous look even standalone offline)
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#070b18');
      sky.addColorStop(0.6, arena.id === 'citadel' ? '#240f1a' : '#101d38');
      sky.addColorStop(1, '#091224');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Glowing skyline towers
      for (let i = 0; i < 18; i++) {
        const bx = i * 82 - 20 - camShiftX * 0.2;
        const bh = 160 + ((i * 73) % 240);
        const bw = 62 + ((i * 29) % 28);
        ctx.fillStyle = i % 2 === 0 ? '#0c1428' : '#111c36';
        ctx.fillRect(bx, GROUND_Y - bh, bw, bh);
        ctx.fillStyle = arena.tint;
        ctx.globalAlpha = 0.22;
        for (let wy = GROUND_Y - bh + 18; wy < GROUND_Y - 30; wy += 24) {
          for (let wx = bx + 10; wx < bx + bw - 14; wx += 16) {
            if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 7, 10);
          }
        }
        ctx.globalAlpha = 1;
      }

      // Combat floor deck
      const floor = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H);
      floor.addColorStop(0, '#1e293b');
      floor.addColorStop(1, '#090d16');
      ctx.fillStyle = floor;
      ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(WORLD_W, GROUND_Y);
      ctx.stroke();
    }

    // Arena-specific dynamic lighting & atmosphere
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (arena.weather === 'club') {
      const colors = ['rgba(232,121,249,0.22)', 'rgba(56,189,248,0.22)', 'rgba(251,191,36,0.18)'];
      for (let i = 0; i < 3; i++) {
        const bx = 240 + i * 400;
        const sway = Math.sin(time * (1.2 + i * 0.4) + i * 1.9) * 260;
        const grad = ctx.createLinearGradient(bx, 0, bx + sway, GROUND_Y);
        grad.addColorStop(0, colors[i]);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx - 16, 0); ctx.lineTo(bx + 16, 0);
        ctx.lineTo(bx + sway + 110, GROUND_Y); ctx.lineTo(bx + sway - 110, GROUND_Y);
        ctx.closePath(); ctx.fill();
      }
    } else if (arena.weather === 'cyber') {
      // Animated perspective holographic grid floor
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.36)';
      ctx.lineWidth = 1.6;
      for (let gx = -6; gx <= 6; gx++) {
        ctx.beginPath();
        ctx.moveTo(WORLD_W * 0.5 + gx * 80, GROUND_Y - 4);
        ctx.lineTo(WORLD_W * 0.5 + gx * 190, WORLD_H);
        ctx.stroke();
      }
      const shift = (time * 38) % 28;
      for (let gy = GROUND_Y + shift; gy < WORLD_H; gy += 28) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(WORLD_W, gy); ctx.stroke();
      }
    } else if (arena.weather === 'embers') {
      const lavaGlow = ctx.createLinearGradient(0, GROUND_Y - 120, 0, WORLD_H);
      lavaGlow.addColorStop(0, 'rgba(234,88,12,0)');
      lavaGlow.addColorStop(1, `rgba(251,146,60,${0.18 + Math.sin(time * 2.5) * 0.05})`);
      ctx.fillStyle = lavaGlow;
      ctx.fillRect(0, GROUND_Y - 120, WORLD_W, WORLD_H - GROUND_Y + 120);
    } else if (arena.weather === 'snow') {
      const aurora = ctx.createLinearGradient(0, 0, WORLD_W, 240);
      aurora.addColorStop(0, 'rgba(45,212,191,0)');
      aurora.addColorStop(0.5, `rgba(103,232,249,${0.12 + Math.sin(time * 0.9) * 0.04})`);
      aurora.addColorStop(1, 'rgba(167,139,250,0)');
      ctx.fillStyle = aurora;
      ctx.fillRect(0, 0, WORLD_W, 260);
    } else {
      for (let i = 0; i < 2; i++) {
        const baseX = i === 0 ? 220 : WORLD_W - 220;
        const sway = Math.sin(time * (0.45 + i * 0.15) + i * 2.1) * 240;
        const grad = ctx.createLinearGradient(baseX, GROUND_Y - 20, baseX + sway, 0);
        grad.addColorStop(0, arena.id === 'citadel' ? 'rgba(248,113,113,0.16)' : (arena.tint + '2b'));
        grad.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX - 18, GROUND_Y - 10);
        ctx.lineTo(baseX + 18, GROUND_Y - 10);
        ctx.lineTo(baseX + sway + 95, 0);
        ctx.lineTo(baseX + sway - 95, 0);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    // Darken combat floor slightly so fighters always pop with high contrast
    const floorShade = ctx.createLinearGradient(0, GROUND_Y - 60, 0, WORLD_H);
    floorShade.addColorStop(0, 'rgba(5,9,18,0)');
    floorShade.addColorStop(0.55, 'rgba(5,9,18,0.38)');
    floorShade.addColorStop(1, 'rgba(5,9,18,0.72)');
    ctx.fillStyle = floorShade;
    ctx.fillRect(0, GROUND_Y - 60, WORLD_W, WORLD_H - GROUND_Y + 60);

    // Ambient sky bolt flash
    if (Effects.lightningBolt) {
      const b = Effects.lightningBolt;
      const a = b.life / b.maxLife;
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 5;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  },

  drawArmSegment(ctx, x1, y1, x2, y2, thickness, color, darkColor, trimColor, hasFist = false, glow = null) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    ctx.save();
    ctx.translate(x1, y1);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-thickness * 0.35, -thickness * 0.5, len + thickness * 0.45, thickness, thickness * 0.45);
    ctx.fill();
    ctx.stroke();

    // Cel-shading highlight strip
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(2, -thickness * 0.38, len * 0.78, thickness * 0.22);

    // Gauntlet trim band
    ctx.fillStyle = trimColor;
    ctx.fillRect(len * 0.62, -thickness * 0.48, thickness * 0.32, thickness * 0.96);

    if (hasFist) {
      if (glow) {
        ctx.shadowColor = glow;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = darkColor;
      ctx.beginPath();
      ctx.roundRect(len - 4, -thickness * 0.58, thickness * 1.05, thickness * 1.16, 6);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  },

  drawFighter(ctx, f, alpha = 1, tintColor = null) {
    const s = f.scale;
    const t = f.stateTime;
    const breath = Math.sin(f.walkCycle * 1.6) * 3;
    const swing = Math.sin(f.walkCycle);

    // Ground contact shadow
    if (alpha === 1 && !tintColor) {
      const heightFrac = Math.max(0.35, 1 - (GROUND_Y - f.y) / 340);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath();
      ctx.ellipse(f.x, GROUND_Y + 4, 48 * s * heightFrac, 11 * s * heightFrac, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pose angles & offsets per state
    let torsoLean = 0.08;
    let hipDrop = 0;
    let lLegAngle = 0.16, lKnee = 0.20;
    let rLegAngle = -0.22, rKnee = 0.18;
    let bArmA = -0.35, bElbow = -1.1;
    let fArmA = 0.42, fElbow = -1.15;
    let punchGlow = null;
    let kickArc = false;
    let punchArc = false;

    if (f.state === 'walk') {
      torsoLean = 0.18;
      hipDrop = Math.abs(swing) * 5;
      lLegAngle = swing * 0.55;
      lKnee = Math.max(0.1, -swing * 0.45);
      rLegAngle = -swing * 0.55;
      rKnee = Math.max(0.1, swing * 0.45);
      bArmA = -swing * 0.55;
      fArmA = swing * 0.55 + 0.25;
    } else if (f.state === 'jump') {
      torsoLean = 0.16;
      lLegAngle = -0.45; lKnee = 0.85;
      rLegAngle = 0.35; rKnee = 0.55;
      bArmA = -0.9; fArmA = -0.4;
    } else if (f.state === 'block') {
      torsoLean = -0.06;
      hipDrop = 8;
      lLegAngle = 0.28; rLegAngle = -0.32;
      bArmA = -0.78; bElbow = -1.45;
      fArmA = -0.62; fElbow = -1.55;
    } else if (f.state === 'punch1') {
      const p = Math.min(1, t / 0.12);
      torsoLean = 0.28 * p;
      fArmA = -0.15 + 0.1 * p;
      fElbow = -1.1 * (1 - p);
      bArmA = -0.7; bElbow = -1.2;
      punchGlow = f.skin.glow;
      punchArc = t >= 0.06 && t <= 0.19;
    } else if (f.state === 'punch2') {
      const p = Math.min(1, t / 0.12);
      torsoLean = 0.36 * p;
      hipDrop = 6;
      bArmA = -0.12;
      bElbow = -1.0 * (1 - p);
      fArmA = 0.9; fElbow = -1.1;
      punchGlow = f.skin.glow;
      punchArc = t >= 0.07 && t <= 0.22;
    } else if (f.state === 'kick') {
      const p = Math.min(1, t / 0.14);
      torsoLean = -0.28 * p;
      hipDrop = 4;
      rLegAngle = -1.62 * p;
      rKnee = 0.12;
      lLegAngle = 0.18;
      bArmA = -0.8; fArmA = 0.8;
      kickArc = t >= 0.1 && t <= 0.28;
    } else if (f.state === 'special') {
      const charge = t < 0.22;
      torsoLean = charge ? -0.18 : 0.32;
      hipDrop = charge ? 12 : 4;
      fArmA = charge ? -1.4 : -0.05;
      fElbow = charge ? -0.8 : -0.05;
      bArmA = charge ? -1.2 : 0.12;
      bElbow = charge ? -0.6 : -0.12;
      punchGlow = f.skin.glow;
    } else if (f.state === 'hit') {
      torsoLean = -0.42;
      hipDrop = 10;
      bArmA = -0.9; fArmA = -0.4;
    } else if (f.state === 'knockdown') {
      torsoLean = -1.42;
      hipDrop = 46;
      lLegAngle = -0.4; rLegAngle = 0.2;
      bArmA = -1.8; fArmA = -1.2;
    } else if (f.state === 'victory') {
      torsoLean = -0.06;
      fArmA = -1.55; fElbow = -0.12;
      bArmA = 0.4; bElbow = -0.9;
      punchGlow = f.skin.glow;
    }

    const armor = tintColor || (f.hitFlash > 0 ? '#ffffff' : f.skin.armor);
    const dark = tintColor || (f.hitFlash > 0 ? '#f1f5f9' : f.skin.armorDark);
    const trim = tintColor || (f.hitFlash > 0 ? '#ffffff' : f.skin.trim);
    const accent = tintColor || f.skin.accent;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing * s, s);

    // Boss aura glow behind figure
    if (f.isBoss && !tintColor) {
      ctx.save();
      const auraR = f.bossPhase2 ? 115 : 88;
      const aura = ctx.createRadialGradient(0, -82, 16, 0, -82, auraR);
      aura.addColorStop(0, f.bossPhase2 ? 'rgba(248,113,113,0.45)' : 'rgba(245,158,11,0.32)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -82, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dynamic flowing cape (Shade, Boss, Regal costume, or Long cape-accent heroes)
    const prof = f.profile || {};
    const showCape = f.heroId === 'shade' || f.isBoss || prof.costume === 'regal';
    if (showCape) {
      ctx.save();
      ctx.fillStyle = tintColor || f.skin.cape;
      ctx.strokeStyle = '#070a10';
      ctx.lineWidth = 2.5;
      const w1 = Math.sin(f.capeWave) * 14;
      const w2 = Math.cos(f.capeWave * 0.9) * 18;
      ctx.beginPath();
      ctx.moveTo(-14, -122 + hipDrop + breath);
      ctx.quadraticCurveTo(-56 + w1, -88 + hipDrop, -88 + w2, -26 + hipDrop * 0.3);
      ctx.lineTo(-56 + w1 * 0.5, -18 + hipDrop * 0.3);
      ctx.lineTo(-42 + w2 * 0.6, -34 + hipDrop * 0.4);
      ctx.lineTo(-18, -32 + hipDrop * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = trim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -120 + hipDrop + breath);
      ctx.quadraticCurveTo(-56 + w1, -88 + hipDrop, -86 + w2, -27 + hipDrop * 0.3);
      ctx.stroke();
      ctx.restore();
    }

    const hipX = 0;
    const hipY = -68 + hipDrop + breath * 0.4;

    // Back leg
    const blKneeX = hipX + Math.sin(lLegAngle) * 32;
    const blKneeY = hipY + Math.cos(lLegAngle) * 32;
    const blFootX = blKneeX + Math.sin(lLegAngle - lKnee) * 34;
    const blFootY = blKneeY + Math.cos(lLegAngle - lKnee) * 34;
    this.drawArmSegment(ctx, hipX - 6, hipY, blKneeX, blKneeY, 20, dark, dark, trim);
    this.drawArmSegment(ctx, blKneeX, blKneeY, blFootX, blFootY, 17, dark, dark, trim, false);
    // Boot
    ctx.fillStyle = dark; ctx.strokeStyle = '#070a10'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(blFootX - 10, blFootY - 6, 30, 14, 5); ctx.fill(); ctx.stroke();

    // Back arm
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(torsoLean);
    const shoulderY = -54;
    const baElbX = -10 + Math.cos(bArmA) * 28;
    const baElbY = shoulderY + Math.sin(bArmA) * 28;
    const baHandX = baElbX + Math.cos(bArmA + bElbow) * 26;
    const baHandY = baElbY + Math.sin(bArmA + bElbow) * 26;
    this.drawArmSegment(ctx, -10, shoulderY, baElbX, baElbY, 17, dark, dark, trim);
    this.drawArmSegment(ctx, baElbX, baElbY, baHandX, baHandY, 16, armor, dark, trim, true, punchGlow);

    // Sculpted Torso Armor
    ctx.fillStyle = armor;
    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-24, shoulderY - 6);
    ctx.lineTo(24, shoulderY - 6);
    ctx.lineTo(17, 4);
    ctx.lineTo(-17, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Chest plate segments
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-18, -32);
    ctx.lineTo(18, -32);
    ctx.lineTo(13, 0);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Belt
    ctx.fillStyle = trim;
    ctx.fillRect(-18, -4, 36, 9);
    ctx.strokeRect(-18, -4, 36, 9);

    // Chest Energy Core Emblem (Bolt for VOLT, Diamond Rift for SHADE)
    if (!tintColor) {
      ctx.save();
      ctx.shadowColor = f.skin.glow;
      ctx.shadowBlur = 12;
      ctx.fillStyle = f.skin.glow;
      if (f.heroId === 'volt') {
        ctx.beginPath();
        ctx.moveTo(3, -49); ctx.lineTo(-6, -34); ctx.lineTo(1, -34);
        ctx.lineTo(-4, -19); ctx.lineTo(8, -37); ctx.lineTo(1, -37);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -48); ctx.lineTo(10, -35); ctx.lineTo(0, -22); ctx.lineTo(-10, -35);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // Shoulder Pauldrons
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.ellipse(-20, shoulderY - 2, 13, 10, -0.3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Head / Helmet / Custom Hairstyle, Face & Mask
    ctx.save();
    ctx.translate(2, shoulderY - 24);
    const hair = prof.hair || (f.heroId === 'volt' ? 'fin' : 'none');
    const face = prof.face || 'visor';
    const mask = prof.mask || (f.heroId === 'volt' ? 'helm' : 'cowl');
    const skinTone = tintColor || f.skin.skinTone || '#e0b695';

    // Back flowing hair
    if (hair === 'long' && !tintColor) {
      ctx.fillStyle = dark;
      ctx.strokeStyle = '#070a10'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.quadraticCurveTo(-30, 8, -26 + Math.sin(f.capeWave) * 5, 26);
      ctx.lineTo(-8, 16);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Base head shape
    const isFullMask = face === 'fullmask' || mask === 'helm' || mask === 'cowl';
    ctx.fillStyle = isFullMask ? armor : skinTone;
    ctx.strokeStyle = '#070a10'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-15, -18, 30, 34, 12);
    ctx.fill();
    ctx.stroke();

    // Mask overlay
    if (mask === 'half' || mask === 'helm' || mask === 'cowl') {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(16, 0); ctx.lineTo(12, 14); ctx.lineTo(-10, 14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (mask === 'band') {
      ctx.fillStyle = trim;
      ctx.fillRect(-15, -12, 30, 7);
      ctx.strokeRect(-15, -12, 30, 7);
    }

    // Hairstyles
    if (hair === 'fin') {
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(-4, -18); ctx.lineTo(-16, -30); ctx.lineTo(6, -18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hair === 'spiky') {
      ctx.fillStyle = tintColor || f.skin.cape || '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-15, -12); ctx.lineTo(-20, -26); ctx.lineTo(-8, -20);
      ctx.lineTo(-4, -33); ctx.lineTo(5, -22); ctx.lineTo(14, -31);
      ctx.lineTo(16, -14); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hair === 'mohawk') {
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(-10, -17); ctx.lineTo(-12, -32); ctx.lineTo(-1, -26);
      ctx.lineTo(6, -35); ctx.lineTo(14, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (hair === 'swept') {
      ctx.fillStyle = tintColor || f.skin.cape || '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-16, -10); ctx.quadraticCurveTo(-8, -32, 18, -16);
      ctx.lineTo(12, -10); ctx.lineTo(-14, -8); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (mask === 'cowl') {
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(-8, -17); ctx.lineTo(12, -11); ctx.lineTo(4, -19);
      ctx.closePath(); ctx.fill();
    }

    // Face / Eyes / Visor
    if (!tintColor) {
      if (face === 'visor' || face === 'fullmask') {
        ctx.shadowColor = f.skin.glow; ctx.shadowBlur = 10;
        ctx.fillStyle = f.skin.glow;
        ctx.beginPath();
        ctx.moveTo(0, -6); ctx.lineTo(13, -9); ctx.lineTo(12, -2); ctx.lineTo(1, -2);
        ctx.closePath(); ctx.fill();
      } else if (face === 'glowing') {
        ctx.shadowColor = f.skin.glow; ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(6, -5, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = f.skin.glow;
        ctx.beginPath(); ctx.arc(12, -5, 2.6, 0, Math.PI * 2); ctx.fill();
      } else if (face === 'shades') {
        ctx.fillStyle = '#090d16'; ctx.strokeStyle = trim; ctx.lineWidth = 1.6;
        ctx.fillRect(-1, -9, 16, 7); ctx.strokeRect(-1, -9, 16, 7);
      } else if (face === 'cybereye') {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(1, -8, 12, 6);
        ctx.shadowColor = f.skin.glow; ctx.shadowBlur = 12;
        ctx.fillStyle = f.skin.glow;
        ctx.beginPath(); ctx.arc(9, -5, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Boss crown pylons
    if (f.isBoss && !tintColor) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-12, -18); ctx.lineTo(-18, -36); ctx.lineTo(-5, -21);
      ctx.moveTo(0, -19); ctx.lineTo(0, -40); ctx.lineTo(6, -20);
      ctx.moveTo(8, -17); ctx.lineTo(18, -34); ctx.lineTo(12, -15);
      ctx.fill();
    }
    ctx.restore(); // head
    ctx.restore(); // torso rotated

    // Front leg
    const rlKneeX = hipX + 6 + Math.sin(rLegAngle) * 32;
    const rlKneeY = hipY + Math.cos(rLegAngle) * 32;
    const rlFootX = rlKneeX + Math.sin(rLegAngle - rKnee) * 36;
    const rlFootY = rlKneeY + Math.cos(rLegAngle - rKnee) * 36;
    this.drawArmSegment(ctx, hipX + 6, hipY, rlKneeX, rlKneeY, 21, armor, dark, trim);
    this.drawArmSegment(ctx, rlKneeX, rlKneeY, rlFootX, rlFootY, 18, armor, dark, trim, false, kickArc ? f.skin.glow : null);
    // Front boot
    ctx.fillStyle = trim; ctx.strokeStyle = '#070a10'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(rlFootX - 10, rlFootY - 6, 32, 15, 5);
    ctx.fill(); ctx.stroke();

    // Front arm
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(torsoLean);
    const faElbX = 8 + Math.cos(fArmA) * 28;
    const faElbY = shoulderY + Math.sin(fArmA) * 28;
    const faHandX = faElbX + Math.cos(fArmA + fElbow) * 26;
    const faHandY = faElbY + Math.sin(fArmA + fElbow) * 26;
    this.drawArmSegment(ctx, 8, shoulderY, faElbX, faElbY, 18, armor, dark, trim);
    this.drawArmSegment(ctx, faElbX, faElbY, faHandX, faHandY, 17, armor, dark, trim, true, punchGlow);

    // Front Shoulder Pauldron
    ctx.fillStyle = trim;
    ctx.strokeStyle = '#070a10';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(14, shoulderY - 2, 14, 11, 0.25, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Energy shield curve when blocking
    if (f.state === 'block' && !tintColor) {
      ctx.save();
      ctx.strokeStyle = f.skin.glow;
      ctx.lineWidth = 5;
      ctx.shadowColor = f.skin.glow;
      ctx.shadowBlur = 16;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(16, -24, 58, -1.0, 1.0);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore(); // front arm

    // Attack Motion Arcs
    if (!tintColor && punchArc) {
      ctx.save();
      ctx.strokeStyle = f.skin.glow;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(46, -108, 42, -0.7, 0.55);
      ctx.stroke();
      ctx.restore();
    }
    if (!tintColor && kickArc) {
      ctx.save();
      ctx.strokeStyle = f.skin.glow;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(28, -90, 74, -0.95, 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // Ambient electrical arcs around VOLT (always subtle, intense when charged/special)
    if (!tintColor && f.heroId === 'volt') {
      const intense = f.energy >= 95 || f.state === 'special' || f.state === 'victory';
      const arcCount = intense ? 3 : 1;
      ctx.save();
      ctx.strokeStyle = f.skin.glow;
      ctx.lineWidth = intense ? 2.6 : 1.6;
      ctx.globalAlpha = intense ? 0.92 : 0.48;
      ctx.shadowColor = f.skin.glow;
      ctx.shadowBlur = intense ? 14 : 8;
      for (let i = 0; i < arcCount; i++) {
        const ang = (f.capeWave * (intense ? 1.4 : 0.9) + i * 2.1);
        const sx = Math.cos(ang) * 40;
        const sy = -90 + Math.sin(ang) * 46;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (Math.random() - 0.5) * 28, sy + (Math.random() - 0.5) * 28);
        ctx.lineTo(sx + (Math.random() - 0.5) * 38, sy + (Math.random() - 0.5) * 38);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  },

  drawProjectiles(ctx) {
    Effects.projectiles.forEach((p) => {
      ctx.save();
      const pow = p.power || (p.heroId === 'shade' ? 'shadow' : 'lightning');
      const dir = Math.sign(p.vx || 1);
      ctx.shadowColor = p.glow;
      ctx.shadowBlur = 24;
      if (pow === 'shadow') {
        ctx.translate(p.x, p.y);
        ctx.scale(dir, 1);
        ctx.fillStyle = '#09090d';
        ctx.strokeStyle = p.glow;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(-18, 0, p.h * 0.54, -1.05, 1.05);
        ctx.quadraticCurveTo(18, 0, -18 + Math.cos(-1.05) * p.h * 0.54, Math.sin(-1.05) * p.h * 0.54);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (pow === 'frost') {
        ctx.translate(p.x, p.y);
        ctx.scale(dir, 1);
        ctx.fillStyle = p.glow;
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(56, 0); ctx.lineTo(-20, -24); ctx.lineTo(-48, 0); ctx.lineTo(-20, 24);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (pow === 'fire') {
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.arc(p.x, p.y, 32, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(p.x + dir * 10, p.y, 18, 0, Math.PI * 2); ctx.fill();
      } else if (pow === 'plasma' || pow === 'cosmic') {
        ctx.strokeStyle = p.glow; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(p.x, p.y, 28, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = pow === 'cosmic' ? '#1e1b4b' : '#ffffff';
        ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.w * 0.52, p.h * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(p.x - dir * p.w * 0.45, p.y);
        for (let i = 1; i < 6; i++) {
          ctx.lineTo(p.x - dir * p.w * 0.45 + dir * (p.w * 0.9 / 6) * i, p.y + (Math.random() - 0.5) * 28);
        }
        ctx.lineTo(p.x + dir * p.w * 0.45, p.y);
        ctx.stroke();
      }
      ctx.restore();
    });
  },

  render(time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = '#05080f';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Apply world transform & camera shake
    ctx.save();
    let shakeX = 0, shakeY = 0;
    if (Effects.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * Effects.shakePower * 2;
      shakeY = (Math.random() - 0.5) * Effects.shakePower * 2;
    }
    ctx.translate(this.offsetX + shakeX, this.offsetY + shakeY);
    ctx.scale(this.scale, this.scale);

    const arena = Game.getCurrentArena();
    const midX = (Game.p1 && Game.p2) ? ((Game.p1.x + Game.p2.x) * 0.5 - WORLD_W * 0.5) * 0.14 : 0;

    // 1. Arena backdrop
    this.drawBackground(ctx, arena, time, midX);

    // 2. Afterimages
    Effects.afterimages.forEach((im) => {
      this.drawFighter(ctx, {
        x: im.x, y: im.y, facing: im.facing, state: im.state, stateTime: im.stateTime,
        scale: im.scale, walkCycle: 0, capeWave: 0, hitFlash: 0, isBoss: false,
        heroId: 'volt', skin: { armor: im.color, armorDark: im.color, trim: im.color, accent: im.color, glow: im.color, cape: im.color }
      }, (im.life / im.maxLife) * 0.34, im.color);
    });

    // 3. Fighters
    if (Game.p2) this.drawFighter(ctx, Game.p2);
    if (Game.p1) this.drawFighter(ctx, Game.p1);

    // 4. Special projectiles
    this.drawProjectiles(ctx);

    // 5. Particles
    Effects.particles.forEach((p) => {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.type === 'spark') {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 1.4, p.size * 0.55, Math.atan2(p.vy, p.vx), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.2 - a * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // 6. Arena Weather Foreground Particles
    const weather = arena.weather || 'rain';
    ctx.save();
    if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < Effects.rain.length; i++) {
        const r = Effects.rain[i];
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.len * 0.14, r.y + r.len);
      }
      ctx.stroke();
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      for (let i = 0; i < Effects.rain.length; i++) {
        const r = Effects.rain[i];
        ctx.beginPath(); ctx.arc(r.x, r.y, 1.8 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'embers') {
      for (let i = 0; i < Effects.rain.length; i++) {
        if (i % 2 !== 0) continue;
        const r = Effects.rain[i];
        ctx.fillStyle = i % 4 === 0 ? 'rgba(253, 224, 71, 0.85)' : 'rgba(251, 146, 60, 0.75)';
        ctx.beginPath(); ctx.arc(r.x, r.y, 1.6 + (i % 3), 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'sparks') {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
      for (let i = 0; i < Effects.rain.length; i++) {
        if (i % 3 !== 0) continue;
        const r = Effects.rain[i];
        ctx.fillRect(r.x, r.y, 3, 2);
      }
    } else if (weather === 'firefly') {
      for (let i = 0; i < Effects.rain.length; i++) {
        if (i % 3 !== 0) continue;
        const r = Effects.rain[i];
        ctx.fillStyle = `rgba(253, 224, 71, ${0.35 + Math.sin(time * 3 + i) * 0.3})`;
        ctx.beginPath(); ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'stars') {
      for (let i = 0; i < Effects.rain.length; i++) {
        if (i % 2 !== 0) continue;
        const r = Effects.rain[i];
        ctx.fillStyle = `rgba(165, 243, 252, ${0.3 + Math.sin(time * 2 + i) * 0.2})`;
        ctx.beginPath(); ctx.arc(r.x, r.y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (weather === 'cyber') {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.45)';
      for (let i = 0; i < Effects.rain.length; i++) {
        if (i % 4 !== 0) continue;
        const r = Effects.rain[i];
        ctx.fillRect(r.x, r.y, 2, 10);
      }
    }
    ctx.restore();

    // 7. Floating Combat Text
    Effects.texts.forEach((tx) => {
      const a = Math.min(1, (tx.life / tx.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${tx.size}px "Barlow Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
      ctx.restore();
    });

    // 8. Round / K.O. / Fight Banner
    if (Effects.bannerTimer > 0 && Game.mode === 'FIGHT') {
      ctx.save();
      const fade = Math.min(1, Effects.bannerTimer * 3);
      ctx.globalAlpha = fade;
      ctx.font = '800 104px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.strokeStyle = 'rgba(5, 8, 15, 0.9)';
      ctx.strokeText(Effects.bannerText, WORLD_W / 2, WORLD_H * 0.42);
      ctx.fillStyle = Effects.bannerColor;
      ctx.fillText(Effects.bannerText, WORLD_W / 2, WORLD_H * 0.42);
      if (Effects.bannerSub) {
        ctx.font = '700 28px "Barlow Condensed", sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeText(Effects.bannerSub, WORLD_W / 2, WORLD_H * 0.51);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(Effects.bannerSub, WORLD_W / 2, WORLD_H * 0.51);
      }
      ctx.restore();
    }

    ctx.restore(); // end world transform

    // 9. Edge-to-edge screen hit flash
    if (Effects.flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = Effects.flashColor;
      ctx.globalAlpha = Effects.flashAlpha;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
      ctx.restore();
    }

    ctx.restore(); // end DPR transform
  }
};
