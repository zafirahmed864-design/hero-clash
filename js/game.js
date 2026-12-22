/* =========================================================================
   HERO CLASH — js/game.js
   Core game configuration, localStorage persistence, optional CrazyGames
   SDK v3 bridge, asset preloader, Game loop, UI screens, Character Creator,
   and boot sequence.
   ========================================================================= */
"use strict";

/* =========================================================================
   1. GAME DATA & CONFIG
   ========================================================================= */
const WORLD_W = 1280;
const WORLD_H = 720;
const GROUND_Y = 602;
const STAGE_LEFT = 58;
const STAGE_RIGHT = WORLD_W - 58;
const GRAVITY = 2150;
const ROUND_TIME = 99;
const SAVE_KEY = 'hero_clash_save_v1';

const ASSET_PATHS = {
  voltPortrait: 'assets/characters/volt_portrait.jpg',
  shadePortrait: 'assets/characters/shade_portrait.jpg',
  rooftop: 'assets/backgrounds/arena_neon_rooftop.jpg',
  bridge: 'assets/backgrounds/arena_cyber_bridge.jpg',
  citadel: 'assets/backgrounds/arena_storm_citadel.jpg',
  darkFactory: 'assets/backgrounds/arena_dark_factory.jpg',
  spaceStation: 'assets/backgrounds/arena_space_station.jpg',
  ancientTemple: 'assets/backgrounds/arena_ancient_temple.jpg',
  frozenMountain: 'assets/backgrounds/arena_frozen_mountain.jpg',
  volcanoArena: 'assets/backgrounds/arena_volcano_arena.jpg',
  undergroundClub: 'assets/backgrounds/arena_underground_club.jpg'
};

const CUSTOM_STYLES = {
  striker:   { id: 'striker',   label: 'Striker',   maxHp: 100, moveSpeed: 400, jumpVel: 825, dmgMult: 1.0,  critChance: 0.16, energyGain: 1.0,  stats: { power: 82, speed: 84, defense: 78, special: 84 } },
  speedster: { id: 'speedster', label: 'Speedster', maxHp: 92,  moveSpeed: 460, jumpVel: 870, dmgMult: 0.92, critChance: 0.24, energyGain: 1.05, stats: { power: 72, speed: 98, defense: 66, special: 86 } },
  brawler:   { id: 'brawler',   label: 'Brawler',   maxHp: 118, moveSpeed: 355, jumpVel: 790, dmgMult: 1.18, critChance: 0.14, energyGain: 0.92, stats: { power: 98, speed: 68, defense: 96, special: 76 } },
  tactician: { id: 'tactician', label: 'Tactician', maxHp: 100, moveSpeed: 385, jumpVel: 815, dmgMult: 0.98, critChance: 0.18, energyGain: 1.32, stats: { power: 78, speed: 80, defense: 80, special: 98 } }
};

const CUSTOM_POWERS = {
  lightning: { id: 'lightning', label: 'Lightning', specialName: 'Thunder Surge', glow: '#7dd3fc', accent: '#38bdf8', speed: 860 },
  shadow:    { id: 'shadow',    label: 'Shadow',    specialName: 'Shadow Rift',   glow: '#f87171', accent: '#dc2626', speed: 690 },
  plasma:    { id: 'plasma',    label: 'Plasma',    specialName: 'Solar Burst',   glow: '#fde047', accent: '#f59e0b', speed: 750 },
  frost:     { id: 'frost',     label: 'Frost',     specialName: 'Cryo Lance',    glow: '#a5f3fc', accent: '#06b6d4', speed: 840 },
  fire:      { id: 'fire',      label: 'Fire',      specialName: 'Inferno Wave',  glow: '#fdba74', accent: '#ea580c', speed: 710 },
  cosmic:    { id: 'cosmic',    label: 'Cosmic',    specialName: 'Astral Beam',   glow: '#d8b4fe', accent: '#9333ea', speed: 790 }
};

const CHARACTERS = {
  volt: {
    id: 'volt',
    name: 'VOLT',
    role: 'Electric Tactician · Fast & Agile',
    specialName: 'Thunder Surge',
    portraitKey: 'voltPortrait',
    maxHp: 100,
    moveSpeed: 405,
    jumpVel: 830,
    punchDmg: 9,
    kickDmg: 14,
    specialDmg: 26,
    critChance: 0.16,
    stats: { power: 78, speed: 94, defense: 74, special: 92 },
    skins: [
      {
        id: 'volt_classic',
        name: 'Cobalt',
        cost: 0,
        swatch: '#2563eb',
        armor: '#1d4ed8',
        armorDark: '#102454',
        trim: '#cbd5e1',
        accent: '#38bdf8',
        glow: '#7dd3fc',
        cape: '#0ea5e9'
      },
      {
        id: 'volt_overcharge',
        name: 'Overcharge',
        cost: 200,
        swatch: '#f59e0b',
        armor: '#1e3a8a',
        armorDark: '#0b193d',
        trim: '#f59e0b',
        accent: '#fde047',
        glow: '#fef08a',
        cape: '#f59e0b'
      },
      {
        id: 'volt_plasma',
        name: 'Arctic',
        cost: 350,
        swatch: '#e0f2fe',
        armor: '#e2e8f0',
        armorDark: '#475569',
        trim: '#0284c7',
        accent: '#22d3ee',
        glow: '#a5f3fc',
        cape: '#38bdf8'
      }
    ]
  },
  shade: {
    id: 'shade',
    name: 'SHADE',
    role: 'Shadow Striker · Heavy Impact',
    specialName: 'Shadow Rift',
    portraitKey: 'shadePortrait',
    maxHp: 108,
    moveSpeed: 375,
    jumpVel: 805,
    punchDmg: 11,
    kickDmg: 16,
    specialDmg: 29,
    critChance: 0.20,
    stats: { power: 94, speed: 78, defense: 88, special: 90 },
    skins: [
      {
        id: 'shade_classic',
        name: 'Crimson',
        cost: 0,
        swatch: '#dc2626',
        armor: '#262b36',
        armorDark: '#11141a',
        trim: '#dc2626',
        accent: '#f87171',
        glow: '#ef4444',
        cape: '#191d26'
      },
      {
        id: 'shade_bloodmoon',
        name: 'Bloodmoon',
        cost: 200,
        swatch: '#991b1b',
        armor: '#450a0a',
        armorDark: '#1c0507',
        trim: '#fca5a5',
        accent: '#fb7185',
        glow: '#ff4d6d',
        cape: '#2b090d'
      },
      {
        id: 'shade_phantom',
        name: 'Phantom',
        cost: 350,
        swatch: '#7c3aed',
        armor: '#1e1b2e',
        armorDark: '#0f0d1a',
        trim: '#a78bfa',
        accent: '#c084fc',
        glow: '#d8b4fe',
        cape: '#2e1065'
      }
    ]
  }
};

const DIFFICULTIES = {
  easy: {
    id: 'easy', name: 'Easy', mult: 0.8, desc: 'Forgiving AI reaction speed. Great for learning combos.',
    reaction: 0.42, blockChance: 0.14, aggro: 0.42, comboChance: 0.18, specialChance: 0.24, hpScale: 0.88, dmgScale: 0.78
  },
  normal: {
    id: 'normal', name: 'Normal', mult: 1.0, desc: 'Balanced tactical AI that blocks, dodges, and punishes.',
    reaction: 0.28, blockChance: 0.28, aggro: 0.58, comboChance: 0.36, specialChance: 0.45, hpScale: 1.0, dmgScale: 1.0
  },
  hard: {
    id: 'hard', name: 'Hard', mult: 1.35, desc: 'Fast spacing, smart blocking, and fierce combo chains.',
    reaction: 0.18, blockChance: 0.46, aggro: 0.74, comboChance: 0.56, specialChance: 0.68, hpScale: 1.12, dmgScale: 1.16
  },
  master: {
    id: 'master', name: 'Master', mult: 1.75, desc: 'Peak reaction timing, punishing reads, relentless pressure.',
    reaction: 0.11, blockChance: 0.62, aggro: 0.88, comboChance: 0.72, specialChance: 0.82, hpScale: 1.24, dmgScale: 1.28
  }
};

