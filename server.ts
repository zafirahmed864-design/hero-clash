import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

/* =========================================================================
   WORLD & COMBAT CONSTANTS (mirrors client Arena physics for zero desync)
   ========================================================================= */
const WORLD_W = 1280;
const GROUND_Y = 602;
const STAGE_LEFT = 58;
const STAGE_RIGHT = WORLD_W - 58;
const GRAVITY = 2150;
const ROUND_TIME = 99;
const RECONNECT_GRACE_MS = 15000;
const TICK_RATE_MS = 1000 / 60;
const BROADCAST_EVERY_TICKS = 2; // 30 Hz authoritative state snapshots

const VALID_ARENAS = new Set([
  'neon_city',
  'dark_factory',
  'space_station',
  'ancient_temple',
  'frozen_mountain',
  'volcano_arena',
  'underground_club',
  'cyber_arena',
  'rooftop',
  'bridge',
  'citadel'
]);

const VALID_STYLES = new Set(['striker', 'speedster', 'brawler', 'tactician']);
const VALID_POWERS = new Set(['lightning', 'shadow', 'plasma', 'frost', 'fire', 'cosmic']);
const VALID_HAIR = new Set(['none', 'spiky', 'swept', 'mohawk', 'long', 'fin']);
const VALID_FACE = new Set(['visor', 'glowing', 'shades', 'fullmask', 'cybereye']);
const VALID_MASK = new Set(['none', 'half', 'helm', 'cowl', 'band']);
const VALID_COSTUME = new Set(['tactical', 'mech', 'stealth', 'regal', 'vanguard']);
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

const STYLE_MODS: Record<string, { hp: number; speed: number; jump: number; dmg: number; energyGain: number; crit: number }> = {
  striker:   { hp: 100, speed: 400, jump: 825, dmg: 1.0,  energyGain: 1.0,  crit: 0.16 },
  speedster: { hp: 92,  speed: 460, jump: 870, dmg: 0.92, energyGain: 1.05, crit: 0.24 },
  brawler:   { hp: 118, speed: 355, jump: 790, dmg: 1.18, energyGain: 0.92, crit: 0.14 },
  tactician: { hp: 100, speed: 385, jump: 815, dmg: 0.98, energyGain: 1.32, crit: 0.18 }
};

interface SanitizedProfile {
  kind: 'volt' | 'shade' | 'custom';
  id: string;
  name: string;
  style: string;
  power: string;
  hair: string;
  face: string;
  mask: string;
  costume: string;
  colors: {
    armor: string;
    armorDark: string;
    trim: string;
    accent: string;
    glow: string;
    skin: string;
    cape: string;
  };
}

interface InputState {
  left: boolean;
  right: boolean;
  block: boolean;
  jump: boolean;
  punch: boolean;
  kick: boolean;
  special: boolean;
}

interface Projectile {
  id: number;
  owner: 'p1' | 'p2';
  power: string;
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  dmg: number;
  kbX: number;
  kbY: number;
  color: string;
  glow: string;
  life: number;
  hit: boolean;
}

interface ServerFighter {
  slot: 'p1' | 'p2';
  profile: SanitizedProfile;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  maxHp: number;
  hp: number;
  energy: number;
  state: 'idle' | 'walk' | 'jump' | 'block' | 'punch1' | 'punch2' | 'kick' | 'special' | 'hit' | 'knockdown' | 'victory';
  stateTime: number;
  attackHit: boolean;
  specialSpawned: boolean;
  comboStep: number;
  comboWindow: number;
  comboCount: number;
  comboResetTimer: number;
  invulnTimer: number;
  input: InputState;
  prevInput: { jump: boolean; punch: boolean; kick: boolean; special: boolean };
  stats: { dmg: number; speed: number; jump: number; energyGain: number; crit: number };
}

interface ClientConn {
  ws: WebSocket;
  id: string;
  token: string;
  roomCode: string | null;
  slot: 'p1' | 'p2' | null;
  profile: SanitizedProfile;
  msgCount: number;
  windowStart: number;
}

interface PlayerSlot {
  id: string;
  token: string;
  conn: ClientConn | null;
  disconnectedAt: number | null;
  profile: SanitizedProfile;
  rematchReady: boolean;
}

interface Room {
  code: string;
  isPrivate: boolean;
  arena: string;
  status: 'waiting' | 'intro' | 'fighting' | 'round_over' | 'match_over';
  roundNum: number;
  p1Wins: number;
  p2Wins: number;
  roundTimer: number;
  phaseTimer: number;
  hitstop: number;
  ticks: number;
  nextProjId: number;
  players: { p1: PlayerSlot | null; p2: PlayerSlot | null };
  fighters: { p1: ServerFighter | null; p2: ServerFighter | null };
  projectiles: Projectile[];
  lastActivity: number;
  pausedByDisconnect: boolean;
  events: Array<Record<string, unknown>>;
}

function cleanColor(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_RE.test(val) ? val : fallback;
}

function cleanName(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[^a-zA-Z0-9 _\-]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned.toUpperCase() : fallback;
}