const ARENAS = {
  neon_city:        { id: 'neon_city',        name: 'Neon City',        assetKey: 'rooftop',         atmosphere: 'Rain · Neon Glow',         weather: 'rain',    lightning: false, tint: '#38bdf8', featured: true },
  dark_factory:     { id: 'dark_factory',     name: 'Dark Factory',     assetKey: 'darkFactory',     atmosphere: 'Steam · Hot Sparks',       weather: 'sparks',  lightning: false, tint: '#f59e0b', featured: true },
  space_station:    { id: 'space_station',    name: 'Space Station',    assetKey: 'spaceStation',    atmosphere: 'Starfield · Zero-G Dust',  weather: 'stars',   lightning: false, tint: '#22d3ee', featured: true },
  ancient_temple:   { id: 'ancient_temple',   name: 'Ancient Temple',   assetKey: 'ancientTemple',   atmosphere: 'Golden Fireflies · Mist',  weather: 'firefly', lightning: false, tint: '#fbbf24', featured: true },
  frozen_mountain:  { id: 'frozen_mountain',  name: 'Frozen Mountain',  assetKey: 'frozenMountain',  atmosphere: 'Snowfall · Aurora Sky',    weather: 'snow',    lightning: false, tint: '#67e8f9', featured: true },
  volcano_arena:    { id: 'volcano_arena',    name: 'Volcano Arena',    assetKey: 'volcanoArena',    atmosphere: 'Rising Embers · Magma',    weather: 'embers',  lightning: false, tint: '#fb923c', featured: true },
  underground_club: { id: 'underground_club', name: 'Underground Club', assetKey: 'undergroundClub', atmosphere: 'Strobe Beams · Haze',      weather: 'club',    lightning: false, tint: '#e879f9', featured: true },
  cyber_arena:      { id: 'cyber_arena',      name: 'Cyber Arena',      assetKey: 'bridge',          atmosphere: 'Holo Grid · Scan Lasers',  weather: 'cyber',   lightning: false, tint: '#2dd4bf', featured: true },
  rooftop:          { id: 'rooftop',          name: 'Neon Rooftop',     assetKey: 'rooftop',         atmosphere: 'Campaign · Rainy Skyline', weather: 'rain',    lightning: false, tint: '#38bdf8', featured: false },
  bridge:           { id: 'bridge',           name: 'Cyber Bridge',     assetKey: 'bridge',          atmosphere: 'Campaign · Red Floods',    weather: 'sparks',  lightning: false, tint: '#f59e0b', featured: false },
  citadel:          { id: 'citadel',          name: 'Storm Citadel',    assetKey: 'citadel',         atmosphere: 'Boss · Storm Lightning',   weather: 'rain',    lightning: true,  tint: '#f87171', featured: false }
};

const FEATURED_ARENAS = Object.values(ARENAS).filter((a) => a.featured);

const LEVELS = [
  { id: 1,  arena: 'rooftop', title: 'Rooftop Spark',    foeTitle: 'Rival',       hpMult: 0.85, dmgMult: 0.75, aiBoost: 0.00, boss: false },
  { id: 2,  arena: 'rooftop', title: 'Rainline Duel',    foeTitle: 'Striker',     hpMult: 0.94, dmgMult: 0.84, aiBoost: 0.06, boss: false },
  { id: 3,  arena: 'rooftop', title: 'Skyline Breaker',  foeTitle: 'Enforcer',    hpMult: 1.02, dmgMult: 0.92, aiBoost: 0.12, boss: false },
  { id: 4,  arena: 'bridge',  title: 'Steel Span',       foeTitle: 'Vanguard',    hpMult: 1.08, dmgMult: 0.98, aiBoost: 0.17, boss: false },
  { id: 5,  arena: 'bridge',  title: 'Red Cable Clash',  foeTitle: 'Phantom',     hpMult: 1.15, dmgMult: 1.04, aiBoost: 0.22, boss: false },
  { id: 6,  arena: 'bridge',  title: 'Reactor Surge',    foeTitle: 'Apex',        hpMult: 1.22, dmgMult: 1.09, aiBoost: 0.27, boss: false },
  { id: 7,  arena: 'bridge',  title: 'Midnight Crossing',foeTitle: 'Veteran',     hpMult: 1.28, dmgMult: 1.14, aiBoost: 0.32, boss: false },
  { id: 8,  arena: 'citadel', title: 'Gate of Storms',   foeTitle: 'Sentinel',    hpMult: 1.35, dmgMult: 1.18, aiBoost: 0.37, boss: false },
  { id: 9,  arena: 'citadel', title: 'Thunder Spire',    foeTitle: 'Warlord',     hpMult: 1.42, dmgMult: 1.24, aiBoost: 0.42, boss: false },
  { id: 10, arena: 'citadel', title: 'Final Overlord',   foeTitle: 'Boss Overlord', hpMult: 1.65, dmgMult: 1.34, aiBoost: 0.50, boss: true }
];

const DAILY_CHALLENGES = [
  { id: 'combo4',  desc: 'Land a 4+ hit combo and win the match', reward: 150, check: (s) => s.won && s.maxCombo >= 4 },
  { id: 'spec2',   desc: 'Hit 2 Special Attacks in a single victory', reward: 150, check: (s) => s.won && s.specialsHit >= 2 },
  { id: 'crit3',   desc: 'Score 3 Critical Hits and win the match', reward: 150, check: (s) => s.won && s.crits >= 3 },
  { id: 'perfect', desc: 'Win a match with a Perfect Round', reward: 200, check: (s) => s.won && s.hadPerfect }
];

function getTodayDaily() {
  const d = new Date();
  const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  return { dateKey: String(seed), ...DAILY_CHALLENGES[seed % DAILY_CHALLENGES.length] };
}

/* =========================================================================
   2. STORAGE MANAGER (localStorage persistence)
   ========================================================================= */
const Storage = {
  data: {
    highScore: 0,
    credits: 0,
    unlockedLevel: 1,
    levelStars: {},
    selectedHero: 'volt',
    selectedDifficulty: 'normal',
    unlockedSkins: ['volt_classic', 'shade_classic'],
    selectedSkins: { volt: 'volt_classic', shade: 'shade_classic' },
    customHeroes: [],
    selectedCustomId: '',
    selectedArena: 'neon_city',
    soundEnabled: true,
    touchMode: 'auto', // 'auto' | 'on' | 'off'
    dailyCompletedDate: '',
    totalWins: 0
  },
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = Object.assign({}, this.data, parsed);
        this.data.levelStars = Object.assign({}, parsed.levelStars || {});
        this.data.selectedSkins = Object.assign({ volt: 'volt_classic', shade: 'shade_classic' }, parsed.selectedSkins || {});
        if (!Array.isArray(this.data.unlockedSkins)) {
          this.data.unlockedSkins = ['volt_classic', 'shade_classic'];
        }
        if (!Array.isArray(this.data.customHeroes)) {
          this.data.customHeroes = [];
        }
        if (!ARENAS[this.data.selectedArena]) {
          this.data.selectedArena = 'neon_city';
        }
      }
    } catch (err) {
      console.warn('Storage unavailable:', err);
    }
  },
  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (err) {
      console.warn('Storage save failed:', err);
    }
  }
};

function getActiveHeroProfile() {
  if (Storage.data.selectedHero === 'custom' && Storage.data.selectedCustomId) {
    const ch = Storage.data.customHeroes.find((h) => h.id === Storage.data.selectedCustomId);
    if (ch) return ch;
  }
  const heroId = Storage.data.selectedHero === 'shade' ? 'shade' : 'volt';
  const cfg = CHARACTERS[heroId];
  const sk = cfg.skins.find((s) => s.id === Storage.data.selectedSkins[heroId]) || cfg.skins[0];
  return {
    kind: heroId,
    id: heroId,
    name: cfg.name,
    style: heroId === 'shade' ? 'brawler' : 'striker',
    power: heroId === 'shade' ? 'shadow' : 'lightning',
    hair: heroId === 'volt' ? 'fin' : 'none',
    face: 'visor',
    mask: heroId === 'volt' ? 'helm' : 'cowl',
    costume: heroId === 'shade' ? 'regal' : 'tactical',
    colors: {
      armor: sk.armor,
      armorDark: sk.armorDark,
      trim: sk.trim,
      accent: sk.accent,
      glow: sk.glow,
      skin: '#e0b695',
      cape: sk.cape
    }
  };
}

/* =========================================================================
   3. CRAZYGAMES SDK v3 INTEGRATION (graceful fallback if unavailable)
   ========================================================================= */
const CrazySDK = {
  ready: false,
  sdk: null,
  loadingStarted: false,
  gameplayActive: false,

  loadScript() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') {
      return Promise.resolve(false);
    }
    if (window.CrazyGames && window.CrazyGames.SDK) {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
      script.async = true;
      const timer = setTimeout(() => resolve(false), 1800);
      script.onload = () => { clearTimeout(timer); resolve(true); };
      script.onerror = () => { clearTimeout(timer); resolve(false); };
      document.head.appendChild(script);
    });
  },

  async init() {
    try {
      const loaded = await this.loadScript();
      if (loaded && window.CrazyGames && window.CrazyGames.SDK && typeof window.CrazyGames.SDK.init === 'function') {
        this.sdk = window.CrazyGames.SDK;
        await Promise.race([
          this.sdk.init(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('SDK init timeout')), 1800))
        ]);
        this.ready = true;
        this.loadingStart();
      }
    } catch (err) {
      this.ready = false;
      this.sdk = null;
    }
  },

  loadingStart() {
    if (!this.ready || this.loadingStarted) return;
    try {
      this.sdk.game.loadingStart();
      this.loadingStarted = true;
    } catch (_) {}
  },

  loadingStop() {
    if (!this.ready || !this.loadingStarted) return;
    try {
      this.sdk.game.loadingStop();
      this.loadingStarted = false;
    } catch (_) {}
  },

  gameplayStart() {
    if (!this.ready || this.gameplayActive) return;
    try {
      this.sdk.game.gameplayStart();
      this.gameplayActive = true;
    } catch (_) {}
  },

  gameplayStop() {
    if (!this.ready || !this.gameplayActive) return;
    try {
      this.sdk.game.gameplayStop();
      this.gameplayActive = false;
    } catch (_) {}
  },

  happyTime() {
    if (!this.ready) return;
    try {
      if (typeof this.sdk.game.happytime === 'function') {
        this.sdk.game.happytime();
      }
    } catch (_) {}
  },

  requestMidgameAd(onComplete) {
    if (!this.ready || !this.sdk.ad) {
      if (onComplete) onComplete(false);
      return;
    }
    const prevPaused = Game.paused;
    this.gameplayStop();
    Sound.setAdMute(true);
    try {
      this.sdk.ad.requestAd('midgame', {
        adStarted: () => { Game.paused = true; },
        adFinished: () => {
          Sound.setAdMute(false);
          Game.paused = prevPaused;
          if (onComplete) onComplete(true);
        },
        adError: () => {
          Sound.setAdMute(false);
          Game.paused = prevPaused;
          if (onComplete) onComplete(false);
        }
      });
    } catch (_) {
      Sound.setAdMute(false);
      Game.paused = prevPaused;
      if (onComplete) onComplete(false);
    }
  },

  requestRewardedAd(onReward, onUnavailable) {
    if (!this.ready || !this.sdk.ad) {
      if (onUnavailable) onUnavailable('Ad service unavailable during local development.');
      return;
    }
    const prevPaused = Game.paused;
    this.gameplayStop();
    Sound.setAdMute(true);
    try {
      this.sdk.ad.requestAd('rewarded', {
        adStarted: () => { Game.paused = true; },
        adFinished: () => {
          Sound.setAdMute(false);
          Game.paused = prevPaused;
          if (onReward) onReward();
        },
        adError: (err) => {
          Sound.setAdMute(false);
          Game.paused = prevPaused;
          if (onUnavailable) onUnavailable('Rewarded ad could not load right now.');
          console.info('Rewarded ad error:', err);
        }
      });
    } catch (_) {
      Sound.setAdMute(false);
      Game.paused = prevPaused;
      if (onUnavailable) onUnavailable('Rewarded ad unavailable.');
    }
  }
};

/* =========================================================================
   5. ASSET MANAGER (preloads generated art with graceful Canvas fallback)
   ========================================================================= */
const Assets = {
  images: {},
  loadedCount: 0,
  totalCount: Object.keys(ASSET_PATHS).length,

  preloadPriority(onProgress) {
    const priorityKeys = ['voltPortrait', 'shadePortrait', 'rooftop'];
    return new Promise((resolve) => {
      let settled = 0;
      const finishOne = () => {
        settled++;
        if (onProgress) onProgress(settled / priorityKeys.length);
        if (settled >= priorityKeys.length) resolve();
      };
      priorityKeys.forEach((key) => this.loadKey(key, finishOne));
    });
  },

  preloadRemaining() {
    Object.keys(ASSET_PATHS).forEach((key) => {
      if (this.images[key] === undefined) this.loadKey(key);
    });
  },

  loadKey(key, done) {
    if (this.images[key] !== undefined) { if (done) done(); return; }
    const img = new Image();
    img.onload = () => {
      this.images[key] = img;
      this.loadedCount++;
      if (done) done();
    };
    img.onerror = () => {
      this.images[key] = null;
      if (done) done();
    };
    img.src = ASSET_PATHS[key];
  }
};

/* =========================================================================
   11. CORE GAME ENGINE (Best-of-3 Loop, Scoring, Hitstop, Collision)
   ========================================================================= */