function sanitizeProfile(raw: unknown): SanitizedProfile {
  const obj = (raw && typeof raw === 'object') ? (raw as Record<string, unknown>) : {};
  const kind = obj.kind === 'shade' ? 'shade' : (obj.kind === 'custom' ? 'custom' : 'volt');

  if (kind === 'volt') {
    const c = (obj.colors && typeof obj.colors === 'object') ? (obj.colors as Record<string, unknown>) : {};
    return {
      kind: 'volt',
      id: 'volt',
      name: cleanName(obj.name, 'VOLT'),
      style: 'striker',
      power: 'lightning',
      hair: 'fin',
      face: 'visor',
      mask: 'helm',
      costume: 'tactical',
      colors: {
        armor: cleanColor(c.armor, '#1d4ed8'),
        armorDark: cleanColor(c.armorDark, '#102454'),
        trim: cleanColor(c.trim, '#cbd5e1'),
        accent: cleanColor(c.accent, '#38bdf8'),
        glow: cleanColor(c.glow, '#7dd3fc'),
        skin: cleanColor(c.skin, '#e0b695'),
        cape: cleanColor(c.cape, '#0ea5e9')
      }
    };
  }

  if (kind === 'shade') {
    const c = (obj.colors && typeof obj.colors === 'object') ? (obj.colors as Record<string, unknown>) : {};
    return {
      kind: 'shade',
      id: 'shade',
      name: cleanName(obj.name, 'SHADE'),
      style: 'brawler',
      power: 'shadow',
      hair: 'none',
      face: 'visor',
      mask: 'cowl',
      costume: 'regal',
      colors: {
        armor: cleanColor(c.armor, '#262b36'),
        armorDark: cleanColor(c.armorDark, '#11141a'),
        trim: cleanColor(c.trim, '#dc2626'),
        accent: cleanColor(c.accent, '#f87171'),
        glow: cleanColor(c.glow, '#ef4444'),
        skin: cleanColor(c.skin, '#c99c7c'),
        cape: cleanColor(c.cape, '#191d26')
      }
    };
  }

  const c = (obj.colors && typeof obj.colors === 'object') ? (obj.colors as Record<string, unknown>) : {};
  const style = typeof obj.style === 'string' && VALID_STYLES.has(obj.style) ? obj.style : 'striker';
  const power = typeof obj.power === 'string' && VALID_POWERS.has(obj.power) ? obj.power : 'plasma';
  return {
    kind: 'custom',
    id: typeof obj.id === 'string' ? obj.id.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 24) : 'custom_hero',
    name: cleanName(obj.name, 'HERO'),
    style,
    power,
    hair: typeof obj.hair === 'string' && VALID_HAIR.has(obj.hair) ? obj.hair : 'spiky',
    face: typeof obj.face === 'string' && VALID_FACE.has(obj.face) ? obj.face : 'visor',
    mask: typeof obj.mask === 'string' && VALID_MASK.has(obj.mask) ? obj.mask : 'half',
    costume: typeof obj.costume === 'string' && VALID_COSTUME.has(obj.costume) ? obj.costume : 'tactical',
    colors: {
      armor: cleanColor(c.armor, '#0f766e'),
      armorDark: cleanColor(c.armorDark, '#111827'),
      trim: cleanColor(c.trim, '#f59e0b'),
      accent: cleanColor(c.accent, '#2dd4bf'),
      glow: cleanColor(c.glow, '#5eead4'),
      skin: cleanColor(c.skin, '#d8a47f'),
      cape: cleanColor(c.cape, '#1e293b')
    }
  };
}

function createServerFighter(slot: 'p1' | 'p2', profile: SanitizedProfile): ServerFighter {
  const mods = STYLE_MODS[profile.style] || STYLE_MODS.striker;
  const maxHp = profile.kind === 'shade' ? 108 : mods.hp;
  return {
    slot,
    profile,
    x: slot === 'p1' ? 340 : WORLD_W - 340,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: slot === 'p1' ? 1 : -1,
    onGround: true,
    maxHp,
    hp: maxHp,
    energy: 0,
    state: 'idle',
    stateTime: 0,
    attackHit: false,
    specialSpawned: false,
    comboStep: 0,
    comboWindow: 0,
    comboCount: 0,
    comboResetTimer: 0,
    invulnTimer: 0,
    input: { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: false },
    prevInput: { jump: false, punch: false, kick: false, special: false },
    stats: { dmg: mods.dmg, speed: mods.speed, jump: mods.jump, energyGain: mods.energyGain, crit: mods.crit }
  };
}

function makeRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return code;
}

function rectsOverlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function sendJson(ws: WebSocket | null | undefined, payload: Record<string, unknown>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // ignore closed socket race
  }
}

/* =========================================================================
   ROOM & MATCHMAKING STATE
   ========================================================================= */
const rooms = new Map<string, Room>();
const clients = new Set<ClientConn>();
const quickQueue: ClientConn[] = [];

function broadcastRoom(room: Room, payload: Record<string, unknown>): void {
  if (room.players.p1?.conn) sendJson(room.players.p1.conn.ws, payload);
  if (room.players.p2?.conn) sendJson(room.players.p2.conn.ws, payload);
}

function startRoomMatch(room: Room): void {
  if (!room.players.p1 || !room.players.p2) return;
  room.players.p1.rematchReady = false;
  room.players.p2.rematchReady = false;
  room.roundNum = 1;
  room.p1Wins = 0;
  room.p2Wins = 0;
  room.pausedByDisconnect = false;
  room.lastActivity = Date.now();
  room.fighters.p1 = createServerFighter('p1', room.players.p1.profile);
  room.fighters.p2 = createServerFighter('p2', room.players.p2.profile);
  beginRoomRound(room, 0, 0);

  broadcastRoom(room, {
    type: 'match_start',
    code: room.code,
    arena: room.arena,
    p1: room.players.p1.profile,
    p2: room.players.p2.profile
  });
}

function beginRoomRound(room: Room, p1Energy: number, p2Energy: number): void {
  const f1 = room.fighters.p1;
  const f2 = room.fighters.p2;
  if (!f1 || !f2) return;
  f1.x = 340; f1.y = GROUND_Y; f1.vx = 0; f1.vy = 0; f1.facing = 1; f1.onGround = true;
  f1.hp = f1.maxHp; f1.energy = p1Energy; f1.state = 'idle'; f1.stateTime = 0;
  f1.comboCount = 0; f1.comboStep = 0; f1.invulnTimer = 0; f1.attackHit = false; f1.specialSpawned = false;

  f2.x = WORLD_W - 340; f2.y = GROUND_Y; f2.vx = 0; f2.vy = 0; f2.facing = -1; f2.onGround = true;
  f2.hp = f2.maxHp; f2.energy = p2Energy; f2.state = 'idle'; f2.stateTime = 0;
  f2.comboCount = 0; f2.comboStep = 0; f2.invulnTimer = 0; f2.attackHit = false; f2.specialSpawned = false;

  room.projectiles = [];
  room.roundTimer = ROUND_TIME;
  room.status = 'intro';
  room.phaseTimer = 1.45;
  room.hitstop = 0;
  room.events.push({ kind: 'round_intro', round: room.roundNum });
}

function removeFromQueue(conn: ClientConn): void {
  const idx = quickQueue.indexOf(conn);
  if (idx !== -1) quickQueue.splice(idx, 1);
}

function leaveRoom(conn: ClientConn, notify = true): void {
  removeFromQueue(conn);
  if (!conn.roomCode) return;
  const room = rooms.get(conn.roomCode);
  const prevSlot = conn.slot;
  conn.roomCode = null;
  conn.slot = null;
  if (!room || !prevSlot) return;

  if (room.status === 'waiting' || room.status === 'match_over') {
    room.players[prevSlot] = null;
    if (!room.players.p1 && !room.players.p2) {
      rooms.delete(room.code);
    } else {
      const remaining = room.players.p1 || room.players.p2;
      if (remaining?.conn && notify) {
        sendJson(remaining.conn.ws, {
          type: 'opponent_left',
          reason: room.status === 'match_over' ? 'Opponent left after the match.' : 'Opponent left the lobby.'
        });
      }
    }
    return;
  }

  // Active match: forfeit immediately on explicit leave
  const otherSlot = prevSlot === 'p1' ? 'p2' : 'p1';
  const other = room.players[otherSlot];
  room.players[prevSlot] = null;
  if (other?.conn && notify) {
    sendJson(other.conn.ws, {
      type: 'match_over',
      winner: otherSlot,
      reason: 'forfeit',
      p1Wins: room.p1Wins,
      p2Wins: room.p2Wins
    });
  }
  room.status = 'match_over';
  if (!other?.conn) rooms.delete(room.code);
}

function setFighterState(f: ServerFighter, next: ServerFighter['state']): void {
  if (f.state === next) return;
  f.state = next;
  f.stateTime = 0;
  f.attackHit = false;
  f.specialSpawned = false;
}

function canAct(f: ServerFighter): boolean {
  return f.state === 'idle' || f.state === 'walk' || f.state === 'jump' || f.state === 'block';
}

function getHitbox(f: ServerFighter): { x: number; y: number; w: number; h: number; dmg: number; kbX: number; kbY: number; hitstop: number; bonusCrit: number; move: string } | null {
  if (f.attackHit) return null;
  if (f.state === 'punch1' && f.stateTime >= 0.08 && f.stateTime <= 0.19) {
    return {
      x: f.facing === 1 ? f.x + 12 : f.x - 108, y: f.y - 122, w: 96, h: 42,
      dmg: 9 * f.stats.dmg, kbX: 195, kbY: -40, hitstop: 0.042, bonusCrit: 0, move: 'punch'
    };
  }
  if (f.state === 'punch2' && f.stateTime >= 0.09 && f.stateTime <= 0.21) {
    return {
      x: f.facing === 1 ? f.x + 14 : f.x - 118, y: f.y - 126, w: 104, h: 46,
      dmg: 13 * f.stats.dmg, kbX: 255, kbY: -120, hitstop: 0.052, bonusCrit: 0, move: 'punch'
    };
  }
  if (f.state === 'kick' && f.stateTime >= 0.11 && f.stateTime <= 0.27) {
    const fin = f.comboStep >= 3;
    return {
      x: f.facing === 1 ? f.x + 10 : f.x - 134, y: f.y - 110, w: 124, h: 56,
      dmg: (fin ? 19 : 14) * f.stats.dmg, kbX: fin ? 420 : 320, kbY: fin ? -270 : -150,
      hitstop: fin ? 0.075 : 0.058, bonusCrit: (!f.onGround || fin) ? 0.22 : 0, move: 'kick'
    };
  }
  return null;
}