const Game = {
  mode: 'LOADING', // LOADING | MENU | FIGHT | VICTORY | DEFEAT
  paused: false,
  roundState: 'intro', // intro | fighting | round_over | match_over
  roundTimer: ROUND_TIME,
  phaseTimer: 0,
  hitstop: 0,
  levelIndex: 0,
  roundNum: 1,
  p1Wins: 0,
  p2Wins: 0,
  score: 0,
  matchStats: { dmgDealt: 0, maxCombo: 0, crits: 0, specialsHit: 0, hadPerfect: false, creditsEarned: 0 },
  lastFrame: 0,
  elapsed: 0,
  p1: null,
  p2: null,
  dailyMode: false,
  customArenaId: null,

  getCurrentLevel() { return LEVELS[this.levelIndex] || LEVELS[0]; },
  getCurrentArena() {
    if (this.customArenaId && ARENAS[this.customArenaId]) return ARENAS[this.customArenaId];
    return ARENAS[this.getCurrentLevel().arena] || ARENAS.neon_city;
  },
  getDiffCfg() { return DIFFICULTIES[Storage.data.selectedDifficulty] || DIFFICULTIES.normal; },
  getEnemyDmgMult() { return this.getDiffCfg().dmgScale * this.getCurrentLevel().dmgMult; },

  setupMenuBackdrop() {
    const prof = getActiveHeroProfile();
    const foeId = prof.kind === 'volt' ? 'shade' : 'volt';
    this.p1 = new Fighter('p1', prof.kind === 'custom' ? 'volt' : prof.kind, Storage.data.selectedSkins[prof.kind], 360, 1, false, prof);
    this.p2 = new Fighter('p2', foeId, Storage.data.selectedSkins[foeId], WORLD_W - 360, -1, false);
    this.customArenaId = Storage.data.selectedArena || 'neon_city';
    this.mode = 'MENU';
    this.paused = false;
    Sound.setCombatMusic(false);
  },

  startMatch(levelNum = null, isDaily = false, startFullEnergy = false, overrideArena = null) {
    Sound.unlock();
    this.customArenaId = overrideArena || null;
    if (levelNum !== null) this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelNum - 1));
    this.dailyMode = isDaily;

    const lvl = this.getCurrentLevel();
    const diff = this.getDiffCfg();
    const prof = getActiveHeroProfile();
    const foeId = prof.kind === 'volt' ? 'shade' : 'volt';
    const foeSkin = lvl.boss ? CHARACTERS[foeId].skins[1].id : CHARACTERS[foeId].skins[0].id;

    this.p1 = new Fighter('p1', prof.kind === 'custom' ? 'volt' : prof.kind, Storage.data.selectedSkins[prof.kind], 340, 1, false, prof);
    this.p2 = new Fighter('p2', foeId, foeSkin, WORLD_W - 340, -1, lvl.boss && !overrideArena);
    this.p2.maxHp = Math.round(CHARACTERS[foeId].maxHp * diff.hpScale * (overrideArena ? 1.0 : lvl.hpMult));
    this.p2.hp = this.p2.maxHp;
    this.p2.displayHp = this.p2.maxHp;

    this.roundNum = 1;
    this.p1Wins = 0;
    this.p2Wins = 0;
    this.score = 0;
    this.matchStats = { dmgDealt: 0, maxCombo: 0, crits: 0, specialsHit: 0, hadPerfect: false, creditsEarned: 0 };
    this.mode = 'FIGHT';
    this.paused = false;
    this.hitstop = 0;
    Input.resetTouches();
    Effects.reset();
    AI.reset();

    this.beginRound(startFullEnergy ? 100 : 0);
    UI.showScreen('screen-hud');
    UI.updateHudMeta();
    UI.syncTouchVisibility();
    Sound.setCombatMusic(true);
    CrazySDK.gameplayStart();
  },

  beginRound(startEnergy = 0) {
    this.p1.resetForRound(340, 1, startEnergy);
    this.p2.resetForRound(WORLD_W - 340, -1, this.roundNum > 1 ? 30 : 0);
    this.roundTimer = ROUND_TIME;
    this.roundState = 'intro';
    this.phaseTimer = 1.45;
    Effects.reset();
    AI.reset();
    const lvl = this.getCurrentLevel();
    const arena = this.getCurrentArena();
    Effects.showBanner(
      `ROUND ${this.roundNum}`,
      this.customArenaId ? arena.name.toUpperCase() : (lvl.boss ? `BOSS · ${lvl.title.toUpperCase()}` : `LEVEL ${lvl.id} · ${lvl.title.toUpperCase()}`),
      '#f8fafc', 1.35
    );
    UI.updateHud();
  },

  togglePause() {
    if (this.mode !== 'FIGHT') return;
    this.paused = !this.paused;
    if (this.paused) {
      CrazySDK.gameplayStop();
      Input.resetTouches();
      document.getElementById('pause-meta').textContent =
        `Level ${this.getCurrentLevel().id} · Round ${this.roundNum} · ${this.getDiffCfg().name}`;
      UI.showOverlay('screen-pause', true);
    } else {
      UI.showOverlay('screen-pause', false);
      CrazySDK.gameplayStart();
    }
  },

  rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  },

  resolveCombat(dt = 1 / 60) {
    // Melee attacks P1 -> P2 & P2 -> P1
    const pairs = [[this.p1, this.p2], [this.p2, this.p1]];
    pairs.forEach(([atk, def]) => {
      const hit = atk.getActiveHitbox();
      if (!hit) return;
      if (this.rectsOverlap(hit, def.getHurtbox())) {
        atk.attackHit = true;
        const res = def.takeHit(hit.dmg, hit.kbX, hit.kbY, atk.facing, atk, false, hit.bonusCrit || 0);
        if (res.landed) {
          this.hitstop = Math.max(this.hitstop, hit.hitstop);
          if (atk.slot === 'p1') {
            this.matchStats.dmgDealt += res.dmg;
            if (res.isCrit) this.matchStats.crits++;
            this.matchStats.maxCombo = Math.max(this.matchStats.maxCombo, atk.comboCount);
            this.score += Math.round((res.dmg * 12 + (res.isCrit ? 120 : 0) + (atk.comboCount >= 2 ? atk.comboCount * 45 : 0)) * this.getDiffCfg().mult);
          }
        }
      }
    });

    // Special projectiles
    for (let i = Effects.projectiles.length - 1; i >= 0; i--) {
      const pr = Effects.projectiles[i];
      pr.x += pr.vx * dt;
      pr.life -= dt;
      if (pr.life <= 0 || pr.x < -160 || pr.x > WORLD_W + 160) {
        Effects.projectiles.splice(i, 1);
        continue;
      }
      if (pr.hit) continue;
      const atk = pr.owner === 'p1' ? this.p1 : this.p2;
      const def = pr.owner === 'p1' ? this.p2 : this.p1;
      const pBox = { x: pr.x - pr.w * 0.45, y: pr.y - pr.h * 0.45, w: pr.w * 0.9, h: pr.h * 0.9 };
      if (this.rectsOverlap(pBox, def.getHurtbox())) {
        pr.hit = true;
        const res = def.takeHit(pr.dmg, pr.kbX, pr.kbY, Math.sign(pr.vx), atk, true, 0);
        this.hitstop = 0.085;
        if (res.landed && atk.slot === 'p1') {
          this.matchStats.dmgDealt += res.dmg;
          this.matchStats.specialsHit++;
          this.matchStats.crits++;
          this.matchStats.maxCombo = Math.max(this.matchStats.maxCombo, atk.comboCount);
          this.score += Math.round((res.dmg * 18 + 260) * this.getDiffCfg().mult);
        }
        Effects.projectiles.splice(i, 1);
      }
    }

    // Prevent fighters stacking inside one another on ground
    const minDist = 66;
    const dx = this.p2.x - this.p1.x;
    if (Math.abs(dx) < minDist && Math.abs(this.p1.y - this.p2.y) < 90) {
      const push = (minDist - Math.abs(dx)) * 0.5;
      const sgn = dx >= 0 ? 1 : -1;
      this.p1.x = Math.max(STAGE_LEFT, this.p1.x - sgn * push);
      this.p2.x = Math.min(STAGE_RIGHT, this.p2.x + sgn * push);
    }
  },

  endRound(winnerSlot, reason = 'KO') {
    this.roundState = 'round_over';
    this.phaseTimer = 1.9;
    Sound.ko();
    Effects.shake(12, 0.35);

    if (winnerSlot === 'p1') {
      this.p1Wins++;
      this.p1.setState('victory');
      const perfect = this.p1.hp >= this.p1.maxHp;
      if (perfect) {
        this.matchStats.hadPerfect = true;
        this.score += Math.round(500 * this.getDiffCfg().mult);
      }
      this.score += Math.round(Math.ceil(this.roundTimer) * 8 * this.getDiffCfg().mult);
      Effects.showBanner(perfect ? 'PERFECT!' : (reason === 'TIME' ? 'TIME OVER' : 'K.O.!'), `${this.p1.cfg.name} WINS ROUND ${this.roundNum}`, '#38bdf8', 1.8);
    } else {
      this.p2Wins++;
      this.p2.setState('victory');
      Effects.showBanner(reason === 'TIME' ? 'TIME OVER' : 'K.O.!', `${this.p2.cfg.name} WINS ROUND ${this.roundNum}`, '#f87171', 1.8);
    }
    UI.updateHud();
  },

  finishMatch(playerWon) {
    this.roundState = 'match_over';
    this.mode = playerWon ? 'VICTORY' : 'DEFEAT';
    Sound.setCombatMusic(false);
    CrazySDK.gameplayStop();
    Input.resetTouches();

    const lvl = this.getCurrentLevel();
    let stars = 1;
    if (playerWon) {
      Sound.victory();
      CrazySDK.happyTime();
      if (this.p2Wins === 0) stars++;
      if (this.matchStats.hadPerfect || this.p1.hp > this.p1.maxHp * 0.45) stars++;
      stars = Math.min(3, stars);

      const baseCredits = 45 + lvl.id * 15 + (lvl.boss ? 120 : 0) + stars * 15;
      this.matchStats.creditsEarned = baseCredits;
      Storage.data.credits += baseCredits;
      Storage.data.totalWins++;

      const prevStars = Storage.data.levelStars[lvl.id] || 0;
      if (stars > prevStars) Storage.data.levelStars[lvl.id] = stars;
      if (lvl.id >= Storage.data.unlockedLevel && lvl.id < LEVELS.length) {
        Storage.data.unlockedLevel = lvl.id + 1;
      }
      if (this.score > Storage.data.highScore) Storage.data.highScore = this.score;

      // Daily challenge check
      const daily = getTodayDaily();
      if (Storage.data.dailyCompletedDate !== daily.dateKey && daily.check({
        won: true,
        maxCombo: this.matchStats.maxCombo,
        specialsHit: this.matchStats.specialsHit,
        crits: this.matchStats.crits,
        hadPerfect: this.matchStats.hadPerfect
      })) {
        Storage.data.dailyCompletedDate = daily.dateKey;
        Storage.data.credits += daily.reward;
        this.matchStats.creditsEarned += daily.reward;
        UI.showToast(`Daily Challenge Complete! +${daily.reward} Credits`);
      }
      Storage.save();
      UI.openVictory(stars, lvl);
    } else {
      Sound.defeat();
      const consolation = 15 + lvl.id * 3;
      this.matchStats.creditsEarned = consolation;
      Storage.data.credits += consolation;
      if (this.score > Storage.data.highScore) Storage.data.highScore = this.score;
      Storage.save();
      UI.openDefeat(lvl);
    }
  },

  tick(dt) {
    this.elapsed += dt;
    const arena = this.getCurrentArena();

    if (this.mode === 'MENU') {
      if (this.p1 && this.p2) {
        this.p1.update(dt, this.p2);
        this.p2.update(dt, this.p1);
      }
      Effects.update(dt, arena);
      return;
    }

    if (this.mode !== 'FIGHT' || this.paused) {
      Effects.update(dt * 0.4, arena);
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      Effects.update(dt * 0.25, arena);
      return;
    }

    // Round flow (Single Player vs AI)
    if (this.roundState === 'intro') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0.45 && Effects.bannerText !== 'FIGHT!') {
        Effects.showBanner('FIGHT!', '', '#fde047', 0.65);
        Sound.kick();
      }
      if (this.phaseTimer <= 0) {
        this.roundState = 'fighting';
      }
    } else if (this.roundState === 'fighting') {
      // Player input handling
      if (this.p1.canAct()) {
        const left = Input.isLeft();
        const right = Input.isRight();
        const block = Input.isBlock();

        if (Input.consume('special') && this.p1.energy >= 100) {
          this.p1.startSpecial();
        } else if (Input.consume('kick')) {
          this.p1.startKick();
        } else if (Input.consume('punch')) {
          this.p1.startPunch();
        } else if (Input.consume('jump') && this.p1.onGround) {
          this.p1.startJump();
        } else if (block && this.p1.onGround) {
          this.p1.setState('block');
          this.p1.vx = 0;
        } else if (left && !right) {
          this.p1.vx = -this.p1.cfg.moveSpeed;
          if (this.p1.onGround) this.p1.setState('walk');
        } else if (right && !left) {
          this.p1.vx = this.p1.cfg.moveSpeed;
          if (this.p1.onGround) this.p1.setState('walk');
        } else if (this.p1.onGround) {
          this.p1.vx = 0;
          this.p1.setState('idle');
        }
      } else {
        // Allow buffered combo follow-ups while swinging
        if (Input.consume('punch')) this.p1.startPunch();
        else if (Input.consume('kick')) this.p1.startKick();
      }

      // AI input
      AI.update(dt, this.p2, this.p1, this.getDiffCfg(), this.getCurrentLevel());

      // Timer
      this.roundTimer = Math.max(0, this.roundTimer - dt);

      this.p1.update(dt, this.p2);
      this.p2.update(dt, this.p1);
      this.resolveCombat(dt);

      // Round win check
      if (this.p2.hp <= 0) this.endRound('p1', 'KO');
      else if (this.p1.hp <= 0) this.endRound('p2', 'KO');
      else if (this.roundTimer <= 0) {
        this.endRound(this.p1.hp >= this.p2.hp ? 'p1' : 'p2', 'TIME');
      }
    } else if (this.roundState === 'round_over') {
      this.phaseTimer -= dt;
      this.p1.update(dt, this.p2);
      this.p2.update(dt, this.p1);
      if (this.phaseTimer <= 0) {
        if (this.p1Wins >= 2) this.finishMatch(true);
        else if (this.p2Wins >= 2) this.finishMatch(false);
        else {
          this.roundNum++;
          this.beginRound(Math.min(100, this.p1.energy + 20));
        }
      }
    }

    Effects.update(dt, arena);
    UI.updateHud();
  },

  loop(now) {
    const dt = this.lastFrame ? Math.min(0.05, (now - this.lastFrame) / 1000) : 1 / 60;
    this.lastFrame = now;
    this.tick(dt);
    Renderer.render(this.elapsed);
    requestAnimationFrame((t) => this.loop(t));
  }
};