function getHurtbox(f: ServerFighter) {
  return { x: f.x - 33, y: f.y - 148, w: 66, h: 148 };
}

function applyHit(room: Room, atk: ServerFighter, def: ServerFighter, rawDmg: number, kbX: number, kbY: number, fromFacing: number, isSpecial: boolean, bonusCrit: number): void {
  if (def.invulnTimer > 0 || def.state === 'knockdown') return;
  const blocking = def.state === 'block' && def.onGround && !isSpecial;
  let dmg = rawDmg;
  let isCrit = false;

  if (blocking) {
    dmg = Math.max(1, Math.round(dmg * 0.22));
    def.hp = Math.max(0, def.hp - dmg);
    def.vx = fromFacing * (kbX * 0.34);
    def.energy = Math.min(100, def.energy + 9 * def.stats.energyGain);
    atk.energy = Math.min(100, atk.energy + 6 * atk.stats.energyGain);
    room.events.push({ kind: 'hit', target: def.slot, x: def.x, y: def.y - 98, dmg, blocked: true, isCrit: false, combo: 0, color: '#cbd5e1' });
    return;
  }

  if (isSpecial) {
    isCrit = true;
  } else if (Math.random() < atk.stats.crit + bonusCrit) {
    dmg *= 1.55;
    isCrit = true;
  }

  dmg = Math.max(1, Math.round(dmg));
  def.hp = Math.max(0, def.hp - dmg);
  def.energy = Math.min(100, def.energy + 10 * def.stats.energyGain);
  atk.energy = Math.min(100, atk.energy + (isSpecial ? 0 : 14 * atk.stats.energyGain));

  atk.comboCount++;
  atk.comboResetTimer = 1.6;
  def.vx = fromFacing * kbX;

  if (def.hp <= 0) {
    def.vy = -420;
    def.onGround = false;
    setFighterState(def, 'knockdown');
    def.invulnTimer = 2.0;
  } else if (isSpecial || kbY <= -240) {
    def.vy = kbY;
    def.onGround = false;
    setFighterState(def, 'hit');
  } else {
    setFighterState(def, 'hit');
  }

  room.events.push({
    kind: 'hit',
    target: def.slot,
    attacker: atk.slot,
    x: def.x,
    y: def.y - 98,
    dmg,
    blocked: false,
    isCrit,
    isSpecial,
    combo: atk.comboCount,
    color: atk.profile.colors.glow
  });
}

function updateFighterPhysics(room: Room, f: ServerFighter, opp: ServerFighter, dt: number): void {
  f.stateTime += dt;
  if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  if (f.comboWindow > 0) f.comboWindow = Math.max(0, f.comboWindow - dt);
  if (f.comboResetTimer > 0) {
    f.comboResetTimer -= dt;
    if (f.comboResetTimer <= 0) f.comboCount = 0;
  }

  if (canAct(f) && Math.abs(opp.x - f.x) > 12) {
    f.facing = opp.x >= f.x ? 1 : -1;
  }

  if (f.state === 'special' && !f.specialSpawned && f.stateTime >= 0.22) {
    f.specialSpawned = true;
    const pow = f.profile.power;
    if (pow === 'shadow') {
      const target = opp.x - f.facing * 125;
      f.x = Math.max(STAGE_LEFT + 32, Math.min(STAGE_RIGHT - 32, Math.abs(target - f.x) < 380 ? target : f.x + f.facing * 240));
    }
    const isFast = pow === 'lightning' || pow === 'frost';
    room.projectiles.push({
      id: room.nextProjId++,
      owner: f.slot,
      power: pow,
      x: f.x + f.facing * 48,
      y: f.y - 88,
      vx: f.facing * (isFast ? 840 : 690),
      w: pow === 'shadow' ? 130 : 118,
      h: pow === 'shadow' ? 110 : 62,
      dmg: Math.round(26 * f.stats.dmg),
      kbX: 500,
      kbY: -310,
      color: f.profile.colors.accent,
      glow: f.profile.colors.glow,
      life: 1.4,
      hit: false
    });
    room.events.push({ kind: 'special_cast', slot: f.slot, power: pow, x: f.x, y: f.y - 90, glow: f.profile.colors.glow });
  }

  if (f.state === 'punch1' && f.stateTime >= 0.26) setFighterState(f, f.onGround ? 'idle' : 'jump');
  else if (f.state === 'punch2' && f.stateTime >= 0.30) setFighterState(f, f.onGround ? 'idle' : 'jump');
  else if (f.state === 'kick' && f.stateTime >= 0.38) setFighterState(f, f.onGround ? 'idle' : 'jump');
  else if (f.state === 'special' && f.stateTime >= 0.56) setFighterState(f, f.onGround ? 'idle' : 'jump');
  else if (f.state === 'hit' && f.stateTime >= 0.30 && f.onGround) setFighterState(f, 'idle');

  if (!f.onGround) f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;

  if (f.state !== 'walk') {
    const drag = f.onGround ? 12 : 2.2;
    f.vx *= Math.max(0, 1 - drag * dt);
  }

  if (f.y >= GROUND_Y) {
    f.y = GROUND_Y;
    f.vy = 0;
    f.onGround = true;
    if (f.state === 'jump') setFighterState(f, 'idle');
  }
  if (f.x < STAGE_LEFT) { f.x = STAGE_LEFT; if (f.vx < 0) f.vx = 0; }
  if (f.x > STAGE_RIGHT) { f.x = STAGE_RIGHT; if (f.vx > 0) f.vx = 0; }
}