/* =========================================================================
   12. UI CONTROLLER (Wires all 10 screens cleanly, zero dead buttons)
   ========================================================================= */
const UI = {
  toastTimer: null,
  doubleAdUsed: false,
  returnScreenFromGuide: 'screen-menu',

  showScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => {
      s.classList.remove('active');
    });
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
    this.syncMenuStats();
  },

  showOverlay(id, show) {
    const el = document.getElementById(id);
    if (!el) return;
    if (show) el.classList.add('active');
    else el.classList.remove('active');
  },

  showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  },

  syncSoundLabels() {
    const txt = `Sound: ${Sound.enabled ? 'On' : 'Off'}`;
    document.getElementById('btn-menu-sound').textContent = txt;
    document.getElementById('btn-pause-sound').textContent = txt;
    document.getElementById('btn-hud-sound').textContent = Sound.enabled ? '♪' : '✕';
  },

  syncTouchVisibility() {
    const show = Input.shouldShowTouch() && Game.mode === 'FIGHT';
    document.getElementById('touch-controls').classList.toggle('visible', show);
    document.getElementById('hud-hint-bar').style.display = show ? 'none' : '';
    const modeLabel = Storage.data.touchMode === 'auto' ? 'Auto' : (Storage.data.touchMode === 'on' ? 'On' : 'Off');
    document.getElementById('btn-menu-touch').textContent = `Touch: ${modeLabel}`;
  },

  syncMenuStats() {
    document.getElementById('menu-highscore').textContent = Storage.data.highScore.toLocaleString();
    document.getElementById('menu-credits').textContent = Storage.data.credits.toLocaleString();
    document.getElementById('menu-progress').textContent = `${Storage.data.unlockedLevel}/10`;
    document.getElementById('char-credits').textContent = Storage.data.credits.toLocaleString();

    const daily = getTodayDaily();
    const done = Storage.data.dailyCompletedDate === daily.dateKey;
    document.getElementById('daily-title').textContent = done
      ? 'Daily Challenge · Completed Today'
      : `Daily Challenge · +${daily.reward} Credits`;
    document.getElementById('daily-desc').textContent = daily.desc;
    document.getElementById('btn-daily-play').disabled = done;
  },

  renderCharacterScreen() {
    const grid = document.getElementById('char-grid');
    grid.innerHTML = '';
    const selectedHero = Storage.data.selectedHero;
    const activeProf = getActiveHeroProfile();
    document.getElementById('char-credits').textContent = Storage.data.credits.toLocaleString();
    document.getElementById('char-selected-meta').textContent = `Active: ${activeProf.name}`;

    const customSec = document.getElementById('custom-heroes-section');
    const customRow = document.getElementById('custom-heroes-row');
    customRow.innerHTML = '';
    if (Storage.data.customHeroes.length > 0) {
      customSec.style.display = 'block';
      Storage.data.customHeroes.forEach((ch) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `custom-chip ${selectedHero === 'custom' && Storage.data.selectedCustomId === ch.id ? 'active' : ''}`;
        const sw = document.createElement('span');
        sw.className = 'custom-chip-swatch';
        sw.style.background = ch.colors.armor;
        const txt = document.createTextNode(`${ch.name} · ${(CUSTOM_POWERS[ch.power] || CUSTOM_POWERS.plasma).label}`);
        chip.appendChild(sw);
        chip.appendChild(txt);
        chip.addEventListener('click', () => {
          Sound.click();
          Storage.data.selectedHero = 'custom';
          Storage.data.selectedCustomId = ch.id;
          Storage.save();
          Game.setupMenuBackdrop();
          this.renderCharacterScreen();
        });
        customRow.appendChild(chip);
      });
    } else {
      customSec.style.display = 'none';
    }

    Object.values(CHARACTERS).forEach((ch) => {
      const isSelected = selectedHero === ch.id;
      const card = document.createElement('div');
      card.className = `char-card ${isSelected ? (ch.id === 'volt' ? 'selected-volt' : 'selected-shade') : ''}`;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-pressed', String(isSelected));

      const imgPath = ASSET_PATHS[ch.portraitKey];
      const statRow = (label, val) => `
        <div class="stat-row">
          <span>${label}</span>
          <div class="stat-bar-track"><div class="stat-bar-fill ${ch.id === 'shade' ? 'shade' : ''}" style="width:${val}%"></div></div>
          <span class="tabular">${val}</span>
        </div>`;

      card.innerHTML = `
        <div class="char-top">
          <div class="char-portrait-wrap ${ch.id}">
            <img src="${imgPath}" alt="${ch.name}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" />
            <span class="portrait-fallback" style="display:none;">${ch.name[0]}</span>
          </div>
          <div class="char-info">
            <div class="char-name" style="color:${ch.id === 'volt' ? 'var(--volt-bright)' : 'var(--shade-bright)'};">${ch.name}</div>
            <div class="char-role">${ch.role}</div>
            <div class="char-special">Special: <strong>${ch.specialName}</strong></div>
          </div>
        </div>
        <div class="stat-rows">
          ${statRow('Power', ch.stats.power)}
          ${statRow('Speed', ch.stats.speed)}
          ${statRow('Defense', ch.stats.defense)}
          ${statRow('Special', ch.stats.special)}
        </div>
        <div class="skin-selector" data-skins-for="${ch.id}"></div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.skin-btn')) return;
        Sound.click();
        Storage.data.selectedHero = ch.id;
        Storage.save();
        Game.setupMenuBackdrop();
        this.renderCharacterScreen();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          Sound.click();
          Storage.data.selectedHero = ch.id;
          Storage.save();
          Game.setupMenuBackdrop();
          this.renderCharacterScreen();
        }
      });

      const skinWrap = card.querySelector('.skin-selector');
      ch.skins.forEach((sk) => {
        const owned = Storage.data.unlockedSkins.includes(sk.id);
        const active = Storage.data.selectedSkins[ch.id] === sk.id;
        const sBtn = document.createElement('button');
        sBtn.type = 'button';
        sBtn.className = `skin-btn ${active ? 'active' : ''}`;
        sBtn.innerHTML = `<span class="skin-swatch" style="background:${sk.swatch}"></span>${sk.name}${owned ? '' : ` · ${sk.cost}`}`;
        sBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          Sound.unlock();
          if (owned) {
            Storage.data.selectedSkins[ch.id] = sk.id;
            Storage.data.selectedHero = ch.id;
            Storage.save();
            Sound.click();
            Game.setupMenuBackdrop();
            this.renderCharacterScreen();
          } else if (Storage.data.credits >= sk.cost) {
            Storage.data.credits -= sk.cost;
            Storage.data.unlockedSkins.push(sk.id);
            Storage.data.selectedSkins[ch.id] = sk.id;
            Storage.data.selectedHero = ch.id;
            Storage.save();
            Sound.victory();
            this.showToast(`Unlocked ${ch.name} · ${sk.name} armor!`);
            Game.setupMenuBackdrop();
            this.renderCharacterScreen();
          } else {
            Sound.block();
            this.showToast(`Need ${sk.cost} credits to unlock ${sk.name}.`);
          }
        });
        skinWrap.appendChild(sBtn);
      });

      grid.appendChild(card);
    });
  },

  renderDifficultyScreen() {
    const grid = document.getElementById('diff-grid');
    grid.innerHTML = '';
    const activeId = Storage.data.selectedDifficulty;
    const active = DIFFICULTIES[activeId];
    document.getElementById('diff-summary').textContent = `Selected: ${active.name} · ${active.mult.toFixed(2)}× Score Multiplier`;

    Object.values(DIFFICULTIES).forEach((d) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `diff-card ${d.id === activeId ? 'selected' : ''}`;
      btn.innerHTML = `
        <span class="diff-name">${d.name}</span>
        <span class="diff-mult">${d.mult.toFixed(2)}× Score</span>
        <span class="diff-desc">${d.desc}</span>
      `;
      btn.addEventListener('click', () => {
        Sound.click();
        Storage.data.selectedDifficulty = d.id;
        Storage.save();
        this.renderDifficultyScreen();
      });
      grid.appendChild(btn);
    });
  },

  renderLevelsScreen() {
    const grid = document.getElementById('level-grid');
    grid.innerHTML = '';
    LEVELS.forEach((lvl) => {
      const unlocked = lvl.id <= Storage.data.unlockedLevel;
      const stars = Storage.data.levelStars[lvl.id] || 0;
      const arena = ARENAS[lvl.arena];
      const card = document.createElement('button');
      card.type = 'button';
      card.disabled = !unlocked;
      card.className = `level-card ${lvl.boss ? 'boss' : ''}`;
      card.innerHTML = `
        <span class="level-num">${lvl.id}</span>
        <span class="level-stage">${arena.name}</span>
        <span class="level-foe">${lvl.boss ? 'BOSS FIGHT' : lvl.foeTitle}</span>
        <span class="level-stars">${unlocked ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : 'LOCKED'}</span>
      `;
      card.addEventListener('click', () => {
        Sound.click();
        Game.startMatch(lvl.id);
      });
      grid.appendChild(card);
    });
  },

  renderArenasScreen() {
    const grid = document.getElementById('arena-grid');
    grid.innerHTML = '';
    const activeId = Storage.data.selectedArena || 'neon_city';
    document.getElementById('arena-selected-label').textContent = `Selected: ${(ARENAS[activeId] || ARENAS.neon_city).name}`;

    FEATURED_ARENAS.forEach((ar) => {
      Assets.loadKey(ar.assetKey);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `arena-card ${ar.id === activeId ? 'selected' : ''}`;
      const thumb = document.createElement('div');
      thumb.className = 'arena-thumb';
      thumb.style.background = `linear-gradient(135deg, #0b1222, ${ar.tint}55)`;
      const img = document.createElement('img');
      img.src = ASSET_PATHS[ar.assetKey];
      img.alt = ar.name;
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => { img.style.display = 'none'; };
      thumb.appendChild(img);

      const body = document.createElement('div');
      body.className = 'arena-card-body';
      const nm = document.createElement('div');
      nm.className = 'arena-card-name';
      nm.textContent = ar.name;
      const mt = document.createElement('div');
      mt.className = 'arena-card-meta';
      mt.textContent = ar.atmosphere;
      body.appendChild(nm);
      body.appendChild(mt);
      card.appendChild(thumb);
      card.appendChild(body);
      card.addEventListener('click', () => {
        Sound.click();
        Storage.data.selectedArena = ar.id;
        Storage.save();
        Game.customArenaId = ar.id;
        this.renderArenasScreen();
      });
      grid.appendChild(card);
    });
  },

  updateHudMeta() {
    const p1 = Game.p1;
    const p2 = Game.p2;
    if (!p1 || !p2) return;
    document.getElementById('hud-p1-name').textContent = p1.cfg.name;
    document.getElementById('hud-p2-name').textContent = p2.isBoss ? `BOSS ${p2.cfg.name}` : p2.cfg.name;
    document.getElementById('hud-diff-label').textContent = Game.getDiffCfg().name.toUpperCase();

    const setImg = (imgEl, fbEl, fighter) => {
      if (fighter.heroId === 'custom') {
        imgEl.style.display = 'none';
        fbEl.style.display = 'block';
        fbEl.textContent = fighter.cfg.name[0] || 'H';
        fbEl.parentElement.style.background = `linear-gradient(135deg, ${fighter.skin.armorDark}, ${fighter.skin.armor})`;
        return;
      }
      fbEl.parentElement.style.background = '#0f172a';
      imgEl.src = ASSET_PATHS[fighter.cfg.portraitKey];
      imgEl.style.display = 'block';
      fbEl.style.display = 'none';
      fbEl.textContent = fighter.cfg.name[0];
      imgEl.onerror = () => {
        imgEl.style.display = 'none';
        fbEl.style.display = 'block';
      };
    };
    setImg(document.getElementById('hud-p1-img'), document.getElementById('hud-p1-fallback'), p1);
    setImg(document.getElementById('hud-p2-img'), document.getElementById('hud-p2-fallback'), p2);
  },

  updateHud() {
    const p1 = Game.p1;
    const p2 = Game.p2;
    if (!p1 || !p2) return;

    const p1Pct = Math.max(0, (p1.hp / p1.maxHp) * 100);
    const p1Trail = Math.max(0, (p1.displayHp / p1.maxHp) * 100);
    const p2Pct = Math.max(0, (p2.hp / p2.maxHp) * 100);
    const p2Trail = Math.max(0, (p2.displayHp / p2.maxHp) * 100);

    const f1 = document.getElementById('hud-p1-hp-fill');
    f1.style.width = `${p1Pct}%`;
    f1.classList.toggle('low', p1Pct <= 28);
    document.getElementById('hud-p1-hp-trail').style.width = `${p1Trail}%`;
    document.getElementById('hud-p1-hp-text').textContent = `${Math.ceil(p1.hp)} / ${p1.maxHp}`;

    const f2 = document.getElementById('hud-p2-hp-fill');
    f2.style.width = `${p2Pct}%`;
    f2.classList.toggle('low', p2Pct <= 28);
    document.getElementById('hud-p2-hp-trail').style.width = `${p2Trail}%`;
    document.getElementById('hud-p2-hp-text').textContent = `${Math.ceil(p2.hp)} / ${p2.maxHp}`;

    const e1 = document.getElementById('hud-p1-energy');
    e1.style.width = `${p1.energy}%`;
    e1.classList.toggle('ready', p1.energy >= 100);
    document.getElementById('hud-p1-energy-label').textContent = p1.energy >= 100 ? 'SPECIAL READY [L]' : `ENERGY ${Math.floor(p1.energy)}%`;
    document.getElementById('touch-special').classList.toggle('ready', p1.energy >= 100);

    const e2 = document.getElementById('hud-p2-energy');
    e2.style.width = `${p2.energy}%`;
    e2.classList.toggle('ready', p2.energy >= 100);
    document.getElementById('hud-p2-energy-label').textContent = p2.energy >= 100 ? 'SPECIAL READY' : `ENERGY ${Math.floor(p2.energy)}%`;

    document.getElementById('hud-score').textContent = `SCORE ${Game.score.toLocaleString()}`;
    const sec = Math.ceil(Game.roundTimer);
    const timerEl = document.getElementById('hud-timer');
    timerEl.textContent = String(sec).padStart(2, '0');
    timerEl.classList.toggle('urgent', sec <= 15);
    document.getElementById('hud-level-label').textContent = `LVL ${Game.getCurrentLevel().id} · R${Game.roundNum}`;

    for (let i = 0; i < 2; i++) {
      document.getElementById(`p1-pip-${i}`).classList.toggle('won', i < Game.p1Wins);
      document.getElementById(`p2-pip-${i}`).classList.toggle('won', i < Game.p2Wins);
    }
  },

  openVictory(stars, lvl) {
    this.doubleAdUsed = false;
    document.getElementById('victory-sub').textContent = lvl.boss ? 'BOSS DEFEATED · CHAMPION!' : `LEVEL ${lvl.id} CLEARED`;
    document.getElementById('victory-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    document.getElementById('btn-victory-next').style.display = lvl.id < LEVELS.length ? 'inline-flex' : 'none';
    document.getElementById('btn-victory-double').disabled = false;
    document.getElementById('btn-victory-double').textContent = '2× Credits (Ad)';
    document.getElementById('victory-stats').innerHTML = `
      <div class="result-stat-item"><span>Final Score</span><strong>${Game.score.toLocaleString()}</strong></div>
      <div class="result-stat-item"><span>High Score</span><strong>${Storage.data.highScore.toLocaleString()}</strong></div>
      <div class="result-stat-item"><span>Max Combo</span><strong>${Game.matchStats.maxCombo}</strong></div>
      <div class="result-stat-item"><span>Critical Hits</span><strong>${Game.matchStats.crits}</strong></div>
      <div class="result-stat-item"><span>Damage Dealt</span><strong>${Game.matchStats.dmgDealt}</strong></div>
      <div class="result-stat-item"><span>Credits Earned</span><strong>+${Game.matchStats.creditsEarned}</strong></div>
    `;
    this.showScreen('screen-victory');
  },

  openDefeat(lvl) {
    document.getElementById('defeat-sub').textContent = lvl.boss ? 'OVERLORD PREVAILED' : `LEVEL ${lvl.id} · ${lvl.title.toUpperCase()}`;
    document.getElementById('defeat-stats').innerHTML = `
      <div class="result-stat-item"><span>Score</span><strong>${Game.score.toLocaleString()}</strong></div>
      <div class="result-stat-item"><span>Best Score</span><strong>${Storage.data.highScore.toLocaleString()}</strong></div>
      <div class="result-stat-item"><span>Max Combo</span><strong>${Game.matchStats.maxCombo}</strong></div>
      <div class="result-stat-item"><span>Credits</span><strong>+${Game.matchStats.creditsEarned}</strong></div>
    `;
    this.showScreen('screen-defeat');
  },

  bindButtons() {
    const click = (id, fn) => {
      document.getElementById(id).addEventListener('click', () => {
        Sound.unlock();
        Sound.click();
        fn();
      });
    };

    // Main Menu
    click('btn-play', () => Game.startMatch(Storage.data.unlockedLevel));
    click('btn-open-creator', () => { Creator.open(); this.showScreen('screen-creator'); });
    click('btn-open-arenas', () => { this.renderArenasScreen(); this.showScreen('screen-arenas'); });
    click('btn-open-levels', () => { this.renderLevelsScreen(); this.showScreen('screen-levels'); });
    click('btn-open-chars', () => { this.renderCharacterScreen(); this.showScreen('screen-characters'); });
    click('btn-open-diff', () => { this.renderDifficultyScreen(); this.showScreen('screen-difficulty'); });
    click('btn-open-guide', () => { this.returnScreenFromGuide = 'screen-menu'; this.showScreen('screen-instructions'); });
    click('btn-daily-play', () => Game.startMatch(Math.min(Storage.data.unlockedLevel, 5), true));
    click('btn-menu-sound', () => Sound.setEnabled(!Sound.enabled));
    click('btn-menu-touch', () => {
      const order = ['auto', 'on', 'off'];
      const next = order[(order.indexOf(Storage.data.touchMode) + 1) % order.length];
      Storage.data.touchMode = next;
      Storage.save();
      this.syncTouchVisibility();
      this.showToast(`Touch Controls: ${next.toUpperCase()}`);
    });
    click('btn-menu-reward', () => {
      CrazySDK.requestRewardedAd(
        () => {
          Storage.data.credits += 100;
          Storage.save();
          this.syncMenuStats();
          this.showToast('+100 Credits earned!');
        },
        (msg) => this.showToast(msg)
      );
    });

    // Character Creator
    click('btn-creator-back', () => { Creator.close(); this.showScreen('screen-menu'); });
    click('btn-creator-random', () => Creator.randomize());
    click('btn-creator-save', () => Creator.saveCurrent(false));
    click('btn-creator-delete', () => Creator.deleteCurrent());
    click('btn-creator-use-play', () => {
      Creator.saveCurrent(true);
      Creator.close();
      Game.startMatch(Storage.data.unlockedLevel, false, false, Storage.data.selectedArena);
    });
    click('btn-prev-punch', () => Creator.triggerAnim('punch1'));
    click('btn-prev-kick', () => Creator.triggerAnim('kick'));
    click('btn-prev-special', () => Creator.triggerAnim('special'));

    // Arenas
    click('btn-arenas-back', () => this.showScreen('screen-menu'));
    click('btn-arenas-fight', () => Game.startMatch(Storage.data.unlockedLevel, false, false, Storage.data.selectedArena));

    // Characters
    click('btn-chars-back', () => this.showScreen('screen-menu'));
    click('btn-chars-to-creator', () => { Creator.open(); this.showScreen('screen-creator'); });
    click('btn-chars-to-diff', () => { this.renderDifficultyScreen(); this.showScreen('screen-difficulty'); });
    click('btn-chars-fight', () => Game.startMatch(Storage.data.unlockedLevel));

    // Difficulty
    click('btn-diff-back', () => this.showScreen('screen-menu'));
    click('btn-diff-confirm', () => Game.startMatch(Storage.data.unlockedLevel));

    // Instructions
    click('btn-guide-back', () => {
      if (this.returnScreenFromGuide === 'pause') {
        this.showScreen('screen-hud');
        this.showOverlay('screen-pause', true);
      } else {
        this.showScreen('screen-menu');
      }
    });
    click('btn-guide-play', () => Game.startMatch(Storage.data.unlockedLevel));

    // Levels
    click('btn-levels-back', () => this.showScreen('screen-menu'));
    click('btn-levels-chars', () => { this.renderCharacterScreen(); this.showScreen('screen-characters'); });

    // HUD
    click('btn-hud-sound', () => Sound.setEnabled(!Sound.enabled));
    click('btn-hud-pause', () => Game.togglePause());

    // Pause Menu
    click('btn-pause-resume', () => Game.togglePause());
    click('btn-pause-restart', () => {
      this.showOverlay('screen-pause', false);
      Game.startMatch(Game.getCurrentLevel().id, false, false, Game.customArenaId);
    });
    click('btn-pause-guide', () => { this.returnScreenFromGuide = 'pause'; this.showOverlay('screen-pause', false); this.showScreen('screen-instructions'); });
    click('btn-pause-sound', () => Sound.setEnabled(!Sound.enabled));
    click('btn-pause-menu', () => {
      CrazySDK.gameplayStop();
      Game.paused = false;
      Game.setupMenuBackdrop();
      this.showScreen('screen-menu');
      this.syncTouchVisibility();
    });

    // Victory Screen
    click('btn-victory-next', () => {
      const nextLvl = Math.min(LEVELS.length, Game.getCurrentLevel().id + 1);
      CrazySDK.requestMidgameAd(() => Game.startMatch(nextLvl));
    });
    click('btn-victory-double', () => {
      if (this.doubleAdUsed) return;
      CrazySDK.requestRewardedAd(
        () => {
          this.doubleAdUsed = true;
          const bonus = Game.matchStats.creditsEarned;
          Storage.data.credits += bonus;
          Storage.save();
          document.getElementById('btn-victory-double').disabled = true;
          document.getElementById('btn-victory-double').textContent = 'Bonus Claimed';
          this.showToast(`Doubled! +${bonus} bonus Credits`);
        },
        (msg) => this.showToast(msg)
      );
    });
    click('btn-victory-rematch', () => {
      Game.startMatch(Game.getCurrentLevel().id, false, false, Game.customArenaId);
    });
    click('btn-victory-levels', () => { this.renderLevelsScreen(); this.showScreen('screen-levels'); });
    click('btn-victory-menu', () => { Game.setupMenuBackdrop(); this.showScreen('screen-menu'); });

    // Defeat Screen
    click('btn-defeat-retry-ad', () => {
      CrazySDK.requestRewardedAd(
        () => Game.startMatch(Game.getCurrentLevel().id, false, true, Game.customArenaId),
        (msg) => this.showToast(msg)
      );
    });
    click('btn-defeat-rematch', () => {
      CrazySDK.requestMidgameAd(() => Game.startMatch(Game.getCurrentLevel().id, false, false, Game.customArenaId));
    });
    click('btn-defeat-chars', () => { this.renderCharacterScreen(); this.showScreen('screen-characters'); });
    click('btn-defeat-menu', () => { Game.setupMenuBackdrop(); this.showScreen('screen-menu'); });

    window.addEventListener('resize', () => this.syncTouchVisibility());
  }
};