function processFighterInput(f: ServerFighter, room: Room): void {
  const inp = f.input;
  const edgeJump = inp.jump && !f.prevInput.jump;
  const edgePunch = inp.punch && !f.prevInput.punch;
  const edgeKick = inp.kick && !f.prevInput.kick;
  const edgeSpecial = inp.special && !f.prevInput.special;
  f.prevInput = { jump: inp.jump, punch: inp.punch, kick: inp.kick, special: inp.special };

  if (canAct(f)) {
    if (edgeSpecial && f.energy >= 100) {
      f.energy = 0;
      setFighterState(f, 'special');
      f.vx = 0;
      f.invulnTimer = 0.28;
      room.events.push({ kind: 'special_start', slot: f.slot, power: f.profile.power, x: f.x, y: f.y - 110, glow: f.profile.colors.glow });
    } else if (edgeKick) {
      setFighterState(f, 'kick');
      f.comboStep = f.onGround ? 1 : 2;
      f.comboWindow = 0;
      f.vx = f.facing * (f.onGround ? 165 : 195);
    } else if (edgePunch) {
      setFighterState(f, 'punch1');
      f.comboStep = 1;
      f.comboWindow = 0.36;
      f.vx = f.facing * 115;
    } else if (edgeJump && f.onGround) {
      f.vy = -f.stats.jump;
      f.onGround = false;
      setFighterState(f, 'jump');
      room.events.push({ kind: 'jump', slot: f.slot });
    } else if (inp.block && f.onGround) {
      setFighterState(f, 'block');
      f.vx = 0;
    } else if (inp.left && !inp.right) {
      f.vx = -f.stats.speed;
      if (f.onGround) setFighterState(f, 'walk');
    } else if (inp.right && !inp.left) {
      f.vx = f.stats.speed;
      if (f.onGround) setFighterState(f, 'walk');
    } else if (f.onGround) {
      f.vx = 0;
      setFighterState(f, 'idle');
    }
  } else {
    // Allow crisp 1-2-3 combo chaining
    if (edgePunch && f.state === 'punch1' && f.stateTime > 0.12 && f.comboWindow > 0) {
      setFighterState(f, 'punch2');
      f.comboStep = 2;
      f.comboWindow = 0.34;
      f.vx = f.facing * 185;
    } else if (edgeKick && ((f.state === 'punch2' && f.stateTime > 0.14 && f.comboWindow > 0) || (f.state === 'punch1' && f.stateTime > 0.14))) {
      setFighterState(f, 'kick');
      f.comboStep = f.state === 'punch2' ? 3 : 2;
      f.comboWindow = 0;
      f.vx = f.facing * 240;
    }
  }
}