/* =========================================================================
   13. CHARACTER CREATOR (Live Animated Canvas Preview + Save/Edit/Delete)
   ========================================================================= */
const Creator = {
  active: false,
  editingId: null,
  previewFighter: null,
  rafId: null,
  lastTime: 0,
  canvas: null,
  ctx: null,

  getFormProfile() {
    const name = (document.getElementById('cc-name').value || 'NOVA')
      .replace(/[^a-zA-Z0-9 _\-]/g, '').trim().slice(0, 16).toUpperCase() || 'NOVA';
    const power = document.getElementById('cc-power').value;
    const pCfg = CUSTOM_POWERS[power] || CUSTOM_POWERS.plasma;
    return {
      kind: 'custom',
      id: this.editingId || `hero_${Date.now()}`,
      name,
      style: document.getElementById('cc-style').value,
      power,
      costume: document.getElementById('cc-costume').value,
      hair: document.getElementById('cc-hair').value,
      face: document.getElementById('cc-face').value,
      mask: document.getElementById('cc-mask').value,
      colors: {
        armor: document.getElementById('cc-armor').value,
        armorDark: document.getElementById('cc-dark').value,
        trim: document.getElementById('cc-trim').value,
        accent: pCfg.accent,
        glow: document.getElementById('cc-glow').value,
        skin: document.getElementById('cc-skin').value,
        cape: document.getElementById('cc-cape').value
      }
    };
  },

  setFormProfile(p) {
    document.getElementById('cc-name').value = p.name || 'NOVA';
    document.getElementById('cc-style').value = p.style || 'striker';
    document.getElementById('cc-power').value = p.power || 'plasma';
    document.getElementById('cc-costume').value = p.costume || 'tactical';
    document.getElementById('cc-hair').value = p.hair || 'spiky';
    document.getElementById('cc-face').value = p.face || 'visor';
    document.getElementById('cc-mask').value = p.mask || 'half';
    document.getElementById('cc-armor').value = p.colors.armor || '#0f766e';
    document.getElementById('cc-dark').value = p.colors.armorDark || '#111827';
    document.getElementById('cc-trim').value = p.colors.trim || '#f59e0b';
    document.getElementById('cc-glow').value = p.colors.glow || '#5eead4';
    document.getElementById('cc-skin').value = p.colors.skin || '#d8a47f';
    document.getElementById('cc-cape').value = p.colors.cape || '#1e293b';
    this.rebuildPreview();
  },

  rebuildPreview() {
    const prof = this.getFormProfile();
    this.previewFighter = new Fighter('p1', 'volt', null, 160, 1, false, prof);
    this.previewFighter.y = 328;
    this.previewFighter.scale = 1.48;
    const st = (CUSTOM_STYLES[prof.style] || CUSTOM_STYLES.striker).stats;
    const row = (l, v) => `<div class="stat-row"><span>${l}</span><div class="stat-bar-track"><div class="stat-bar-fill" style="width:${v}%;background:${prof.colors.glow};"></div></div><span class="tabular">${v}</span></div>`;
    document.getElementById('creator-stats-preview').innerHTML =
      row('Power', st.power) + row('Speed', st.speed) + row('Defense', st.defense) + row('Special', st.special);
  },

  renderSavedList() {
    const wrap = document.getElementById('creator-saved-list');
    wrap.innerHTML = '';
    if (Storage.data.customHeroes.length === 0) {
      const empty = document.createElement('span');
      empty.style.cssText = 'font-size:12px;color:var(--text-muted);';
      empty.textContent = 'No saved custom heroes yet. Click Save Hero to keep this design.';
      wrap.appendChild(empty);
    } else {
      Storage.data.customHeroes.forEach((ch) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `custom-chip ${this.editingId === ch.id ? 'active' : ''}`;
        btn.style.fontSize = '15px';
        btn.style.padding = '5px 10px';
        const sw = document.createElement('span');
        sw.className = 'custom-chip-swatch';
        sw.style.background = ch.colors.armor;
        btn.appendChild(sw);
        btn.appendChild(document.createTextNode(ch.name));
        btn.addEventListener('click', () => {
          Sound.click();
          this.editingId = ch.id;
          this.setFormProfile(ch);
          document.getElementById('btn-creator-delete').style.display = 'inline-flex';
          this.renderSavedList();
        });
        wrap.appendChild(btn);
      });
    }
    document.getElementById('btn-creator-delete').style.display = this.editingId ? 'inline-flex' : 'none';
  },

  bindInputs() {
    ['cc-name', 'cc-style', 'cc-power', 'cc-costume', 'cc-hair', 'cc-face', 'cc-mask',
      'cc-armor', 'cc-dark', 'cc-trim', 'cc-glow', 'cc-skin', 'cc-cape'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => {
        if (id === 'cc-power') {
          const pCfg = CUSTOM_POWERS[document.getElementById('cc-power').value];
          if (pCfg) document.getElementById('cc-glow').value = pCfg.glow;
        }
        this.rebuildPreview();
      });
    });
  },

  open() {
    this.canvas = document.getElementById('creatorPreviewCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.canvas.width = 320;
    this.canvas.height = 400;
    if (!this.previewFighter) {
      this.bindInputs();
      if (Storage.data.customHeroes.length > 0) {
        const first = Storage.data.customHeroes[0];
        this.editingId = first.id;
        this.setFormProfile(first);
      } else {
        this.rebuildPreview();
      }
    }
    this.renderSavedList();
    this.active = true;
    this.lastTime = performance.now();
    if (!this.rafId) this.loop(this.lastTime);
  },

  close() {
    this.active = false;
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
  },

  triggerAnim(state) {
    if (!this.previewFighter) return;
    this.previewFighter.setState(state);
    if (state === 'special') Sound.special(this.previewFighter.powerId === 'shadow' ? 'shade' : 'volt');
    else if (state === 'kick') Sound.kick();
    else Sound.punch();
  },

  randomize() {
    const names = ['NOVA', 'BLAZE', 'FROST', 'CIPHER', 'VORTEX', 'SOLAR', 'APEX', 'WRAITH'];
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const randHex = () => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    const power = pick(Object.keys(CUSTOM_POWERS));
    this.editingId = null;
    this.setFormProfile({
      kind: 'custom',
      name: pick(names),
      style: pick(Object.keys(CUSTOM_STYLES)),
      power,
      costume: pick(['tactical', 'mech', 'stealth', 'regal', 'vanguard']),
      hair: pick(['spiky', 'swept', 'mohawk', 'long', 'fin', 'none']),
      face: pick(['visor', 'glowing', 'shades', 'fullmask', 'cybereye']),
      mask: pick(['half', 'helm', 'cowl', 'band', 'none']),
      colors: {
        armor: randHex(), armorDark: '#111827', trim: randHex(),
        accent: CUSTOM_POWERS[power].accent, glow: CUSTOM_POWERS[power].glow,
        skin: pick(['#f1c27d', '#d8a47f', '#c68642', '#8d5524', '#e0b695']),
        cape: randHex()
      }
    });
    this.renderSavedList();
  },

  saveCurrent(selectNow = false) {
    const prof = this.getFormProfile();
    const existingIdx = Storage.data.customHeroes.findIndex((h) => h.id === prof.id);
    if (existingIdx !== -1) {
      Storage.data.customHeroes[existingIdx] = prof;
    } else {
      if (Storage.data.customHeroes.length >= 6) {
        UI.showToast('Max 6 custom heroes. Delete one first.');
        return;
      }
      Storage.data.customHeroes.push(prof);
    }
    this.editingId = prof.id;
    if (selectNow || Storage.data.selectedHero === 'custom') {
      Storage.data.selectedHero = 'custom';
      Storage.data.selectedCustomId = prof.id;
    }
    Storage.save();
    Game.setupMenuBackdrop();
    this.renderSavedList();
    UI.showToast(`Saved ${prof.name}!`);
  },

  deleteCurrent() {
    if (!this.editingId) return;
    Storage.data.customHeroes = Storage.data.customHeroes.filter((h) => h.id !== this.editingId);
    if (Storage.data.selectedCustomId === this.editingId) {
      Storage.data.selectedHero = 'volt';
      Storage.data.selectedCustomId = '';
    }
    this.editingId = null;
    Storage.save();
    Game.setupMenuBackdrop();
    this.renderSavedList();
    UI.showToast('Custom hero deleted.');
  },

  loop(now) {
    if (!this.active) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const ctx = this.ctx;
    const f = this.previewFighter;
    if (ctx && f) {
      f.stateTime += dt;
      f.walkCycle += dt * 2.2;
      f.capeWave += dt * 5.5;
      if (f.state === 'punch1' && f.stateTime >= 0.28) f.setState('idle');
      if (f.state === 'kick' && f.stateTime >= 0.42) f.setState('idle');
      if (f.state === 'special' && f.stateTime >= 0.62) f.setState('idle');

      ctx.clearRect(0, 0, 320, 400);
      // Spotlight floor glow
      const grad = ctx.createRadialGradient(160, 340, 12, 160, 340, 120);
      grad.addColorStop(0, f.skin.glow + '55');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 220, 320, 180);

      // Override GROUND_Y draw shadow nicely by translating slightly
      ctx.save();
      ctx.translate(0, 328 - GROUND_Y);
      f.y = GROUND_Y;
      Renderer.drawFighter(ctx, f);
      ctx.restore();
    }
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }
};

/* =========================================================================
   15. BOOT SEQUENCE (Fast Priority Load + Lazy Background Map Preload)
   ========================================================================= */
async function boot() {
  Storage.load();
  Sound.init();
  Renderer.init();
  Effects.initRain();
  Input.init();
  UI.bindButtons();
  UI.syncSoundLabels();
  UI.syncMenuStats();

  requestAnimationFrame((t) => Game.loop(t));

  const bar = document.getElementById('loading-bar');
  const status = document.getElementById('loading-status');
  const setProgress = (pct, msg) => {
    const clamped = Math.round(Math.min(100, Math.max(0, pct)));
    bar.style.width = `${clamped}%`;
    bar.parentElement.setAttribute('aria-valuenow', String(clamped));
    if (msg) status.textContent = msg;
  };

  setProgress(15, 'Connecting services…');
  await CrazySDK.init();

  setProgress(35, 'Loading heroes and arena…');
  await Assets.preloadPriority((frac) => {
    setProgress(35 + frac * 62, frac >= 1 ? 'Ready!' : 'Loading heroes and arena…');
  });

  setProgress(100, 'Ready!');
  CrazySDK.loadingStop();
  Game.setupMenuBackdrop();

  // Lazy-load the remaining 8 arena backdrops in the background after boot
  setTimeout(() => Assets.preloadRemaining(), 200);

  setTimeout(() => {
    UI.showScreen('screen-menu');
    UI.syncTouchVisibility();
  }, 180);
}

document.addEventListener("DOMContentLoaded", boot);