function tickRoom(room: Room, dt: number): void {
  const now = Date.now();
  // Clean up expired disconnected rooms
  if (room.pausedByDisconnect) {
    const p1Dead = room.players.p1?.disconnectedAt && now - room.players.p1.disconnectedAt > RECONNECT_GRACE_MS;
    const p2Dead = room.players.p2?.disconnectedAt && now - room.players.p2.disconnectedAt > RECONNECT_GRACE_MS;
    if (p1Dead || p2Dead) {
      const winner: 'p1' | 'p2' = p1Dead ? 'p2' : 'p1';
      room.status = 'match_over';
      room.pausedByDisconnect = false;
      broadcastRoom(room, { type: 'match_over', winner, reason: 'disconnect', p1Wins: room.p1Wins, p2Wins: room.p2Wins });
    }
    return;
  }

  const f1 = room.fighters.p1;
  const f2 = room.fighters.p2;
  if (!f1 || !f2) return;

  if (room.status === 'intro') {
    room.phaseTimer -= dt;
    if (room.phaseTimer <= 0.45 && room.phaseTimer + dt > 0.45) {
      room.events.push({ kind: 'banner', text: 'FIGHT!', color: '#fde047' });
    }
    if (room.phaseTimer <= 0) {
      room.status = 'fighting';
    }
  } else if (room.status === 'fighting') {
    if (room.hitstop > 0) {
      room.hitstop = Math.max(0, room.hitstop - dt);
    } else {
      processFighterInput(f1, room);
      processFighterInput(f2, room);
      updateFighterPhysics(room, f1, f2, dt);
      updateFighterPhysics(room, f2, f1, dt);

      // Melee collision
      const pairs: [ServerFighter, ServerFighter][] = [[f1, f2], [f2, f1]];
      for (const [atk, def] of pairs) {
        const hb = getHitbox(atk);
        if (hb && rectsOverlap(hb, getHurtbox(def))) {
          atk.attackHit = true;
          room.hitstop = Math.max(room.hitstop, hb.hitstop);
          applyHit(room, atk, def, hb.dmg, hb.kbX, hb.kbY, atk.facing, false, hb.bonusCrit);
        }
      }

      // Projectiles
      for (let i = room.projectiles.length - 1; i >= 0; i--) {
        const pr = room.projectiles[i];
        pr.x += pr.vx * dt;
        pr.life -= dt;
        if (pr.life <= 0 || pr.x < -160 || pr.x > WORLD_W + 160) {
          room.projectiles.splice(i, 1);
          continue;
        }
        const atk = pr.owner === 'p1' ? f1 : f2;
        const def = pr.owner === 'p1' ? f2 : f1;
        const pBox = { x: pr.x - pr.w * 0.45, y: pr.y - pr.h * 0.45, w: pr.w * 0.9, h: pr.h * 0.9 };
        if (!pr.hit && rectsOverlap(pBox, getHurtbox(def))) {
          pr.hit = true;
          room.hitstop = 0.085;
          applyHit(room, atk, def, pr.dmg, pr.kbX, pr.kbY, Math.sign(pr.vx), true, 0);
          room.projectiles.splice(i, 1);
        }
      }

      // Separation push
      const dx = f2.x - f1.x;
      if (Math.abs(dx) < 66 && Math.abs(f1.y - f2.y) < 90) {
        const push = (66 - Math.abs(dx)) * 0.5;
        const sgn = dx >= 0 ? 1 : -1;
        f1.x = Math.max(STAGE_LEFT, f1.x - sgn * push);
        f2.x = Math.min(STAGE_RIGHT, f2.x + sgn * push);
      }

      room.roundTimer = Math.max(0, room.roundTimer - dt);

      if (f2.hp <= 0 || f1.hp <= 0 || room.roundTimer <= 0) {
        const winner: 'p1' | 'p2' = f2.hp <= 0 ? 'p1' : (f1.hp <= 0 ? 'p2' : (f1.hp >= f2.hp ? 'p1' : 'p2'));
        const reason = (f1.hp > 0 && f2.hp > 0) ? 'TIME' : 'KO';
        const winF = winner === 'p1' ? f1 : f2;
        setFighterState(winF, 'victory');
        if (winner === 'p1') room.p1Wins++; else room.p2Wins++;
        room.status = 'round_over';
        room.phaseTimer = 1.9;
        room.events.push({ kind: 'round_over', winner, reason, perfect: winF.hp >= winF.maxHp, round: room.roundNum });
      }
    }
  } else if (room.status === 'round_over') {
    updateFighterPhysics(room, f1, f2, dt);
    updateFighterPhysics(room, f2, f1, dt);
    room.phaseTimer -= dt;
    if (room.phaseTimer <= 0) {
      if (room.p1Wins >= 2 || room.p2Wins >= 2) {
        room.status = 'match_over';
        const winner: 'p1' | 'p2' = room.p1Wins >= 2 ? 'p1' : 'p2';
        broadcastRoom(room, { type: 'match_over', winner, reason: 'ko', p1Wins: room.p1Wins, p2Wins: room.p2Wins });
      } else {
        room.roundNum++;
        beginRoomRound(room, Math.min(100, f1.energy + 20), Math.min(100, f2.energy + 20));
      }
    }
  }

  room.ticks++;
  if (room.ticks % BROADCAST_EVERY_TICKS === 0 || room.events.length > 0) {
    const eventsToSend = room.events.splice(0, room.events.length);
    const snap = {
      type: 'state',
      status: room.status,
      round: room.roundNum,
      timer: Number(room.roundTimer.toFixed(1)),
      p1Wins: room.p1Wins,
      p2Wins: room.p2Wins,
      p1: {
        x: Math.round(f1.x * 10) / 10, y: Math.round(f1.y * 10) / 10,
        vx: Math.round(f1.vx), facing: f1.facing, hp: Math.ceil(f1.hp), maxHp: f1.maxHp,
        energy: Math.floor(f1.energy), state: f1.state, st: Number(f1.stateTime.toFixed(3)),
        combo: f1.comboCount
      },
      p2: {
        x: Math.round(f2.x * 10) / 10, y: Math.round(f2.y * 10) / 10,
        vx: Math.round(f2.vx), facing: f2.facing, hp: Math.ceil(f2.hp), maxHp: f2.maxHp,
        energy: Math.floor(f2.energy), state: f2.state, st: Number(f2.stateTime.toFixed(3)),
        combo: f2.comboCount
      },
      projectiles: room.projectiles.map((p) => ({
        id: p.id, owner: p.owner, power: p.power, x: Math.round(p.x), y: Math.round(p.y),
        vx: p.vx, w: p.w, h: p.h, color: p.color, glow: p.glow
      })),
      events: eventsToSend
    };
    broadcastRoom(room, snap);
  }
}

/* =========================================================================
   HTTP + WEBSOCKET SERVER BOOTSTRAP
   ========================================================================= */
async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      onlinePlayers: clients.size,
      activeRooms: rooms.size,
      queuedPlayers: quickQueue.length
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const publicDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : path.resolve(__dirname, 'dist');
    app.use(express.static(publicDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    const conn: ClientConn = {
      ws,
      id: crypto.randomUUID(),
      token: crypto.randomBytes(16).toString('hex'),
      roomCode: null,
      slot: null,
      profile: sanitizeProfile({ kind: 'volt' }),
      msgCount: 0,
      windowStart: Date.now()
    };
    clients.add(conn);
    sendJson(ws, { type: 'welcome', id: conn.id, token: conn.token, online: clients.size });

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - conn.windowStart > 1000) {
        conn.windowStart = now;
        conn.msgCount = 0;
      }
      if (++conn.msgCount > 90) return; // rate limit

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
        if (!msg || typeof msg !== 'object') return;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'ping') {
        sendJson(ws, { type: 'pong', online: clients.size });
        return;
      }

      if (type === 'quick_match') {
        leaveRoom(conn, true);
        conn.profile = sanitizeProfile(msg.profile);
        const preferredArena = typeof msg.arena === 'string' && VALID_ARENAS.has(msg.arena) ? msg.arena : 'neon_city';

        // Clean stale sockets in queue
        while (quickQueue.length > 0 && quickQueue[0].ws.readyState !== WebSocket.OPEN) {
          quickQueue.shift();
        }

        if (quickQueue.length > 0 && quickQueue[0] !== conn) {
          const opp = quickQueue.shift()!;
          let code = makeRoomCode();
          while (rooms.has(code)) code = makeRoomCode();

          const room: Room = {
            code,
            isPrivate: false,
            arena: preferredArena,
            status: 'waiting',
            roundNum: 1, p1Wins: 0, p2Wins: 0, roundTimer: ROUND_TIME,
            phaseTimer: 0, hitstop: 0, ticks: 0, nextProjId: 1,
            players: {
              p1: { id: opp.id, token: opp.token, conn: opp, disconnectedAt: null, profile: opp.profile, rematchReady: false },
              p2: { id: conn.id, token: conn.token, conn, disconnectedAt: null, profile: conn.profile, rematchReady: false }
            },
            fighters: { p1: null, p2: null },
            projectiles: [],
            lastActivity: now,
            pausedByDisconnect: false,
            events: []
          };
          rooms.set(code, room);
          opp.roomCode = code; opp.slot = 'p1';
          conn.roomCode = code; conn.slot = 'p2';
          sendJson(opp.ws, { type: 'joined_room', code, slot: 'p1', arena: room.arena, isPrivate: false });
          sendJson(conn.ws, { type: 'joined_room', code, slot: 'p2', arena: room.arena, isPrivate: false });
          startRoomMatch(room);
        } else {
          if (!quickQueue.includes(conn)) quickQueue.push(conn);
          sendJson(ws, { type: 'queued', position: quickQueue.length, online: clients.size });
        }
        return;
      }

      if (type === 'cancel_queue') {
        removeFromQueue(conn);
        sendJson(ws, { type: 'queue_cancelled' });
        return;
      }

      if (type === 'create_room') {
        leaveRoom(conn, true);
        conn.profile = sanitizeProfile(msg.profile);
        const arena = typeof msg.arena === 'string' && VALID_ARENAS.has(msg.arena) ? msg.arena : 'neon_city';
        let code = makeRoomCode();
        while (rooms.has(code)) code = makeRoomCode();

        const room: Room = {
          code,
          isPrivate: true,
          arena,
          status: 'waiting',
          roundNum: 1, p1Wins: 0, p2Wins: 0, roundTimer: ROUND_TIME,
          phaseTimer: 0, hitstop: 0, ticks: 0, nextProjId: 1,
          players: {
            p1: { id: conn.id, token: conn.token, conn, disconnectedAt: null, profile: conn.profile, rematchReady: false },
            p2: null
          },
          fighters: { p1: null, p2: null },
          projectiles: [],
          lastActivity: now,
          pausedByDisconnect: false,
          events: []
        };
        rooms.set(code, room);
        conn.roomCode = code;
        conn.slot = 'p1';
        sendJson(ws, { type: 'room_created', code, slot: 'p1', arena });
        return;
      }

      if (type === 'join_room') {
        const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room_error', message: `Room "${code}" not found.` });
          return;
        }
        // Check reconnect by token first
        if (typeof msg.token === 'string') {
          for (const sl of ['p1', 'p2'] as const) {
            const p = room.players[sl];
            if (p && p.token === msg.token && p.disconnectedAt) {
              p.conn = conn;
              p.disconnectedAt = null;
              conn.roomCode = code;
              conn.slot = sl;
              conn.id = p.id;
              conn.token = p.token;
              room.pausedByDisconnect = false;
              room.lastActivity = now;
              broadcastRoom(room, { type: 'opponent_reconnected', slot: sl });
              sendJson(ws, {
                type: 'reconnected', code, slot: sl, arena: room.arena,
                p1: room.players.p1?.profile, p2: room.players.p2?.profile
              });
              return;
            }
          }
        }
        if (room.status !== 'waiting' || room.players.p2) {
          sendJson(ws, { type: 'room_error', message: room.status === 'waiting' ? 'Room is already full.' : 'Match has already started.' });
          return;
        }
        leaveRoom(conn, true);
        conn.profile = sanitizeProfile(msg.profile);
        room.players.p2 = { id: conn.id, token: conn.token, conn, disconnectedAt: null, profile: conn.profile, rematchReady: false };
        conn.roomCode = code;
        conn.slot = 'p2';
        room.lastActivity = now;
        sendJson(ws, { type: 'joined_room', code, slot: 'p2', arena: room.arena, isPrivate: room.isPrivate });
        startRoomMatch(room);
        return;
      }

      if (type === 'set_arena' && conn.roomCode && conn.slot === 'p1') {
        const room = rooms.get(conn.roomCode);
        if (room && room.status === 'waiting' && typeof msg.arena === 'string' && VALID_ARENAS.has(msg.arena)) {
          room.arena = msg.arena;
          room.lastActivity = now;
          broadcastRoom(room, { type: 'arena_changed', arena: room.arena });
        }
        return;
      }

      if (type === 'input' && conn.roomCode && conn.slot) {
        const room = rooms.get(conn.roomCode);
        const f = room?.fighters[conn.slot];
        if (room && f && room.status === 'fighting') {
          f.input.left = Boolean(msg.left);
          f.input.right = Boolean(msg.right);
          f.input.block = Boolean(msg.block);
          f.input.jump = Boolean(msg.jump);
          f.input.punch = Boolean(msg.punch);
          f.input.kick = Boolean(msg.kick);
          f.input.special = Boolean(msg.special);
          room.lastActivity = now;
        }
        return;
      }

      if (type === 'rematch' && conn.roomCode && conn.slot) {
        const room = rooms.get(conn.roomCode);
        if (!room || room.status !== 'match_over') return;
        const slotObj = room.players[conn.slot];
        if (!slotObj) return;
        slotObj.rematchReady = true;
        broadcastRoom(room, { type: 'rematch_status', p1Ready: Boolean(room.players.p1?.rematchReady), p2Ready: Boolean(room.players.p2?.rematchReady) });
        if (room.players.p1?.rematchReady && room.players.p2?.rematchReady) {
          startRoomMatch(room);
        }
        return;
      }

      if (type === 'leave_room') {
        leaveRoom(conn, true);
        sendJson(ws, { type: 'left_room' });
      }
    });

    ws.on('close', () => {
      clients.delete(conn);
      removeFromQueue(conn);
      if (conn.roomCode && conn.slot) {
        const room = rooms.get(conn.roomCode);
        if (room) {
          const p = room.players[conn.slot];
          if (p && p.conn === conn) {
            if (room.status === 'waiting' || room.status === 'match_over') {
              leaveRoom(conn, true);
            } else {
              // Active match: grant 15s reconnect grace period and release held inputs
              p.conn = null;
              p.disconnectedAt = Date.now();
              room.pausedByDisconnect = true;
              const df = room.fighters[conn.slot];
              if (df) {
                df.input = { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: false };
              }
              const other = room.players[conn.slot === 'p1' ? 'p2' : 'p1'];
              if (other?.conn) {
                sendJson(other.conn.ws, { type: 'opponent_disconnected', graceSec: Math.round(RECONNECT_GRACE_MS / 1000) });
              }
            }
          }
        }
      }
    });
  });

  // Authoritative 60Hz simulation loop
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;
    rooms.forEach((room, code) => {
      if (room.status === 'waiting') {
        if (!room.players.p1 && !room.players.p2) rooms.delete(code);
        return;
      }
      if (now - room.lastActivity > 5 * 60 * 1000) {
        rooms.delete(code);
        return;
      }
      if (room.status !== 'match_over') {
        tickRoom(room, dt);
      }
    });
  }, TICK_RATE_MS);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HERO CLASH server running on http://0.0.0.0:${PORT} (WebSocket /ws ready)`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HERO CLASH server:', err);
  process.exit(1);
});
