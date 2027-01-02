/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ABYSS_ZONES,
  AbyssZoneInfo,
  ARENA_HEIGHT,
  ARENA_WIDTH,
  ARENA_RADIUS,
  BASE_CAMERA_ZOOM,
  BASE_EXP_REQUIREMENT,
  BASE_SNAKE_SPEED,
  BOSS_CAMERA_ZOOM,
  DASH_SPEED_MULTIPLIER,
  REACTOR_RADIUS,
  SANCTUARY_RADIUS,
  SEGMENT_DISTANCE,
  SNAKE_BODY_RADIUS,
  SNAKE_HEAD_RADIUS,
  TOTAL_WAVES,
  TURRET_CATALOG,
  WAVE_DURATION,
  WORLD_RADIUS,
  getAbyssZoneByDist,
} from './constants';
import {
  AbyssCamp,
  AbyssPortal,
  BodySegment,
  DamageNumber,
  Drone,
  ElementTag,
  Enemy,
  EnemyType,
  EnergyCoreItem,
  EnergyRelayEvent,
  GameStats,
  HeadWeapon,
  IonStrikeZone,
  MetaUpgrades,
  Mine,
  MovementPattern,
  Particle,
  Projectile,
  TacticalCard,
  CardKind,
  TacticalStance,
  TempBuff,
  TurretType,
  VenomPuddle,
  WildMobPack,
  WorldChest,
  WorldShrine,
  WorldWaypoint,
} from '../types/game';
import { sound } from '../utils/audio';
import { BattlefieldEnvironment } from './BattlefieldEnvironment';
import { CombinedGachaStats } from './gachaCatalog';
import { getStageConfig, StageConfig } from './stages';
import { RunSnapshot } from '../utils/saveSystem';
import {
  BIOMES,
  BiomeDef,
  CHUNK_SIZE,
  ChunkStructure,
  WorldChunk,
  generateChunk,
  getBiomeAtWorldPos,
  getLevelAtWorldPos,
} from './InfiniteWorld';
import { NeuralConfig, loadNeuralConfig, sharedSerpentBrain } from './neuralNet';

export interface MuzzleFlash {
  x: number;
  y: number;
  angle: number;
  turretType: TurretType;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export class GameEngine {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;

  // Environmental Atmospheric System
  public environment: BattlefieldEnvironment = new BattlefieldEnvironment();

  // Game state
  public isRunning: boolean = false;
  public isPaused: boolean = false;
  public stageNumber: number = 1;
  public stageConfig: StageConfig = getStageConfig(1);
  public wave: number = 1;
  public waveTimer: number = WAVE_DURATION;
  public level: number = 1;
  public exp: number = 0;
  public maxExp: number = BASE_EXP_REQUIREMENT;
  public scrap: number = 0;
  public score: number = 0;

  // Infinite Procedural Open-World State (Minecraft-style Infinite Chunks, Biomes & Structures!)
  public originX: number = 0;
  public originY: number = 0;
  public worldSeed: number = Math.floor(100000 + Math.random() * 899999);
  public chunks: Map<string, WorldChunk> = new Map();
  public clearedChunkKeys: Set<string> = new Set();
  public activeMeteorVein: { id: string; x: number; y: number; radius: number; hp: number; maxHp: number; timeLeft: number; maxTime: number; scrapReward: number } | null = null;
  public activeVoidRift: { id: string; x: number; y: number; radius: number; progress: number; timeLeft: number; maxTime: number } | null = null;
  public activeLeyline: { id: string; x: number; y: number; radius: number; progress: number; timeLeft: number; maxTime: number } | null = null;
  public voidMirrorEncounter: {
    gateId: string;
    gateX: number;
    gateY: number;
    phase: 'GUARDING' | 'REPAIRING_DECOY' | 'DUEL';
    pillar: { x: number; y: number; radius: number; hp: number; maxHp: number; shielded: boolean; broken: boolean };
    decoy: { x: number; y: number; radius: number; hp: number; maxHp: number; broken: boolean; repairTimer: number };
    boss: {
      x: number;
      y: number;
      angle: number;
      speed: number;
      maxTurnRate: number;
      boostTimer: number;
      boostCooldown: number;
      segments: { x: number; y: number }[];
      pathHistory: { x: number; y: number }[];
    };
    arenaRadius: number;
    initialArenaRadius: number;
    duelTimer: number;
    savedTerrain: { chunkKey: string; terrain: any[] }[];
  } | null = null;
  public onStageAdvance?: (newStage: number) => void;
  public neuralConfig: NeuralConfig = loadNeuralConfig();
  public aiAutoPilot: boolean = false;
  public onNeuralBrainImproved?: () => void;
  private nnEpisodeTimer: number = 0;
  private nnLastKills: number = 0;
  private nnLastScore: number = 0;
  private nnLastHp: number = 0;
  private nnFireTick: number = 0;
  private nnExploreAngle: number = -Math.PI / 4;
  private nnExploreTimer: number = 0;
  private nnSmoothAngle: number = -Math.PI / 2;
  private nnEvadeSide: number = 1;
  private nnEvadeLatchTimer: number = 0;
  public currentBiome: BiomeDef = BIOMES.astral_plains;
  private smoothBiomeRgba = { r: 16, g: 185, b: 129, a: 0.16 };
  public currentChunkX: number = 0;
  public currentChunkY: number = 0;
  public exploredChunkCount: number = 1;
  public bossesDefeatedCount: number = 0;
  public structuresClearedCount: number = 0;
  public chestsOpenedCount: number = 0;
  public abyssFloor: number = 1;
  public currentDepthMeters: number = 0;
  public maxDepthMeters: number = 0;
  public currentZone: AbyssZoneInfo = ABYSS_ZONES[0];
  public abyssCamps: AbyssCamp[] = [];
  public bossLairPos: { x: number; y: number } = { x: 0, y: -4100 };
  public abyssPortal: AbyssPortal | null = null;
  public inSanctuary: boolean = true;
  public abyssDamageBonus: number = 0; // Permanent floor blessings from relays/camps/shrines
  public lifestealBonus: number = 0;
  public shrineSpeedBonus: number = 0;

  // RPG Open-World Exploration Elements (Waypoints, Chests, Shrines, Wild Mob Habitats, Field Bosses, Fog of War)
  public waypoints: WorldWaypoint[] = [];
  public chests: WorldChest[] = [];
  public shrines: WorldShrine[] = [];
  public wildPacks: WildMobPack[] = [];
  public readonly fogGridSize: number = 24;
  public exploredCells: boolean[] = [];
  public explorationPercent: number = 0;
  public customPin: { x: number; y: number; label: string } | null = null;
  public onToggleWorldMap?: () => void;

  // Snake
  public snakeX: number = ARENA_WIDTH / 2;
  public snakeY: number = ARENA_HEIGHT / 2 + 180;
  public snakeAngle: number = -Math.PI / 2;
  public targetAngle: number = -Math.PI / 2;
  public snakeHp: number = 320;
  public snakeMaxHp: number = 320;
  public snakeShield: number = 80;
  public snakeMaxShield: number = 80;
  public snakeSpeed: number = BASE_SNAKE_SPEED;

  // Head Heavy Weaponry (Command Arsenal)
  public headWeapons: HeadWeapon[] = [];

  // Body Segments (Auxiliary & Support Turrets)
  public segments: BodySegment[] = [];
  private pathHistory: { x: number; y: number }[] = [];

  // Dash / Phase Dodge
  public isDashing: boolean = false;
  public dashTimer: number = 0;
  public dashCooldown: number = 0;
  public maxDashCooldown: number = 1.8;
  public dashDuration: number = 0.35;

  // Brawl-Stars Style Discrete 3-Ammo System & Aiming
  public aimAngle: number = -Math.PI / 2;
  public ammo: number = 3;
  public readonly maxAmmo: number = 3;
  public readonly ammoReloadTime: number = 1.1;
  public primaryAttackCooldown: number = 0;

  // Brawl-Stars Out-of-Combat Auto-Heal (沒受傷自動回血) & Damage Feedback Flash
  public timeSinceLastDamage: number = 99;
  public isAutoHealing: boolean = false;
  public playerHitFlashTimer: number = 0;
  public directionalHits: { angle: number; timer: number; maxTimer: number; intensity: number }[] = [];
  private autoHealTickTimer: number = 0;
  private loopTriggerCooldown: number = 0;
  public encircleFlash: { points: { x: number; y: number }[]; life: number; maxLife: number } | null = null;

  // Active Black Hole Vortexes spawned by Gravity Cards!
  public blackHoles: { x: number; y: number; radius: number; life: number; maxLife: number; damage: number; tickTimer: number }[] = [];
  // Staggered multi-burst volley queue for juicy 3-wave railgun barrages!
  private delayedVolleys: { delay: number; angle: number; count: number; tier: number; power: number }[] = [];
  // Single-lane rapid-fire burst queue for Ranged Basic Attack (普攻單一彈道連射!)
  private basicBurstQueue: { delay: number; angle: number; damage: number; color: string }[] = [];

  // Temporary Buffs & Rainbow Godmode (限時無敵秒殺)
  public tempBuffs: TempBuff[] = [];
  public rainbowGodTimer: number = 0;

  // Mechanic Boss HP-Lock & Encirclement Resonance Pillars (機制型鎖血 Boss + 包圍柱破防必爆)
  public bossPillars: { id: string; x: number; y: number; radius: number; bossId: string; broken: boolean }[] = [];
  private bossLockPhaseTriggered: Record<string, number> = {};
  private bossLockedIds: Set<string> = new Set();
  private bossBreakCritTimer: Record<string, number> = {};
  private bossLockMsgCooldown: number = 0;

  // Tactical Card Hand, Armed Card (打出後點擊發射), Merge/Combo Crafting & Timed Burst Window
  public hand: TacticalCard[] = [];
  public armedCard: TacticalCard | null = null;
  private inputAbortController: AbortController = new AbortController();
  private rafId: number | null = null;
  private boundLoop: (now: number) => void = this.loop.bind(this);
  public controlMode: 'PC' | 'MOBILE' = 'PC';
  public isAimingAttack: boolean = false;
  public isTouchAimActive: boolean = false;
  public isTouchAimCancelled: boolean = false;
  public touchAimDragged: boolean = false;
  public aimHoldTime: number = 0;
  public get isBulletTimeAiming(): boolean {
    return this.isAimingAttack && this.aimHoldTime >= 0.18 && !this.isTouchAimCancelled;
  }
  public readonly maxHandSize: number = 5;
  public cardDrawTimer: number = 2.6;
  public cardDrawInterval: number = 2.6;
  public cardBurstTimer: number = 0;
  public readonly cardBurstDuration: number = 6.5;
  public cardBurstStacks: number = 0;

  // 2.5D Depth & Tactical Action System (三態切換 / 格擋彈反 / 極限閃避 / 荒野亂鬥分段攻擊 / 手持卡牌合成出牌)
  public readonly PERSPECTIVE_Y: number = 1.0;
  public tacticalStance: TacticalStance = 'ASSAULT';
  public stanceCooldown: number = 0;
  public aegisInterceptTimer: number = 0;
  public slashComboStep: number = 0;
  public slashComboResetTimer: number = 0;
  public isBlocking: boolean = false;
  public blockHoldTime: number = 0;
  private blockParryConsumed: boolean = false;
  public readonly PARRY_WINDOW: number = 0.11; // Ultra-tight 110ms precision parry window (極難抓判定!)
  public parryFlashTimer: number = 0;
  public dodgeInvulnTimer: number = 0;
  public dodgeAfterimages: { x: number; y: number; angle: number; alpha: number }[] = [];
  public slowMoTimer: number = 0;
  public hitStopTimer: number = 0;
  public overdriveGauge: number = 40;
  public overdriveActiveTimer: number = 0;
  public overdriveTickTimer: number = 0;
  public arcSlashCooldown: number = 0;
  public gravityPulseCooldown: number = 0;
  public doubleOverdriveTimer: number = 0;
  public slashArcs: { x: number; y: number; angle: number; radius: number; life: number; maxLife: number; color: string; fullCircle?: boolean }[] = [];
  public comboCount: number = 0;
  public comboTimer: number = 0;
  public actionBanner: { text: string; color: string; timer: number; maxTimer: number } | null = null;

  // Elemental Reactions & Advanced Upgrade Modifiers
  public elementalDamageMult: number = 1.0;
  public elementalRadiusMult: number = 1.0;
  public overdriveGainBonus: number = 0;
  public stanceShiftBonusShield: number = 0;
  public gravityPulseCorrode: boolean = false;
  public reactorAutoShieldLevel: number = 0;
  public reactorAutoPulseTimer: number = 8;
  public lastReactionText: string = '';
  public lastReactionTimer: number = 0;

  // Dynamic Battlefield Events (能源中繼塔 / 離子風暴 / 懸賞菁英)
  public nextEventTimer: number = 18;
  public activeRelay: EnergyRelayEvent | null = null;
  public ionStrikes: IonStrikeZone[] = [];
  public activeEventAlert: { title: string; subtitle: string; color: string; timer: number } | null = null;

  // Upgrades & Modifiers
  public magnetRadius: number = 240;
  public ramDamage: number = 240;
  public critChance: number = 0.15;
  public globalDamageMult: number = 1.0;
  public fireRateMult: number = 1.0;

  // Entities
  public enemies: Enemy[] = [];
  public projectiles: Projectile[] = [];
  public mines: Mine[] = [];
  public venomPuddles: VenomPuddle[] = [];
  public items: EnergyCoreItem[] = [];
  public drones: Drone[] = [];
  public particles: Particle[] = [];
  public damageNumbers: DamageNumber[] = [];
  public muzzleFlashes: MuzzleFlash[] = [];

  // Boss Health HUD tracking (10 layers) — strictly 1 Boss per stage on final wave
  public currentBoss: Enemy | null = null;
  public lastBossLayer: number = 10;
  public bossLayerBreakTimer: number = 0;
  private bossSpawnedInStage: boolean = false;
  private wave1EliteSpawned: boolean = false;

  // Gacha & Gear modifiers
  public gachaStats?: CombinedGachaStats;
  public equippedAvatar: string = 'vanguard_striker';

  // Synchronized Harmonic Rhythm System (全域同步向心律動防禦系統)
  public rhythmTimer: number = 0;
  public rhythmPrevCycle: number = 0;
  public readonly RHYTHM_CYCLE: number = 2.4; // 2.4 秒完整律動拍點
  public readonly RHYTHM_MOVE_LIMIT: number = 1.5; // 前 1.5 秒同步推進
  public readonly RHYTHM_CHARGE_START: number = 0.95; // 0.95s ~ 1.5s 蓄力預警瞄準

  // Input
  public keys: Record<string, boolean> = {};
  public mousePos: { x: number; y: number } | null = null;
  public touchDirection: { x: number; y: number } | null = null;
  public useMouseSteering: boolean = false;

  // Camera & Visual FX (starts at world origin 0,0)
  public cameraX: number = 0;
  public cameraY: number = 0;
  public screenShake: number = 0;
  public cameraZoom: number = BASE_CAMERA_ZOOM;
  public targetZoom: number = BASE_CAMERA_ZOOM;
  public baseZoom: number = BASE_CAMERA_ZOOM;
  public bossZoom: number = BOSS_CAMERA_ZOOM;

  // Stats
  public stats: GameStats = {
    kills: 0,
    damageDealt: 0,
    wavesCleared: 0,
    timeSurvived: 0,
    scrapsGained: 0,
    coresCollected: 0,
    resonantLoopsTriggered: 0,
    elementalReactionsTriggered: 0,
    relaysCaptured: 0,
    weaponDamage: {},
  };

  public isDying: boolean = false;
  public deathAnimTimer: number = 0;
  private readonly deathAnimDuration: number = 1.9;
  private deathSegTimer: number = 0;
  private deathDetonatedCount: number = 0;

  // Callbacks
  public onLevelUp?: () => void;
  public onGameOver?: (victory: boolean) => void;
  public onWaveChange?: (wave: number) => void;
  public onFloorChange?: (floor: number) => void;

  private lastTime: number = 0;
  private enemySpawnTimer: number = 0;
  private loopCheckTimer: number = 0;
  private meta: MetaUpgrades;

  constructor(canvas: HTMLCanvasElement, meta: MetaUpgrades, gachaStats?: CombinedGachaStats, equippedAvatar?: string) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.meta = meta;
    this.gachaStats = gachaStats;
    if (equippedAvatar) {
      this.equippedAvatar = equippedAvatar;
    }

    this.applyMetaUpgrades();
    this.initSnake();
    this.initAbyssFloor(1);
    this.initStarterHand();
    this.setupInputs();
  }

  private applyMetaUpgrades() {
    let baseHp = 250 + this.meta.maxHpLevel * 45;
    let baseMag = 220 + this.meta.magnetLevel * 50;
    let baseRam = 220 + this.meta.ramDamageLevel * 45;
    let baseDashCd = Math.max(1.5, 3.6 - this.meta.dashCooldownLevel * 0.4);

    if (this.gachaStats) {
      baseHp += this.gachaStats.hpBonus;
      baseMag += this.gachaStats.magnetBonus;
      baseRam *= this.gachaStats.ramDamageMult;
      baseDashCd *= this.gachaStats.dashCooldownMult;
      this.snakeSpeed += this.gachaStats.speedBonus;
      this.globalDamageMult *= this.gachaStats.damageMult;
      this.fireRateMult *= this.gachaStats.fireRateMult;
      this.critChance += this.gachaStats.critBonus;
    }

    this.snakeMaxHp = baseHp;
    this.snakeHp = this.snakeMaxHp;
    this.magnetRadius = baseMag;
    this.ramDamage = baseRam;
    this.maxDashCooldown = baseDashCd;
  }

  public addMuzzleFlash(x: number, y: number, angle: number, turretType: TurretType, color: string = '#00f0ff') {
    this.muzzleFlashes.push({
      x,
      y,
      angle,
      turretType,
      life: 0.12,
      maxLife: 0.12,
      size: turretType === 'PLASMA' ? 24 : turretType === 'LASER' ? 20 : 15,
      color,
    });
  }

  public getMaxReach(): number {
    return REACTOR_RADIUS + (this.segments.length + 1) * SEGMENT_DISTANCE;
  }

  public getMinReach(): number {
    return REACTOR_RADIUS + SNAKE_HEAD_RADIUS + 12;
  }

  public getCoreAnchorPoint(): { x: number; y: number; angle: number } {
    if (this.segments.length === 0) {
      return { x: this.snakeX, y: this.snakeY, angle: this.snakeAngle };
    }
    const tail = this.segments[this.segments.length - 1];
    return { x: tail.x, y: tail.y, angle: tail.angle };
  }

  private initSnake() {
    // 1. Equip Snake Head with heavy command weaponry
    this.headWeapons = [
      { type: 'GATLING', level: 1, lastFireTime: 0 },
      { type: 'LASER', level: 1, lastFireTime: 0 },
      { type: 'PLASMA', level: 1, lastFireTime: 0 },
    ];

    // 2. Initialize Body Segments at the Origin Sanctuary Outpost
    this.segments = [];
    const count = Math.max(7, 7 + this.meta.startingLength * 2);
    const startTypes: TurretType[] = ['TESLA', 'CRYO', 'FLAME', 'MINE_LAYER', 'DRONE', 'SHIELD_GEN', 'VENOM_TRAIL'];

    this.snakeX = this.originX;
    this.snakeY = this.originY;
    this.snakeAngle = -Math.PI / 2;
    this.targetAngle = -Math.PI / 2;

    for (let i = 0; i < count; i++) {
      const type = startTypes[i % startTypes.length];
      this.segments.push({
        x: this.originX,
        y: this.originY + (i + 1) * SEGMENT_DISTANCE,
        angle: -Math.PI / 2,
        turretType: type,
        turretLevel: 1,
        lastFireTime: 0,
        targetAngle: -Math.PI / 2,
      });

      if (type === 'DRONE') {
        this.drones.push({
          id: Math.random().toString(),
          angle: Math.random() * Math.PI * 2,
          distance: 100 + Math.random() * 50,
          damage: 28,
          lastShot: 0,
        });
      }
    }
  }

  private setupInputs() {
    const signal = this.inputAbortController.signal;
    window.addEventListener('keydown', (e) => {
      if (!this.isRunning) return;
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      // Also support physical WASD keys when Windows Chinese IME is active!
      if (e.code === 'KeyW') this.keys['w'] = true;
      if (e.code === 'KeyA') this.keys['a'] = true;
      if (e.code === 'KeyS') this.keys['s'] = true;
      if (e.code === 'KeyD') this.keys['d'] = true;
      if (e.code === 'Space' || k === 'k' || e.code === 'KeyK') {
        this.triggerDash();
      }
      if (e.key === 'Shift' || k === 'j' || e.code === 'KeyJ') {
        this.startBlock();
      }
      if (k === 'f' || e.code === 'KeyF') {
        this.triggerPrimaryAttack();
      }
      if (k === 'r' || e.code === 'KeyR') {
        this.triggerGravityPulse();
      }
      if (k === 'e' || k === 'q' || e.code === 'KeyE' || e.code === 'KeyQ') {
        this.triggerOverdriveBurst();
      }
      // Card quick-play hotkeys (Z, X, C, V, B) & Quick Merge (G)
      const cardCodes = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'];
      const cardIdx = cardCodes.indexOf(e.code);
      if (cardIdx !== -1 && this.hand[cardIdx]) {
        this.playCard(this.hand[cardIdx].id);
      }
      if (k === 'g' || e.code === 'KeyG') {
        this.autoMergeAvailable();
      }
      if (k === '1' || e.code === 'Digit1') {
        this.setStance('ASSAULT');
      } else if (k === '2' || e.code === 'Digit2') {
        this.setStance('AEGIS');
      } else if (k === '3' || e.code === 'Digit3') {
        this.setStance('SINGULARITY');
      } else if (e.key === 'Tab') {
        e.preventDefault();
        this.cycleStance();
      }
    }, { signal });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = false;
      if (e.code === 'KeyW') this.keys['w'] = false;
      if (e.code === 'KeyA') this.keys['a'] = false;
      if (e.code === 'KeyS') this.keys['s'] = false;
      if (e.code === 'KeyD') this.keys['d'] = false;
      if (e.key === 'Shift' || k === 'j' || e.code === 'KeyJ') {
        this.stopBlock();
      }
    }, { signal });

    this.canvas.addEventListener('mousemove', (e) => {
      if (this.controlMode === 'MOBILE') return;
      const rect = this.canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      this.mousePos = {
        x: (screenX - this.canvas.width / 2) / this.cameraZoom + this.cameraX,
        y: (screenY - this.canvas.height / 2) / (this.cameraZoom * this.PERSPECTIVE_Y) + this.cameraY,
      };
    }, { signal });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.controlMode === 'MOBILE') return;
      if (e.button === 2) {
        if (this.isAimingAttack) {
          this.isAimingAttack = false;
          this.aimHoldTime = 0;
        }
        this.startBlock();
      } else if (e.button === 0) {
        if (this.isRunning && !this.isPaused) {
          this.isAimingAttack = true;
          this.aimHoldTime = 0;
        }
      }
    }, { signal });

    window.addEventListener('mouseup', (e) => {
      if (this.controlMode === 'MOBILE') return;
      if (e.button === 2) {
        this.stopBlock();
      } else if (e.button === 0 && this.isAimingAttack) {
        const wasQuickTap = this.aimHoldTime < 0.24;
        this.isAimingAttack = false;
        this.aimHoldTime = 0;
        this.triggerPrimaryAttack(wasQuickTap);
      }
    }, { signal });
  }

  public startBlock() {
    if (!this.isRunning || this.isPaused) return;
    if (!this.isBlocking) {
      this.isBlocking = true;
      this.blockHoldTime = 0;
      this.blockParryConsumed = false;
    }
  }

  public stopBlock() {
    this.isBlocking = false;
    this.blockHoldTime = 0;
  }

  // =========================================================================
  // BRAWL-STARS STYLE DISCRETE ATTACK & TACTICAL CARD HAND / MERGE SYSTEM
  // =========================================================================

  private createCard(kind: CardKind, tier: number = 1): TacticalCard {
    const defs: Record<CardKind, { name: string; shortDesc: string; color: string; icon: string; isCombo?: boolean; rarity?: 'normal' | 'gold' | 'rainbow' }> = {
      VOLLEY: { name: '三連軌砲', shortDesc: '3波穿甲連射', color: '#38bdf8', icon: '🔫' },
      PLASMA: { name: '子母核彈', shortDesc: '爆破分裂二爆', color: '#a855f7', icon: '☄️' },
      TESLA: { name: '天罰雷暴', shortDesc: '全場連鎖麻痺', color: '#22d3ee', icon: '⚡' },
      CRYO: { name: '絕對零度', shortDesc: '凍結＋碎冰2.5x', color: '#7dd3fc', icon: '❄️' },
      FLAME: { name: '炎龍火浪', shortDesc: '螺旋烈焰灼燒', color: '#f97316', icon: '🔥' },
      GRAVITY: { name: '坍縮黑洞', shortDesc: '持續吸怪終爆', color: '#c084fc', icon: '🌀' },
      GOLD_BLESSING: { name: '黃金聖印', shortDesc: '永久高級全屬性', color: '#facc15', icon: '✨', rarity: 'gold' },
      RAINBOW_GODMODE: { name: '彩虹神域', shortDesc: '8秒無敵一擊秒殺', color: '#f472b6', icon: '🌈', rarity: 'rainbow' },
      COMBO_THERMAL: { name: '冰火熱震神卡', shortDesc: '冰火融合核爆', color: '#fb923c', icon: '💥', isCombo: true },
      COMBO_ORBITAL: { name: '超載軌道砲', shortDesc: '貫穿雷漿滅殺', color: '#facc15', icon: '🌟', isCombo: true },
      COMBO_STORM: { name: '奇點風暴', shortDesc: '全場聚怪萬箭', color: '#e879f9', icon: '🌌', isCombo: true },
    };
    const d = defs[kind];
    const maxUses = d.rarity === 'gold' || d.rarity === 'rainbow' ? 1 : tier === 3 ? 4 : tier === 2 ? 3 : 2;
    return {
      id: `card_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind,
      name: d.name,
      shortDesc: d.shortDesc,
      tier,
      usesLeft: maxUses,
      maxUses,
      rarity: d.rarity || 'normal',
      isCombo: d.isCombo,
      color: d.color,
      icon: d.icon,
    };
  }

  public addTempBuff(buff: Omit<TempBuff, 'maxTimer'>) {
    const existing = this.tempBuffs.find((b) => b.id === buff.id);
    if (existing) {
      existing.timer = Math.max(existing.timer, buff.timer);
      existing.maxTimer = Math.max(existing.maxTimer, buff.timer);
    } else {
      this.tempBuffs.push({ ...buff, maxTimer: buff.timer });
    }
  }

  public getTempBuffDmgMult(): number {
    let m = 1.0;
    for (const b of this.tempBuffs) if (b.dmgMult) m += b.dmgMult;
    return m;
  }

  public getTempBuffSpeedMult(): number {
    let m = 0;
    for (const b of this.tempBuffs) if (b.speedMult) m += b.speedMult;
    return m;
  }

  public getTempBuffReloadMult(): number {
    let m = 1.0;
    for (const b of this.tempBuffs) if (b.reloadMult) m += b.reloadMult;
    return m;
  }

  public getTempBuffCritAdd(): number {
    let c = 0;
    for (const b of this.tempBuffs) if (b.critAdd) c += b.critAdd;
    return c;
  }

  public initStarterHand() {
    this.hand = [
      this.createCard('VOLLEY', 1),
      this.createCard('PLASMA', 1),
      this.createCard('CRYO', 1),
      this.createCard('FLAME', 1),
    ];
    this.cardDrawTimer = this.cardDrawInterval;
    this.cardBurstTimer = 0;
    this.cardBurstStacks = 0;
  }

  public drawRandomCard() {
    if (this.hand.length >= this.maxHandSize) return;
    const roll = Math.random();
    if (roll < 0.018) {
      // 1.8% Ultra-Rare Rainbow Godmode Card!
      this.hand.push(this.createCard('RAINBOW_GODMODE', 3));
      sound.playLevelUp();
      this.actionBanner = { text: '🌈 奇蹟抽卡！獲得超稀有【彩虹神域卡】！', color: '#f472b6', timer: 2.6, maxTimer: 2.6 };
      return;
    }
    if (roll < 0.083) {
      // 6.5% Rare Gold Permanent Buff Card!
      this.hand.push(this.createCard('GOLD_BLESSING', 3));
      sound.playLevelUp();
      this.actionBanner = { text: '✨ 稀有抽卡！獲得【黃金聖印卡】（永久高級增益）！', color: '#facc15', timer: 2.2, maxTimer: 2.2 };
      return;
    }
    const pool: CardKind[] = ['VOLLEY', 'PLASMA', 'TESLA', 'CRYO', 'FLAME', 'GRAVITY'];
    const kind = pool[Math.floor(Math.random() * pool.length)];
    this.hand.push(this.createCard(kind, 1));
    sound.playPickup();
  }

  public getCardBurstMult(): number {
    if (this.cardBurstTimer <= 0 || this.cardBurstStacks <= 0) return 1.0;
    if (this.cardBurstStacks === 1) return 1.5;
    if (this.cardBurstStacks === 2) return 2.1;
    if (this.cardBurstStacks === 3) return 2.8;
    return 3.6; // 4+ cards chained in window = +260% damage!
  }

  public getMergePreview(cardA: TacticalCard, cardB: TacticalCard): { type: 'tier' | 'combo'; resultKind: CardKind; resultTier: number; label: string } | null {
    if (cardA.id === cardB.id) return null;
    if (cardA.rarity === 'gold' || cardA.rarity === 'rainbow') return null;
    // Strictly identical card kind & same tier (< 3) can merge!
    if (cardA.kind === cardB.kind && cardA.tier === cardB.tier && cardA.tier < 3) {
      return {
        type: 'tier',
        resultKind: cardA.kind,
        resultTier: cardA.tier + 1,
        label: `同款升星合成 → ★${cardA.tier + 1} ${cardA.name}`,
      };
    }
    return null;
  }

  public mergeCards(idA: string, idB: string): boolean {
    const idxA = this.hand.findIndex((c) => c.id === idA);
    const idxB = this.hand.findIndex((c) => c.id === idB);
    if (idxA === -1 || idxB === -1 || idxA === idxB) return false;
    const preview = this.getMergePreview(this.hand[idxA], this.hand[idxB]);
    if (!preview) return false;

    const newCard = this.createCard(preview.resultKind, Math.min(3, preview.resultTier));
    // Remove higher index first so indices stay valid
    const hi = Math.max(idxA, idxB);
    const lo = Math.min(idxA, idxB);
    this.hand.splice(hi, 1);
    this.hand.splice(lo, 1, newCard);

    sound.playLevelUp();
    this.actionBanner = {
      text: `✨ ${preview.label}！`,
      color: newCard.color,
      timer: 1.5,
      maxTimer: 1.5,
    };
    return true;
  }

  public autoMergeAvailable(): boolean {
    for (let i = 0; i < this.hand.length; i++) {
      for (let j = i + 1; j < this.hand.length; j++) {
        if (this.getMergePreview(this.hand[i], this.hand[j])) {
          return this.mergeCards(this.hand[i].id, this.hand[j].id);
        }
      }
    }
    return false;
  }

  public triggerPrimaryAttack(isQuickTap: boolean = false) {
    if (!this.isRunning || this.isPaused) return;

    // Blind/Quick-Tap Auto-Aim: automatically lock onto the nearest enemy (or Void Decoy/Pillar) when tapping without long-press aiming!
    if (isQuickTap || !this.isBulletTimeAiming) {
      let bestDist = 880;
      let bestTarget: { x: number; y: number } | null = null;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - this.snakeX, e.y - this.snakeY);
        if (d < bestDist) {
          bestDist = d;
          bestTarget = e;
        }
      }
      if (!bestTarget && this.voidMirrorEncounter && this.voidMirrorEncounter.phase !== 'DUEL') {
        const enc = this.voidMirrorEncounter;
        if (!enc.decoy.broken && Math.hypot(enc.decoy.x - this.snakeX, enc.decoy.y - this.snakeY) < 880) {
          bestTarget = enc.decoy;
        } else if (!enc.pillar.broken && !enc.pillar.shielded && Math.hypot(enc.pillar.x - this.snakeX, enc.pillar.y - this.snakeY) < 880) {
          bestTarget = enc.pillar;
        }
      }
      if (bestTarget) {
        this.aimAngle = Math.atan2(bestTarget.y - this.snakeY, bestTarget.x - this.snakeX);
      }
    }

    // If a Tactical Card is ARMED in the Play Zone, Left-Click / F fires 1 charge! (多段次數使用!)
    if (this.armedCard) {
      if (this.primaryAttackCooldown > 0) return;
      this.primaryAttackCooldown = 0.22;
      const cardToFire = this.armedCard;
      cardToFire.usesLeft = Math.max(0, cardToFire.usesLeft - 1);
      if (cardToFire.usesLeft <= 0) {
        this.armedCard = null;
      }
      this.executeCardEffect(cardToFire);
      return;
    }

    if (this.primaryAttackCooldown > 0 || this.ammo < 1) {
      if (this.ammo < 1) {
        this.addDamageNumber(this.snakeX, this.snakeY - 34, '彈藥回充中...', '#94a3b8');
      }
      return;
    }

    // Consume 1 discrete Brawl-Stars ammo bar
    this.ammo = Math.max(0, this.ammo - 1);
    this.primaryAttackCooldown = 0.28;

    const angle = this.aimAngle;
    const burstMult = this.getCardBurstMult();
    const headPower = 1 + this.headWeapons.reduce((acc, w) => acc + (w.level - 1) * 0.22, 0);
    const boltDmg =
      (175 + this.level * 22) *
      headPower *
      this.globalDamageMult *
      this.getStanceDamageMult() *
      this.getTempBuffDmgMult() *
      burstMult;
    const shotColor = burstMult > 1 ? '#facc15' : '#38bdf8';

    // 1. Single-lane 5-round rapid-fire heavy burst (普攻遠程：更大、更痛、單一彈道連射!)
    for (let s = 0; s < 5; s++) {
      this.basicBurstQueue.push({
        delay: s * 0.052,
        angle,
        damage: boltDmg,
        color: shotColor,
      });
    }

    // 2. Real Close-Range Crescent Cleave (155px) that actually damages enemies in front!
    const cleaveR = 155;
    this.slashArcs.push({
      x: this.snakeX,
      y: this.snakeY,
      angle,
      radius: cleaveR,
      life: 0.18,
      maxLife: 0.18,
      color: shotColor,
    });
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.snakeX;
      const dy = enemy.y - this.snakeY;
      const dist = Math.hypot(dx, dy);
      if (dist <= cleaveR + enemy.radius) {
        const angToE = Math.atan2(dy, dx);
        let diff = angToE - angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= 0.85 || dist < 60) {
          this.applyDamageToEnemy(enemy, boltDmg * 1.45, 'Basic Melee Cleave');
          if (dist > 1) this.applyKnockback(enemy, dx, dy, 320);
        }
      }
    }
    sound.playDash();
    this.screenShake = Math.max(this.screenShake, 4.5);
  }

  /**
   * Plays a card from hand into the Play Zone -> consumes it from hand and ARMS it so the player clicks to fire!
   */
  public playCard(cardId: string): boolean {
    if (!this.isRunning || this.isPaused) return false;
    const idx = this.hand.findIndex((c) => c.id === cardId);
    if (idx === -1) return false;

    // If another card was already armed and still has uses left, return it to hand if space allows
    if (this.armedCard) {
      if (this.armedCard.usesLeft > 0 && this.hand.length < this.maxHandSize) {
        this.hand.push(this.armedCard);
      }
      this.armedCard = null;
    }

    const card = this.hand[idx];
    this.hand.splice(idx, 1);

    // Gold Blessing Card activates IMMEDIATELY on play for instant permanent power!
    if (card.kind === 'GOLD_BLESSING') {
      this.globalDamageMult += 0.25;
      this.snakeMaxHp += 180;
      this.snakeHp = this.snakeMaxHp;
      this.snakeMaxShield += 60;
      this.snakeShield = this.snakeMaxShield;
      this.critChance += 0.08;
      this.fireRateMult += 0.15;
      sound.playLevelUp();
      this.screenShake = 14;
      this.slashArcs.push({ x: this.snakeX, y: this.snakeY, angle: 0, radius: 420, life: 0.55, maxLife: 0.55, color: '#facc15', fullCircle: true });
      this.actionBanner = {
        text: '✨ 黃金聖印發動！永久全傷 +25% · 生命 +180 · 暴擊 +8% · 裝填 +15%！',
        color: '#facc15',
        timer: 2.8,
        maxTimer: 2.8,
      };
      return true;
    }

    // Rainbow Godmode Card activates 8s Invincible One-Shot immediately on play!
    if (card.kind === 'RAINBOW_GODMODE') {
      this.rainbowGodTimer = 8.0;
      this.snakeHp = this.snakeMaxHp;
      this.snakeShield = this.snakeMaxShield;
      this.addTempBuff({ id: 'rainbow_god', name: '彩虹神域·無敵秒殺', icon: '🌈', color: '#f472b6', timer: 8.0, speedMult: 0.35, reloadMult: 0.8 });
      sound.playLoopResonance();
      this.screenShake = 18;
      this.slashArcs.push({ x: this.snakeX, y: this.snakeY, angle: 0, radius: 520, life: 0.65, maxLife: 0.65, color: '#f472b6', fullCircle: true });
      this.actionBanner = {
        text: '🌈 彩虹神域降臨！8 秒完全無敵 ＋ 碰觸／攻擊一擊秒殺！！',
        color: '#f472b6',
        timer: 3.0,
        maxTimer: 3.0,
      };
      return true;
    }

    this.armedCard = card;

    // Refresh/start burst timer while armed so player has time to aim and fire
    if (this.cardBurstTimer > 0) {
      this.cardBurstTimer = Math.max(this.cardBurstTimer, 4.0);
    }

    sound.playPickup();
    this.actionBanner = {
      text: `🎯 已裝填【${card.tier > 1 ? `★${card.tier} ` : ''}${card.name}】(${card.usesLeft}次 · 不限時) · 長按瞄準、放開發射！`,
      color: card.color,
      timer: 1.8,
      maxTimer: 1.8,
    };
    return true;
  }

  private executeCardEffect(card: TacticalCard) {
    // Activate / stack Timed Burst Damage Window + grant crisp Temporary Buff!
    this.cardBurstTimer = this.cardBurstDuration;
    this.cardBurstStacks = Math.min(4, this.cardBurstStacks + 1);
    const burstMult = this.getCardBurstMult();

    if (card.kind === 'VOLLEY' || card.kind === 'TESLA') {
      this.addTempBuff({ id: 'haste_surge', name: '疾速狂潮', icon: '⚡', color: '#38bdf8', timer: 5.5, speedMult: 0.22, reloadMult: 0.45 });
    } else if (card.kind === 'FLAME' || card.kind === 'PLASMA') {
      this.addTempBuff({ id: 'crit_overclock', name: '暴擊超頻', icon: '🔥', color: '#f97316', timer: 5.5, critAdd: 0.30, dmgMult: 0.20 });
    } else {
      this.addTempBuff({ id: 'aegis_surge', name: '星盾護體', icon: '🛡️', color: '#c084fc', timer: 5.5, dmgMult: 0.18 });
      this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + 35);
    }

    const tierScale = card.tier === 3 ? 5.5 : card.tier === 2 ? 2.8 : 1.0;
    const comboScale = card.isCombo ? 2.5 : 1.0;
    const power = (920 + this.level * 95) * tierScale * comboScale * this.globalDamageMult * this.getStanceDamageMult() * this.getTempBuffDmgMult() * burstMult;
    const angle = this.aimAngle;

    sound.playLoopResonance();
    this.screenShake = Math.max(this.screenShake, card.tier >= 3 ? 16 : 8 + card.tier * 3);
    if (card.tier >= 3) {
      this.hitStopTimer = 0.05;
      this.slashArcs.push({ x: this.snakeX, y: this.snakeY, angle: 0, radius: 420, life: 0.45, maxLife: 0.45, color: '#facc15', fullCircle: true });
    }
    this.overdriveGauge = Math.min(100, this.overdriveGauge + (15 + card.tier * 6) * this.getStanceOverdriveMult());

    this.actionBanner = {
      text: `${card.icon} 發射：${card.tier > 1 ? `★${card.tier} ` : ''}${card.name}！【連攜爆發 ×${burstMult.toFixed(2)}】`,
      color: card.tier >= 3 ? '#facc15' : card.color,
      timer: 1.5,
      maxTimer: 1.5,
    };

    switch (card.kind) {
      case 'VOLLEY': {
        // 3-Wave Staggered Railgun Barrage!
        const perWave = 5 + card.tier * 2;
        for (let w = 0; w < 3; w++) {
          this.delayedVolleys.push({
            delay: w * 0.095,
            angle,
            count: perWave,
            tier: card.tier,
            power: power * 0.46,
          });
        }
        break;
      }
      case 'PLASMA': {
        // Lobbed Parabolic Cluster Plasma Nuke — arcs OVER all walls and obstacles!
        const aoe = 175 + card.tier * 55;
        let throwDist = 420;
        if (this.mousePos && this.controlMode === 'PC') {
          throwDist = Math.max(150, Math.min(580, Math.hypot(this.mousePos.x - this.snakeX, this.mousePos.y - this.snakeY)));
        }
        const tx = this.snakeX + Math.cos(angle) * throwDist;
        const ty = this.snakeY + Math.sin(angle) * throwDist;
        const flightDur = Math.max(0.45, Math.min(0.78, throwDist / 650));
        this.projectiles.push({
          id: Math.random().toString(),
          x: this.snakeX,
          y: this.snakeY,
          vx: (tx - this.snakeX) / flightDur,
          vy: (ty - this.snakeY) / flightDur,
          radius: 17 + card.tier * 4,
          damage: power * 1.75,
          color: '#a855f7',
          source: 'player',
          duration: flightDur + 0.15,
          aoeRadius: aoe,
          shape: 'helix_orb',
          bulletPattern: 'linear',
          lobbed: true,
          passThroughWalls: true,
          startX: this.snakeX,
          startY: this.snakeY,
          targetX: tx,
          targetY: ty,
          arcHeight: 155 + throwDist * 0.12,
          flightTime: 0,
          maxFlightTime: flightDur,
          clusterCount: 3 + card.tier * 2,
        });
        break;
      }
      case 'TESLA': {
        // Sky-to-Ground Multi-Branch Storm Lightning + Stun + Overdrive Surge!
        const targets = [...this.enemies]
          .filter((e) => Math.hypot(e.x - this.snakeX, e.y - this.snakeY) < 820)
          .sort((a, b) => Math.hypot(a.x - this.snakeX, a.y - this.snakeY) - Math.hypot(b.x - this.snakeX, b.y - this.snakeY));
        const branches = Math.min(targets.length, 2 + card.tier);
        for (let b = 0; b < branches; b++) {
          this.triggerTeslaArc(this.snakeX, this.snakeY, targets[b], power * 1.25, 8 + card.tier * 5);
        }
        for (const e of targets.slice(0, 12 + card.tier * 4)) {
          if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer || 0, 1.3);
        }
        this.overdriveGauge = Math.min(100, this.overdriveGauge + 18);
        this.slashArcs.push({ x: this.snakeX, y: this.snakeY, angle, radius: 280 + card.tier * 55, life: 0.3, maxLife: 0.3, color: '#22d3ee', fullCircle: true });
        break;
      }
      case 'CRYO': {
        // Absolute Zero Glacial Shatter: freezes enemies + 2.5x shatter bonus on chilled targets!
        const count = 8 + card.tier * 3;
        for (let i = 0; i < count; i++) {
          const off = ((i / (count - 1)) - 0.5) * 1.05;
          const a = angle + off;
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX + Math.cos(a) * 26,
            y: this.snakeY + Math.sin(a) * 26,
            vx: Math.cos(a) * 760,
            vy: Math.sin(a) * 760,
            radius: 8 + card.tier * 1.5,
            damage: power * 0.78,
            color: '#7dd3fc',
            source: 'player',
            duration: 1.0,
            slowAmount: 0.65,
            pierceLeft: 3 + card.tier,
            shape: 'diamond',
            bulletPattern: 'linear',
          });
        }
        // Instant freeze & shatter shockwave in front cone!
        for (const e of this.enemies) {
          const dist = Math.hypot(e.x - this.snakeX, e.y - this.snakeY);
          if (dist < 380 + card.tier * 60) {
            if ((e.frostTimer || 0) > 0 || e.slowTimer > 0) {
              this.applyDamageToEnemy(e, power * 1.45, 'Glacial Shatter');
              this.addDamageNumber(e.x, e.y - 26, '❄️ 碎冰 2.5X!', '#7dd3fc');
            }
            if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer || 0, 1.8);
            this.applyElementalStatus(e, 'FROST');
          }
        }
        break;
      }
      case 'FLAME': {
        // Twin-Spiral Dragon Flame Wave + Blazing Ground Burn!
        const count = 12 + card.tier * 4;
        for (let i = 0; i < count; i++) {
          const off = ((i / (count - 1)) - 0.5) * 1.25;
          const a = angle + off;
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX + Math.cos(a) * 24,
            y: this.snakeY + Math.sin(a) * 24,
            vx: Math.cos(a) * (540 + (i % 3) * 90),
            vy: Math.sin(a) * (540 + (i % 3) * 90),
            radius: 11 + card.tier * 2,
            damage: power * 0.72,
            color: i % 2 === 0 ? '#f97316' : '#facc15',
            source: 'player',
            duration: 0.85,
            burnDamage: 95 + this.level * 14,
            pierceLeft: 3 + card.tier,
            shape: 'circle',
            bulletPattern: 'sine',
            amplitude: 55,
            frequency: 9,
          });
        }
        this.slashArcs.push({ x: this.snakeX, y: this.snakeY, angle, radius: 260 + card.tier * 45, life: 0.32, maxLife: 0.32, color: '#f97316' });
        break;
      }
      case 'GRAVITY': {
        // Persistent 2.2s Collapsing Black Hole Vortex that sucks enemies in and IMPLODES!
        const fx = this.snakeX + Math.cos(angle) * 230;
        const fy = this.snakeY + Math.sin(angle) * 230;
        const r = 320 + card.tier * 65;
        this.blackHoles.push({
          x: fx,
          y: fy,
          radius: r,
          life: 2.1,
          maxLife: 2.1,
          damage: power * 1.75,
          tickTimer: 0,
        });
        this.slashArcs.push({ x: fx, y: fy, angle: 0, radius: r, life: 0.45, maxLife: 0.45, color: '#c084fc', fullCircle: true });
        break;
      }
      case 'COMBO_THERMAL': {
        // Massive Thermal Nova Explosion in front of serpent!
        const fx = this.snakeX + Math.cos(angle) * 180;
        const fy = this.snakeY + Math.sin(angle) * 180;
        const r = 340;
        this.detonateExplosion(fx, fy, r, power * 1.9, 'Thermal Nova Combo Card');
        this.slashArcs.push({ x: fx, y: fy, angle: 0, radius: r, life: 0.5, maxLife: 0.5, color: '#fb923c', fullCircle: true });
        for (const e of this.enemies) {
          if (Math.hypot(e.x - fx, e.y - fy) <= r + e.radius) {
            this.applyElementalStatus(e, 'FROST');
            this.applyElementalStatus(e, 'BURN');
            this.applyKnockback(e, e.x - fx, e.y - fy, 680);
          }
        }
        break;
      }
      case 'COMBO_ORBITAL': {
        // Piercing Orbital Railgun Beam + Chain Lightning!
        for (let off = -0.18; off <= 0.181; off += 0.09) {
          const a = angle + off;
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX + Math.cos(a) * 32,
            y: this.snakeY + Math.sin(a) * 32,
            vx: Math.cos(a) * 1150,
            vy: Math.sin(a) * 1150,
            radius: 13,
            damage: power * 1.45,
            color: '#facc15',
            source: 'player',
            duration: 1.0,
            pierceLeft: 8,
            shape: 'shard',
            bulletPattern: 'linear',
          });
        }
        const near = this.enemies.find((e) => Math.hypot(e.x - this.snakeX, e.y - this.snakeY) < 700);
        if (near) this.triggerTeslaArc(this.snakeX, this.snakeY, near, power * 1.25, 12);
        break;
      }
      case 'COMBO_STORM': {
        // Pulls enemies + 360-degree Nova Barrage!
        const r = 360;
        this.slashArcs.push({ x: this.snakeX, y: this.snakeY, angle: 0, radius: r, life: 0.45, maxLife: 0.45, color: '#e879f9', fullCircle: true });
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX + Math.cos(a) * 28,
            y: this.snakeY + Math.sin(a) * 28,
            vx: Math.cos(a) * 760,
            vy: Math.sin(a) * 760,
            radius: 8,
            damage: power * 0.95,
            color: '#e879f9',
            source: 'player',
            duration: 0.95,
            pierceLeft: 3,
            shape: 'diamond',
            bulletPattern: 'linear',
          });
        }
        break;
      }
    }
  }

  public getStanceDamageMult(): number {
    return this.tacticalStance === 'ASSAULT' ? 1.28 : 1.0;
  }

  public getStanceFireRateMult(): number {
    return this.tacticalStance === 'ASSAULT' ? 1.2 : 1.0;
  }

  public getStanceSpeedMult(): number {
    if (this.tacticalStance === 'SINGULARITY') return 1.18;
    if (this.tacticalStance === 'AEGIS') return 0.88;
    return 1.0;
  }

  public getStanceOverdriveMult(): number {
    const base = (this.gachaStats?.overdriveGainMult || 1.0) + this.overdriveGainBonus;
    const stanceMult = this.tacticalStance === 'SINGULARITY' ? 1.45 : 1.0;
    const doubleMult = this.doubleOverdriveTimer > 0 ? 2.0 : 1.0;
    return base * stanceMult * doubleMult;
  }

  /**
   * Silky-smooth velocity-based knockback impulse (no choppy teleportation!)
   */
  public applyKnockback(enemy: Enemy, dirX: number, dirY: number, force: number) {
    if (enemy.isBoss) return;
    const len = Math.hypot(dirX, dirY);
    if (len < 0.001) return;
    const resist = enemy.isElite || enemy.isFieldBoss ? 0.55 : 1.0;
    enemy.kbVx = (enemy.kbVx || 0) + (dirX / len) * force * resist;
    enemy.kbVy = (enemy.kbVy || 0) + (dirY / len) * force * resist;
    const spd = Math.hypot(enemy.kbVx, enemy.kbVy);
    if (spd > 780) {
      enemy.kbVx = (enemy.kbVx / spd) * 780;
      enemy.kbVy = (enemy.kbVy / spd) * 780;
    }
  }

  public setStance(stance: TacticalStance) {
    if (!this.isRunning || this.isPaused) return;
    if (this.tacticalStance === stance || this.stanceCooldown > 0) return;
    this.tacticalStance = stance;
    this.stanceCooldown = 1.4;

    const meta: Record<TacticalStance, { label: string; color: string }> = {
      ASSAULT: { label: '🔴 突擊姿態 ASSAULT · 火力超頻', color: '#f43f5e' },
      AEGIS: { label: '🔵 堡壘姿態 AEGIS · 護盾反制', color: '#38bdf8' },
      SINGULARITY: { label: '🟣 奇點姿態 SINGULARITY · 元素過載', color: '#c084fc' },
    };
    const info = meta[stance];
    this.actionBanner = { text: info.label, color: info.color, timer: 1.0, maxTimer: 1.0 };
    sound.playDash();

    // Stance Shift Pulse (姿態切換脈衝)
    const pulseRadius = this.stanceShiftBonusShield > 0 ? 210 : 150;
    this.slashArcs.push({
      x: this.snakeX,
      y: this.snakeY,
      angle: this.snakeAngle,
      radius: pulseRadius,
      life: 0.28,
      maxLife: 0.28,
      color: info.color,
      fullCircle: true,
    });
    if (this.stanceShiftBonusShield > 0) {
      this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + this.stanceShiftBonusShield);
      this.addDamageNumber(this.snakeX, this.snakeY - 34, `+${this.stanceShiftBonusShield} 護盾`, info.color);
    }
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.snakeX;
      const dy = enemy.y - this.snakeY;
      const d = Math.hypot(dx, dy);
      if (d <= pulseRadius + enemy.radius) {
        const dmg = (this.stanceShiftBonusShield > 0 ? 115 : 55) * this.globalDamageMult;
        this.applyDamageToEnemy(enemy, dmg, 'Stance Shift Pulse');
        if (d > 1) {
          this.applyKnockback(enemy, dx, dy, 380);
        }
      }
    }
  }

  public cycleStance() {
    const order: TacticalStance[] = ['ASSAULT', 'AEGIS', 'SINGULARITY'];
    const next = order[(order.indexOf(this.tacticalStance) + 1) % order.length];
    this.setStance(next);
  }

  public triggerArcSlash() {
    if (!this.isRunning || this.isPaused || this.arcSlashCooldown > 0) return;
    this.slashComboStep = (this.slashComboStep % 3) + 1;
    this.slashComboResetTimer = 1.2;
    const isFinisher = this.slashComboStep === 3;
    this.arcSlashCooldown = isFinisher ? 0.24 : 0.16;

    const stanceRadiusMult = this.tacticalStance === 'ASSAULT' ? 1.2 : 1.0;
    const slashRadius = (isFinisher ? 290 : 225) * stanceRadiusMult;
    const slashColor = this.overdriveActiveTimer > 0 ? '#facc15' : isFinisher ? '#f59e0b' : this.slashComboStep === 2 ? '#a855f7' : '#38bdf8';

    this.slashArcs.push({
      x: this.snakeX,
      y: this.snakeY,
      angle: this.snakeAngle,
      radius: slashRadius,
      life: isFinisher ? 0.3 : 0.22,
      maxLife: isFinisher ? 0.3 : 0.22,
      color: slashColor,
      fullCircle: isFinisher,
    });
    sound.playDash();
    this.screenShake = Math.max(this.screenShake, isFinisher ? 11 : 5);
    if (isFinisher) {
      this.environment.impartImpulse(this.snakeX, this.snakeY, 320, 105);
    }

    // Melee slash destroys enemy bullets inside cleave radius!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.source === 'enemy' && Math.hypot(p.x - this.snakeX, p.y - this.snakeY) <= slashRadius) {
        this.projectiles.splice(i, 1);
      }
    }

    // Resonance chain damage bonus (+2% per hit, up to +100%)
    const comboBonus = 1 + Math.min(1.0, this.comboCount * 0.02);
    let hits = 0;
    for (const enemy of this.enemies) {
      const dx = enemy.x - this.snakeX;
      const dy = enemy.y - this.snakeY;
      const dist = Math.hypot(dx, dy);
      if (dist <= slashRadius + enemy.radius) {
        const angleToEnemy = Math.atan2(dy, dx);
        let diff = angleToEnemy - this.snakeAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (isFinisher || Math.abs(diff) <= Math.PI * 0.72 || dist < 95) {
          const baseDmg = isFinisher ? 680 : 420;
          const dmg =
            (baseDmg + this.level * 52 + this.ramDamage * 1.2) *
            this.globalDamageMult *
            this.getStanceDamageMult() *
            this.getTempBuffDmgMult() *
            comboBonus *
            (this.overdriveActiveTimer > 0 ? 1.8 : 1);
          this.applyDamageToEnemy(enemy, dmg, isFinisher ? 'Nova Spin Finisher' : 'Arc Pulse Slash');
          if (isFinisher) {
            this.applyElementalStatus(enemy, 'SHOCK');
          }
          if (dist > 1) {
            this.applyKnockback(enemy, dx, dy, isFinisher ? 720 : 420);
          }
          hits++;
        }
      }
    }
    if (hits > 0) {
      this.addResonanceCombo(hits);
      this.overdriveGauge = Math.min(100, this.overdriveGauge + hits * (isFinisher ? 4.5 : 3.0) * this.getStanceOverdriveMult());
      // Melee lifesteal sustain on hit
      const healAmt = Math.min(48, hits * (isFinisher ? 12 : 8));
      this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + healAmt);
    }
  }

  public triggerGravityPulse() {
    if (!this.isRunning || this.isPaused || this.overdriveGauge < 50 || this.gravityPulseCooldown > 0) return;
    this.overdriveGauge = Math.max(0, this.overdriveGauge - 50);
    this.gravityPulseCooldown = this.gravityPulseCorrode ? 2.5 : 4.0;

    const focalX = this.snakeX + Math.cos(this.snakeAngle) * 140;
    const focalY = this.snakeY + Math.sin(this.snakeAngle) * 140;
    const pullRadius = 330;

    this.slashArcs.push({
      x: focalX,
      y: focalY,
      angle: 0,
      radius: pullRadius,
      life: 0.42,
      maxLife: 0.42,
      color: '#c084fc',
      fullCircle: true,
    });
    this.screenShake = Math.max(this.screenShake, 10);
    this.actionBanner = { text: '🟣 奇點重力脈衝 · GRAVITY WELL!', color: '#c084fc', timer: 1.2, maxTimer: 1.2 };
    sound.playLoopResonance();
    this.environment.impartImpulse(focalX, focalY, 380, -110);

    let pulled = 0;
    for (const enemy of this.enemies) {
      const dx = focalX - enemy.x;
      const dy = focalY - enemy.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= pullRadius + enemy.radius) {
        if (!enemy.isBoss && dist > 20) {
          enemy.x += dx * 0.68;
          enemy.y += dy * 0.68;
        }
        const dmg = (150 + this.level * 16) * this.globalDamageMult * this.getStanceDamageMult();
        this.applyDamageToEnemy(enemy, dmg, 'Singularity Gravity Pulse');
        this.applyElementalStatus(enemy, 'FROST');
        this.applyElementalStatus(enemy, 'SHOCK');
        if (this.gravityPulseCorrode) {
          this.applyElementalStatus(enemy, 'CORRODE');
        }
        pulled++;
      }
    }
    if (pulled > 0) this.addResonanceCombo(pulled);
  }

  public triggerOverdriveBurst() {
    if (!this.isRunning || this.isPaused || this.overdriveGauge < 100 || this.overdriveActiveTimer > 0) return;
    this.overdriveGauge = 0;
    this.overdriveActiveTimer = 3.8;
    this.overdriveTickTimer = 0;
    this.screenShake = 14;
    this.actionBanner = { text: '⚡ 星穹過載解放！！OVERDRIVE BURST!', color: '#facc15', timer: 1.8, maxTimer: 1.8 };
    sound.playLoopResonance();
    this.environment.impartImpulse(this.snakeX, this.snakeY, 450, 120);
  }

  public addResonanceCombo(amount: number) {
    this.comboCount += amount;
    this.comboTimer = 4.2;
  }

  public setControlMode(mode: 'PC' | 'MOBILE') {
    this.controlMode = mode;
    this.isAimingAttack = false;
    this.isTouchAimActive = false;
    this.isTouchAimCancelled = false;
    this.touchAimDragged = false;
    this.touchDirection = null;
    this.mousePos = null;
    this.aimHoldTime = 0;
  }

  public startTouchAim() {
    if (!this.isRunning || this.isPaused) return;
    this.isAimingAttack = true;
    this.isTouchAimActive = true;
    this.isTouchAimCancelled = false;
    this.touchAimDragged = false;
    this.aimHoldTime = 0;
    this.mousePos = null;
  }

  public setTouchAimAngle(angle: number) {
    this.aimAngle = angle;
    this.isTouchAimActive = true;
    this.touchAimDragged = true;
    this.mousePos = null;
  }

  public setTouchAimCancel(cancelled: boolean) {
    this.isTouchAimCancelled = cancelled;
  }

  public releaseTouchAim(cancelled: boolean = false) {
    if (!this.isAimingAttack && !this.isTouchAimActive) return;
    const shouldCancel = cancelled || this.isTouchAimCancelled;
    this.isAimingAttack = false;
    this.isTouchAimActive = false;
    this.isTouchAimCancelled = false;
    this.touchAimDragged = false;
    this.aimHoldTime = 0;
    if (!shouldCancel) {
      this.triggerPrimaryAttack();
    }
  }

  public setTouchSteering(dx: number, dy: number) {
    if (Math.hypot(dx, dy) > 0.1) {
      this.touchDirection = { x: dx, y: dy };
      this.useMouseSteering = false;
    } else {
      this.touchDirection = null;
    }
  }

  public triggerDash() {
    if (this.dashCooldown <= 0 && !this.isDashing) {
      this.isDashing = true;
      this.dashTimer = this.dashDuration;
      this.dodgeInvulnTimer = this.dashDuration + 0.08;
      this.dashCooldown = this.maxDashCooldown * (this.tacticalStance === 'SINGULARITY' ? 0.8 : 1.0);
      this.isBlocking = false;
      // Dodge heals +8 HP (+ talisman combo bonus)
      const healAmt = 8 + (this.gachaStats?.dodgeHealBonus || 0);
      if (this.snakeHp < this.snakeMaxHp) {
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + healAmt);
        this.addDamageNumber(this.snakeX, this.snakeY - 26, `+${healAmt} HP`, '#10b981');
      }
      sound.playDash();

      this.screenShake = 8;
      this.environment.impartImpulse(this.snakeX, this.snakeY, 280, 60);
      for (let i = 0; i < 20; i++) {
        this.addParticle(
          this.snakeX - Math.cos(this.snakeAngle) * 22 + (Math.random() - 0.5) * 15,
          this.snakeY - Math.sin(this.snakeAngle) * 22 + (Math.random() - 0.5) * 15,
          -Math.cos(this.snakeAngle) * (180 + Math.random() * 240),
          -Math.sin(this.snakeAngle) * (180 + Math.random() * 240),
          '#38bdf8',
          0.35 + Math.random() * 0.25,
          6 + Math.random() * 4,
          'square'
        );
      }
    }
  }

  public setStage(stageNum: number) {
    this.stageNumber = Math.max(1, Math.floor(stageNum));
    this.stageConfig = getStageConfig(this.stageNumber);
    this.initAbyssFloor(this.stageNumber);
  }

  public getFloorBaseLevel(): number {
    return 1 + (this.abyssFloor - 1) * 15;
  }

  public getLevelAtPosition(x: number, y: number): number {
    return getLevelAtWorldPos(this.worldSeed, x, y, (this.abyssFloor - 1) * 15);
  }

  public getOrCreateChunk(cx: number, cy: number): WorldChunk {
    const key = `${cx},${cy}`;
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = generateChunk(this.worldSeed, cx, cy, (this.abyssFloor - 1) * 15);
      this.chunks.set(key, chunk);
      // Evict very far unmodified chunks to prevent mobile browser OOM crashes during long exploration
      if (this.chunks.size > 96) {
        for (const [k, ch] of this.chunks.entries()) {
          const dist = Math.max(Math.abs(ch.cx - this.currentChunkX), Math.abs(ch.cy - this.currentChunkY));
          if (dist > 6) {
            this.chunks.delete(k);
          }
          if (this.chunks.size <= 72) break;
        }
      }
    }
    return chunk;
  }

  public initAbyssFloor(floorNum: number, customSeed?: number) {
    this.abyssFloor = Math.max(1, Math.floor(floorNum));
    this.stageNumber = this.abyssFloor;
    this.stageConfig = getStageConfig(this.abyssFloor);
    this.worldSeed = customSeed ?? Math.floor(100000 + Math.random() * 899999);
    this.chunks.clear();
    this.clearedChunkKeys.clear();
    this.activeMeteorVein = null;
    this.activeVoidRift = null;
    this.activeLeyline = null;
    this.voidMirrorEncounter = null;
    this.exploredChunkCount = 0;
    this.bossesDefeatedCount = 0;
    this.structuresClearedCount = 0;
    this.chestsOpenedCount = 0;
    this.wave = 1;
    this.bossSpawnedInStage = false;
    this.currentBoss = null;
    this.abyssPortal = null;
    this.activeRelay = null;
    this.ionStrikes = [];
    this.enemies = [];
    this.projectiles = [];
    this.mines = [];
    this.venomPuddles = [];
    this.abyssCamps = [];
    this.waypoints = [];
    this.chests = [];
    this.shrines = [];
    this.wildPacks = [];
    this.customPin = null;
    this.stats.abyssFloorReached = Math.max(this.stats.abyssFloorReached || 1, this.abyssFloor);

    // Pre-generate 3x3 chunks around origin (0,0)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.getOrCreateChunk(dx, dy);
        if (dx === 0 && dy === 0 && !ch.explored) {
          ch.explored = true;
          this.exploredChunkCount = 1;
        }
      }
    }
    this.currentBiome = getBiomeAtWorldPos(this.worldSeed, this.snakeX, this.snakeY);

    this.actionBanner = {
      text: `🌍 無限深淵世界已生成 · 種子 #${this.worldSeed} [按 M 開啟無限大地圖]`,
      color: '#38bdf8',
      timer: 2.6,
      maxTimer: 2.6,
    };
  }

  public fastTravelTo(x: number, y: number, label: string) {
    this.snakeX = x;
    this.snakeY = y;
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].x = x;
      this.segments[i].y = y + (i + 1) * SEGMENT_DISTANCE;
    }
    this.resetPathHistory();
    this.projectiles = [];
    this.revealFogAt(x, y);
    sound.playLoopResonance();
    this.slashArcs.push({ x, y, angle: 0, radius: 220, life: 0.4, maxLife: 0.4, color: '#22d3ee', fullCircle: true });
    this.actionBanner = { text: `🌀 快速傳送至：${label}`, color: '#22d3ee', timer: 1.6, maxTimer: 1.6 };
  }

  public setCustomPin(x: number, y: number, label: string = '自訂目標點') {
    this.customPin = { x, y, label };
  }

  public clearCustomPin() {
    this.customPin = null;
  }

  private revealFogAt(wx: number, wy: number) {
    const N = this.fogGridSize;
    if (this.exploredCells.length !== N * N) return;
    const minCoord = this.originX - WORLD_RADIUS;
    const span = WORLD_RADIUS * 2;
    const cx = Math.floor(((wx - minCoord) / span) * N);
    const cy = Math.floor(((wy - minCoord) / span) * N);
    let changed = false;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy > 5) continue;
        const gx = cx + dx;
        const gy = cy + dy;
        if (gx >= 0 && gx < N && gy >= 0 && gy < N) {
          const idx = gy * N + gx;
          if (!this.exploredCells[idx]) {
            this.exploredCells[idx] = true;
            changed = true;
          }
        }
      }
    }
    if (changed) {
      let totalInCircle = 0;
      let exploredCount = 0;
      for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
          const nx = (gx + 0.5) / N * 2 - 1;
          const ny = (gy + 0.5) / N * 2 - 1;
          if (nx * nx + ny * ny <= 1.05) {
            totalInCircle++;
            if (this.exploredCells[gy * N + gx]) exploredCount++;
          }
        }
      }
      this.explorationPercent = Math.min(100, Math.round((exploredCount / Math.max(1, totalInCircle)) * 100));
    }
  }

  public descendToNextFloor() {
    const nextFloor = this.abyssFloor + 1;
    this.snakeHp = this.snakeMaxHp;
    this.snakeShield = this.snakeMaxShield;
    this.overdriveGauge = Math.min(100, this.overdriveGauge + 40);
    this.snakeX = this.originX;
    this.snakeY = this.originY;
    for (let i = 0; i < this.segments.length; i++) {
      this.segments[i].x = this.originX;
      this.segments[i].y = this.originY + (i + 1) * SEGMENT_DISTANCE;
    }
    this.initAbyssFloor(nextFloor);
    sound.playLevelUp();
    if (this.onFloorChange) {
      this.onFloorChange(nextFloor);
    }
  }

  public exportRunSnapshot(): RunSnapshot {
    return {
      stageNumber: this.abyssFloor,
      abyssFloor: this.abyssFloor,
      worldSeed: this.worldSeed,
      snakeX: this.snakeX,
      snakeY: this.snakeY,
      maxDepthMeters: this.maxDepthMeters,
      wave: this.currentZone.index,
      waveTimer: this.waveTimer,
      waveKills: this.waveKills,
      level: this.level,
      exp: this.exp,
      maxExp: this.maxExp,
      score: this.score,
      scrap: this.scrap,
      snakeHp: this.snakeHp,
      snakeMaxHp: this.snakeMaxHp,
      snakeShield: this.snakeShield,
      snakeMaxShield: this.snakeMaxShield,
      overdriveGauge: this.overdriveGauge,
      tacticalStance: this.tacticalStance,
      headWeapons: this.headWeapons.map((hw) => ({ ...hw })),
      segments: this.segments.map((seg) => ({ ...seg })),
      globalDamageMult: this.globalDamageMult,
      fireRateMult: this.fireRateMult,
      ramDamage: this.ramDamage,
      maxDashCooldown: this.maxDashCooldown,
      elementalDamageMult: this.elementalDamageMult,
      elementalRadiusMult: this.elementalRadiusMult,
      stanceShiftBonusShield: this.stanceShiftBonusShield,
      overdriveGainBonus: this.overdriveGainBonus,
      gravityPulseCorrode: this.gravityPulseCorrode,
      reactorAutoShieldLevel: this.reactorAutoShieldLevel,
      bossSpawnedInStage: this.bossSpawnedInStage,
      wave1EliteSpawned: this.wave1EliteSpawned,
      stats: { ...this.stats, weaponDamage: { ...this.stats.weaponDamage } },
      savedAt: new Date().toISOString(),
    };
  }

  public restoreRunSnapshot(snap: RunSnapshot) {
    const floor = snap.abyssFloor || snap.stageNumber || 1;
    this.initAbyssFloor(floor, snap.worldSeed);
    if (snap.snakeX !== undefined && snap.snakeY !== undefined) {
      this.snakeX = snap.snakeX;
      this.snakeY = snap.snakeY;
    }
    this.maxDepthMeters = snap.maxDepthMeters || 0;
    this.level = snap.level;
    this.exp = snap.exp;
    this.maxExp = snap.maxExp;
    this.score = snap.score;
    this.scrap = snap.scrap;
    this.snakeMaxHp = snap.snakeMaxHp;
    this.snakeHp = Math.min(this.snakeMaxHp, Math.max(1, snap.snakeHp));
    this.snakeMaxShield = snap.snakeMaxShield;
    this.snakeShield = Math.min(this.snakeMaxShield, Math.max(0, snap.snakeShield));
    this.overdriveGauge = snap.overdriveGauge;
    this.tacticalStance = snap.tacticalStance || 'ASSAULT';
    if (snap.headWeapons && snap.headWeapons.length > 0) {
      this.headWeapons = snap.headWeapons.map((hw) => ({ ...hw, lastFireTime: 0 }));
    }
    if (snap.segments && snap.segments.length > 0) {
      this.segments = snap.segments.map((seg) => ({ ...seg, lastFireTime: 0 }));
    }
    this.globalDamageMult = snap.globalDamageMult || 1.0;
    this.fireRateMult = snap.fireRateMult || 1.0;
    this.ramDamage = snap.ramDamage || this.ramDamage;
    this.maxDashCooldown = snap.maxDashCooldown || this.maxDashCooldown;
    this.elementalDamageMult = snap.elementalDamageMult || 1.0;
    this.elementalRadiusMult = snap.elementalRadiusMult || 1.0;
    this.stanceShiftBonusShield = snap.stanceShiftBonusShield || 0;
    this.overdriveGainBonus = snap.overdriveGainBonus || 0;
    this.gravityPulseCorrode = !!snap.gravityPulseCorrode;
    this.reactorAutoShieldLevel = snap.reactorAutoShieldLevel || 0;
    if (snap.stats) {
      this.stats = { ...this.stats, ...snap.stats, weaponDamage: { ...(snap.stats.weaponDamage || {}) } };
    }
    this.actionBanner = {
      text: `💾 已還原深淵第 ${this.abyssFloor} 層進度！Lv.${this.level}`,
      color: '#22d3ee',
      timer: 2.0,
      maxTimer: 2.0,
    };
  }

  public start() {
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = performance.now();
    sound.startBgm();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  public stop() {
    this.isRunning = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.inputAbortController.abort();
    sound.stopBgm();
  }

  public addHeadWeapon(type: TurretType) {
    const existing = this.headWeapons.find((w) => w.type === type);
    if (existing) {
      existing.level += 1;
    } else {
      this.headWeapons.push({
        type,
        level: 1,
        lastFireTime: 0,
      });
    }
    sound.playPickup();
  }

  public addSegment(type: TurretType) {
    const last = this.segments[this.segments.length - 1];
    const prevX = last ? last.x : this.snakeX;
    const prevY = last ? last.y : this.snakeY;
    const prevAngle = last ? last.angle : this.snakeAngle;

    this.segments.push({
      x: prevX - Math.cos(prevAngle) * SEGMENT_DISTANCE,
      y: prevY - Math.sin(prevAngle) * SEGMENT_DISTANCE,
      angle: prevAngle,
      turretType: type,
      turretLevel: 1,
      lastFireTime: 0,
      targetAngle: prevAngle,
    });

    if (type === 'DRONE') {
      this.drones.push({
        id: Math.random().toString(),
        angle: Math.random() * Math.PI * 2,
        distance: 100 + Math.random() * 50,
        damage: 26 * this.globalDamageMult,
        lastShot: 0,
      });
    }

    sound.playPickup();
    this.addDamageNumber(this.snakeX, this.snakeY - 32, `🛡️ 蛇身延長！守衛半徑 +${SEGMENT_DISTANCE}m`, '#00f0ff');
  }

  public upgradeTurretsOfType(type: TurretType) {
    // Upgrade both head weapons and body segments of this type
    this.headWeapons.forEach((hw) => {
      if (hw.type === type) hw.level += 1;
    });
    this.segments.forEach((seg) => {
      if (seg.turretType === type) seg.turretLevel += 1;
    });
    sound.playPickup();
  }

  private loop(now: number) {
    if (!this.isRunning) return;

    const dt = Math.min(Math.max(0, (now - this.lastTime) / 1000), 0.08);
    this.lastTime = now;

    try {
      if (!this.isPaused) {
        this.update(dt);
        // Hard-cap high-volume pools so mobile RAM stays rock-solid during intense swarms
        if (this.projectiles.length > 220) this.projectiles.splice(0, this.projectiles.length - 220);
        if (this.items.length > 140) this.items.splice(0, this.items.length - 140);
      }
      this.render();
    } catch (err) {
      console.error('[Astral Serpent] Recovered from frame error:', err);
    }

    if (this.isRunning) {
      this.rafId = requestAnimationFrame(this.boundLoop);
    }
  }

  private update(rawDt: number) {
    // Cinematic Snake Meltdown / Chain-Explosion Death Sequence before returning to Home Screen!
    if (this.isDying) {
      this.deathAnimTimer = Math.max(0, this.deathAnimTimer - rawDt);
      this.deathSegTimer -= rawDt;
      const slowDt = rawDt * 0.16;

      // Sequentially detonate snake head & body segments in chain explosions
      if (this.deathSegTimer <= 0 && this.deathDetonatedCount <= this.segments.length) {
        this.deathSegTimer = 0.075;
        const target =
          this.deathDetonatedCount === 0
            ? { x: this.snakeX, y: this.snakeY }
            : this.segments[this.deathDetonatedCount - 1];
        if (target) {
          this.screenShake = Math.max(this.screenShake, this.deathDetonatedCount === 0 ? 18 : 9);
          this.slashArcs.push({
            x: target.x,
            y: target.y,
            angle: 0,
            radius: this.deathDetonatedCount === 0 ? 190 : 88,
            life: 0.42,
            maxLife: 0.42,
            color: this.deathDetonatedCount % 2 === 0 ? '#ef4444' : '#facc15',
            fullCircle: true,
          });
          const burstN = this.deathDetonatedCount === 0 ? 28 : 12;
          for (let p = 0; p < burstN; p++) {
            const ang = (p / burstN) * Math.PI * 2 + Math.random() * 0.3;
            const spd = 110 + Math.random() * 260;
            this.addParticle(
              target.x,
              target.y,
              Math.cos(ang) * spd,
              Math.sin(ang) * spd,
              p % 3 === 0 ? '#facc15' : p % 2 === 0 ? '#ef4444' : '#38bdf8',
              0.55 + Math.random() * 0.4,
              4 + Math.random() * 4,
              'square'
            );
          }
          if (this.deathDetonatedCount === 0) {
            sound.playBossDeath();
          }
        }
        this.deathDetonatedCount += 1;
      }

      // Keep particles, slash arcs, camera shake, and damage numbers animating smoothly during meltdown
      this.updateParticles(slowDt * 3.2);
      for (let i = this.slashArcs.length - 1; i >= 0; i--) {
        this.slashArcs[i].life -= rawDt;
        if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
      }
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - rawDt * 22);

      if (this.deathAnimTimer <= 0) {
        this.isDying = false;
        this.gameOver(false);
      }
      return;
    }

    // Hit-stop freeze frame on Perfect Parry
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      if (this.actionBanner) {
        this.actionBanner.timer = Math.max(0, this.actionBanner.timer - rawDt);
        if (this.actionBanner.timer <= 0) this.actionBanner = null;
      }
      return;
    }

    // Track hold duration so quick clicks do NOT trigger bullet-time; true hold (>= 0.18s) enters bullet-time!
    if (this.isAimingAttack) {
      this.aimHoldTime += rawDt;
    } else {
      this.aimHoldTime = 0;
    }

    // Bullet-time slow motion on Perfect Dodge or True Hold-to-Aim (>= 0.18s)
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.35;
    }
    if (this.isBulletTimeAiming) {
      dt = Math.min(dt, rawDt * 0.22);
    }

    this.stats.timeSurvived += dt;

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 20);
    }

    // Out-of-Combat Auto-Heal (3.5s without taking damage -> Brawl-Stars style smooth HP regeneration!)
    this.timeSinceLastDamage += rawDt;
    if (this.timeSinceLastDamage >= 3.5 && this.snakeHp > 0 && this.snakeHp < this.snakeMaxHp) {
      this.isAutoHealing = true;
      const healPerSec = Math.max(22, this.snakeMaxHp * 0.12);
      this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + healPerSec * rawDt);
      this.autoHealTickTimer -= rawDt;
      if (this.autoHealTickTimer <= 0) {
        this.autoHealTickTimer = 0.75;
        this.addDamageNumber(this.snakeX, this.snakeY - 38, `💚 +${Math.round(healPerSec * 0.75)}`, '#4ade80');
      }
    } else {
      this.isAutoHealing = false;
    }

    // Update Temporary Buffs & Rainbow Godmode (限時無敵秒殺!)
    for (let i = this.tempBuffs.length - 1; i >= 0; i--) {
      this.tempBuffs[i].timer -= rawDt;
      if (this.tempBuffs[i].timer <= 0) this.tempBuffs.splice(i, 1);
    }
    if (this.rainbowGodTimer > 0) {
      this.rainbowGodTimer = Math.max(0, this.rainbowGodTimer - rawDt);
      // Continuous rainbow aura clearing enemies on contact!
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (Math.hypot(e.x - this.snakeX, e.y - this.snakeY) <= SNAKE_HEAD_RADIUS + e.radius + 90) {
          if (!e.isBoss) {
            this.addDamageNumber(e.x, e.y - 20, '🌈 一擊秒殺!', '#f472b6');
            this.killEnemy(e, i);
          } else {
            this.applyDamageToEnemy(e, 2400 * rawDt * 8, 'Rainbow Godmode');
          }
        }
      }
    }

    // Brawl-Stars Ammo Reload & Card Deck Draw / Burst Window Timers
    if (this.primaryAttackCooldown > 0) this.primaryAttackCooldown = Math.max(0, this.primaryAttackCooldown - rawDt);
    if (this.ammo < this.maxAmmo) {
      const reloadRate = (1 / this.ammoReloadTime) * this.fireRateMult * this.getStanceFireRateMult() * this.getTempBuffReloadMult();
      this.ammo = Math.min(this.maxAmmo, this.ammo + rawDt * reloadRate);
    }
    if (this.hand.length < this.maxHandSize) {
      this.cardDrawTimer -= rawDt;
      if (this.cardDrawTimer <= 0) {
        this.cardDrawTimer = this.cardDrawInterval;
        this.drawRandomCard();
      }
    } else {
      this.cardDrawTimer = this.cardDrawInterval;
    }
    // While a card is armed in the Play Zone, never decay burst timer or usesLeft!
    if (this.cardBurstTimer > 0 && !this.armedCard) {
      this.cardBurstTimer = Math.max(0, this.cardBurstTimer - rawDt);
      if (this.cardBurstTimer <= 0) {
        this.cardBurstStacks = 0;
      }
    }

    // Process Single-Lane Rapid-Fire Ranged Basic Attack Burst!
    for (let i = this.basicBurstQueue.length - 1; i >= 0; i--) {
      const b = this.basicBurstQueue[i];
      b.delay -= rawDt;
      if (b.delay <= 0) {
        const speed = 980;
        const duration = 0.72; // Exact 705px travel range matching the 1:1 aim corridor!
        this.projectiles.push({
          id: Math.random().toString(),
          x: this.snakeX + Math.cos(b.angle) * 28,
          y: this.snakeY + Math.sin(b.angle) * 28,
          vx: Math.cos(b.angle) * speed,
          vy: Math.sin(b.angle) * speed,
          radius: 13, // Big, bold, high-impact energy bolt!
          damage: b.damage,
          color: b.color,
          source: 'player',
          duration,
          pierceLeft: 2,
          shape: 'shard',
          bulletPattern: 'linear',
        });
        this.addMuzzleFlash(this.snakeX, this.snakeY, b.angle, 'GATLING', b.color);
        this.basicBurstQueue.splice(i, 1);
      }
    }

    // Process Delayed Staggered Railgun Volleys (3-Wave Barrage!)
    for (let i = this.delayedVolleys.length - 1; i >= 0; i--) {
      const v = this.delayedVolleys[i];
      v.delay -= rawDt;
      if (v.delay <= 0) {
        for (let k = 0; k < v.count; k++) {
          const off = ((k / Math.max(1, v.count - 1)) - 0.5) * 0.48;
          const a = v.angle + off;
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX + Math.cos(a) * 28,
            y: this.snakeY + Math.sin(a) * 28,
            vx: Math.cos(a) * 960,
            vy: Math.sin(a) * 960,
            radius: 7 + v.tier,
            damage: v.power,
            color: v.tier >= 3 ? '#facc15' : '#38bdf8',
            source: 'player',
            duration: 0.95,
            pierceLeft: 2 + v.tier,
            shape: 'shard',
            bulletPattern: 'linear',
          });
        }
        this.addMuzzleFlash(this.snakeX, this.snakeY, v.angle, 'GATLING', '#38bdf8');
        sound.playDash();
        this.delayedVolleys.splice(i, 1);
      }
    }

    // Process Active Collapsing Black Hole Vortexes!
    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.life -= rawDt;
      bh.tickTimer -= rawDt;
      // Continuous smooth gravitational pull
      for (const e of this.enemies) {
        const dx = bh.x - e.x;
        const dy = bh.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d <= bh.radius + e.radius && d > 12) {
          this.applyKnockback(e, dx, dy, 1300 * rawDt);
        }
      }
      if (bh.tickTimer <= 0) {
        bh.tickTimer = 0.28;
        for (const e of this.enemies) {
          if (Math.hypot(e.x - bh.x, e.y - bh.y) <= bh.radius + e.radius) {
            this.applyDamageToEnemy(e, bh.damage * 0.22, 'Black Hole Tick');
            this.applyElementalStatus(e, 'SHOCK');
            this.applyElementalStatus(e, 'CORRODE');
          }
        }
      }
      if (bh.life <= 0) {
        // Final Supernova Implosion!
        this.detonateExplosion(bh.x, bh.y, bh.radius, bh.damage, 'Black Hole Implosion', true);
        this.slashArcs.push({ x: bh.x, y: bh.y, angle: 0, radius: bh.radius, life: 0.45, maxLife: 0.45, color: '#e879f9', fullCircle: true });
        this.blackHoles.splice(i, 1);
      }
    }

    // Tick Boss Break-Crit Vulnerability timers & Boss HP-Lock message throttle
    if (this.bossLockMsgCooldown > 0) this.bossLockMsgCooldown = Math.max(0, this.bossLockMsgCooldown - rawDt);
    for (const bid of Object.keys(this.bossBreakCritTimer)) {
      this.bossBreakCritTimer[bid] = Math.max(0, this.bossBreakCritTimer[bid] - rawDt);
      if (this.bossBreakCritTimer[bid] <= 0) delete this.bossBreakCritTimer[bid];
    }
    // Remove orphaned boss pillars if boss died
    for (let i = this.bossPillars.length - 1; i >= 0; i--) {
      const p = this.bossPillars[i];
      if (p.broken || !this.enemies.some((e) => e.id === p.bossId && e.hp > 0)) {
        this.bossPillars.splice(i, 1);
      }
    }

    // Tick Awakened Resonant Power Stones (包圍星石自動開火援護!)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.chunks.get(`${this.currentChunkX + dx},${this.currentChunkY + dy}`);
        if (!ch || !ch.resonantStones) continue;
        for (const stone of ch.resonantStones) {
          if (stone.activeTimer > 0) {
            stone.activeTimer = Math.max(0, stone.activeTimer - dt);
            stone.fireCooldown = Math.max(0, stone.fireCooldown - dt);
            if (stone.fireCooldown <= 0) {
              // Find nearest enemy within 680px and fire allied turret bolt!
              let nearest: Enemy | null = null;
              let bestD = 680;
              for (const e of this.enemies) {
                if (e.hp <= 0) continue;
                const d = Math.hypot(e.x - stone.x, e.y - stone.y);
                if (d < bestD) {
                  bestD = d;
                  nearest = e;
                }
              }
              if (nearest) {
                stone.fireCooldown = 0.42;
                const ang = Math.atan2(nearest.y - stone.y, nearest.x - stone.x);
                const stoneCol = stone.buffType === 'atk' ? '#f59e0b' : stone.buffType === 'spd' ? '#22d3ee' : '#34d399';
                this.projectiles.push({
                  id: Math.random().toString(),
                  x: stone.x + Math.cos(ang) * 20,
                  y: stone.y + Math.sin(ang) * 20,
                  vx: Math.cos(ang) * 860,
                  vy: Math.sin(ang) * 860,
                  radius: 9,
                  damage: (300 + this.level * 34) * this.globalDamageMult * this.getTempBuffDmgMult(),
                  color: stoneCol,
                  source: 'player',
                  duration: 0.85,
                  pierceLeft: 1,
                  shape: 'diamond',
                  bulletPattern: 'linear',
                });
                this.addParticle(stone.x, stone.y, Math.cos(ang) * 90, Math.sin(ang) * 90, stoneCol, 0.25, 4, 'circle');
              }
            }
          }
        }
      }
    }

    // Tactical combat timers
    if (this.playerHitFlashTimer > 0) this.playerHitFlashTimer = Math.max(0, this.playerHitFlashTimer - rawDt);
    for (let i = this.directionalHits.length - 1; i >= 0; i--) {
      this.directionalHits[i].timer -= rawDt;
      if (this.directionalHits[i].timer <= 0) {
        this.directionalHits.splice(i, 1);
      }
    }
    if (this.loopTriggerCooldown > 0) this.loopTriggerCooldown = Math.max(0, this.loopTriggerCooldown - rawDt);
    if (this.encircleFlash) {
      this.encircleFlash.life -= rawDt;
      if (this.encircleFlash.life <= 0) this.encircleFlash = null;
    }
    if (this.isBlocking) this.blockHoldTime += rawDt;
    if (this.parryFlashTimer > 0) this.parryFlashTimer = Math.max(0, this.parryFlashTimer - rawDt);
    if (this.dodgeInvulnTimer > 0) this.dodgeInvulnTimer = Math.max(0, this.dodgeInvulnTimer - rawDt);
    if (this.arcSlashCooldown > 0) this.arcSlashCooldown = Math.max(0, this.arcSlashCooldown - rawDt);
    if (this.stanceCooldown > 0) this.stanceCooldown = Math.max(0, this.stanceCooldown - rawDt);
    if (this.gravityPulseCooldown > 0) this.gravityPulseCooldown = Math.max(0, this.gravityPulseCooldown - rawDt);
    if (this.doubleOverdriveTimer > 0) this.doubleOverdriveTimer = Math.max(0, this.doubleOverdriveTimer - rawDt);
    if (this.lastReactionTimer > 0) this.lastReactionTimer = Math.max(0, this.lastReactionTimer - rawDt);
    if (this.activeEventAlert) {
      this.activeEventAlert.timer -= rawDt;
      if (this.activeEventAlert.timer <= 0) this.activeEventAlert = null;
    }
    if (this.slashComboResetTimer > 0) {
      this.slashComboResetTimer -= rawDt;
      if (this.slashComboResetTimer <= 0) this.slashComboStep = 0;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= rawDt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.actionBanner) {
      this.actionBanner.timer -= rawDt;
      if (this.actionBanner.timer <= 0) this.actionBanner = null;
    }

    // Dodge afterimages
    if (this.isDashing) {
      this.dodgeAfterimages.push({ x: this.snakeX, y: this.snakeY, angle: this.snakeAngle, alpha: 0.65 });
    }
    for (let i = this.dodgeAfterimages.length - 1; i >= 0; i--) {
      this.dodgeAfterimages[i].alpha -= rawDt * 2.2;
      if (this.dodgeAfterimages[i].alpha <= 0) this.dodgeAfterimages.splice(i, 1);
    }

    // Slash arcs decay
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= rawDt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    // Active Overdrive Burst storm
    if (this.overdriveActiveTimer > 0) {
      this.overdriveActiveTimer = Math.max(0, this.overdriveActiveTimer - rawDt);
      this.overdriveTickTimer -= rawDt;
      if (this.overdriveTickTimer <= 0) {
        this.overdriveTickTimer = 0.16;
        const stormRadius = 265;
        this.slashArcs.push({
          x: this.snakeX,
          y: this.snakeY,
          angle: Math.random() * Math.PI * 2,
          radius: stormRadius,
          life: 0.2,
          maxLife: 0.2,
          color: '#facc15',
          fullCircle: true,
        });
        let hits = 0;
        for (const enemy of this.enemies) {
          const dist = Math.hypot(enemy.x - this.snakeX, enemy.y - this.snakeY);
          if (dist <= stormRadius + enemy.radius) {
            this.applyDamageToEnemy(enemy, (135 + this.level * 15) * this.globalDamageMult * this.getStanceDamageMult(), 'Overdrive Storm');
            hits++;
          }
        }
        if (hits > 0) this.addResonanceCombo(hits);
        // Clear enemy projectiles inside Overdrive storm
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const p = this.projectiles[i];
          if (p.source === 'enemy' && Math.hypot(p.x - this.snakeX, p.y - this.snakeY) <= stormRadius) {
            this.projectiles.splice(i, 1);
          }
        }
      }
    }

    // AEGIS Stance: passive body bullet-eraser pulse every 2.4s
    if (this.tacticalStance === 'AEGIS') {
      this.aegisInterceptTimer -= dt;
      if (this.aegisInterceptTimer <= 0) {
        this.aegisInterceptTimer = 2.4;
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const p = this.projectiles[i];
          if (p.source !== 'enemy') continue;
          const nearHead = Math.hypot(p.x - this.snakeX, p.y - this.snakeY) < 120;
          const nearSeg = !nearHead && this.segments.some((s) => Math.hypot(p.x - s.x, p.y - s.y) < 75);
          if (nearHead || nearSeg) {
            this.projectiles.splice(i, 1);
            this.addParticle(p.x, p.y, 0, 0, '#38bdf8', 0.25, 6, 'circle');
            this.addDamageNumber(p.x, p.y - 8, 'AEGIS 消彈', '#38bdf8');
            break;
          }
        }
      }
    }

    // Self-Defense Auto-Shield Upgrade Pulse (around Serpent)
    if (this.reactorAutoShieldLevel > 0) {
      this.reactorAutoPulseTimer -= dt;
      if (this.reactorAutoPulseTimer <= 0) {
        this.reactorAutoPulseTimer = Math.max(5.5, 10 - this.reactorAutoShieldLevel * 1.2);
        const shieldGrant = 25 + this.reactorAutoShieldLevel * 12;
        this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + shieldGrant);
        this.triggerShieldPulse(this.snakeX, this.snakeY, 220, (95 + this.level * 12) * this.globalDamageMult);
        this.addDamageNumber(this.snakeX, this.snakeY - 40, `⚡ 機體脈衝護盾 +${shieldGrant}`, '#38bdf8');
      }
    }

    // Sanctuary Outpost Repair Aura (near origin (0,0), non-destructible safe supply pad)
    const distFromOrigin = Math.hypot(this.snakeX - this.originX, this.snakeY - this.originY);
    this.inSanctuary = distFromOrigin <= SANCTUARY_RADIUS;
    if (this.inSanctuary) {
      if (this.snakeHp < this.snakeMaxHp) {
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + dt * 55);
      }
      if (this.snakeShield < this.snakeMaxShield) {
        this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + dt * 45);
      }
    }

    // Update dynamic atmospheric battlefield environment
    this.environment.update(dt, this.currentZone.index >= 5 || !!this.currentBoss);

    // Shield passive regeneration (modified by Tactical Stance)
    if (this.snakeShield < this.snakeMaxShield) {
      const shieldRegenMult = this.tacticalStance === 'AEGIS' ? 2.2 : this.tacticalStance === 'ASSAULT' ? 0.5 : 1.0;
      this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + dt * 8 * shieldRegenMult);
    }

    // Dash timer
    if (this.dashCooldown > 0) {
      this.dashCooldown -= dt;
    }
    if (this.isDashing) {
      this.dashTimer -= dt;
      if (this.dashTimer <= 0) {
        this.isDashing = false;
      }
    }

    // Open-World Abyss Progression, Depth Tracking, Camps, Boss Lair & Dynamic Spawning
    this.updateAbyssWorld(dt);

    // Controls & Snake Movement (Hold-to-Move!)
    this.updateSnakeInput(dt);
    this.updateSnakeBody(dt);

    // Drones (light escort support; primary firepower is now deliberate Brawl-style shots + Tactical Cards!)
    this.updateDrones(dt);

    // Projectiles, Mines, Puddles
    this.updateProjectiles(dt);
    this.updateMines(dt);
    this.updateVenomPuddles(dt);

    // Enemies (Enhanced AI & Formations)
    this.updateEnemies(dt);

    // Dynamic Battlefield Tactical Events (能源中繼塔 / 離子風暴 / 懸賞菁英)
    this.updateBattlefieldEvents(dt);

    // 50,000m Void Gate & Void Mirror Serpent Boss Encounter (Decoy + Pillar + True Snake Duel AI)
    this.updateVoidMirrorEncounter(dt);

    // Items & Magnet
    this.updateItems(dt);

    // Check Resonant Loop
    this.loopCheckTimer += dt;
    if (this.loopCheckTimer > 0.35) {
      this.loopCheckTimer = 0;
      this.checkResonantLoop();
    }

    // Particles & Damage numbers
    this.updateParticles(dt);
    this.updateDamageNumbers(dt);
    this.updateMuzzleFlashes(dt);

    // Camera follow snake
    this.updateCamera();

    // Check game over -> trigger cinematic meltdown death animation before returning home!
    if (this.snakeHp <= 0 && !this.isDying) {
      this.isDying = true;
      this.deathAnimTimer = this.deathAnimDuration;
      this.deathSegTimer = 0;
      this.deathDetonatedCount = 0;
      this.isAimingAttack = false;
      this.aimHoldTime = 0;
      this.isDashing = false;
    }
  }

  private updateMuzzleFlashes(dt: number) {
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const mf = this.muzzleFlashes[i];
      mf.life -= dt;
      if (mf.life <= 0) {
        this.muzzleFlashes.splice(i, 1);
      }
    }
  }

  public waveKills: number = 0;

  private updateAbyssWorld(dt: number) {
    // 1. Infinite Procedural Chunk Streaming & Biome Detection (Minecraft-style!)
    const pcx = Math.floor(this.snakeX / CHUNK_SIZE);
    const pcy = Math.floor(this.snakeY / CHUNK_SIZE);
    this.currentChunkX = pcx;
    this.currentChunkY = pcy;

    const depth = Math.round(Math.hypot(this.snakeX - this.originX, this.snakeY - this.originY));
    this.currentDepthMeters = depth;
    if (depth > this.maxDepthMeters) {
      this.maxDepthMeters = depth;
      this.stats.maxDepthMeters = Math.max(this.stats.maxDepthMeters || 0, depth);
    }

    // Stream 3x3 chunks around player & mark explored!
    let nearAnyOutpost = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.getOrCreateChunk(pcx + dx, pcy + dy);
        if (!ch.explored) {
          ch.explored = true;
          this.exploredChunkCount += 1;
        }
        // Check healing inside any unlocked Outpost
        if (ch.structure && ch.structure.type === 'OUTPOST' && ch.structure.unlocked) {
          if (Math.hypot(this.snakeX - ch.structure.x, this.snakeY - ch.structure.y) <= ch.structure.radius) {
            nearAnyOutpost = true;
          }
        }
        this.updateChunkContents(ch, dt);
      }
    }
    this.inSanctuary = nearAnyOutpost;

    // Detect Biome Transition
    const centerChunk = this.getOrCreateChunk(pcx, pcy);
    if (centerChunk.biome.id !== this.currentBiome.id) {
      this.currentBiome = centerChunk.biome;
      const localLv = this.getLevelAtPosition(this.snakeX, this.snakeY);
      this.actionBanner = {
        text: `🌍 進入生態域：${this.currentBiome.name} (難度 ×${this.currentBiome.difficultyMult.toFixed(2)} · Lv.${localLv})`,
        color: this.currentBiome.color,
        timer: 2.2,
        maxTimer: 2.2,
      };
    }

    // Clear Custom Pin on arrival
    if (this.customPin && Math.hypot(this.snakeX - this.customPin.x, this.snakeY - this.customPin.y) < 120) {
      this.addDamageNumber(this.snakeX, this.snakeY - 36, `📍 已抵達：${this.customPin.label}`, '#facc15');
      this.customPin = null;
    }

    // Despawn far-away wild enemies (> 1850px from player) to keep 60 FPS infinitely!
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (Math.hypot(e.x - this.snakeX, e.y - this.snakeY) > 1850) {
        if (e.packId) {
          const ch = this.chunks.get(e.packId);
          if (ch) ch.wildSpawned = false;
        }
        if (e.isBoss && e.campId) {
          for (const ch of this.chunks.values()) {
            if (ch.structure?.id === e.campId) ch.structure.spawned = false;
          }
        }
        this.enemies.splice(i, 1);
      }
    }
  }

  private updateChunkContents(ch: WorldChunk, dt: number) {
    // 1. Wild Monster Spawning per Chunk (Cleared areas NEVER respawn monsters!)
    if (this.clearedChunkKeys.has(ch.key)) {
      ch.wildSpawned = true;
      ch.wildRespawnTimer = 0;
    } else if (ch.wildRespawnTimer > 0) {
      ch.wildRespawnTimer = Math.max(0, ch.wildRespawnTimer - dt);
    } else if (!ch.wildSpawned && (ch.cx !== 0 || ch.cy !== 0) && this.enemies.length < 60) {
      const cxPos = ch.cx * CHUNK_SIZE + CHUNK_SIZE / 2;
      const cyPos = ch.cy * CHUNK_SIZE + CHUNK_SIZE / 2;
      if (Math.hypot(this.snakeX - cxPos, this.snakeY - cyPos) <= 1100) {
        ch.wildSpawned = true;
        const pool = ch.biome.enemyPool;
        const names = ch.biome.mobNames;
        const ngPlusExtra = Math.min(5, Math.max(0, this.abyssFloor - 1) * 2);
        const count = 4 + Math.min(3, Math.floor(ch.biome.difficultyMult * 2)) + ngPlusExtra;
        const elitePrefixes = ['⚡ 狂雷菁英', '🔥 炎核菁英', '❄️ 霜甲菁英', '🌌 虛空菁英'];
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const mx = cxPos + Math.cos(a) * (120 + Math.random() * 140);
          const my = cyPos + Math.sin(a) * (120 + Math.random() * 140);
          // More Elite monsters: 1 Elite in every Lv.2+ chunk, and 2 Elites in Lv.6+ chunks!
          const isChunkElite = (i === 0 && ch.baseLevel >= 2) || (i === 1 && ch.baseLevel >= 6);
          const m = this.createGeometricEnemy(pool[i % pool.length], mx, my, ch.baseLevel + (isChunkElite ? 1 : 0), isChunkElite);
          m.packId = ch.key;
          m.homeX = cxPos;
          m.homeY = cyPos;
          m.displayName = isChunkElite
            ? `${elitePrefixes[(Math.abs(ch.cx * 3 + ch.cy * 5 + i)) % elitePrefixes.length]}・${names[i % names.length]}`
            : names[i % names.length];
        }
      }
    }

    // 2. Chunk Chest Interaction
    if (ch.chest && !ch.chest.opened) {
      if (Math.hypot(this.snakeX - ch.chest.x, this.snakeY - ch.chest.y) <= 85) {
        ch.chest.opened = true;
        this.chestsOpenedCount += 1;
        this.scrap += ch.chest.scrapReward;
        this.stats.scrapsGained += ch.chest.scrapReward;
        this.addExp(ch.chest.expReward);
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + Math.round(this.snakeMaxHp * 0.25));
        sound.playLevelUp();
        const col = ch.chest.rarity === 'legendary' ? '#facc15' : ch.chest.rarity === 'epic' ? '#c084fc' : '#38bdf8';
        this.slashArcs.push({ x: ch.chest.x, y: ch.chest.y, angle: 0, radius: 135, life: 0.35, maxLife: 0.35, color: col, fullCircle: true });
        this.actionBanner = {
          text: `📦 開啟${ch.chest.rarity === 'legendary' ? '傳說金箱' : ch.chest.rarity === 'epic' ? '稀有紫箱' : '探索寶箱'}！+${ch.chest.scrapReward} 零件 · +${ch.chest.expReward} EXP`,
          color: col,
          timer: 2.0,
          maxTimer: 2.0,
        };
      }
    }

    // 3. Chunk Procedural Structure Interaction (OUTPOST / DUNGEON / TEMPLE / RUIN / BOSS_CITADEL)
    const st = ch.structure;
    if (!st) return;
    const dist = Math.hypot(this.snakeX - st.x, this.snakeY - st.y);

    if (st.type === 'OUTPOST' && !st.unlocked && dist <= st.radius + 30) {
      st.unlocked = true;
      st.cleared = true;
      this.snakeHp = this.snakeMaxHp;
      this.snakeShield = this.snakeMaxShield;
      sound.playLevelUp();
      this.slashArcs.push({ x: st.x, y: st.y, angle: 0, radius: 190, life: 0.4, maxLife: 0.4, color: '#22d3ee', fullCircle: true });
      this.actionBanner = { text: `🌀 發現前哨傳送站：${st.name}（按 M 快速傳送）`, color: '#22d3ee', timer: 2.3, maxTimer: 2.3 };
    } else if (st.type === 'TEMPLE' && !st.cleared && dist <= st.radius + 10) {
      st.cleared = true;
      this.structuresClearedCount += 1;
      if (st.shrineBuff === 'atk') this.abyssDamageBonus += 0.15;
      else if (st.shrineBuff === 'spd') this.shrineSpeedBonus += 0.12;
      else if (st.shrineBuff === 'crit') this.critChance += 0.10;
      else if (st.shrineBuff === 'lifesteal') this.lifestealBonus += 8;
      sound.playLoopResonance();
      this.slashArcs.push({ x: st.x, y: st.y, angle: 0, radius: 220, life: 0.45, maxLife: 0.45, color: '#c084fc', fullCircle: true });
      this.actionBanner = { text: `🏛️ 神殿祝福獲得：${st.name}（${st.shrineDesc}）`, color: '#c084fc', timer: 2.4, maxTimer: 2.4 };
    } else if (st.type === 'RUIN' && !st.cleared) {
      // Spawn ruin guardians scaled by ruin level (0~10 near spawn, harder farther out)
      if (!st.spawned && dist <= 560) {
        st.spawned = true;
        const pool = ch.biome.enemyPool;
        const guardCount = Math.min(6, 2 + Math.floor(st.level / 3));
        for (let i = 0; i < guardCount; i++) {
          const a = (i / guardCount) * Math.PI * 2;
          const isGuardElite = i === 0 && st.level >= 7;
          const g = this.createGeometricEnemy(
            pool[i % pool.length],
            st.x + Math.cos(a) * 85,
            st.y + Math.sin(a) * 85,
            st.level,
            isGuardElite
          );
          g.campId = st.id;
          g.homeX = st.x;
          g.homeY = st.y;
          g.displayName = isGuardElite ? `${ch.biome.name}遺跡守衛長` : ch.biome.mobNames[i % ch.biome.mobNames.length];
        }
      }
      if (dist <= st.radius + 10) {
        st.cleared = true;
        this.structuresClearedCount += 1;
        const bonusScrap = 32 + st.level * 3;
        this.scrap += bonusScrap;
        this.stats.scrapsGained += bonusScrap;
        this.addExp(120 + st.level * 22);
        sound.playLevelUp();
        this.slashArcs.push({ x: st.x, y: st.y, angle: 0, radius: 170, life: 0.35, maxLife: 0.35, color: '#facc15', fullCircle: true });
        this.actionBanner = { text: `💎 探索 ${st.name} (Lv.${st.level})！獲得 +${bonusScrap} 零件與大量經驗`, color: '#facc15', timer: 2.1, maxTimer: 2.1 };
      }
    } else if (st.type === 'DUNGEON' && !st.cleared && !st.spawned && dist <= 720) {
      st.spawned = true;
      const pool = ch.biome.enemyPool;
      const cmd = this.createGeometricEnemy(pool[0], st.x, st.y, st.level + 2, true);
      cmd.campId = st.id;
      cmd.homeX = st.x;
      cmd.homeY = st.y;
      cmd.color = '#f59e0b';
      cmd.radius = Math.round(cmd.radius * 1.45);
      cmd.maxHp = Math.round(cmd.maxHp * 2.5);
      cmd.hp = cmd.maxHp;
      cmd.displayName = `${ch.biome.name}地牢首領`;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const g = this.createGeometricEnemy(pool[(i + 1) % pool.length], st.x + Math.cos(a) * 90, st.y + Math.sin(a) * 90, st.level, false);
        g.campId = st.id;
        g.homeX = st.x;
        g.homeY = st.y;
        g.displayName = ch.biome.mobNames[i % ch.biome.mobNames.length];
      }
      this.actionBanner = { text: `🏰 踏入 ${st.name} (Lv.${st.level})！清光守軍奪取秘寶`, color: st.color, timer: 2.0, maxTimer: 2.0 };
    } else if (st.type === 'VOID_GATE' && st.cleared && dist <= st.radius + 35) {
      // Cleared Void Gate acts as Stage 2+ (NG+ / 二周目) Entrance!
      this.abyssFloor += 1;
      this.onStageAdvance?.(this.abyssFloor);
      this.initAbyssFloor(this.abyssFloor);
      this.snakeHp = this.snakeMaxHp;
      this.snakeShield = this.snakeMaxShield;
      sound.playLevelUp();
      this.actionBanner = {
        text: `🌌 穿越虛無域門！進入第 ${this.abyssFloor} 大關（${this.abyssFloor}周目：怪物數量與血量全面增幅）！`,
        color: '#c084fc',
        timer: 4.5,
        maxTimer: 4.5,
      };
    } else if (st.type === 'VOID_GATE' && !st.cleared && !this.voidMirrorEncounter && dist <= 950) {
      st.spawned = true;
      this.spawnVoidMirrorEncounter(st);
    } else if (st.type === 'BOSS_CITADEL' && !st.cleared && !st.spawned && dist <= 820) {
      // Prevent two Bosses from crowding too close to each other
      const tooCloseToExistingBoss = this.enemies.some((e) => e.isBoss && Math.hypot(e.x - st.x, e.y - st.y) < 2800);
      if (!tooCloseToExistingBoss) {
        st.spawned = true;
        sound.playBossAlarm();
        this.spawnCitadelBoss(st, ch.biome);
      }
    }
  }

  private spawnCitadelBoss(st: ChunkStructure, biome: BiomeDef) {
    const bossLevel = st.level;
    // Substantially tougher Bosses + NG+ (Stage 2+) HP multiplier!
    const ngPlusBossHp = 1 + Math.max(0, this.abyssFloor - 1) * 0.95;
    const bossHp = Math.round(420000 * Math.pow(1.13, Math.max(0, bossLevel - 8)) * biome.difficultyMult * ngPlusBossHp);
    // Respect biome's true Boss identity so ALL 6 Geometric Bosses are restored alongside Bionic Bosses!
    const isBionic = Boolean(biome.bionicBoss);
    const bossRadius = isBionic ? 148 : 136;
    const boss: Enemy = {
      id: `boss_${st.id}_${Date.now()}`,
      type: biome.bossType,
      x: st.x,
      y: st.y,
      angle: Math.atan2(this.snakeY - st.y, this.snakeX - st.x),
      rotation: 0,
      rotationSpeed: 0.003,
      hp: bossHp,
      maxHp: bossHp,
      speed: isBionic ? 46 : 40,
      damage: 85 + bossLevel * 3.4,
      radius: bossRadius,
      color: isBionic ? '#dc2626' : '#ef4444', // Cohesive Crimson/Red enemy legion!
      scoreValue: 25000 + bossLevel * 1200,
      scrapValue: 85 + bossLevel * 6,
      expValue: 1200 + bossLevel * 65,
      isBoss: true,
      isBionicBoss: isBionic,
      bionicVariant: biome.bionicVariant || 'leviathan',
      enemyLevel: bossLevel,
      campId: st.id,
      displayName: isBionic ? `🧬 仿生巨獸・${biome.bossTitle}` : biome.bossTitle,
      homeX: st.x,
      homeY: st.y,
      aggroed: true,
      slowTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      lastAttackTime: 0,
      attackInterval: 0.85,
      shootTimer: 1.2,
      bossPhase: 1,
      shieldRadius: bossRadius + 34,
    };
    this.enemies.push(boss);
    this.currentBoss = boss;
    this.screenShake = 18;
    this.actionBanner = {
      text: `👑 鎖血防守魔王降臨！Lv.${bossLevel} ${biome.bossTitle}（50% 血量將啟動 3 根鎖血紅柱！）`,
      color: '#ef4444',
      timer: 3.0,
      maxTimer: 3.0,
    };
  }

  private updateRpgWorldObjects(dt: number) {
    // 1. Clear custom pin if player arrives
    if (this.customPin && Math.hypot(this.snakeX - this.customPin.x, this.snakeY - this.customPin.y) < 120) {
      this.addDamageNumber(this.snakeX, this.snakeY - 36, `📍 已抵達：${this.customPin.label}`, '#facc15');
      this.customPin = null;
    }

    // 2. Waypoints: unlock when nearby for Fast Travel
    for (const wp of this.waypoints) {
      if (wp.unlocked) continue;
      if (Math.hypot(this.snakeX - wp.x, this.snakeY - wp.y) <= 125) {
        wp.unlocked = true;
        this.overdriveGauge = Math.min(100, this.overdriveGauge + 20);
        this.snakeShield = this.snakeMaxShield;
        sound.playLevelUp();
        this.slashArcs.push({ x: wp.x, y: wp.y, angle: 0, radius: 180, life: 0.4, maxLife: 0.4, color: wp.color, fullCircle: true });
        this.actionBanner = { text: `🌀 傳送錨點解鎖：${wp.name}（按 M 快速傳送）`, color: '#22d3ee', timer: 2.2, maxTimer: 2.2 };
      }
    }

    // 3. Treasure Chests: auto-open on approach!
    for (const chest of this.chests) {
      if (chest.opened) continue;
      if (Math.hypot(this.snakeX - chest.x, this.snakeY - chest.y) <= 82) {
        chest.opened = true;
        this.scrap += chest.scrapReward;
        this.stats.scrapsGained += chest.scrapReward;
        this.addExp(chest.expReward);
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + Math.round(this.snakeMaxHp * 0.25));
        sound.playLevelUp();
        const col = chest.rarity === 'legendary' ? '#facc15' : chest.rarity === 'epic' ? '#c084fc' : '#38bdf8';
        this.slashArcs.push({ x: chest.x, y: chest.y, angle: 0, radius: 130, life: 0.35, maxLife: 0.35, color: col, fullCircle: true });
        const label = chest.rarity === 'legendary' ? '傳說金箱' : chest.rarity === 'epic' ? '稀有紫箱' : '深淵寶箱';
        this.actionBanner = {
          text: `📦 開啟${label}！+${chest.scrapReward} 零件 · +${chest.expReward} EXP`,
          color: col,
          timer: 2.0,
          maxTimer: 2.0,
        };
      }
    }

    // 4. Ancient Shrines: activate permanent floor RPG buffs!
    for (const shrine of this.shrines) {
      if (shrine.activated) continue;
      if (Math.hypot(this.snakeX - shrine.x, this.snakeY - shrine.y) <= 105) {
        shrine.activated = true;
        if (shrine.buffType === 'atk') this.abyssDamageBonus += 0.25;
        else if (shrine.buffType === 'spd') this.shrineSpeedBonus += 0.2;
        else if (shrine.buffType === 'crit') this.critChance += 0.18;
        else if (shrine.buffType === 'lifesteal') this.lifestealBonus += 12;
        sound.playLoopResonance();
        this.slashArcs.push({ x: shrine.x, y: shrine.y, angle: 0, radius: 220, life: 0.45, maxLife: 0.45, color: shrine.color, fullCircle: true });
        this.actionBanner = {
          text: `🗿 遠古神龕祝福：${shrine.name}（${shrine.desc}）`,
          color: shrine.color,
          timer: 2.5,
          maxTimer: 2.5,
        };
      }
    }

    // 5. Persistent Wild Monster Habitats & Zone Field Mini-Bosses
    for (const pack of this.wildPacks) {
      if (pack.respawnTimer > 0) {
        pack.respawnTimer = Math.max(0, pack.respawnTimer - dt);
        continue;
      }
      if (pack.spawned) continue;
      const dist = Math.hypot(this.snakeX - pack.x, this.snakeY - pack.y);
      if (dist <= 920) {
        pack.spawned = true;
        const pool = this.getZoneEnemyPool(pack.zoneIndex);
        if (pack.isFieldBoss) {
          const fb = this.createGeometricEnemy(pool[0], pack.x, pack.y, pack.level, true);
          fb.packId = pack.id;
          fb.isFieldBoss = true;
          fb.displayName = pack.bossName || '野外頭目';
          fb.homeX = pack.x;
          fb.homeY = pack.y;
          fb.radius = Math.round(fb.radius * 1.9);
          fb.maxHp = Math.round(fb.maxHp * 4.2);
          fb.hp = fb.maxHp;
          fb.color = '#f43f5e';
          fb.scrapValue = 42 + pack.zoneIndex * 16 + this.abyssFloor * 12;
          fb.expValue = 380 + pack.level * 28;
          this.actionBanner = {
            text: `⚔️ 遭遇野外頭目：Lv.${pack.level} ${fb.displayName}！`,
            color: '#f43f5e',
            timer: 2.2,
            maxTimer: 2.2,
          };
        } else {
          const mobNames = ['荒原三角獸', '裂隙晶簇', '熔核甲蟲', '虛空幽影', '深淵魔方'];
          const count = 3 + Math.min(3, pack.zoneIndex);
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const mx = pack.x + Math.cos(a) * (40 + Math.random() * 45);
            const my = pack.y + Math.sin(a) * (40 + Math.random() * 45);
            const m = this.createGeometricEnemy(pool[i % pool.length], mx, my, pack.level, i === 0 && pack.zoneIndex >= 3);
            m.packId = pack.id;
            m.homeX = pack.x;
            m.homeY = pack.y;
            m.displayName = mobNames[(pack.zoneIndex - 1) % mobNames.length];
          }
        }
      }
    }
  }

  private spawnCampGarrison(camp: AbyssCamp) {
    const pool = this.getZoneEnemyPool(camp.zoneIndex);
    // 1 Strong Camp Commander (Mini-Elite, level = camp.level + 2)
    const cmdType = pool[0];
    const cmd = this.createGeometricEnemy(cmdType, camp.x, camp.y, camp.level + 2, true);
    cmd.campId = camp.id;
    cmd.homeX = camp.x;
    cmd.homeY = camp.y;
    cmd.color = '#f59e0b';
    cmd.radius = Math.round(cmd.radius * 1.42);
    cmd.maxHp = Math.round(cmd.maxHp * 2.4);
    cmd.hp = cmd.maxHp;
    cmd.formationName = '據點指揮官';

    // 5 Camp Guards around commander
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const gx = camp.x + Math.cos(a) * 85;
      const gy = camp.y + Math.sin(a) * 85;
      const g = this.createGeometricEnemy(pool[(i + 1) % pool.length], gx, gy, camp.level, false);
      g.campId = camp.id;
      g.homeX = camp.x;
      g.homeY = camp.y;
    }

    this.actionBanner = {
      text: `🏕️ 遭遇 ${camp.name} (Lv.${camp.level})！清空奪取深淵秘寶！`,
      color: camp.color,
      timer: 1.8,
      maxTimer: 1.8,
    };
  }

  private getZoneEnemyPool(zoneIndex: number): EnemyType[] {
    switch (zoneIndex) {
      case 1: return ['geo_triangle', 'geo_hexagon', 'geo_square'];
      case 2: return ['geo_pentagon', 'geo_vortex_triangle', 'geo_diamond'];
      case 3: return ['geo_star', 'geo_square', 'geo_prism_dart', 'geo_octagon'];
      case 4: return ['geo_pulsar_ring', 'geo_helix_spiral', 'geo_cube_sentinel'];
      default: return ['geo_octagon', 'geo_cube_sentinel', 'geo_pulsar_ring', 'geo_star', 'geo_prism_dart'];
    }
  }

  /**
   * Open-World Dynamic Pack Spawning around player, scaled by distance depth & Abyss Floor!
   */
  private spawnEnemyPack() {
    const maxActiveEnemies = 55;
    if (this.enemies.length >= maxActiveEnemies) return;

    // Pick a spawn point 660~940px away from player (biased toward travel direction)
    const dirBias = this.snakeAngle + (Math.random() - 0.5) * Math.PI * 1.4;
    const dist = 680 + Math.random() * 260;
    const cx = this.snakeX + Math.cos(dirBias) * dist;
    const cy = this.snakeY + Math.sin(dirBias) * dist;

    // Clamp inside world & never spawn inside Sanctuary safe zone
    const distFromOrigin = Math.hypot(cx - this.originX, cy - this.originY);
    if (distFromOrigin < SANCTUARY_RADIUS + 180 || distFromOrigin > WORLD_RADIUS - 80) return;

    const zone = getAbyssZoneByDist(distFromOrigin);
    const pool = this.getZoneEnemyPool(zone.index);
    const packLevel = this.getLevelAtPosition(cx, cy);
    const packCount = 4 + Math.min(4, zone.index);

    for (let i = 0; i < packCount; i++) {
      const a = (i / packCount) * Math.PI * 2;
      const ex = cx + Math.cos(a) * (35 + Math.random() * 45);
      const ey = cy + Math.sin(a) * (35 + Math.random() * 45);
      const type = pool[i % pool.length];
      const isMiniElite = i === 0 && zone.index >= 2 && Math.random() < 0.28;
      const e = this.createGeometricEnemy(type, ex, ey, packLevel + (isMiniElite ? 2 : 0), isMiniElite);
      e.homeX = cx;
      e.homeY = cy;
    }
  }

  private createGeometricEnemy(
    type: EnemyType,
    x: number,
    y: number,
    forcedLevel?: number,
    forcedElite?: boolean
  ): Enemy {
    const enemyLevel = forcedLevel ?? this.getLevelAtPosition(x, y);
    const lvlDiff = Math.max(0, enemyLevel - this.level);
    const highLvlMult = lvlDiff > 0 ? Math.pow(1.25, lvlDiff) : 1.0;
    const ngPlusMobHp = 1 + Math.max(0, this.abyssFloor - 1) * 0.85;
    const lvlHpScale = 3.4 * Math.pow(1.17, Math.max(0, enemyLevel - 1)) * highLvlMult * ngPlusMobHp;
    const lvlDmgScale = 1.35 * (1 + Math.max(0, enemyLevel - 1) * 0.13);

    let baseHp = 45;
    let speed = 110;
    let radius = 16;
    let color = '#f87171';
    let damage = 12;
    let rotSpeed = 0.05;
    let isElite = forcedElite ?? (Math.random() < 0.1 && enemyLevel >= 5);
    let movePattern: MovementPattern = 'direct';
    let orbitDistance = 320;
    const hpScale = lvlHpScale;
    const dmgScale = lvlDmgScale;

    switch (type) {
      case 'geo_triangle':
        baseHp = 40 * hpScale;
        speed = 155; // Fast darting
        radius = 15;
        color = '#ef4444'; // Red
        damage = 12 * dmgScale;
        rotSpeed = 0.08;
        movePattern = 'direct';
        break;

      case 'geo_square':
        baseHp = 130 * hpScale; // Heavy armor
        speed = 75;
        radius = 20;
        color = '#dc2626'; // Deep Crimson
        damage = 26 * dmgScale;
        rotSpeed = 0.03;
        movePattern = 'direct';
        break;

      case 'geo_pentagon':
        baseHp = 70 * hpScale;
        speed = 90;
        radius = 18;
        color = '#f43f5e'; // Rose Red
        damage = 18 * dmgScale;
        rotSpeed = 0.04;
        movePattern = 'direct';
        break;

      case 'geo_hexagon':
        baseHp = 45 * hpScale;
        speed = 120;
        radius = 14;
        color = '#e11d48'; // Ruby Red
        damage = 12 * dmgScale;
        rotSpeed = 0.06;
        movePattern = 'direct';
        break;

      case 'geo_diamond':
        baseHp = 60 * hpScale;
        speed = 140;
        radius = 16;
        color = '#f87171'; // Light Red Coral
        damage = 22 * dmgScale;
        rotSpeed = 0.07;
        movePattern = 'flank';
        break;

      case 'geo_octagon':
        baseHp = 220 * hpScale; // Heavy juggernaut
        speed = 70;
        radius = 26;
        color = '#b91c1c'; // Blood Red
        damage = 36 * dmgScale;
        rotSpeed = 0.02;
        isElite = true;
        movePattern = 'direct';
        break;

      case 'geo_star':
        baseHp = 38 * hpScale;
        speed = 230; // Fast suicide bomber!
        radius = 17;
        color = '#fb7185'; // Blazing Bomber Red
        damage = 62 * dmgScale;
        rotSpeed = 0.16;
        movePattern = 'direct';
        break;

      // --- 5 NEW GEOMETRIC FOES (All tuned to Red color spectrum) ---
      case 'geo_vortex_triangle':
        baseHp = 65 * hpScale;
        speed = 135;
        radius = 17;
        color = '#f43f5e'; // Bright Rose Red
        damage = 18 * dmgScale;
        rotSpeed = 0.12;
        movePattern = 'direct';
        break;

      case 'geo_pulsar_ring':
        baseHp = 95 * hpScale;
        speed = 85;
        radius = 21;
        color = '#e11d48'; // Vivid Red
        damage = 24 * dmgScale;
        rotSpeed = 0.05;
        movePattern = 'direct';
        break;

      case 'geo_prism_dart':
        baseHp = 75 * hpScale;
        speed = 160;
        radius = 16;
        color = '#ef4444'; // Pure Red
        damage = 20 * dmgScale;
        rotSpeed = 0.04;
        movePattern = 'dive_dash';
        break;

      case 'geo_helix_spiral':
        baseHp = 80 * hpScale;
        speed = 115;
        radius = 18;
        color = '#fda4af'; // Pale Rose Red
        damage = 16 * dmgScale;
        rotSpeed = 0.06;
        movePattern = 'sine';
        break;

      case 'geo_cube_sentinel':
        baseHp = 180 * hpScale;
        speed = 65;
        radius = 22;
        color = '#991b1b'; // Dark Red Iron
        damage = 30 * dmgScale;
        rotSpeed = 0.025;
        movePattern = 'phalanx';
        break;

      case 'geo_sawblade':
        baseHp = 95 * hpScale;
        speed = 165; // Spiky melee charger (no radial bullets!)
        radius = 20;
        color = '#dc2626'; // Scarlet Red Spiky Saw
        damage = 28 * dmgScale;
        rotSpeed = 0.28;
        movePattern = 'dive_dash';
        break;

      case 'geo_obelisk_turret':
        baseHp = 145 * hpScale;
        speed = 55;
        radius = 21;
        color = '#b91c1c'; // Crimson Iron Sniper Obelisk
        damage = 30 * dmgScale;
        rotSpeed = 0.03;
        movePattern = 'phalanx';
        break;

      case 'geo_crescent_wraith':
        baseHp = 75 * hpScale;
        speed = 170;
        radius = 18;
        color = '#e11d48'; // Rose Crimson Crescent
        damage = 22 * dmgScale;
        rotSpeed = 0.12;
        movePattern = 'sine';
        break;

      case 'geo_crystal_beetle':
        baseHp = 185 * hpScale;
        speed = 112; // Heavy spiky rammer (no radial bullets!)
        radius = 23;
        color = '#991b1b'; // Dark Blood-Red Spiky Beetle
        damage = 34 * dmgScale;
        rotSpeed = 0.04;
        movePattern = 'direct';
        break;

      case 'geo_nova_orb':
        baseHp = 55 * hpScale;
        speed = 220; // Kamikaze Nova Suicide Bomber!
        radius = 18;
        color = '#ef4444'; // Volatile Crimson Bomber
        damage = 70 * dmgScale;
        rotSpeed = 0.14;
        movePattern = 'direct';
        break;
    }

    // Bigger, bolder, more imposing & readable enemy silhouettes across all biomes!
    radius = Math.round(radius * 1.48);

    // 怪物血量縮減為 1/10 (由原本的 100 倍基礎調整為 10 倍基礎)
    baseHp *= 10;

    // Balanced larger mob silhouettes (properly readable on both PC & mobile!)
    speed = Math.max(10, Math.round(speed * 0.16));
    rotSpeed *= 0.14;
    radius = Math.max(11, Math.round(radius * 0.62));

    if (isElite) {
      baseHp *= 2.2;
      damage *= 1.4;
      radius *= 1.25;
    }

    // EXP & Scrap reward scaled by enemyLevel!
    const expValue = Math.round((24 + enemyLevel * 12) * (isElite ? 2.6 : 1.0));
    const scrapVal = isElite ? Math.max(4, Math.round(3 + enemyLevel * 0.45)) : Math.random() < 0.45 ? Math.max(1, Math.round(1 + enemyLevel * 0.12)) : 0;

    const enemy: Enemy = {
      id: Math.random().toString(),
      type,
      x,
      y,
      angle: 0,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: rotSpeed,
      hp: Math.round(baseHp),
      maxHp: Math.round(baseHp),
      speed,
      damage,
      radius,
      color,
      scoreValue: Math.round((30 + enemyLevel * 18) * (isElite ? 3 : 1)),
      scrapValue: scrapVal,
      expValue,
      isBoss: false,
      isElite,
      enemyLevel,
      homeX: x,
      homeY: y,
      aggroed: false,
      slowTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      lastAttackTime: 0,
      attackInterval: 0.9,
      shootTimer: Math.random() * 2,
      movePattern,
      moveTimer: Math.random() * 5,
      orbitDistance,
      orbitDirection: Math.random() < 0.5 ? 1 : -1,
      dashPhase: 'aim',
      dashCooldown: 1.0 + Math.random() * 0.8,
      spikyBody: type === 'geo_sawblade' || type === 'geo_crystal_beetle' || type === 'geo_cube_sentinel',
      isBomber: type === 'geo_star' || type === 'geo_nova_orb',
    };

    this.enemies.push(enemy);
    return enemy;
  }

  private spawnBoss() {
    const sc = this.stageConfig;
    const isSuper = sc.isSuperBoss;
    const bossType: EnemyType = sc.bossType;
    const bossLevel = this.getFloorBaseLevel() + 42;
    const baseBossHp = 120000 * Math.pow(1.09, Math.max(0, bossLevel - 40));
    const bossHp = Math.round(baseBossHp * (isSuper ? 1.85 : 1.0));
    const bossRadius = isSuper ? 160 : 132;
    const bossColor = sc.bossColor;
    const bossName = `深淵第${this.abyssFloor}層主 · ${sc.bossName}`;

    this.actionBanner = {
      text: isSuper ? `👑 Lv.${bossLevel} ${bossName} 甦醒！！` : `⚠️ Lv.${bossLevel} ${bossName} 出現！`,
      color: isSuper ? '#facc15' : bossColor,
      timer: 2.6,
      maxTimer: 2.6,
    };

    const boss: Enemy = {
      id: 'boss_' + this.abyssFloor + '_' + Date.now(),
      type: bossType,
      x: this.bossLairPos.x,
      y: this.bossLairPos.y,
      angle: Math.atan2(this.snakeY - this.bossLairPos.y, this.snakeX - this.bossLairPos.x),
      rotation: 0,
      rotationSpeed: 0.025 * 0.125,
      hp: bossHp,
      maxHp: bossHp,
      speed: Math.max(18, Math.round(70 * 0.35)),
      damage: 65 + bossLevel * 1.4,
      radius: bossRadius,
      color: bossColor,
      scoreValue: 35000 + this.abyssFloor * 15000,
      scrapValue: 95 + this.abyssFloor * 25,
      expValue: 1800 + bossLevel * 45,
      isBoss: true,
      enemyLevel: bossLevel,
      homeX: this.bossLairPos.x,
      homeY: this.bossLairPos.y,
      aggroed: true,
      slowTimer: 0,
      burnTimer: 0,
      burnDps: 0,
      lastAttackTime: 0,
      attackInterval: 0.8,
      shootTimer: 1.2,
      bossPhase: 1,
      shieldRadius: bossRadius + 36,
    };

    this.enemies.push(boss);
    this.screenShake = 18;
    this.addDamageNumber(boss.x, boss.y - boss.radius - 20, `⚠️ 深淵層主 Lv.${bossLevel}：${sc.bossName}`, '#ef4444');
  }

  private updateSnakeInput(dt: number) {
    let moveX = 0;
    let moveY = 0;

    // Keyboard: HOLD to move (Brawl Stars style — stops immediately when released!)
    if (this.keys['w'] || this.keys['arrowup']) moveY -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) moveY += 1;
    if (this.keys['a'] || this.keys['arrowleft']) moveX -= 1;
    if (this.keys['d'] || this.keys['arrowright']) moveX += 1;

    // Aim direction tracks mouse cursor cleanly (unless mobile right-stick touch aim is active!)
    if (this.mousePos && !this.isTouchAimActive) {
      const mdx = this.mousePos.x - this.snakeX;
      const mdy = this.mousePos.y - this.snakeY;
      if (Math.hypot(mdx, mdy) > 12) {
        this.aimAngle = Math.atan2(mdy, mdx);
      }
    }

    let isMoving = false;
    if (moveX !== 0 || moveY !== 0) {
      this.targetAngle = Math.atan2(moveY, moveX);
      isMoving = true;
    } else if (this.touchDirection && Math.hypot(this.touchDirection.x, this.touchDirection.y) > 0.15) {
      this.targetAngle = Math.atan2(this.touchDirection.y, this.touchDirection.x);
      // Do NOT overwrite right-stick aimAngle while player is aiming with the fire joystick!
      if (!this.isTouchAimActive) {
        this.aimAngle = this.targetAngle;
      }
      isMoving = true;
    } else if (this.isDashing) {
      this.targetAngle = this.aimAngle;
      isMoving = true;
    } else if (this.aiAutoPilot) {
      // Neural Network Auto-Pilot: 12 live sensors -> 16 -> 8 -> 4 outputs!
      const nnDecision = this.runNeuralAutoPilot(dt);
      this.targetAngle = nnDecision.targetAngle;
      isMoving = true;
    } else {
      // Standing still: smoothly face aim direction!
      this.targetAngle = this.aimAngle;
    }

    // Online Global Neural Network Training (runs even during manual play or AI auto-pilot!)
    if (this.neuralConfig.trainingEnabled) {
      this.nnEpisodeTimer += dt;
      if (this.nnEpisodeTimer >= 8.0) {
        const killDelta = Math.max(0, this.stats.kills - this.nnLastKills);
        const scoreDelta = Math.max(0, this.score - this.nnLastScore);
        const hpLoss = Math.max(0, this.nnLastHp - this.snakeHp);
        const fitness = killDelta * 40 + scoreDelta * 0.06 + 25 - hpLoss * 0.15;
        this.nnEpisodeTimer = 0;
        this.nnLastKills = this.stats.kills;
        this.nnLastScore = this.score;
        this.nnLastHp = this.snakeHp;
        const improved = sharedSerpentBrain.completeEpisode(Math.max(0, fitness), this.neuralConfig.intensity);
        if (improved) {
          this.onNeuralBrainImproved?.();
        }
      }
    }

    // Tighter Turning-Circle Physics: agile small turning radius (cannot instantaneously 180° flip)
    if (isMoving) {
      let diff = this.targetAngle - this.snakeAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurnRate = this.isDashing ? 6.5 : 5.6; // rad/s -> tight, snappy small turning circle!
      const maxStep = maxTurnRate * dt;
      if (Math.abs(diff) <= maxStep) {
        this.snakeAngle = this.targetAngle;
      } else {
        this.snakeAngle += Math.sign(diff) * maxStep;
      }
    }

    // Compute terrain speed modifier BEFORE moving
    let terrainSpeedMult = 1.0;
    const pcxPre = Math.floor(this.snakeX / CHUNK_SIZE);
    const pcyPre = Math.floor(this.snakeY / CHUNK_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.chunks.get(`${pcxPre + dx},${pcyPre + dy}`);
        if (!ch) continue;
        for (const tf of ch.terrain) {
          if (tf.solid) continue;
          const dist = Math.hypot(this.snakeX - tf.x, this.snakeY - tf.y);
          if (dist < tf.radius) {
            if (tf.kind === 'ice') terrainSpeedMult = 1.25;
            else if (tf.kind === 'marsh') terrainSpeedMult = 0.82;
            else if (tf.kind === 'lava' && !this.isDashing && this.overdriveActiveTimer <= 0) {
              this.snakeHp = Math.max(1, this.snakeHp - 10 * dt);
            }
          }
        }
      }
    }

    // Advance position FIRST when actively holding movement input or dashing
    if (isMoving) {
      const currentSpeed = this.snakeSpeed * (this.getStanceSpeedMult() + this.shrineSpeedBonus + this.getTempBuffSpeedMult()) * terrainSpeedMult * (this.isDashing ? DASH_SPEED_MULTIPLIER : 1.0);
      this.snakeX += Math.cos(this.snakeAngle) * currentSpeed * dt;
      this.snakeY += Math.sin(this.snakeAngle) * currentSpeed * dt;
    }

    // Resolve solid collision with smooth tangential glide (NEVER bounces/reverses snake direction!)
    const pcx = Math.floor(this.snakeX / CHUNK_SIZE);
    const pcy = Math.floor(this.snakeY / CHUNK_SIZE);
    const glideObstacle = (ox: number, oy: number, minDist: number) => {
      const dist = Math.hypot(this.snakeX - ox, this.snakeY - oy);
      if (dist < minDist && dist > 0.01) {
        const nx = (this.snakeX - ox) / dist;
        const ny = (this.snakeY - oy) / dist;
        const push = minDist - dist;
        this.snakeX += nx * push;
        this.snakeY += ny * push;
        // Gently slide forward along the obstacle tangent (never reverse!)
        const hx = Math.cos(this.snakeAngle);
        const hy = Math.sin(this.snakeAngle);
        const dot = hx * nx + hy * ny;
        if (dot < 0) {
          // Two tangents: (-ny, nx) and (ny, -nx); pick whichever aligns with current heading
          const t1x = -ny;
          const t1y = nx;
          const sign = hx * t1x + hy * t1y >= 0 ? 1 : -1;
          const tx = t1x * sign;
          const ty = t1y * sign;
          const tangAngle = Math.atan2(ty, tx);
          let td = tangAngle - this.snakeAngle;
          while (td > Math.PI) td -= Math.PI * 2;
          while (td < -Math.PI) td += Math.PI * 2;
          this.snakeAngle += td * 0.28;
        }
      }
    };
    for (let pass = 0; pass < 2; pass++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ch = this.chunks.get(`${pcx + dx},${pcy + dy}`);
          if (!ch) continue;
          for (const tf of ch.terrain) {
            if (!tf.solid) continue;
            glideObstacle(tf.x, tf.y, tf.radius + SNAKE_HEAD_RADIUS);
          }
          if (ch.resonantStones) {
            for (const stone of ch.resonantStones) {
              glideObstacle(stone.x, stone.y, stone.radius + SNAKE_HEAD_RADIUS + 4);
            }
          }
        }
      }
      for (const pillar of this.bossPillars) {
        if (pillar.broken) continue;
        glideObstacle(pillar.x, pillar.y, pillar.radius + SNAKE_HEAD_RADIUS + 4);
      }
    }

    // Truly Infinite Open World — NO World Border Clamp! (Minecraft-style infinite exploration)
  }

  private runNeuralAutoPilot(dt: number): { targetAngle: number } {
    // 1. Gather 12 live tactical sensor inputs
    let nearestEnemy: Enemy | null = null;
    let nearestEnemyD = 900;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - this.snakeX, e.y - this.snakeY);
      if (d < nearestEnemyD) {
        nearestEnemyD = d;
        nearestEnemy = e;
      }
    }

    let nearestBullet: Projectile | null = null;
    let nearestBulletD = 420;
    for (const p of this.projectiles) {
      if (p.source !== 'enemy') continue;
      const d = Math.hypot(p.x - this.snakeX, p.y - this.snakeY);
      if (d < nearestBulletD) {
        nearestBulletD = d;
        nearestBullet = p;
      }
    }

    let nearestItem: EnergyCoreItem | null = null;
    let nearestItemD = 620;
    for (const it of this.items) {
      const d = Math.hypot(it.x - this.snakeX, it.y - this.snakeY);
      if (d < nearestItemD) {
        nearestItemD = d;
        nearestItem = it;
      }
    }

    const inputs = [
      nearestEnemy ? (nearestEnemy.x - this.snakeX) / 900 : 0,
      nearestEnemy ? (nearestEnemy.y - this.snakeY) / 900 : 0,
      nearestEnemy ? 1 - nearestEnemyD / 900 : 0,
      nearestBullet ? (nearestBullet.x - this.snakeX) / 420 : 0,
      nearestBullet ? (nearestBullet.y - this.snakeY) / 420 : 0,
      nearestBullet ? 1 - nearestBulletD / 420 : 0,
      nearestItem ? (nearestItem.x - this.snakeX) / 620 : 0,
      nearestItem ? (nearestItem.y - this.snakeY) / 620 : 0,
      this.snakeHp / Math.max(1, this.snakeMaxHp),
      this.snakeShield / Math.max(1, this.snakeMaxShield),
      Math.cos(this.snakeAngle),
      Math.sin(this.snakeAngle),
    ];

    const out = sharedSerpentBrain.forward(inputs);

    // 2. Auto-merge cards whenever a merge or combo is available!
    if (this.hand.length >= 2) {
      this.autoMergeAvailable();
    }

    // 3. Strategic Priorities: Void Gate Duel -> Boss Lock Pillars -> Resonant Stones -> Dodge Bullets -> Combat -> Chests -> Outward World Exploration!
    let desiredAngle = this.snakeAngle + out.turnDelta * 0.95;

    // 3A. Void Mirror Encounter Strategy (X-Decoy -> Pillar -> Shrinking Poison Ring Snake Duel)
    if (this.voidMirrorEncounter) {
      const enc = this.voidMirrorEncounter;
      if (enc.phase === 'GUARDING' && !enc.decoy.broken) {
        const dAng = Math.atan2(enc.decoy.y - this.snakeY, enc.decoy.x - this.snakeX);
        this.aimAngle = dAng;
        desiredAngle = dAng;
      } else if (enc.phase === 'REPAIRING_DECOY' && !enc.pillar.broken) {
        const pAng = Math.atan2(enc.pillar.y - this.snakeY, enc.pillar.x - this.snakeX);
        this.aimAngle = pAng;
        const pDist = Math.hypot(enc.pillar.x - this.snakeX, enc.pillar.y - this.snakeY);
        desiredAngle = pDist < enc.pillar.radius + 95 ? pAng + Math.PI * 0.45 : pAng;
      } else if (enc.phase === 'DUEL') {
        const dGate = Math.hypot(this.snakeX - enc.gateX, this.snakeY - enc.gateY);
        if (dGate > enc.arenaRadius - 170) {
          desiredAngle = Math.atan2(enc.gateY - this.snakeY, enc.gateX - this.snakeX);
        } else {
          // Cut in front of Void Mirror Boss head while avoiding its body segments
          const leadX = enc.boss.x + Math.cos(enc.boss.angle) * 200;
          const leadY = enc.boss.y + Math.sin(enc.boss.angle) * 200;
          desiredAngle = Math.atan2(leadY - this.snakeY, leadX - this.snakeX) + out.turnDelta * 0.35;
        }
      }
      return { targetAngle: desiredAngle };
    }

    // 3B. #1 TOP PRIORITY: Nearest Unbroken Boss HP-Lock Pillar (優先清空所有 Boss 包圍柱!)
    let activeBossPillar: (typeof this.bossPillars)[number] | null = null;
    let nearestPillarD = 2400;
    for (const p of this.bossPillars) {
      if (p.broken) continue;
      const d = Math.hypot(p.x - this.snakeX, p.y - this.snakeY);
      if (d < nearestPillarD) {
        nearestPillarD = d;
        activeBossPillar = p;
      }
    }

    // 3C. Nearby Unawakened Resonant Stone / Unopened Chest
    let targetStone: { x: number; y: number; radius: number } | null = null;
    let targetChest: { x: number; y: number } | null = null;
    const pcx = Math.floor(this.snakeX / CHUNK_SIZE);
    const pcy = Math.floor(this.snakeY / CHUNK_SIZE);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.chunks.get(`${pcx + dx},${pcy + dy}`);
        if (!ch) continue;
        if (!targetStone && ch.resonantStones) {
          for (const st of ch.resonantStones) {
            if (st.activeTimer <= 0 && Math.hypot(st.x - this.snakeX, st.y - this.snakeY) < 520) {
              targetStone = st;
              break;
            }
          }
        }
        if (!targetChest && ch.chest && !ch.chest.opened && Math.hypot(ch.chest.x - this.snakeX, ch.chest.y - this.snakeY) < 620) {
          targetChest = ch.chest;
        }
      }
    }

    // Smooth Tangent-Entry Circle Controller: guarantees textbook closed encirclement around Pillars & Stones!
    const computeEncircleAngle = (tx: number, ty: number, objRadius: number, dist: number): number => {
      // Scale orbit radius to snake body length so head ALWAYS closes the loop cleanly around the target!
      const snakeLen = Math.max(240, this.segments.length * SEGMENT_DISTANCE);
      const orbitR = Math.max(objRadius + SNAKE_HEAD_RADIUS + 14, Math.min(objRadius + 56, snakeLen / (Math.PI * 2.15)));
      const radialOut = Math.atan2(this.snakeY - ty, this.snakeX - tx);

      if (dist > orbitR * 1.45) {
        // Approach the EXACT tangent point on the orbit circle (never slam straight into the pillar center!)
        const ratio = Math.min(0.95, orbitR / Math.max(1, dist));
        const tangentOffset = Math.asin(ratio);
        const toCenter = Math.atan2(ty - this.snakeY, tx - this.snakeX);
        return toCenter - tangentOffset;
      }

      // Smooth continuous vector-field orbit (clockwise tangent + radial spring holding exact orbitR)
      const tangAngle = radialOut + Math.PI * 0.5;
      const err = (dist - orbitR) / Math.max(30, orbitR); // >0 too far (steer inward +), <0 too close (steer outward -)
      const radialCorrection = Math.max(-0.68, Math.min(0.82, err * 1.35));
      return tangAngle + radialCorrection;
    };

    // Compute committed outward speedrun bearing (continuously pushes deeper away from origin!)
    this.nnExploreTimer -= dt;
    if (this.nnExploreTimer <= 0) {
      this.nnExploreTimer = 10.0 + Math.random() * 6.0;
      const distOrigin = Math.hypot(this.snakeX, this.snakeY);
      const outwardBase = distOrigin > 140 ? Math.atan2(this.snakeY, this.snakeX) : this.nnExploreAngle;
      // Keep tight outward heading (±18° gentle sweep, NEVER turns backward toward origin!)
      this.nnExploreAngle = outwardBase + (Math.random() - 0.5) * 0.62;
    }
    const isForwardOfOutward = (tx: number, ty: number) => {
      const a = Math.atan2(ty - this.snakeY, tx - this.snakeX);
      let d = Math.abs(a - this.nnExploreAngle);
      if (d > Math.PI) d = Math.PI * 2 - d;
      return d < Math.PI * 0.42;
    };

    if (this.nnEvadeLatchTimer > 0) this.nnEvadeLatchTimer -= dt;

    // Only interrupt Pillar-Clearing for point-blank lethal bullets (< 85px); otherwise clear ALL Boss Pillars FIRST!
    const dodgeThresh = activeBossPillar ? 85 : 155 * this.neuralConfig.dodgeBias;
    if (nearestBullet && nearestBulletD < dodgeThresh) {
      // Dodge cleanly on ONE committed side (latched for 0.65s so it NEVER wiggles side-to-side!)
      const bAng = Math.atan2(nearestBullet.y - this.snakeY, nearestBullet.x - this.snakeX);
      if (this.nnEvadeLatchTimer <= 0) {
        const opt1 = bAng + Math.PI * 0.52;
        const opt2 = bAng - Math.PI * 0.52;
        let d1 = Math.abs(opt1 - this.nnExploreAngle); if (d1 > Math.PI) d1 = Math.PI * 2 - d1;
        let d2 = Math.abs(opt2 - this.nnExploreAngle); if (d2 > Math.PI) d2 = Math.PI * 2 - d2;
        this.nnEvadeSide = d1 <= d2 ? 1 : -1;
        this.nnEvadeLatchTimer = 0.65;
      }
      desiredAngle = bAng + this.nnEvadeSide * Math.PI * 0.52;
      if (this.dashCooldown <= 0 && nearestBulletD < 115) {
        this.triggerDash();
      }
    } else if (activeBossPillar) {
      // #1 Priority: Glide on exact tangent straight into a tight closed circle around nearest Boss Lock Pillar!
      desiredAngle = computeEncircleAngle(activeBossPillar.x, activeBossPillar.y, activeBossPillar.radius, nearestPillarD);
      // Only dash when far away (> 340px) so we never widen turning radius while circling!
      if (this.dashCooldown <= 0 && nearestPillarD > 340) {
        this.triggerDash();
      }
      if (nearestEnemy) {
        this.aimAngle = Math.atan2(nearestEnemy.y - this.snakeY, nearestEnemy.x - this.snakeX);
      }
    } else if (nearestEnemy && nearestEnemy.isBoss) {
      // High-value Boss fight: smooth steady orbit around Boss while pouring full firepower!
      const eAng = Math.atan2(nearestEnemy.y - this.snakeY, nearestEnemy.x - this.snakeX);
      this.aimAngle = eAng;
      const idealDist = 320;
      desiredAngle = nearestEnemyD > idealDist + 80 ? eAng : eAng + Math.PI * 0.46;
    } else if (targetStone && isForwardOfOutward(targetStone.x, targetStone.y)) {
      // Only encircle Resonant Stones ahead of our outward path (no backtracking!)
      const sDist = Math.hypot(targetStone.x - this.snakeX, targetStone.y - this.snakeY);
      desiredAngle = computeEncircleAngle(targetStone.x, targetStone.y, targetStone.radius, sDist);
    } else if (targetChest && isForwardOfOutward(targetChest.x, targetChest.y)) {
      // Grab forward chests straight on the fly
      desiredAngle = Math.atan2(targetChest.y - this.snakeY, targetChest.x - this.snakeX);
      if (this.dashCooldown <= 0) this.triggerDash();
    } else {
      // RAZOR-STRAIGHT OUTWARD SPEEDRUN (筆直高速推進，不再左右扭動!)
      desiredAngle = this.nnExploreAngle;
      if (nearestEnemy) {
        const eAng = Math.atan2(nearestEnemy.y - this.snakeY, nearestEnemy.x - this.snakeX);
        this.aimAngle = eAng;
        // Only smoothly sidestep on one committed side if a mob is right in our nose (< 145px)
        if (nearestEnemyD < 145) {
          if (this.nnEvadeLatchTimer <= 0) {
            this.nnEvadeSide = out.turnDelta >= 0 ? 1 : -1;
            this.nnEvadeLatchTimer = 0.7;
          }
          desiredAngle = eAng + this.nnEvadeSide * 0.72;
        }
      } else if (nearestItem && nearestItemD < 220 && isForwardOfOutward(nearestItem.x, nearestItem.y)) {
        desiredAngle = Math.atan2(nearestItem.y - this.snakeY, nearestItem.x - this.snakeX);
        this.aimAngle = desiredAngle;
      } else {
        this.aimAngle = desiredAngle;
      }
      // Chain Turbo Dash aggressively whenever off cooldown for true outward speedrun velocity!
      if (this.dashCooldown <= 0) {
        this.triggerDash();
      }
    }

    // Low-pass angular damping eliminates all micro-wiggle when cruising straight!
    let smDiff = desiredAngle - this.nnSmoothAngle;
    while (smDiff > Math.PI) smDiff -= Math.PI * 2;
    while (smDiff < -Math.PI) smDiff += Math.PI * 2;
    const damp = activeBossPillar || targetStone ? 14.0 : 7.5;
    this.nnSmoothAngle += smDiff * Math.min(1, damp * dt);
    desiredAngle = this.nnSmoothAngle;

    // Fire & Tactical Cards driven by Neural Network outputs
    this.nnFireTick += dt;
    if (nearestEnemy && this.nnFireTick >= 0.30) {
      this.nnFireTick = 0;
      if (out.fireProb * this.neuralConfig.aggression > 0.36 && this.ammo >= 1) {
        this.triggerPrimaryAttack(true);
      }
      if (out.cardProb * this.neuralConfig.aggression > 0.58 && this.hand.length > 0 && !this.armedCard) {
        this.armedCard = this.hand.shift() || null;
        this.triggerPrimaryAttack(true);
      }
    }

    return { targetAngle: desiredAngle };
  }

  private resetPathHistory() {
    this.pathHistory = [{ x: this.snakeX, y: this.snakeY }];
    for (const seg of this.segments) {
      this.pathHistory.push({ x: seg.x, y: seg.y });
    }
  }

  private updateSnakeBody(dt: number) {
    if (this.segments.length === 0) return;

    const N = this.segments.length;

    // Exact Breadcrumb Path-Following: every segment follows the EXACT path the snake head traveled — ZERO corner-cutting / shortcuts!
    if (this.pathHistory.length === 0) {
      this.resetPathHistory();
    }
    const headMoveDist = Math.hypot(this.snakeX - this.pathHistory[0].x, this.snakeY - this.pathHistory[0].y);
    if (headMoveDist >= 2.0) {
      this.pathHistory.unshift({ x: this.snakeX, y: this.snakeY });
    } else {
      this.pathHistory[0].x = this.snakeX;
      this.pathHistory[0].y = this.snakeY;
    }

    // Walk along pathHistory by exact arc length and place segment i at (i + 1) * SEGMENT_DISTANCE
    let pathIdx = 0;
    let accumDist = 0;
    for (let i = 0; i < N; i++) {
      const seg = this.segments[i];
      const targetDist = (i + 1) * SEGMENT_DISTANCE;

      while (pathIdx < this.pathHistory.length - 1) {
        const p0 = this.pathHistory[pathIdx];
        const p1 = this.pathHistory[pathIdx + 1];
        const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        if (accumDist + segLen >= targetDist) {
          const remain = targetDist - accumDist;
          const t = segLen > 1e-4 ? remain / segLen : 0;
          seg.x = p0.x + (p1.x - p0.x) * t;
          seg.y = p0.y + (p1.y - p0.y) * t;
          if (segLen > 1e-4) {
            seg.angle = Math.atan2(p0.y - p1.y, p0.x - p1.x);
          }
          break;
        }
        accumDist += segLen;
        pathIdx++;
      }

      if (pathIdx >= this.pathHistory.length - 1) {
        const last = this.pathHistory[this.pathHistory.length - 1];
        const prev = this.pathHistory.length >= 2 ? this.pathHistory[this.pathHistory.length - 2] : { x: this.snakeX, y: this.snakeY };
        const dx = prev.x - last.x;
        const dy = prev.y - last.y;
        const d = Math.hypot(dx, dy);
        if (d > 1e-4) {
          const extra = targetDist - accumDist;
          seg.x = last.x - (dx / d) * extra;
          seg.y = last.y - (dy / d) * extra;
          seg.angle = Math.atan2(dy, dx);
        }
      }

      // Sanitize segment coordinates so NaN/Infinity can NEVER break rendering or reflections!
      if (!Number.isFinite(seg.x) || !Number.isFinite(seg.y)) {
        const refX = i === 0 ? this.snakeX : this.segments[i - 1].x;
        const refY = i === 0 ? this.snakeY : this.segments[i - 1].y;
        seg.x = refX - Math.cos(this.snakeAngle) * SEGMENT_DISTANCE;
        seg.y = refY - Math.sin(this.snakeAngle) * SEGMENT_DISTANCE;
      }

      // Drop venom puddles if equipped
      if (seg.turretType === 'VENOM_TRAIL') {
        if (Math.random() < dt * 8) {
          this.venomPuddles.push({
            id: Math.random().toString(),
            x: seg.x + (Math.random() - 0.5) * 12,
            y: seg.y + (Math.random() - 0.5) * 12,
            radius: 32 + seg.turretLevel * 5,
            damagePerSec: (28 + seg.turretLevel * 9) * this.globalDamageMult,
            duration: 5.0,
          });
        }
      }
    }

    // Trim unused tail breadcrumbs beyond (N + 4) * SEGMENT_DISTANCE to keep memory O(1)
    const maxKeepDist = (N + 4) * SEGMENT_DISTANCE;
    let trimDist = 0;
    for (let k = 0; k < this.pathHistory.length - 1; k++) {
      trimDist += Math.hypot(
        this.pathHistory[k + 1].x - this.pathHistory[k].x,
        this.pathHistory[k + 1].y - this.pathHistory[k].y
      );
      if (trimDist > maxKeepDist) {
        this.pathHistory.length = k + 2;
        break;
      }
    }

    // Player CAN pass freely through own snake body!
    // Snake body DOES NOT clip through solid terrain, Resonant Stones, or Boss Pillars (check all 3x3 nearby chunks)!
    const pcx = Math.floor(this.snakeX / CHUNK_SIZE);
    const pcy = Math.floor(this.snakeY / CHUNK_SIZE);
    const nearbyStones: { x: number; y: number; radius: number }[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ch = this.chunks.get(`${pcx + dx},${pcy + dy}`);
        if (ch?.resonantStones) {
          for (const st of ch.resonantStones) nearbyStones.push(st);
        }
      }
    }
    for (let i = 0; i < N; i++) {
      const seg = this.segments[i];
      const scx = Math.floor(seg.x / CHUNK_SIZE);
      const scy = Math.floor(seg.y / CHUNK_SIZE);
      const ch = this.chunks.get(`${scx},${scy}`) || this.chunks.get(`${pcx},${pcy}`);
      if (ch) {
        for (const tf of ch.terrain) {
          if (!tf.solid) continue;
          const dx = seg.x - tf.x;
          const dy = seg.y - tf.y;
          const d = Math.hypot(dx, dy);
          const minD = tf.radius + SNAKE_BODY_RADIUS;
          if (d < minD && d > 0.01) {
            const push = minD - d;
            seg.x += (dx / d) * push;
            seg.y += (dy / d) * push;
          }
        }
      }
      for (const stone of nearbyStones) {
        const dx = seg.x - stone.x;
        const dy = seg.y - stone.y;
        const d = Math.hypot(dx, dy);
        const minD = stone.radius + SNAKE_BODY_RADIUS + 4;
        if (d < minD && d > 0.01) {
          const push = minD - d;
          seg.x += (dx / d) * push;
          seg.y += (dy / d) * push;
        }
      }
      for (const pillar of this.bossPillars) {
        if (pillar.broken) continue;
        const dx = seg.x - pillar.x;
        const dy = seg.y - pillar.y;
        const d = Math.hypot(dx, dy);
        const minD = pillar.radius + SNAKE_BODY_RADIUS + 4;
        if (d < minD && d > 0.01) {
          const push = minD - d;
          seg.x += (dx / d) * push;
          seg.y += (dy / d) * push;
        }
      }
    }
  }

  public getVisibleBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    const halfW = (this.canvas.width / 2) / this.cameraZoom;
    const halfH = (this.canvas.height / 2) / this.cameraZoom;
    return {
      minX: this.cameraX - halfW,
      maxX: this.cameraX + halfW,
      minY: this.cameraY - halfH,
      maxY: this.cameraY + halfH,
    };
  }

  public isEnemyOnScreen(enemy: { x: number; y: number; radius?: number }): boolean {
    const r = enemy.radius || 0;
    const b = this.getVisibleBounds();
    return (
      enemy.x + r >= b.minX &&
      enemy.x - r <= b.maxX &&
      enemy.y + r >= b.minY &&
      enemy.y - r <= b.maxY
    );
  }

  public isItemOnScreen(item: { x: number; y: number; radius?: number }): boolean {
    const r = item.radius || 0;
    const b = this.getVisibleBounds();
    return (
      item.x + r >= b.minX &&
      item.x - r <= b.maxX &&
      item.y + r >= b.minY &&
      item.y - r <= b.maxY
    );
  }

  /**
   * Primary Head Arsenal:
   * Snake Head mounts the heaviest artillery with expanded attack range (500~720px)
   * Firing multiple forward projectile cones and auto-aiming lasers!
   * Targets strictly enemies visible on the screen!
   */
  private updateHeadWeapons(dt: number) {
    const now = performance.now() / 1000;

    for (const hw of this.headWeapons) {
      const def = TURRET_CATALOG[hw.type];
      if (!def) continue;

      const effectiveInterval = (def.fireInterval * 1.4) / (this.fireRateMult * (1 + hw.level * 0.15));
      if (now - hw.lastFireTime < effectiveInterval) continue;

      // Find targets in extended head range - ONLY ON-SCREEN ENEMIES!
      const headRange = def.range * 1.25;
      let targetEnemy: Enemy | null = null;
      let closestDist = headRange;

      for (const e of this.enemies) {
        if (!this.isEnemyOnScreen(e)) continue;

        const d = Math.hypot(e.x - this.snakeX, e.y - this.snakeY);
        if (d < closestDist) {
          closestDist = d;
          targetEnemy = e;
        }
      }

      if (!targetEnemy) continue;

      hw.lastFireTime = now;
      const damage = (def.baseDamage * 1.5 + hw.level * 10) * this.globalDamageMult;
      const aimAngle = Math.atan2(targetEnemy.y - this.snakeY, targetEnemy.x - this.snakeX);

      // Fire weapon from Snake Head prow
      sound.playTurretShot(hw.type);

      switch (hw.type) {
        case 'GATLING': {
          // Fan-shaped multi-barrel hyper-gatling barrage (3+ barrels!)
          this.addMuzzleFlash(this.snakeX + Math.cos(this.snakeAngle) * 22, this.snakeY + Math.sin(this.snakeAngle) * 22, aimAngle, 'GATLING', '#38bdf8');
          const barrels = 3 + Math.floor(hw.level / 2);
          for (let b = 0; b < barrels; b++) {
            const spread = (b - (barrels - 1) / 2) * 0.085 + (Math.random() - 0.5) * 0.03;
            this.projectiles.push({
              id: Math.random().toString(),
              x: this.snakeX + Math.cos(this.snakeAngle) * 20,
              y: this.snakeY + Math.sin(this.snakeAngle) * 20,
              vx: Math.cos(aimAngle + spread) * 780,
              vy: Math.sin(aimAngle + spread) * 780,
              radius: 5.5,
              damage: damage * 0.85,
              color: b % 2 === 0 ? '#38bdf8' : '#7dd3fc',
              source: 'player',
              duration: 1.5,
              pierceLeft: 1 + Math.floor(hw.level / 2),
            });
          }
          break;
        }

        case 'LASER': {
          // Twin forward laser lance array with high-energy lens bloom (Cyber Blue)
          this.addMuzzleFlash(this.snakeX + Math.cos(this.snakeAngle) * 24, this.snakeY + Math.sin(this.snakeAngle) * 24, aimAngle, 'LASER', '#00f0ff');
          const laserRange = headRange * 1.2;
          const endX = this.snakeX + Math.cos(aimAngle) * laserRange;
          const endY = this.snakeY + Math.sin(aimAngle) * laserRange;

          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX,
            y: this.snakeY,
            vx: 0,
            vy: 0,
            radius: 5,
            damage,
            color: '#00f0ff',
            source: 'player',
            duration: 0.15,
            isLaser: true,
            laserEndX: endX,
            laserEndY: endY,
          });

          // Pierce all enemies in beam (strictly on screen)
          for (const enemy of this.enemies) {
            if (!this.isEnemyOnScreen(enemy)) continue;
            if (this.distToSegment(enemy.x, enemy.y, this.snakeX, this.snakeY, endX, endY) < enemy.radius + 15) {
              this.applyDamageToEnemy(enemy, damage, 'Head Laser Lance');
            }
          }
          break;
        }

        case 'PLASMA': {
          // Heavy plasma mortar from head with shockwave ring (Cobalt Blue)
          this.addMuzzleFlash(this.snakeX + Math.cos(this.snakeAngle) * 20, this.snakeY + Math.sin(this.snakeAngle) * 20, aimAngle, 'PLASMA', '#3b82f6');
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX,
            y: this.snakeY,
            vx: Math.cos(aimAngle) * 440,
            vy: Math.sin(aimAngle) * 440,
            radius: 11,
            damage: damage * 1.3,
            color: '#3b82f6',
            source: 'player',
            duration: 1.6,
            aoeRadius: 110 + hw.level * 15,
          });
          break;
        }

        case 'TESLA': {
          // Overcharged chain lightning (6 + 2*level jumps!)
          this.addMuzzleFlash(this.snakeX, this.snakeY, aimAngle, 'TESLA', '#38bdf8');
          this.triggerTeslaArc(this.snakeX, this.snakeY, targetEnemy, damage * 1.15, 6 + hw.level * 2);
          break;
        }

        default: {
          this.addMuzzleFlash(this.snakeX, this.snakeY, aimAngle, hw.type, def.color);
          this.projectiles.push({
            id: Math.random().toString(),
            x: this.snakeX,
            y: this.snakeY,
            vx: Math.cos(aimAngle) * 550,
            vy: Math.sin(aimAngle) * 550,
            radius: 6,
            damage,
            color: def.color,
            source: 'player',
            duration: 1.2,
          });
        }
      }
    }
  }

  private updateBodyTurrets(dt: number) {
    const now = performance.now() / 1000;

    for (const seg of this.segments) {
      const def = TURRET_CATALOG[seg.turretType];
      if (!def) continue;

      const effectiveInterval = (def.fireInterval * 1.4) / (this.fireRateMult * this.getStanceFireRateMult() * (1 + seg.turretLevel * 0.12));
      if (now - seg.lastFireTime < effectiveInterval) continue;

      if (seg.turretType === 'MINE_LAYER') {
        seg.lastFireTime = now;
        sound.playTurretShot('MINE_LAYER');
        this.mines.push({
          id: Math.random().toString(),
          x: seg.x,
          y: seg.y,
          radius: 22,
          damage: (def.baseDamage + seg.turretLevel * 20) * this.globalDamageMult,
          timer: 0.2,
          duration: 20,
          color: def.color,
        });
        continue;
      }

      if (seg.turretType === 'SHIELD_GEN') {
        seg.lastFireTime = now;
        this.triggerShieldPulse(seg.x, seg.y, def.range, (def.baseDamage + seg.turretLevel * 12) * this.globalDamageMult);
        continue;
      }

      if (seg.turretType === 'VENOM_TRAIL') continue;

      // Auxiliary targeting - ONLY ON-SCREEN ENEMIES!
      let closestEnemy: Enemy | null = null;
      let closestDist = def.range;

      for (const enemy of this.enemies) {
        if (!this.isEnemyOnScreen(enemy)) continue;

        const dist = Math.hypot(enemy.x - seg.x, enemy.y - seg.y);
        if (dist < closestDist) {
          closestDist = dist;
          closestEnemy = enemy;
        }
      }

      if (!closestEnemy) continue;

      seg.lastFireTime = now;
      seg.targetAngle = Math.atan2(closestEnemy.y - seg.y, closestEnemy.x - seg.x);
      const damage = (def.baseDamage + seg.turretLevel * 7) * this.globalDamageMult;

      sound.playTurretShot(seg.turretType);
      this.addMuzzleFlash(seg.x, seg.y, seg.targetAngle, seg.turretType, def.color);

      if (seg.turretType === 'TESLA') {
        this.triggerTeslaArc(seg.x, seg.y, closestEnemy, damage, 3 + seg.turretLevel);
      } else if (seg.turretType === 'FLAME') {
        for (let f = 0; f < 3; f++) {
          const coneAngle = seg.targetAngle + (Math.random() - 0.5) * 0.5;
          this.projectiles.push({
            id: Math.random().toString(),
            x: seg.x,
            y: seg.y,
            vx: Math.cos(coneAngle) * (300 + Math.random() * 80),
            vy: Math.sin(coneAngle) * (300 + Math.random() * 80),
            radius: 8,
            damage: damage * 0.7,
            color: def.color,
            source: 'player',
            duration: 0.5,
            burnDamage: damage * 0.45,
            pierceLeft: 4,
          });
        }
      } else if (seg.turretType === 'CRYO') {
        this.projectiles.push({
          id: Math.random().toString(),
          x: seg.x,
          y: seg.y,
          vx: Math.cos(seg.targetAngle) * 480,
          vy: Math.sin(seg.targetAngle) * 480,
          radius: 7,
          damage,
          color: def.color,
          source: 'player',
          duration: 1.2,
          slowAmount: 0.5,
          pierceLeft: 3 + seg.turretLevel,
        });
      } else {
        this.projectiles.push({
          id: Math.random().toString(),
          x: seg.x,
          y: seg.y,
          vx: Math.cos(seg.targetAngle) * 600,
          vy: Math.sin(seg.targetAngle) * 600,
          radius: 5,
          damage,
          color: def.color,
          source: 'player',
          duration: 1.3,
        });
      }
    }
  }

  private triggerTeslaArc(startX: number, startY: number, initialTarget: Enemy, damage: number, maxChains: number) {
    let currentTarget: Enemy | null = initialTarget;
    const hitSet = new Set<string>();

    let prevX = startX;
    let prevY = startY;

    for (let c = 0; c < maxChains && currentTarget; c++) {
      hitSet.add(currentTarget.id);
      this.applyDamageToEnemy(currentTarget, damage * Math.pow(0.88, c) * this.getStanceDamageMult(), 'Tesla Spire');
      this.applyElementalStatus(currentTarget, 'SHOCK');
      this.addLightningEffect(prevX, prevY, currentTarget.x, currentTarget.y, '#38bdf8');

      prevX = currentTarget.x;
      prevY = currentTarget.y;

      let nextEnemy: Enemy | null = null;
      let nextDist = 200;
      for (const e of this.enemies) {
        if (!hitSet.has(e.id) && this.isEnemyOnScreen(e)) {
          const d = Math.hypot(e.x - prevX, e.y - prevY);
          if (d < nextDist) {
            nextDist = d;
            nextEnemy = e;
          }
        }
      }
      currentTarget = nextEnemy;
    }
  }

  private triggerShieldPulse(x: number, y: number, radius: number, damage: number) {
    this.screenShake = 5;
    for (const enemy of this.enemies) {
      const dist = Math.hypot(enemy.x - x, enemy.y - y);
      if (dist < radius) {
        const pushAngle = Math.atan2(enemy.y - y, enemy.x - x);
        enemy.x += Math.cos(pushAngle) * 75;
        enemy.y += Math.sin(pushAngle) * 75;
        this.applyDamageToEnemy(enemy, damage, 'Aegis Field');
      }
    }
  }

  private updateDrones(dt: number) {
    const now = performance.now() / 1000;
    for (const drone of this.drones) {
      drone.angle += dt * 2.4;
      const dx = this.snakeX + Math.cos(drone.angle) * drone.distance;
      const dy = this.snakeY + Math.sin(drone.angle) * drone.distance;

      if (now - drone.lastShot > 0.35) {
        let closest: Enemy | null = null;
        let cDist = 260;
        for (const e of this.enemies) {
          if (!this.isEnemyOnScreen(e)) continue;

          const d = Math.hypot(e.x - dx, e.y - dy);
          if (d < cDist) {
            cDist = d;
            closest = e;
          }
        }

        if (closest) {
          drone.lastShot = now;
          const shotAngle = Math.atan2(closest.y - dy, closest.x - dx);
          this.projectiles.push({
            id: Math.random().toString(),
            x: dx,
            y: dy,
            vx: Math.cos(shotAngle) * 600,
            vy: Math.sin(shotAngle) * 600,
            radius: 4,
            damage: drone.damage,
            color: '#38bdf8',
            source: 'player',
            duration: 1.0,
          });
        }
      }
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.prevX = p.x;
      p.prevY = p.y;
      p.duration -= dt;

      if (p.duration <= 0) {
        if (p.aoeRadius) {
          this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, 'Plasma Mortar');
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.isLaser) continue;

      // --- ADVANCED BALLISTIC TRAJECTORY SYSTEM ---
      if (p.bulletPattern === 'sine') {
        p.patternTimer = (p.patternTimer || 0) + dt;
        const baseVx = p.baseVx ?? p.vx;
        const baseVy = p.baseVy ?? p.vy;
        const spd = Math.hypot(baseVx, baseVy) || 1;
        const nx = -baseVy / spd;
        const ny = baseVx / spd;
        const freq = p.frequency || 7.5;
        const amp = p.amplitude || 160;
        const waveOffset = Math.sin(p.patternTimer * freq) * amp;

        p.x += baseVx * dt + nx * Math.cos(p.patternTimer * freq) * amp * dt;
        p.y += baseVy * dt + ny * Math.cos(p.patternTimer * freq) * amp * dt;
      } else if (p.bulletPattern === 'spiral') {
        p.patternTimer = (p.patternTimer || 0) + dt;
        const spd = Math.hypot(p.vx, p.vy) || 200;
        const currentAngle = Math.atan2(p.vy, p.vx) + (p.curveSpeed || 2.2) * dt;
        p.vx = Math.cos(currentAngle) * spd;
        p.vy = Math.sin(currentAngle) * spd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.bulletPattern === 'accel') {
        // Accelerates rapidly forward
        const spd = Math.hypot(p.vx, p.vy) + 380 * dt;
        const dir = Math.atan2(p.vy, p.vx);
        p.vx = Math.cos(dir) * spd;
        p.vy = Math.sin(dir) * spd;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        if (Math.random() < 0.45) {
          this.addParticle(p.x, p.y, -p.vx * 0.15, -p.vy * 0.15, p.color, 0.15, 3, 'circle');
        }
      } else if (p.bulletPattern === 'ring') {
        // Expanding circular shockwave ripple
        p.radius = Math.min(85, p.radius + 60 * dt);
        p.x += p.vx * dt * 0.5;
        p.y += p.vy * dt * 0.5;
      } else if (p.bulletPattern === 'cluster_split') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.splitTimer = (p.splitTimer || 0.75) - dt;

        if (p.splitTimer <= 0 && !p.hasSplit) {
          p.hasSplit = true;
          // Split into 3 sharp sub-shards spreading outward!
          const curA = Math.atan2(p.vy, p.vx);
          const angles = [curA - 0.45, curA, curA + 0.45];
          for (const sa of angles) {
            this.projectiles.push({
              id: Math.random().toString(),
              x: p.x,
              y: p.y,
              vx: Math.cos(sa) * 260,
              vy: Math.sin(sa) * 260,
              radius: 5,
              damage: p.damage * 0.6,
              color: p.color,
              source: p.source,
              duration: 1.8,
              shape: 'diamond',
              bulletPattern: 'linear',
            });
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        // Linear trajectory
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      if (p.lobbed && p.startX !== undefined && p.startY !== undefined && p.targetX !== undefined && p.targetY !== undefined && p.maxFlightTime) {
        // Lobbed Parabolic Warhead (arcs cleanly over walls & obstacles!)
        p.flightTime = (p.flightTime || 0) + dt;
        const frac = Math.min(1, p.flightTime / p.maxFlightTime);
        p.x = p.startX + (p.targetX - p.startX) * frac;
        p.y = p.startY + (p.targetY - p.startY) * frac;

        if (frac >= 1) {
          this.detonateExplosion(p.targetX, p.targetY, p.aoeRadius || 160, p.damage, 'Cluster Plasma Nuke');
          if (p.clusterCount && p.clusterCount > 0) {
            const subN = p.clusterCount;
            for (let s = 0; s < subN; s++) {
              const sa = (s / subN) * Math.PI * 2 + Math.random() * 0.35;
              const sDist = 115 + Math.random() * 65;
              const stx = p.targetX + Math.cos(sa) * sDist;
              const sty = p.targetY + Math.sin(sa) * sDist;
              this.projectiles.push({
                id: Math.random().toString(),
                x: p.targetX,
                y: p.targetY,
                vx: (stx - p.targetX) / 0.42,
                vy: (sty - p.targetY) / 0.42,
                radius: 10,
                damage: p.damage * 0.48,
                color: '#e879f9',
                source: 'player',
                duration: 0.55,
                aoeRadius: 110,
                shape: 'circle',
                bulletPattern: 'linear',
                lobbed: true,
                passThroughWalls: true,
                startX: p.targetX,
                startY: p.targetY,
                targetX: stx,
                targetY: sty,
                arcHeight: 82,
                flightTime: 0,
                maxFlightTime: 0.42,
                clusterCount: 0,
              });
            }
          }
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.source === 'player') {
        // Check solid terrain cover (rocks/crystals block normal bullets, NOT passThroughWalls projectiles)
        let hitTerrain = false;
        if (!p.passThroughWalls) {
          const tcx = Math.floor(p.x / CHUNK_SIZE);
          const tcy = Math.floor(p.y / CHUNK_SIZE);
          const tch = this.chunks.get(`${tcx},${tcy}`);
          if (tch) {
            for (const tf of tch.terrain) {
              if (tf.solid && Math.hypot(p.x - tf.x, p.y - tf.y) < tf.radius + p.radius) {
                hitTerrain = true;
                this.addParticle(p.x, p.y, -p.vx * 0.15, -p.vy * 0.15, tf.edgeColor, 0.18, 3, 'square');
                break;
              }
            }
          }
        }
        if (hitTerrain) {
          this.projectiles.splice(i, 1);
          continue;
        }

        for (let eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
          const enemy = this.enemies[eIdx];
          const dist = Math.hypot(enemy.x - p.x, enemy.y - p.y);

          if (dist < enemy.radius + p.radius) {
            if (p.aoeRadius) {
              this.detonateExplosion(p.x, p.y, p.aoeRadius, p.damage, 'Plasma Mortar');
              this.projectiles.splice(i, 1);
              break;
            } else {
              this.applyDamageToEnemy(enemy, p.damage * this.getStanceDamageMult(), 'Kinetic Battery');
              // Smooth micro-knockback impulse along bullet direction!
              this.applyKnockback(enemy, p.vx, p.vy, 115);
              if (p.slowAmount) {
                enemy.slowTimer = Math.max(enemy.slowTimer, 2.0);
                this.applyElementalStatus(enemy, 'FROST');
              }
              if (p.burnDamage) {
                enemy.burnTimer = Math.max(enemy.burnTimer, 3.0);
                enemy.burnDps = p.burnDamage;
                this.applyElementalStatus(enemy, 'BURN');
              }

              if (p.pierceLeft && p.pierceLeft > 0) {
                p.pierceLeft -= 1;
              } else {
                this.projectiles.splice(i, 1);
                break;
              }
            }
          }
        }
      } else if (p.source === 'enemy') {
        // Enemy bullets blocked by solid rocks/crystals (tactical cover!)
        const tcx = Math.floor(p.x / CHUNK_SIZE);
        const tcy = Math.floor(p.y / CHUNK_SIZE);
        const tch = this.chunks.get(`${tcx},${tcy}`);
        if (tch && tch.terrain.some((tf) => tf.solid && Math.hypot(p.x - tf.x, p.y - tf.y) < tf.radius + p.radius)) {
          this.addParticle(p.x, p.y, -p.vx * 0.12, -p.vy * 0.12, '#f87171', 0.18, 3, 'square');
          this.projectiles.splice(i, 1);
          continue;
        }

        const distSnake = Math.hypot(this.snakeX - p.x, this.snakeY - p.y);

        // 1. Direct hit on snake head
        if (distSnake < SNAKE_HEAD_RADIUS + p.radius) {
          this.damageSnake(p.damage, p.x - p.vx * 0.12, p.y - p.vy * 0.12);
          this.projectiles.splice(i, 1);
          continue;
        }

        // 2. Snake body intercepting and blocking enemy bullets!
        let blockedByBody = false;
        for (const seg of this.segments) {
          const segDist = Math.hypot(seg.x - p.x, seg.y - p.y);
          if (segDist < SNAKE_BODY_RADIUS + p.radius + 10) {
            blockedByBody = true;
            sound.playHitSound();
            this.damageSnake(p.damage * 0.2, p.x - p.vx * 0.12, p.y - p.vy * 0.12);
            this.screenShake = Math.max(this.screenShake, 3);
            for (let k = 0; k < 8; k++) {
              const sparkAngle = Math.atan2(p.y - seg.y, p.x - seg.x) + (Math.random() - 0.5) * 1.5;
              const spd = 140 + Math.random() * 200;
              this.addParticle(p.x, p.y, Math.cos(sparkAngle) * spd, Math.sin(sparkAngle) * spd, '#00f0ff', 0.3, 4 + Math.random() * 3, 'square');
            }
            this.addDamageNumber(p.x, p.y - 12, '🛡️ DEFLECT', '#00f0ff');
            break;
          }
        }

        if (blockedByBody) {
          this.projectiles.splice(i, 1);
          continue;
        }
      }
    }
  }

  private updateMines(dt: number) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mine = this.mines[i];
      mine.timer -= dt;
      mine.duration -= dt;

      if (mine.duration <= 0) {
        this.mines.splice(i, 1);
        continue;
      }

      if (mine.timer <= 0) {
        for (const enemy of this.enemies) {
          const dist = Math.hypot(enemy.x - mine.x, enemy.y - mine.y);
          if (dist < enemy.radius + mine.radius) {
            this.detonateExplosion(mine.x, mine.y, 110, mine.damage, 'Tail Mine Layer');
            this.mines.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private updateVenomPuddles(dt: number) {
    for (let i = this.venomPuddles.length - 1; i >= 0; i--) {
      const puddle = this.venomPuddles[i];
      puddle.duration -= dt;
      if (puddle.duration <= 0) {
        this.venomPuddles.splice(i, 1);
        continue;
      }

      for (const enemy of this.enemies) {
        const dist = Math.hypot(enemy.x - puddle.x, enemy.y - puddle.y);
        if (dist < enemy.radius + puddle.radius) {
          this.applyDamageToEnemy(enemy, puddle.damagePerSec * dt, 'Venom Sprayer', false);
          enemy.slowTimer = Math.max(enemy.slowTimer, 0.5);
          if (!enemy.corrodeTimer || enemy.corrodeTimer < 1.5) {
            this.applyElementalStatus(enemy, 'CORRODE');
          }
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    const now = performance.now() / 1000;

    // Boss detection & 10 layers health tracking
    this.currentBoss = this.enemies.find((e) => e.isBoss) || null;
    if (this.currentBoss) {
      const singleLayer = this.currentBoss.maxHp / 10;
      const currentLayer = Math.min(10, Math.max(1, Math.ceil(this.currentBoss.hp / singleLayer)));
      if (currentLayer < this.lastBossLayer) {
        this.bossLayerBreakTimer = 0.6;
        this.screenShake = 18;
        sound.playBossDeath();
        this.addDamageNumber(
          this.currentBoss.x,
          this.currentBoss.y - 75,
          `💥 泰坦護盾第 ${this.lastBossLayer} 層擊破！剩餘 x${currentLayer} 層`,
          '#f59e0b'
        );
      }
      this.lastBossLayer = currentLayer;
    } else {
      this.lastBossLayer = 10;
    }

    // Synchronized Harmonic Rhythm: Update global rhythm timeline & triggers
    this.rhythmTimer += dt;
    const cycleTime = this.rhythmTimer % this.RHYTHM_CYCLE;
    const isMovingPhase = cycleTime < this.RHYTHM_MOVE_LIMIT;
    const isChargingPhase = cycleTime >= this.RHYTHM_CHARGE_START && cycleTime < this.RHYTHM_MOVE_LIMIT;
    const chargeProgress = isChargingPhase
      ? (cycleTime - this.RHYTHM_CHARGE_START) / (this.RHYTHM_MOVE_LIMIT - this.RHYTHM_CHARGE_START)
      : 0;

    // Trigger simultaneous inward salvo at the exact moment movement stops
    const shouldFireSalvo = this.rhythmPrevCycle < this.RHYTHM_MOVE_LIMIT && cycleTime >= this.RHYTHM_MOVE_LIMIT;
    this.rhythmPrevCycle = cycleTime;

    let playedSalvoSound = false;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];

      // Smooth exponential-damped knockback velocity integration (絲滑擊退物理!)
      if (enemy.kbVx || enemy.kbVy) {
        enemy.x += (enemy.kbVx || 0) * dt;
        enemy.y += (enemy.kbVy || 0) * dt;
        const damp = Math.exp(-7.5 * dt);
        enemy.kbVx = (enemy.kbVx || 0) * damp;
        enemy.kbVy = (enemy.kbVy || 0) * damp;
        if (Math.hypot(enemy.kbVx, enemy.kbVy) < 4) {
          enemy.kbVx = 0;
          enemy.kbVy = 0;
        }
      }

      // Terrain interaction for enemies (rock slide, lava burn, marsh corrode!)
      const ecx = Math.floor(enemy.x / CHUNK_SIZE);
      const ecy = Math.floor(enemy.y / CHUNK_SIZE);
      const ech = this.chunks.get(`${ecx},${ecy}`);
      if (ech) {
        for (const tf of ech.terrain) {
          const td = Math.hypot(enemy.x - tf.x, enemy.y - tf.y);
          if (tf.solid && td < tf.radius + enemy.radius && td > 0.01) {
            const push = tf.radius + enemy.radius - td;
            enemy.x += ((enemy.x - tf.x) / td) * push;
            enemy.y += ((enemy.y - tf.y) / td) * push;
          } else if (!tf.solid && td < tf.radius) {
            if (tf.kind === 'lava') {
              this.applyDamageToEnemy(enemy, 140 * dt, 'Magma Terrain', false);
              if (enemy.burnTimer <= 0.2) this.applyElementalStatus(enemy, 'BURN');
            } else if (tf.kind === 'marsh') {
              enemy.slowTimer = Math.max(enemy.slowTimer, 0.4);
              if (!enemy.corrodeTimer || enemy.corrodeTimer <= 0.2) this.applyElementalStatus(enemy, 'CORRODE');
            }
          }
        }
      }

      // Keep Bosses well clear of unbroken HP-lock pillars so they can never sit on or surround a pillar!
      if (enemy.isBoss && this.bossPillars.length > 0) {
        for (const pillar of this.bossPillars) {
          if (pillar.broken) continue;
          const pd = Math.hypot(enemy.x - pillar.x, enemy.y - pillar.y);
          const minClearance = enemy.radius + pillar.radius + 115;
          if (pd < minClearance) {
            const ang = pd > 0.01 ? Math.atan2(enemy.y - pillar.y, enemy.x - pillar.x) : Math.random() * Math.PI * 2;
            enemy.x = pillar.x + Math.cos(ang) * minClearance;
            enemy.y = pillar.y + Math.sin(ang) * minClearance;
          }
        }
      }

      // Geometric rotation
      enemy.rotation += enemy.rotationSpeed;

      // Status effects & Elemental Timers
      if (enemy.burnTimer > 0) {
        enemy.burnTimer -= dt;
        this.applyDamageToEnemy(enemy, enemy.burnDps * dt, 'Burn DOT', false);
      }
      if (enemy.slowTimer > 0) enemy.slowTimer -= dt;
      if (enemy.frostTimer && enemy.frostTimer > 0) enemy.frostTimer = Math.max(0, enemy.frostTimer - dt);
      if (enemy.shockTimer && enemy.shockTimer > 0) enemy.shockTimer = Math.max(0, enemy.shockTimer - dt);
      if (enemy.corrodeTimer && enemy.corrodeTimer > 0) enemy.corrodeTimer = Math.max(0, enemy.corrodeTimer - dt);
      if (enemy.vulnerableTimer && enemy.vulnerableTimer > 0) enemy.vulnerableTimer = Math.max(0, enemy.vulnerableTimer - dt);
      if (enemy.stunTimer && enemy.stunTimer > 0) {
        enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      }
      if (enemy.isBounty && enemy.bountyTimer !== undefined) {
        enemy.bountyTimer -= dt;
        if (enemy.bountyTimer <= 0) {
          enemy.isBounty = false;
          this.addDamageNumber(enemy.x, enemy.y - 24, '懸賞目標脫逃', '#94a3b8');
        }
      }

      const isStunned = !enemy.isBoss && (enemy.stunTimer || 0) > 0;
      const speedFactor = isStunned ? 0 : enemy.slowTimer > 0 ? 0.5 : 1.0;
      const rhythmMultiplier = (isMovingPhase || enemy.isBoss) ? 1.0 : 0.0;
      const currentSpeed = enemy.speed * speedFactor * rhythmMultiplier;

      enemy.isCharging = isChargingPhase;
      enemy.chargeProgress = chargeProgress;

      // Open-World RPG Aggro & Leash AI: Patrol near home, aggro when player approaches, leash back if pulled too far!
      const distToSnake = Math.hypot(this.snakeX - enemy.x, this.snakeY - enemy.y);
      const distFromHome = enemy.homeX !== undefined && enemy.homeY !== undefined
        ? Math.hypot(enemy.x - enemy.homeX, enemy.y - enemy.homeY)
        : 0;
      const aggroRange = enemy.isBoss ? 1100 : enemy.isFieldBoss ? 860 : enemy.isElite ? 720 : 580;

      if (distToSnake <= aggroRange || enemy.hp < enemy.maxHp) {
        enemy.aggroed = true;
      }
      // RPG Leash: non-boss wild mobs disengage if pulled > 950px from their territory
      if (!enemy.isBoss && enemy.aggroed && distFromHome > 950 && distToSnake > 650) {
        enemy.aggroed = false;
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * 0.15);
      }

      let targetX = this.snakeX;
      let targetY = this.snakeY;
      if (!enemy.aggroed && enemy.homeX !== undefined && enemy.homeY !== undefined) {
        const patrolAngle = (enemy.moveTimer || 0) * 0.7;
        targetX = enemy.homeX + Math.cos(patrolAngle) * 70;
        targetY = enemy.homeY + Math.sin(patrolAngle) * 70;
      }

      const inwardAngle = Math.atan2(targetY - enemy.y, targetX - enemy.x);
      enemy.angle = inwardAngle;
      enemy.moveTimer = (enemy.moveTimer || 0) + dt;

      // Suicide Bomber Fuse & Detonation Logic (自爆兵靠近倒數 0.65 秒大爆炸!)
      if (enemy.isBomber && !enemy.isBoss && enemy.aggroed) {
        if (enemy.bomberFuse && enemy.bomberFuse > 0) {
          enemy.bomberFuse -= dt;
          if (enemy.bomberFuse <= 0) {
            const blastR = 165;
            this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: 0, radius: blastR, life: 0.38, maxLife: 0.38, color: '#ef4444', fullCircle: true });
            this.screenShake = Math.max(this.screenShake, 9);
            sound.playExplosion();
            if (Math.hypot(this.snakeX - enemy.x, this.snakeY - enemy.y) <= blastR + SNAKE_HEAD_RADIUS) {
              this.damageSnake(enemy.damage * 1.4, enemy.x, enemy.y);
            }
            for (const other of this.enemies) {
              if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= blastR) {
                this.applyDamageToEnemy(other, enemy.damage * 3.5, 'Bomber Chain Blast', false);
              }
            }
            this.enemies.splice(i, 1);
            continue;
          }
          continue;
        } else if (distToSnake <= 135) {
          enemy.bomberFuse = 0.65;
          this.addDamageNumber(enemy.x, enemy.y - enemy.radius - 10, '💣 即將自爆!', '#ef4444');
          continue;
        }
      }

      // Only fire salvo if aggroed and within combat range!
      // Unified Attack Target: ALL aggroed mobs aim cleanly at the Snake Head so trajectories are crisp & readable
      if (shouldFireSalvo && !isStunned && enemy.aggroed && distToSnake <= 920) {
        const aimToHead = Math.atan2(this.snakeY - enemy.y, this.snakeX - enemy.x);
        if (!playedSalvoSound && this.enemies.length > 0) {
          sound.playSynchronizedSalvo();
          playedSalvoSound = true;
        }

        // Elite Synchronized Focused 3-Shot Spear Burst (tight, unified toward snake head)
        if (enemy.isElite && !enemy.isBoss && !enemy.spikyBody && !enemy.isBomber) {
          for (let s = -1; s <= 1; s++) {
            const pa = aimToHead + s * 0.11;
            this.projectiles.push({
              id: Math.random().toString(),
              x: enemy.x,
              y: enemy.y,
              vx: Math.cos(pa) * 245,
              vy: Math.sin(pa) * 245,
              radius: 11,
              damage: enemy.damage * 0.95,
              color: s === 0 ? '#ef4444' : '#dc2626',
              source: 'enemy',
              duration: 2.7,
              shape: 'shard',
              bulletPattern: 'linear',
            });
          }
          if (this.slashArcs.length < 18) {
            this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: aimToHead, radius: enemy.radius * 1.9, life: 0.22, maxLife: 0.22, color: '#ef4444' });
          }
        }

        // 1. Pentagon: Tight focused twin-or-triple spear volley aimed at snake head
        if (enemy.type === 'geo_pentagon') {
          for (let s = -1; s <= 1; s++) {
            const shotA = aimToHead + s * 0.13;
            this.projectiles.push({
              id: Math.random().toString(),
              x: enemy.x,
              y: enemy.y,
              vx: Math.cos(shotA) * 225,
              vy: Math.sin(shotA) * 225,
              radius: 10,
              damage: enemy.damage,
              color: '#f43f5e',
              source: 'enemy',
              duration: 2.8,
              shape: 'shard',
              bulletPattern: 'linear',
            });
          }
        }
        // 2. Vortex Triangle: Single large crisp crescent blade aimed straight at snake head (no chaotic spiral spam)
        else if (enemy.type === 'geo_vortex_triangle') {
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 235,
            vy: Math.sin(aimToHead) * 235,
            radius: 12.5,
            damage: enemy.damage * 1.0,
            color: '#ef4444',
            source: 'enemy',
            duration: 3.0,
            shape: 'crescent',
            bulletPattern: 'linear',
          });
        }
        // 3. Pulsar Ring: Large high-visibility crimson shockwave ring aimed at snake head
        else if (enemy.type === 'geo_pulsar_ring') {
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 140,
            vy: Math.sin(aimToHead) * 140,
            radius: 18,
            damage: enemy.damage * 1.3,
            color: '#e11d48',
            source: 'enemy',
            duration: 3.2,
            shape: 'ring',
            bulletPattern: 'ring',
          });
        }
        // 4. Prism Dart: Parallel twin crimson lances aimed straight at snake head
        else if (enemy.type === 'geo_prism_dart') {
          for (const off of [-10, 10]) {
            const perpA = aimToHead + Math.PI / 2;
            const sx = enemy.x + Math.cos(perpA) * off;
            const sy = enemy.y + Math.sin(perpA) * off;
            this.projectiles.push({
              id: Math.random().toString(),
              x: sx,
              y: sy,
              vx: Math.cos(aimToHead) * 230,
              vy: Math.sin(aimToHead) * 230,
              radius: 10,
              damage: enemy.damage * 1.1,
              color: '#dc2626',
              source: 'enemy',
              duration: 2.5,
              shape: 'shard',
              bulletPattern: 'linear',
            });
          }
        }
        // 5. Helix Spiral: Single large bright twin-core orb aimed cleanly at snake head (no zigzag clutter)
        else if (enemy.type === 'geo_helix_spiral') {
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 215,
            vy: Math.sin(aimToHead) * 215,
            radius: 12,
            damage: enemy.damage * 1.1,
            color: '#f43f5e',
            source: 'enemy',
            duration: 3.0,
            shape: 'helix_orb',
            bulletPattern: 'linear',
          });
        }
        // 6. Monolith Sentinel Cube: Spiky melee guard — focused forward shock-lunge toward snake head
        else if (enemy.type === 'geo_cube_sentinel') {
          enemy.kbVx = Math.cos(aimToHead) * 340;
          enemy.kbVy = Math.sin(aimToHead) * 340;
          this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: aimToHead, radius: enemy.radius * 1.8, life: 0.22, maxLife: 0.22, color: '#ef4444' });
        }
        // 7b. Distinct Mob Attack Styles (NO radial all-around bullet spam!)
        else if (enemy.type === 'geo_sawblade' || enemy.type === 'geo_crystal_beetle') {
          // Spiky Melee Rush: lunges aggressively toward the snake head with spinning spikes!
          const rushSpd = enemy.type === 'geo_sawblade' ? 460 : 380;
          enemy.kbVx = Math.cos(aimToHead) * rushSpd;
          enemy.kbVy = Math.sin(aimToHead) * rushSpd;
          this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: aimToHead, radius: enemy.radius * 1.7, life: 0.24, maxLife: 0.24, color: enemy.color });
        } else if (enemy.type === 'geo_crescent_wraith') {
          // Large focused crimson crescent blade aimed straight at snake head!
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 265,
            vy: Math.sin(aimToHead) * 265,
            radius: 13.5,
            damage: enemy.damage * 1.1,
            color: '#e11d48',
            source: 'enemy',
            duration: 2.6,
            shape: 'crescent',
            bulletPattern: 'linear',
          });
        } else if (enemy.type === 'geo_obelisk_turret') {
          // Focused high-speed sniper rail-lance (single large piercing crimson spear toward snake head!)
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 390,
            vy: Math.sin(aimToHead) * 390,
            radius: 11.5,
            damage: enemy.damage * 1.25,
            color: '#dc2626',
            source: 'enemy',
            duration: 2.3,
            shape: 'shard',
            bulletPattern: 'linear',
          });
        } else if (enemy.isBomber) {
          // Suicide bombers sprint forward faster toward snake head on the beat!
          enemy.kbVx = Math.cos(aimToHead) * 260;
          enemy.kbVy = Math.sin(aimToHead) * 260;
        }
        // 7. Octagon Juggernaut: Fires large heavy mortar shell directly at snake head
        else if (enemy.type === 'geo_octagon') {
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 185,
            vy: Math.sin(aimToHead) * 185,
            radius: 14.5,
            damage: enemy.damage * 1.5,
            color: '#b91c1c',
            source: 'enemy',
            duration: 2.9,
            shape: 'diamond',
            bulletPattern: 'cluster_split',
            splitTimer: 0.9,
          });
        }
        // 8. Triangle: Large clear crimson razor needle aimed at snake head
        else if (enemy.type === 'geo_triangle') {
          this.projectiles.push({
            id: Math.random().toString(),
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(aimToHead) * 235,
            vy: Math.sin(aimToHead) * 235,
            radius: 10,
            damage: enemy.damage * 0.85,
            color: '#ef4444',
            source: 'enemy',
            duration: 2.4,
            shape: 'shard',
            bulletPattern: 'linear',
          });
        }
        // 9. Boss Synchronized Super-Attacks (Large, high-visibility readable crimson formations)
        else if (enemy.isBoss) {
          if (enemy.type === 'boss_tesseract' || enemy.type === 'boss_icosahedron' || enemy.type === 'boss_hyper_ring' || enemy.type === 'boss_prism_monolith') {
            for (let b = 0; b < 12; b++) {
              const bAngle = aimToHead + (b / 12) * Math.PI * 2;
              this.projectiles.push({
                id: Math.random().toString(),
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(bAngle) * 215,
                vy: Math.sin(bAngle) * 215,
                radius: 11.5,
                damage: enemy.damage * 0.85,
                color: '#f43f5e',
                source: 'enemy',
                duration: 3.5,
                shape: 'diamond',
                bulletPattern: 'linear',
              });
            }
          } else if (enemy.type === 'boss_void_star') {
            for (let s = 0; s < 14; s++) {
              const bAngle = aimToHead + (s / 14) * Math.PI * 2;
              this.projectiles.push({
                id: Math.random().toString(),
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(bAngle) * 225,
                vy: Math.sin(bAngle) * 225,
                radius: 12,
                damage: enemy.damage,
                color: '#e11d48',
                source: 'enemy',
                duration: 3.6,
                shape: 'helix_orb',
                bulletPattern: 'linear',
              });
            }
          } else if (enemy.type === 'boss_world_eater') {
            for (let s = 0; s < 16; s++) {
              const bAngle = aimToHead + (s / 16) * Math.PI * 2;
              this.projectiles.push({
                id: Math.random().toString(),
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(bAngle) * 225,
                vy: Math.sin(bAngle) * 225,
                radius: 13,
                damage: enemy.damage,
                color: '#dc2626',
                source: 'enemy',
                duration: 3.8,
                shape: 'shard',
                bulletPattern: 'linear',
              });
            }
          }
        }
      }

      // --- DISTINCT MOVEMENT PATH TRAJECTORIES ---
      const pattern = enemy.movePattern || 'direct';

      if (pattern === 'vortex') {
        // Corkscrew inward vortex: revolves around target while contracting radius
        if (currentSpeed > 0) {
          const curDist = Math.hypot(enemy.x - targetX, enemy.y - targetY);
          let curAngle = Math.atan2(enemy.y - targetY, enemy.x - targetX);
          curAngle += (1.6 * dt) * (enemy.orbitDirection || 1);
          const newDist = Math.max(80, curDist - currentSpeed * 0.7 * dt);
          enemy.x = targetX + Math.cos(curAngle) * newDist;
          enemy.y = targetY + Math.sin(curAngle) * newDist;
        }
      } else if (pattern === 'orbit') {
        // Orbital trajectory: circles at orbitDistance
        if (currentSpeed > 0) {
          const desiredDist = enemy.orbitDistance || 340;
          const curDist = Math.hypot(enemy.x - targetX, enemy.y - targetY);
          let curAngle = Math.atan2(enemy.y - targetY, enemy.x - targetX);
          const angSpeed = (currentSpeed / desiredDist) * (enemy.orbitDirection || 1);
          curAngle += angSpeed * dt;
          const radialShift = (desiredDist - curDist) * 1.5 * dt;
          const newDist = curDist + radialShift;
          enemy.x = targetX + Math.cos(curAngle) * newDist;
          enemy.y = targetY + Math.sin(curAngle) * newDist;
        }
      } else if (pattern === 'sine') {
        // Sine wave harmonic undulation
        if (currentSpeed > 0) {
          const perpA = inwardAngle + Math.PI / 2;
          const sineWave = Math.sin(enemy.moveTimer * 5.2) * 130;
          enemy.x += (Math.cos(inwardAngle) * currentSpeed + Math.cos(perpA) * sineWave) * dt;
          enemy.y += (Math.sin(inwardAngle) * currentSpeed + Math.sin(perpA) * sineWave) * dt;
        }
      } else if (pattern === 'dive_dash') {
        // Dive-Dash: aim phase then supersonic dash burst
        if (currentSpeed > 0) {
          enemy.dashCooldown = (enemy.dashCooldown || 1.4) - dt;
          if (enemy.dashPhase === 'aim') {
            // Slow hovering while aiming
            enemy.x += Math.cos(inwardAngle) * currentSpeed * 0.4 * dt;
            enemy.y += Math.sin(inwardAngle) * currentSpeed * 0.4 * dt;
            if (enemy.dashCooldown <= 0) {
              enemy.dashPhase = 'charge';
              enemy.dashCooldown = 0.65;
              enemy.dashTargetX = Math.cos(inwardAngle) * 380;
              enemy.dashTargetY = Math.sin(inwardAngle) * 380;
            }
          } else {
            // Supersonic kinetic dash
            enemy.x += (enemy.dashTargetX || 0) * dt;
            enemy.y += (enemy.dashTargetY || 0) * dt;
            if (Math.random() < 0.6) {
              this.addParticle(enemy.x, enemy.y, -(enemy.dashTargetX || 0) * 0.1, -(enemy.dashTargetY || 0) * 0.1, '#38bdf8', 0.2, 4, 'triangle');
            }
            if (enemy.dashCooldown <= 0) {
              enemy.dashPhase = 'aim';
              enemy.dashCooldown = 1.3 + Math.random() * 0.6;
            }
          }
        }
      } else if (pattern === 'flank') {
        // Flanking pincer trajectory: arcs around lateral sides
        if (currentSpeed > 0) {
          const flankOffset = Math.sin(enemy.moveTimer * 2.2) * 0.6;
          const flankA = inwardAngle + flankOffset;
          enemy.x += Math.cos(flankA) * currentSpeed * dt;
          enemy.y += Math.sin(flankA) * currentSpeed * dt;
        }
      } else {
        // Direct / Phalanx advance
        enemy.x += Math.cos(inwardAngle) * currentSpeed * dt;
        enemy.y += Math.sin(inwardAngle) * currentSpeed * dt;
      }

      // Ramming & Devouring check with Snake Head (衝刺張嘴秒殺吞噬)
      const headDist = Math.hypot(this.snakeX - enemy.x, this.snakeY - enemy.y);
      const eatRange = SNAKE_HEAD_RADIUS + enemy.radius + (this.isDashing ? 22 : 0);

      if (headDist < eatRange) {
        // 當衝刺時，蛇可以張開嘴吃下非 boss 的敵人 (秒殺)
        if (this.isDashing && !enemy.isBoss) {
          sound.playExplosion();
          this.addDamageNumber(enemy.x, enemy.y - 12, '吞噬秒殺 DEVOUR!', '#f43f5e');

          // 吞噬粒子
          for (let p = 0; p < 18; p++) {
            const pa = Math.random() * Math.PI * 2;
            const ps = 80 + Math.random() * 200;
            this.addParticle(
              enemy.x,
              enemy.y,
              Math.cos(pa) * ps,
              Math.sin(pa) * ps,
              '#f43f5e',
              0.35,
              5,
              'triangle'
            );
          }

          this.killEnemy(enemy, i);
          continue;
        }

        const ramDmg =
          (this.ramDamage + this.level * 36) *
          (this.isDashing ? 3.6 : 1.85) *
          this.globalDamageMult *
          this.getTempBuffDmgMult();
        this.applyDamageToEnemy(enemy, ramDmg, 'Head Kinetic Ram');
        sound.playHitSound();

        // Melee Head-Ram Cleave Shockwave + Lifesteal!
        const cleaveR = this.isDashing ? 165 : 115;
        this.slashArcs.push({
          x: enemy.x,
          y: enemy.y,
          angle: this.snakeAngle,
          radius: cleaveR,
          life: 0.2,
          maxLife: 0.2,
          color: this.isDashing ? '#facc15' : '#38bdf8',
          fullCircle: this.isDashing,
        });
        for (const other of this.enemies) {
          if (other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= cleaveR + other.radius) {
            this.applyDamageToEnemy(other, ramDmg * 0.65, 'Melee Cleave Shockwave');
          }
        }
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + (this.isDashing ? 24 : 10));
        if (this.isDashing) {
          this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + 18);
        }

        this.applyKnockback(enemy, -Math.cos(inwardAngle), -Math.sin(inwardAngle), this.isDashing ? 680 : 480);

        if (!this.isDashing) {
          this.damageSnake(enemy.damage * 0.22, enemy.x, enemy.y);
        }

        if (enemy.type === 'geo_star') {
          this.detonateExplosion(enemy.x, enemy.y, 90, enemy.damage * 1.6, 'Star Supernova', false);
          this.killEnemy(enemy, i);
          continue;
        }
      }

      // Check collision with Snake Body Segments (Solid Wall vs Enemies — enemies NEVER clip through snake body!)
      for (const seg of this.segments) {
        const dx = enemy.x - seg.x;
        const dy = enemy.y - seg.y;
        const segDist = Math.hypot(dx, dy);
        const minWallDist = SNAKE_BODY_RADIUS + enemy.radius + 4;
        if (segDist < minWallDist && segDist > 0.01) {
          // Hard position resolve so enemies physically cannot pass through the snake's coil!
          const overlap = minWallDist - segDist;
          enemy.x += (dx / segDist) * overlap;
          enemy.y += (dy / segDist) * overlap;
          this.applyKnockback(enemy, dx, dy, 320);

          const bodyDmg =
            (this.ramDamage * 1.35 + this.level * 24) *
            this.globalDamageMult *
            this.getTempBuffDmgMult();
          this.applyDamageToEnemy(enemy, bodyDmg, 'Neon Serpent Hull');

          if (now - enemy.lastAttackTime > enemy.attackInterval) {
            enemy.lastAttackTime = now;
            this.damageSnake(enemy.damage * 0.25, enemy.x, enemy.y);
            sound.playHitSound();
            this.addDamageNumber(enemy.x, enemy.y - 10, '⚡ BODY BLOCK', '#00f0ff');
          }
          break;
        }
      }
    }
  }

  private updateItems(dt: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      const dist = Math.hypot(this.snakeX - item.x, this.snakeY - item.y);

      // Automatically suck all items (especially EXP) within screen bounds or magnet radius!
      const onScreen = this.isItemOnScreen(item);
      if (onScreen || dist < this.magnetRadius) {
        const angle = Math.atan2(this.snakeY - item.y, this.snakeX - item.x);
        // Faster magnetic pull for distant on-screen items
        const magnetSpeed = Math.max(560, dist * 2.4);
        item.x += Math.cos(angle) * magnetSpeed * dt;
        item.y += Math.sin(angle) * magnetSpeed * dt;
      }

      // Collect when reaching snake head or any body segment!
      let collected = false;
      if (dist < SNAKE_HEAD_RADIUS + item.radius + 4) {
        collected = true;
      } else {
        for (const seg of this.segments) {
          if (Math.hypot(seg.x - item.x, seg.y - item.y) < SNAKE_BODY_RADIUS + item.radius + 6) {
            collected = true;
            break;
          }
        }
      }

      if (collected) {
        this.collectItem(item);
        this.items.splice(i, 1);
      }
    }
  }

  private collectItem(item: EnergyCoreItem) {
    sound.playPickup();
    this.stats.coresCollected += 1;

    switch (item.type) {
      case 'exp':
        this.addExp(item.value);
        break;
      case 'scrap':
        this.scrap += item.value;
        this.stats.scrapsGained += item.value;
        this.addDamageNumber(item.x, item.y, `+${item.value} 零件`, '#eab308');
        break;
      case 'repair':
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + item.value);
        this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + Math.round(item.value * 0.6));
        this.addDamageNumber(item.x, item.y, `+${item.value} 修復`, '#22c55e');
        break;
      case 'nuke':
        sound.playExplosion();
        this.screenShake = 14;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
          const e = this.enemies[i];
          if (!e.isBoss) {
            this.killEnemy(e, i);
          } else {
            this.applyDamageToEnemy(e, 500, 'EMP Shockwave');
          }
        }
        this.addDamageNumber(this.snakeX, this.snakeY, 'EMP 幾何超載清除！', '#38bdf8');
        break;
    }
  }

  private checkLevelProgression() {
    // Open-World Unlimited EXP Leveling (Lv.1 -> Lv.99+)
    this.maxExp = Math.round(BASE_EXP_REQUIREMENT * Math.pow(1.24, Math.max(0, this.level - 1)));
    while (this.exp >= this.maxExp) {
      this.exp -= this.maxExp;
      this.level += 1;
      this.maxExp = Math.round(BASE_EXP_REQUIREMENT * Math.pow(1.24, Math.max(0, this.level - 1)));
      sound.playLevelUp();
      this.growSnakeOnLevelUp();
      if (this.onLevelUp) {
        this.isPaused = true;
        this.onLevelUp();
        break;
      }
    }
  }

  private addExp(amount: number) {
    this.exp += Math.round(amount);
    this.score += Math.round(amount * 8);
    this.checkLevelProgression();
  }

  public growSnakeOnLevelUp() {
    // Heal 35% Max HP + restore 50% Shield on level up!
    const healHp = Math.round(this.snakeMaxHp * 0.35);
    this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + healHp);
    this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + Math.round(this.snakeMaxShield * 0.5));
    this.addDamageNumber(this.snakeX, this.snakeY - 36, `Lv.${this.level} 升級回血 +${healHp} HP`, '#10b981');

    const candidateTypes: TurretType[] = [
      'TESLA', 'CRYO', 'FLAME', 'MINE_LAYER', 'DRONE', 'SHIELD_GEN', 'VENOM_TRAIL', 'GATLING', 'PLASMA'
    ];
    const chosenType = candidateTypes[this.segments.length % candidateTypes.length];

    const last = this.segments[this.segments.length - 1];
    const prevX = last ? last.x : this.snakeX;
    const prevY = last ? last.y : this.snakeY;
    const prevAngle = last ? last.angle : this.snakeAngle;

    this.segments.push({
      x: prevX - Math.cos(prevAngle) * SEGMENT_DISTANCE,
      y: prevY - Math.sin(prevAngle) * SEGMENT_DISTANCE,
      angle: prevAngle,
      turretType: chosenType,
      turretLevel: 1,
      lastFireTime: 0,
      targetAngle: prevAngle,
    });

    if (chosenType === 'DRONE') {
      this.drones.push({
        id: Math.random().toString(),
        angle: Math.random() * Math.PI * 2,
        distance: 100 + Math.random() * 50,
        damage: 28 * this.globalDamageMult,
        lastShot: 0,
      });
    }

    this.addDamageNumber(
      this.snakeX,
      this.snakeY - 56,
      `🛡️ 蛇身重裝延長！總長: ${this.segments.length + 1}節`,
      '#00f0ff'
    );
  }

  public applyDamageToEnemy(enemy: Enemy, amount: number, weaponName: string = 'Unknown', showNumber: boolean = true) {
    if (enemy.hp <= 0) return;
    enemy.aggroed = true;

    const lvlGap = (enemy.enemyLevel || 1) - this.level;
    const isHardLevelSuppressed = lvlGap >= 15;

    // Rainbow Godmode: One-Shot Instant Kill on non-Boss (unless hard level-suppressed!), 5x damage on Boss!
    if (this.rainbowGodTimer > 0 && !isHardLevelSuppressed) {
      if (!enemy.isBoss) {
        const idx = this.enemies.indexOf(enemy);
        if (idx !== -1) {
          this.addDamageNumber(enemy.x, enemy.y - 20, '🌈 秒殺!', '#f472b6');
          this.killEnemy(enemy, idx);
        }
        return;
      } else {
        amount *= 5.0;
      }
    }

    if (enemy.isBoss && this.bossLockedIds.has(enemy.id)) {
      if (this.bossLockMsgCooldown <= 0) {
        this.bossLockMsgCooldown = 0.55;
        this.addDamageNumber(enemy.x, enemy.y - enemy.radius - 16, '🔒 鎖血護盾！包圍紅柱破防', '#f43f5e');
      }
      return;
    }

    const isBossBreakCrit = enemy.isBoss && (this.bossBreakCritTimer[enemy.id] || 0) > 0;
    const isCrit = isBossBreakCrit || Math.random() < (this.critChance + this.getTempBuffCritAdd());
    // Global Player Attack Rebalance (0.55x) so fights are genuinely challenging & tactical!
    let finalDamage = Math.round(
      amount * 0.55 * (1 + this.abyssDamageBonus) * this.getTempBuffDmgMult() * (isBossBreakCrit ? 2.3 : isCrit ? 1.75 : 1.0)
    );

    // Elemental Armor-Break & Corrosion vulnerability multipliers
    if (enemy.corrodeTimer && enemy.corrodeTimer > 0) {
      finalDamage = Math.round(finalDamage * 1.2);
    }
    if (enemy.vulnerableTimer && enemy.vulnerableTimer > 0) {
      finalDamage = Math.round(finalDamage * 1.35);
    }

    // Tougher Boss Heavy Armor & Per-Hit Cap + Tougher Mob Per-Hit Cap!
    if (enemy.isBoss) {
      if (!isBossBreakCrit) {
        finalDamage = Math.round(finalDamage * 0.45);
      }
      const maxHitCap = Math.max(100, Math.round(enemy.maxHp * (isBossBreakCrit ? 0.06 : 0.026)));
      finalDamage = Math.min(finalDamage, maxHitCap);
    } else if (lvlGap >= -5 && this.rainbowGodTimer <= 0) {
      // Mobs take at least ~3 solid hits even when player is heavily geared!
      const mobHitCap = Math.max(30, Math.round(enemy.maxHp * 0.42));
      finalDamage = Math.min(finalDamage, mobHitCap);
    }
    // Infinite Continuous Elemental Stack Amplification (+4% damage per stack, uncapped!)
    if (enemy.elementalStacks) {
      let totalStacks = 0;
      for (const cnt of Object.values(enemy.elementalStacks)) {
        if (cnt && cnt > 0) totalStacks += cnt;
      }
      if (totalStacks > 0) {
        finalDamage = Math.round(finalDamage * (1 + totalStacks * 0.04));
      }
    }

    // 回合遞增減傷系統 (Wave-based Damage Reduction: 1=+0%, 2=5%, 3=10%, 4=15%, 5=20%)
    const waveDamageReduction = Math.min(0.20, Math.max(0, (this.wave - 1) * 0.05));
    if (waveDamageReduction > 0) {
      finalDamage = Math.max(1, Math.round(finalDamage * (1 - waveDamageReduction)));
    }

    // Boss damage reduction & heavy armor protection
    if (enemy.isBoss) {
      // During break-crit vulnerability, boss armor is shattered (no 55% DR + 2x single-hit cap!)
      if (!isBossBreakCrit) {
        finalDamage = Math.max(1, Math.round(finalDamage * 0.45));
      }
      if (this.gachaStats?.bossDamageBonus) {
        finalDamage = Math.round(finalDamage * (1 + this.gachaStats.bossDamageBonus));
      }
      const capPct = isBossBreakCrit ? 0.16 : 0.08;
      finalDamage = Math.min(finalDamage, Math.round(enemy.maxHp * capPct));
    }

    // RPG Level-Gap Suppression (等級差太大應該打不動!)
    if (isHardLevelSuppressed) {
      // 15+ levels higher: virtually impenetrable armor (only 1 scratch damage!)
      finalDamage = 1;
    } else if (lvlGap >= 8) {
      // 8~14 levels higher: heavy level suppression (45% down to 6% damage)
      const suppressMult = Math.max(0.06, 0.45 - (lvlGap - 7) * 0.055);
      finalDamage = Math.max(1, Math.round(finalDamage * suppressMult));
    } else if (lvlGap >= 4) {
      // 4~7 levels higher: noticeable level resistance (90% down to 60%)
      const resistMult = Math.max(0.55, 1 - (lvlGap - 3) * 0.10);
      finalDamage = Math.max(1, Math.round(finalDamage * resistMult));
    }

    enemy.hp -= finalDamage;
    this.stats.damageDealt += finalDamage;
    this.stats.weaponDamage[weaponName] = (this.stats.weaponDamage[weaponName] || 0) + finalDamage;

    // Mechanic Boss HP-Lock Thresholds (at 65% HP and 30% HP -> spawn encircleable Resonance Pillars!)
    if (enemy.isBoss && enemy.hp > 0) {
      const phase = this.bossLockPhaseTriggered[enemy.id] || 0;
      if (phase === 0 && enemy.hp <= enemy.maxHp * 0.50) {
        enemy.hp = Math.ceil(enemy.maxHp * 0.50);
        this.bossLockPhaseTriggered[enemy.id] = 1;
        this.triggerBossHpLock(enemy, 3);
      }
    }

    if (showNumber) {
      this.addDamageNumber(
        enemy.x + (Math.random() - 0.5) * 16,
        enemy.y - 12 + (Math.random() - 0.5) * 10,
        isHardLevelSuppressed
          ? `🛡️ 等級壓制 -1`
          : lvlGap >= 8
          ? `🛡️ 壓制 ${finalDamage}`
          : isBossBreakCrit
          ? `💥必爆 ${finalDamage}!`
          : enemy.isBoss
          ? `🛡️${finalDamage}`
          : `${finalDamage}`,
        isHardLevelSuppressed
          ? '#94a3b8'
          : lvlGap >= 8
          ? '#fb923c'
          : isBossBreakCrit
          ? '#facc15'
          : isCrit
          ? '#f59e0b'
          : enemy.isBoss
          ? '#fca5a5'
          : '#ffffff'
      );
    }

    // Infinite Continuous Stackable Elemental Affixes + Escalating Explosions every 5 stacks (blocked when hard level-suppressed!)
    if (
      enemy.hp > 0 &&
      showNumber &&
      !isHardLevelSuppressed &&
      !weaponName.startsWith('屬性疊層引爆') &&
      this.gachaStats?.elementalInflictRates
    ) {
      const rates = this.gachaStats.elementalInflictRates;
      const elList: Array<'BURN' | 'FROST' | 'SHOCK' | 'CORRODE' | 'VOID'> = ['BURN', 'FROST', 'SHOCK', 'CORRODE', 'VOID'];
      for (const el of elList) {
        const rate = rates[el] || 0;
        if (rate <= 0) continue;
        const addStacks = Math.floor(rate) + (Math.random() < (rate % 1) ? 1 : 0);
        if (addStacks <= 0) continue;
        if (!enemy.elementalStacks) enemy.elementalStacks = {};
        const prevStacks = enemy.elementalStacks[el] || 0;
        const newStacks = prevStacks + addStacks;
        enemy.elementalStacks[el] = newStacks;
        if (el !== 'VOID') {
          this.applyElementalStatus(enemy, el);
        }

        // Trigger Escalating Explosion every 5 stacks (5, 10, 15, 20...) WITHOUT resetting stacks!
        if (Math.floor(newStacks / 5) > Math.floor(prevStacks / 5)) {
          const elCfg: Record<
            'BURN' | 'FROST' | 'SHOCK' | 'CORRODE' | 'VOID',
            { label: string; color: string; mult: number; radius: number }
          > = {
            BURN: { label: '🔥 烈焰爆破!', color: '#f97316', mult: 1.15, radius: 215 },
            FROST: { label: '❄️ 絕對碎冰!', color: '#38bdf8', mult: 1.1, radius: 200 },
            SHOCK: { label: '⚡ 天雷爆破!', color: '#facc15', mult: 1.15, radius: 235 },
            CORRODE: { label: '☣️ 酸蝕爆破!', color: '#84cc16', mult: 1.1, radius: 205 },
            VOID: { label: '🌌 奇點爆破!', color: '#e879f9', mult: 1.45, radius: 255 },
          };
          const cfg = elCfg[el];
          const stackScale = 1 + newStacks * 0.12;
          const burstDmg =
            (1500 + this.level * 170) *
            cfg.mult *
            stackScale *
            (1 + Math.min(2.0, rate * 0.35)) *
            this.globalDamageMult *
            this.getTempBuffDmgMult();

          if (this.slashArcs.length < 18) {
            this.slashArcs.push({
              x: enemy.x,
              y: enemy.y,
              angle: 0,
              radius: cfg.radius,
              life: 0.34,
              maxLife: 0.34,
              color: cfg.color,
              fullCircle: true,
            });
          }
          this.addDamageNumber(enemy.x, enemy.y - enemy.radius - 26, `${cfg.label} [${newStacks}層] ${Math.round(burstDmg)}`, cfg.color);
          this.screenShake = Math.max(this.screenShake, 7);

          this.applyDamageToEnemy(enemy, burstDmg, `屬性疊層引爆-${el}`, false);
          let splashed = 0;
          for (const other of this.enemies) {
            if (other !== enemy && other.hp > 0 && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= cfg.radius + other.radius) {
              this.applyDamageToEnemy(other, burstDmg * 0.65, `屬性疊層引爆-${el}`, false);
              if (el === 'SHOCK' && splashed < 4) {
                this.addLightningEffect(enemy.x, enemy.y, other.x, other.y, cfg.color);
              } else if (el === 'FROST' && !other.isBoss) {
                other.stunTimer = Math.max(other.stunTimer || 0, 1.2);
              }
              splashed++;
              if (splashed >= 10) break;
            }
          }
        }
      }
    }

    this.addParticle(
      enemy.x,
      enemy.y,
      (Math.random() - 0.5) * 90,
      (Math.random() - 0.5) * 90,
      enemy.color,
      0.2,
      4,
      'triangle'
    );

    if (enemy.hp <= 0) {
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) {
        this.killEnemy(enemy, idx);
      }
    }
  }

  private killEnemy(enemy: Enemy, index: number) {
    this.stats.kills += 1;
    this.waveKills += 1;
    this.score += enemy.scoreValue;
    this.enemies.splice(index, 1);
    sound.playExplosion();

    // 依擊殺數 / 預期整場敵人總數比例進行升級判定
    this.checkLevelProgression();

    // Geometric burst particles
    const pCount = enemy.isBoss ? 60 : 16;
    for (let i = 0; i < pCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 200;
      this.addParticle(
        enemy.x,
        enemy.y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        enemy.color,
        0.4 + Math.random() * 0.3,
        4 + Math.random() * 4,
        'square'
      );
    }

    // Underdog Level-Gap Bonus! Killing higher-level Abyss enemies grants huge EXP & Scrap!
    const levelDiff = (enemy.enemyLevel || 1) - this.level;
    const rewardMult = levelDiff >= 7 ? 2.2 : levelDiff >= 3 ? 1.4 : 1.0;
    const expGained = Math.round((enemy.expValue || 30) * rewardMult);
    this.addExp(expGained);
    if (levelDiff >= 7) {
      this.addDamageNumber(enemy.x, enemy.y - 24, `💀 越級擊殺 2.2X EXP!`, '#facc15');
    }

    if (enemy.scrapValue > 0) {
      this.items.push({
        id: Math.random().toString(),
        x: enemy.x + (Math.random() - 0.5) * 20,
        y: enemy.y + (Math.random() - 0.5) * 20,
        type: 'scrap',
        value: Math.round(enemy.scrapValue * rewardMult),
        radius: 8,
      });
    }

    // Kill-to-Draw Accelerator: every kill speeds up next card draw; elites/bosses grant instant card!
    if (this.hand.length < this.maxHandSize) {
      if (enemy.isElite || enemy.isBoss) {
        this.drawRandomCard();
      } else {
        this.cardDrawTimer = Math.max(0.05, this.cardDrawTimer - 0.3);
      }
    }

    // Shrine Lifesteal on Kill
    if (this.lifestealBonus > 0 && this.snakeHp < this.snakeMaxHp) {
      this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + this.lifestealBonus);
    }

    // Wild Monster Chunk Cleared Tracking (Cleared areas stay cleared & grant a bonus!)
    if (enemy.packId) {
      const stillAlive = this.enemies.some((e) => e.packId === enemy.packId);
      if (!stillAlive) {
        const ch = this.chunks.get(enemy.packId);
        if (ch && !this.clearedChunkKeys.has(ch.key)) {
          this.clearedChunkKeys.add(ch.key);
          ch.wildSpawned = true;
          ch.wildRespawnTimer = 0;
          const clearScrap = 20 + ch.baseLevel * 3;
          const clearExp = 45 + ch.baseLevel * 8;
          this.scrap += clearScrap;
          this.stats.scrapsGained += clearScrap;
          this.addExp(clearExp);
          sound.playPickup();
          this.actionBanner = {
            text: `✅ 區域肅清完成！此區不再刷怪 · +${clearScrap} 零件 · +${clearExp} EXP`,
            color: '#34d399',
            timer: 1.9,
            maxTimer: 1.9,
          };
        }
      }
    }

    // Check if this enemy belonged to a Procedural Structure (Dungeon / Boss Citadel)
    if (enemy.campId) {
      const stillAlive = this.enemies.some((e) => e.campId === enemy.campId);
      if (!stillAlive) {
        for (const ch of this.chunks.values()) {
          if (ch.structure && ch.structure.id === enemy.campId && !ch.structure.cleared) {
            const st = ch.structure;
            st.cleared = true;
            this.structuresClearedCount += 1;
            this.stats.campsCleared = (this.stats.campsCleared || 0) + 1;
            const dmgBoost = st.type === 'BOSS_CITADEL' ? 0.12 : 0.06;
            this.abyssDamageBonus += dmgBoost;
            this.overdriveGauge = Math.min(100, this.overdriveGauge + 30);
            const rewardScrap = (st.type === 'BOSS_CITADEL' ? 90 : 36) + st.level * 4;
            this.items.push({ id: Math.random().toString(), x: st.x, y: st.y, type: 'scrap', value: rewardScrap, radius: 13 });
            this.items.push({ id: Math.random().toString(), x: st.x + 18, y: st.y, type: 'repair', value: 120, radius: 12 });
            sound.playLevelUp();
            this.actionBanner = {
              text: `🏆 ${st.name} 攻略成功！+${rewardScrap} 零件 · 全傷 +${Math.round(dmgBoost * 100)}%`,
              color: '#facc15',
              timer: 2.4,
              maxTimer: 2.4,
            };
            break;
          }
        }
      }
    }

    if (Math.random() < 0.05) {
      this.items.push({
        id: Math.random().toString(),
        x: enemy.x,
        y: enemy.y,
        type: 'repair',
        value: 50,
        radius: 10,
      });
    }

    if (enemy.isBounty) {
      this.doubleOverdriveTimer = 5.0;
      this.overdriveGauge = Math.min(100, this.overdriveGauge + 25);
      this.items.push({
        id: Math.random().toString(),
        x: enemy.x,
        y: enemy.y,
        type: 'scrap',
        value: 45,
        radius: 12,
      });
      this.items.push({
        id: Math.random().toString(),
        x: enemy.x + 16,
        y: enemy.y - 10,
        type: 'repair',
        value: 80,
        radius: 11,
      });
      this.actionBanner = { text: '💎 懸賞擊破！雙倍過載充能 5 秒！', color: '#facc15', timer: 1.8, maxTimer: 1.8 };
      this.addDamageNumber(enemy.x, enemy.y - 36, '💎 BOUNTY +45 零件', '#facc15');
    }

    if (enemy.isBoss) {
      this.screenShake = 22;
      this.bossesDefeatedCount += 1;
      this.stats.wavesCleared += 1;
      this.addDamageNumber(enemy.x, enemy.y - 45, `⚡ 生態域首領討伐成功！(${enemy.displayName || 'Boss'})`, '#22c55e');
    }
  }

  private detonateExplosion(x: number, y: number, radius: number, damage: number, weaponName: string, soundEffect: boolean = true) {
    if (soundEffect) sound.playExplosion();
    this.screenShake = 7;
    this.environment.impartImpulse(x, y, radius * 2.2, 75);

    for (const enemy of this.enemies) {
      const dist = Math.hypot(enemy.x - x, enemy.y - y);
      if (dist < radius + enemy.radius) {
        const falloff = 1 - (dist / (radius + enemy.radius)) * 0.3;
        this.applyDamageToEnemy(enemy, damage * falloff, weaponName);
      }
    }

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.addParticle(
        x,
        y,
        Math.cos(a) * (radius * 2.0),
        Math.sin(a) * (radius * 2.0),
        '#f59e0b',
        0.35,
        5,
        'triangle'
      );
    }
  }

  public applyElementalStatus(enemy: Enemy, element: ElementTag) {
    if (enemy.hp <= 0) return;

    const stanceElemMult = this.tacticalStance === 'SINGULARITY' ? 1.4 : 1.0;
    const reactionMult = this.elementalDamageMult * stanceElemMult * this.globalDamageMult;
    const radiusMult = this.elementalRadiusMult;

    // Helper to record reaction
    const triggerReactionBanner = (label: string, color: string) => {
      this.stats.elementalReactionsTriggered = (this.stats.elementalReactionsTriggered || 0) + 1;
      this.lastReactionText = label;
      this.lastReactionTimer = 2.6;
      this.addDamageNumber(enemy.x, enemy.y - 26, label, color);
    };

    // 1. FROST + BURN -> Thermal Shatter (熱震碎裂)
    if ((element === 'BURN' && (enemy.frostTimer || 0) > 0) || (element === 'FROST' && enemy.burnTimer > 0)) {
      enemy.frostTimer = 0;
      enemy.burnTimer = 0;
      const blastR = 135 * radiusMult;
      const dmg = (145 + this.level * 14) * reactionMult;
      this.detonateExplosion(enemy.x, enemy.y, blastR, dmg, 'Thermal Shatter', false);
      this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: 0, radius: blastR, life: 0.25, maxLife: 0.25, color: '#fb923c', fullCircle: true });
      triggerReactionBanner('❄️🔥 熱震碎裂 SHATTER!', '#fb923c');
      return;
    }

    // 2. FROST + SHOCK -> Superconduct (超導脆化: 護甲崩解 +35% 承傷 + 額外連鎖)
    if ((element === 'SHOCK' && (enemy.frostTimer || 0) > 0) || (element === 'FROST' && (enemy.shockTimer || 0) > 0)) {
      enemy.frostTimer = 0;
      enemy.shockTimer = 0;
      enemy.vulnerableTimer = Math.max(enemy.vulnerableTimer || 0, 4.5);
      const dmg = (110 + this.level * 11) * reactionMult;
      let jumps = 0;
      for (const other of this.enemies) {
        if (other.id !== enemy.id && jumps < 3 && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 210 * radiusMult) {
          other.vulnerableTimer = Math.max(other.vulnerableTimer || 0, 4.0);
          this.applyDamageToEnemy(other, dmg, 'Superconduct Arc');
          this.addLightningEffect(enemy.x, enemy.y, other.x, other.y, '#67e8f9');
          jumps++;
        }
      }
      triggerReactionBanner('❄️⚡ 超導脆化 VULNERABLE!', '#67e8f9');
      return;
    }

    // 3. BURN + SHOCK -> Plasma Overload (電漿超載: 範圍爆破 + 消彈 + 過載充能)
    if ((element === 'SHOCK' && enemy.burnTimer > 0) || (element === 'BURN' && (enemy.shockTimer || 0) > 0)) {
      enemy.burnTimer = 0;
      enemy.shockTimer = 0;
      const blastR = 165 * radiusMult;
      const dmg = (160 + this.level * 15) * reactionMult;
      this.detonateExplosion(enemy.x, enemy.y, blastR, dmg, 'Plasma Overload', false);
      this.overdriveGauge = Math.min(100, this.overdriveGauge + 4 * this.getStanceOverdriveMult());
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.source === 'enemy' && Math.hypot(p.x - enemy.x, p.y - enemy.y) <= blastR) {
          this.projectiles.splice(i, 1);
        }
      }
      this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: 0, radius: blastR, life: 0.28, maxLife: 0.28, color: '#e879f9', fullCircle: true });
      triggerReactionBanner('🔥⚡ 電漿超載 OVERLOAD!', '#e879f9');
      return;
    }

    // 4. CORRODE + (BURN or SHOCK) -> Toxic Detonation (劇毒爆燃)
    if ((element === 'BURN' || element === 'SHOCK') && (enemy.corrodeTimer || 0) > 0) {
      enemy.corrodeTimer = 0;
      const blastR = 145 * radiusMult;
      const pctDmg = Math.min(enemy.isBoss ? 320 : 450, enemy.maxHp * 0.08);
      const dmg = (120 + pctDmg + this.level * 10) * reactionMult;
      this.detonateExplosion(enemy.x, enemy.y, blastR, dmg, 'Toxic Detonation', false);
      this.slashArcs.push({ x: enemy.x, y: enemy.y, angle: 0, radius: blastR, life: 0.28, maxLife: 0.28, color: '#4ade80', fullCircle: true });
      triggerReactionBanner('☣️💥 劇毒爆燃 DETONATE!', '#4ade80');
      return;
    }

    // Otherwise apply the elemental mark
    if (element === 'FROST') enemy.frostTimer = 4.0;
    else if (element === 'BURN') enemy.burnTimer = Math.max(enemy.burnTimer, 3.5);
    else if (element === 'SHOCK') enemy.shockTimer = 4.0;
    else if (element === 'CORRODE') enemy.corrodeTimer = 4.5;
  }

  private updateBattlefieldEvents(dt: number) {
    // 1. Trigger periodic dynamic battlefield events
    this.nextEventTimer -= dt;
    if (this.nextEventTimer <= 0) {
      this.nextEventTimer = 26;
      const roll = Math.random();
      if (roll < 0.20 && !this.activeRelay) {
        // Spawn Energy Relay Capture Tower near player's current open-world position
        const ang = Math.random() * Math.PI * 2;
        const dist = 260 + Math.random() * 240;
        this.activeRelay = {
          id: Math.random().toString(),
          x: this.snakeX + Math.cos(ang) * dist,
          y: this.snakeY + Math.sin(ang) * dist,
          radius: 95,
          progress: 0,
          timeLeft: 18,
          maxTime: 18,
        };
        this.activeEventAlert = {
          title: '⚡ 戰術事件：深淵能源中繼塔降臨',
          subtitle: '進入青色力場佔領 3.5 秒，全血盾回滿、永久全傷 +10% 並觸發全場 EMP！',
          color: '#22d3ee',
          timer: 4.5,
        };
      } else if (roll < 0.42 && !this.activeMeteorVein) {
        // NEW WORLD ACTIVITY 1: Meteorite Crystal Vein (星隕秘寶礦脈!)
        const ang = Math.random() * Math.PI * 2;
        const dist = 320 + Math.random() * 240;
        const lvl = this.getLevelAtPosition(this.snakeX, this.snakeY);
        this.activeMeteorVein = {
          id: Math.random().toString(),
          x: this.snakeX + Math.cos(ang) * dist,
          y: this.snakeY + Math.sin(ang) * dist,
          radius: 44,
          hp: 100,
          maxHp: 100,
          timeLeft: 24,
          maxTime: 24,
          scrapReward: 75 + lvl * 5,
        };
        this.activeEventAlert = {
          title: '☄️ 世界玩法：星隕秘寶礦脈墜落！',
          subtitle: '靠近撞擊或包圍金色星隕礦脈，爆出大量零件與額外戰術卡牌！',
          color: '#facc15',
          timer: 4.5,
        };
      } else if (roll < 0.62 && !this.activeVoidRift) {
        // NEW WORLD ACTIVITY 2: Void Rift Surge (虛空裂隙封印!)
        const ang = Math.random() * Math.PI * 2;
        const dist = 340 + Math.random() * 220;
        const rx = this.snakeX + Math.cos(ang) * dist;
        const ry = this.snakeY + Math.sin(ang) * dist;
        this.activeVoidRift = {
          id: Math.random().toString(),
          x: rx,
          y: ry,
          radius: 90,
          progress: 0,
          timeLeft: 22,
          maxTime: 22,
        };
        const rLvl = this.getLevelAtPosition(rx, ry);
        for (let k = 0; k < 3; k++) {
          const ea = (k / 3) * Math.PI * 2;
          const m = this.createGeometricEnemy(k === 0 ? 'geo_octagon' : 'geo_diamond', rx + Math.cos(ea) * 70, ry + Math.sin(ea) * 70, rLvl, k === 0);
          m.displayName = k === 0 ? '裂隙守衛者' : '虛空影襲者';
        }
        this.activeEventAlert = {
          title: '🌀 世界玩法：虛空裂隙突襲！',
          subtitle: '進入紫色裂隙圈 2.5 秒完成封印，過載立即 100% 並永久 +6% 全傷！',
          color: '#c084fc',
          timer: 4.5,
        };
      } else if (roll < 0.80 && !this.activeLeyline) {
        // NEW WORLD ACTIVITY 3: Astral Overcharge Leyline (星穹超頻地脈!)
        const ang = Math.random() * Math.PI * 2;
        const dist = 280 + Math.random() * 240;
        this.activeLeyline = {
          id: Math.random().toString(),
          x: this.snakeX + Math.cos(ang) * dist,
          y: this.snakeY + Math.sin(ang) * dist,
          radius: 105,
          progress: 0,
          timeLeft: 20,
          maxTime: 20,
        };
        this.activeEventAlert = {
          title: '⚡ 世界玩法：星穹超頻地脈湧現！',
          subtitle: '停留在翡翠超頻環內 3 秒充能，獲得 16 秒極速狂暴＋全血盾回滿！',
          color: '#34d399',
          timer: 4.5,
        };
      } else if (roll < 0.90) {
        // Spawn Ion Storm telegraphed strike zones around player
        const count = 5;
        for (let k = 0; k < count; k++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 120 + Math.random() * 340;
          this.ionStrikes.push({
            id: Math.random().toString(),
            x: this.snakeX + Math.cos(ang) * dist,
            y: this.snakeY + Math.sin(ang) * dist,
            radius: 105,
            timer: 1.7 + k * 0.25,
            maxTimer: 1.7 + k * 0.25,
          });
        }
        this.activeEventAlert = {
          title: '☄️ 戰術事件：軌道離子風暴',
          subtitle: '敵我皆會受創！將敵群引入紅圈轟炸，或極限閃避觸發子彈時間！',
          color: '#f43f5e',
          timer: 4.0,
        };
      } else {
        // Promote an existing non-boss enemy or spawn a Golden Bounty Anomaly
        const candidates = this.enemies.filter((e) => !e.isBoss && !e.isBounty);
        if (candidates.length > 0) {
          const chosen = candidates[Math.floor(Math.random() * candidates.length)];
          chosen.isBounty = true;
          chosen.bountyTimer = 16;
          chosen.maxHp = Math.round(chosen.maxHp * 2.2);
          chosen.hp = chosen.maxHp;
          chosen.radius = Math.round(chosen.radius * 1.25);
          chosen.color = '#facc15';
          this.activeEventAlert = {
            title: '💎 戰術事件：金色懸賞核心出現',
            subtitle: '16 秒內擊破金色標記目標，獲得 +45 零件與 5 秒雙倍過載充能！',
            color: '#facc15',
            timer: 4.5,
          };
        }
      }
    }

    // 2. Update active Energy Relay capture
    if (this.activeRelay) {
      const relay = this.activeRelay;
      relay.timeLeft -= dt;
      const dist = Math.hypot(this.snakeX - relay.x, this.snakeY - relay.y);
      if (dist <= relay.radius + SNAKE_HEAD_RADIUS) {
        relay.progress = Math.min(1, relay.progress + dt / 3.5);
        if (relay.progress >= 1) {
          // Relay Captured!
          this.stats.relaysCaptured = (this.stats.relaysCaptured || 0) + 1;
          this.snakeHp = this.snakeMaxHp;
          this.snakeShield = this.snakeMaxShield;
          this.abyssDamageBonus += 0.1;
          this.overdriveGauge = Math.min(100, this.overdriveGauge + 35);
          sound.playLoopResonance();
          this.screenShake = 12;
          this.slashArcs.push({ x: relay.x, y: relay.y, angle: 0, radius: 520, life: 0.45, maxLife: 0.45, color: '#22d3ee', fullCircle: true });
          for (const e of this.enemies) {
            if (!e.isBoss && Math.hypot(e.x - relay.x, e.y - relay.y) < 750) {
              e.stunTimer = Math.max(e.stunTimer || 0, 2.2);
              this.applyElementalStatus(e, 'SHOCK');
            }
          }
          this.actionBanner = { text: '⚡ 中繼塔啟動！血盾全滿 · 深淵全傷 +10% · EMP 癱瘓！', color: '#22d3ee', timer: 1.8, maxTimer: 1.8 };
          this.activeRelay = null;
        }
      } else if (relay.timeLeft <= 0) {
        this.activeRelay = null;
      }
    }

    // 2b. Update Meteorite Crystal Vein (星隕秘寶礦脈)
    if (this.activeMeteorVein) {
      const mv = this.activeMeteorVein;
      mv.timeLeft -= dt;
      const dist = Math.hypot(this.snakeX - mv.x, this.snakeY - mv.y);
      if (dist <= mv.radius + SNAKE_HEAD_RADIUS + 35) {
        mv.hp -= 85 * dt;
      }
      if (mv.hp <= 0) {
        this.scrap += mv.scrapReward;
        this.stats.scrapsGained += mv.scrapReward;
        this.addExp(120 + this.level * 12);
        if (this.hand.length < this.maxHandSize) {
          this.hand.push(this.createCard('GOLD_BLESSING', 2));
        }
        sound.playLevelUp();
        this.screenShake = 11;
        this.slashArcs.push({ x: mv.x, y: mv.y, angle: 0, radius: 220, life: 0.45, maxLife: 0.45, color: '#facc15', fullCircle: true });
        this.actionBanner = {
          text: `☄️ 星隕礦脈擊碎！獲得 +${mv.scrapReward} 零件 + 立即抽牌！`,
          color: '#facc15',
          timer: 2.2,
          maxTimer: 2.2,
        };
        this.activeMeteorVein = null;
      } else if (mv.timeLeft <= 0) {
        this.activeMeteorVein = null;
      }
    }

    // 2c. Update Void Rift Surge (虛空裂隙封印)
    if (this.activeVoidRift) {
      const vr = this.activeVoidRift;
      vr.timeLeft -= dt;
      const dist = Math.hypot(this.snakeX - vr.x, this.snakeY - vr.y);
      if (dist <= vr.radius + SNAKE_HEAD_RADIUS) {
        vr.progress = Math.min(1, vr.progress + dt / 2.5);
        if (vr.progress >= 1) {
          this.overdriveGauge = 100;
          this.abyssDamageBonus += 0.06;
          this.scrap += 95;
          this.stats.scrapsGained += 95;
          sound.playLoopResonance();
          this.screenShake = 14;
          this.slashArcs.push({ x: vr.x, y: vr.y, angle: 0, radius: 360, life: 0.5, maxLife: 0.5, color: '#c084fc', fullCircle: true });
          this.actionBanner = {
            text: '🌀 虛空裂隙封印成功！過載 100% · +95 零件 · 永久全傷 +6%！',
            color: '#c084fc',
            timer: 2.3,
            maxTimer: 2.3,
          };
          this.activeVoidRift = null;
        }
      } else if (vr.timeLeft <= 0) {
        this.activeVoidRift = null;
      }
    }

    // 2d. Update Astral Overcharge Leyline (星穹超頻地脈)
    if (this.activeLeyline) {
      const ly = this.activeLeyline;
      ly.timeLeft -= dt;
      const dist = Math.hypot(this.snakeX - ly.x, this.snakeY - ly.y);
      if (dist <= ly.radius + SNAKE_HEAD_RADIUS) {
        ly.progress = Math.min(1, ly.progress + dt / 3.0);
        if (ly.progress >= 1) {
          this.snakeHp = this.snakeMaxHp;
          this.snakeShield = this.snakeMaxShield;
          this.addTempBuff({
            id: 'leyline_overclock',
            name: '地脈超頻狂暴',
            icon: '⚡',
            color: '#34d399',
            timer: 16,
            dmgMult: 0.35,
            speedMult: 0.28,
            critAdd: 0.25,
            reloadMult: 0.45,
          });
          sound.playLevelUp();
          this.screenShake = 10;
          this.slashArcs.push({ x: ly.x, y: ly.y, angle: 0, radius: 340, life: 0.45, maxLife: 0.45, color: '#34d399', fullCircle: true });
          this.actionBanner = {
            text: '⚡ 星穹地脈充能完成！16 秒極速超頻狂暴 ＋ 血盾全滿！',
            color: '#34d399',
            timer: 2.3,
            maxTimer: 2.3,
          };
          this.activeLeyline = null;
        }
      } else if (ly.timeLeft <= 0) {
        this.activeLeyline = null;
      }
    }

    // 3. Update Ion Storm strikes
    for (let i = this.ionStrikes.length - 1; i >= 0; i--) {
      const zone = this.ionStrikes[i];
      zone.timer -= dt;
      if (zone.timer <= 0) {
        // Detonate Ion Strike!
        this.detonateExplosion(zone.x, zone.y, zone.radius, (260 + this.level * 18) * this.globalDamageMult, 'Orbital Ion Strike', true);
        this.slashArcs.push({ x: zone.x, y: zone.y, angle: 0, radius: zone.radius, life: 0.3, maxLife: 0.3, color: '#f43f5e', fullCircle: true });
        if (Math.hypot(this.snakeX - zone.x, this.snakeY - zone.y) <= zone.radius + SNAKE_HEAD_RADIUS) {
          this.damageSnake(28, zone.x, zone.y);
        }
        this.ionStrikes.splice(i, 1);
      }
    }
  }

  private damageSnake(amount: number, sourceX?: number, sourceY?: number) {
    // 1. Invulnerable during Overdrive Burst or Rainbow Godmode!
    if (this.overdriveActiveTimer > 0 || this.rainbowGodTimer > 0) {
      return;
    }

    // 2. Dodge i-frames -> Perfect Dodge (極限閃避)
    if (this.dodgeInvulnTimer > 0) {
      if (this.slowMoTimer <= 0) {
        this.slowMoTimer = 0.45;
        this.overdriveGauge = Math.min(100, this.overdriveGauge + 20 * this.getStanceOverdriveMult());
        this.addResonanceCombo(10);
        const perfectHeal = 25;
        this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + perfectHeal);
        this.actionBanner = { text: '極限閃避！EVADE +25 HP!', color: '#38bdf8', timer: 1.1, maxTimer: 1.1 };
        this.addDamageNumber(this.snakeX, this.snakeY - 36, `EVADE +${perfectHeal}`, '#10b981');
        this.environment.impartImpulse(this.snakeX, this.snakeY, 240, 70);
      }
      return;
    }

    // 3. Block / Ultra-Tight Single-Target Precision Parry (極難抓判定 · 僅反彈給第一個打你的人，非範圍效果!)
    if (this.isBlocking) {
      const aegisBonus = this.tacticalStance === 'AEGIS' ? 0.03 : 0;
      const gachaBonus = Math.min(0.03, (this.gachaStats?.parryWindowBonus || 0) * 0.25);
      const effectiveParryWindow = this.PARRY_WINDOW + aegisBonus + gachaBonus; // ~0.11s - 0.14s razor-thin timing!
      if (!this.blockParryConsumed && this.blockHoldTime <= effectiveParryWindow) {
        // PERFECT PRECISION PARRY -> Consumes parry on the FIRST attacker only!
        this.blockParryConsumed = true;
        this.hitStopTimer = 0.09;
        this.parryFlashTimer = 0.32;
        this.screenShake = 11;
        this.overdriveGauge = Math.min(100, this.overdriveGauge + 28 * this.getStanceOverdriveMult());
        this.addResonanceCombo(18);
        this.actionBanner = { text: '⚡ 極限彈反！精準反彈首擊兇手！', color: '#facc15', timer: 1.3, maxTimer: 1.3 };
        this.addDamageNumber(this.snakeX, this.snakeY - 40, 'PERFECT COUNTER!', '#facc15');
        sound.playLoopResonance();

        // Tight personal spark flash around head (NO wide AoE blast!)
        this.slashArcs.push({
          x: this.snakeX,
          y: this.snakeY,
          angle: this.snakeAngle,
          radius: 78,
          life: 0.22,
          maxLife: 0.22,
          color: '#facc15',
          fullCircle: true,
        });

        // Locate the SINGLE FIRST attacker (culprit closest to incoming damage origin)
        let firstAttacker: Enemy | null = null;
        if (sourceX !== undefined && sourceY !== undefined) {
          let bestScore = Infinity;
          const dirToSrc = Math.atan2(sourceY - this.snakeY, sourceX - this.snakeX);
          for (const enemy of this.enemies) {
            if (enemy.hp <= 0) continue;
            const dSrc = Math.hypot(enemy.x - sourceX, enemy.y - sourceY);
            const dSnake = Math.hypot(enemy.x - this.snakeX, enemy.y - this.snakeY);
            const ang = Math.atan2(enemy.y - this.snakeY, enemy.x - this.snakeX);
            let angDiff = Math.abs(ang - dirToSrc);
            if (angDiff > Math.PI) angDiff = Math.PI * 2 - angDiff;
            // Favor direct melee source OR enemy directly along incoming shot vector
            const score = Math.min(dSrc, dSnake * 0.45 + angDiff * 420);
            if (score < bestScore && dSnake < 1250) {
              bestScore = score;
              firstAttacker = enemy;
            }
          }
        }

        if (firstAttacker) {
          const counterDmg = Math.max(520, amount * 8.5) * this.globalDamageMult * this.getStanceDamageMult();
          this.applyDamageToEnemy(firstAttacker, counterDmg, 'Precision Parry Reflect');
          firstAttacker.slowTimer = Math.max(firstAttacker.slowTimer, 2.2);
          this.applyElementalStatus(firstAttacker, 'SHOCK');
          const kx = firstAttacker.x - this.snakeX;
          const ky = firstAttacker.y - this.snakeY;
          if (Math.hypot(kx, ky) > 1) {
            this.applyKnockback(firstAttacker, kx, ky, 720);
          }
          // Draw sharp golden reflected counter-beam directly back into the FIRST attacker!
          this.projectiles.push({
            id: `parry_reflect_${Date.now()}_${Math.random()}`,
            x: this.snakeX,
            y: this.snakeY,
            vx: 0,
            vy: 0,
            radius: 10,
            damage: 0,
            color: '#facc15',
            source: 'player',
            duration: 0.22,
            isLaser: true,
            laserEndX: firstAttacker.x,
            laserEndY: firstAttacker.y,
          });
          this.addDamageNumber(firstAttacker.x, firstAttacker.y - firstAttacker.radius - 16, '⚡ 反彈命中!', '#facc15');
        }
        return;
      } else {
        // Standard Guard Block (-75% damage)
        amount = amount * 0.25;
        this.overdriveGauge = Math.min(100, this.overdriveGauge + 4 * this.getStanceOverdriveMult());
        this.addDamageNumber(this.snakeX, this.snakeY - 30, '格擋!', '#93c5fd');
      }
    }

    // Apply Tactical Stance incoming damage modifier
    if (this.tacticalStance === 'AEGIS') amount *= 0.7;
    else if (this.tacticalStance === 'ASSAULT') amount *= 1.2;

    if (amount > 0) {
      this.timeSinceLastDamage = 0;
      this.isAutoHealing = false;
      this.playerHitFlashTimer = 0.45;
      // Record exact damage direction for directional red edge + arc indicator
      const hitAngle =
        sourceX !== undefined && sourceY !== undefined && Math.hypot(sourceX - this.snakeX, sourceY - this.snakeY) > 2
          ? Math.atan2(sourceY - this.snakeY, sourceX - this.snakeX)
          : this.snakeAngle + Math.PI;
      const intensity = Math.min(1.3, 0.8 + (amount / Math.max(1, this.snakeMaxHp)) * 2.5);
      const existing = this.directionalHits.find((h) => {
        let diff = Math.abs(h.angle - hitAngle);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        return diff < 0.32;
      });
      if (existing) {
        existing.angle = hitAngle;
        existing.timer = 0.55;
        existing.maxTimer = 0.55;
        existing.intensity = Math.max(existing.intensity, intensity);
      } else {
        this.directionalHits.push({ angle: hitAngle, timer: 0.55, maxTimer: 0.55, intensity });
        if (this.directionalHits.length > 3) this.directionalHits.shift();
      }
      this.addDamageNumber(this.snakeX, this.snakeY - 40, `-${Math.round(amount)} HP`, '#ef4444');
    }

    let remaining = amount;
    if (this.snakeShield > 0) {
      const absorbed = Math.min(this.snakeShield, remaining);
      this.snakeShield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.snakeHp = Math.max(0, this.snakeHp - remaining);
    }
    this.screenShake = 4;
  }

  private isPointInPolygon(px: number, py: number, poly: { x: number; y: number }[]): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y;
      const xj = poly[j].x, yj = poly[j].y;
      const intersect = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  private triggerBossHpLock(boss: Enemy, pillarCount: number) {
    this.bossLockedIds.add(boss.id);
    delete this.bossBreakCritTimer[boss.id];
    const ringDist = Math.max(boss.radius + 360, pillarCount >= 3 ? 520 : 460);
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < pillarCount; i++) {
      const a = baseAngle + (i / pillarCount) * Math.PI * 2;
      this.bossPillars.push({
        id: `pillar_${boss.id}_${Date.now()}_${i}`,
        x: boss.x + Math.cos(a) * ringDist,
        y: boss.y + Math.sin(a) * ringDist,
        radius: 28,
        bossId: boss.id,
        broken: false,
      });
    }
    sound.playLoopResonance();
    this.screenShake = 14;
    this.slashArcs.push({ x: boss.x, y: boss.y, angle: 0, radius: ringDist + 40, life: 0.55, maxLife: 0.55, color: '#f43f5e', fullCircle: true });
    this.actionBanner = {
      text: `🔒 BOSS 啟動鎖血護盾！用蛇身包圍場上 ${pillarCount} 根紅柱破防必爆！！`,
      color: '#f43f5e',
      timer: 3.0,
      maxTimer: 3.0,
    };
  }

  private checkResonantLoop() {
    if (this.segments.length < 6 || this.loopTriggerCooldown > 0) return;

    // Detect closed coil where snake head approaches any segment i >= 5
    const closeThreshold = SNAKE_HEAD_RADIUS + SNAKE_BODY_RADIUS + 38;
    for (let i = 5; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const dist = Math.hypot(this.snakeX - seg.x, this.snakeY - seg.y);

      if (dist < closeThreshold) {
        // Build the exact closed polygon formed by the snake's coiled body
        const poly: { x: number; y: number }[] = [{ x: this.snakeX, y: this.snakeY }];
        let sumX = this.snakeX;
        let sumY = this.snakeY;
        for (let j = 0; j <= i; j++) {
          poly.push({ x: this.segments[j].x, y: this.segments[j].y });
          sumX += this.segments[j].x;
          sumY += this.segments[j].y;
        }
        const centroidX = sumX / poly.length;
        const centroidY = sumY / poly.length;

        // 1. Find every enemy encircled INSIDE the polygon
        const trapped = this.enemies.filter((e) => this.isPointInPolygon(e.x, e.y, poly));

        // 2. Find every Resonant Power Stone encircled INSIDE the polygon
        const encircledStones: { stone: import('./InfiniteWorld').ResonantStone }[] = [];
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const ch = this.chunks.get(`${this.currentChunkX + dx},${this.currentChunkY + dy}`);
            if (!ch || !ch.resonantStones) continue;
            for (const st of ch.resonantStones) {
              if (this.isPointInPolygon(st.x, st.y, poly)) {
                encircledStones.push({ stone: st });
              }
            }
          }
        }

        // 3. Find every Boss HP-Lock Pillar encircled INSIDE the polygon
        const encircledPillars = this.bossPillars.filter((p) => !p.broken && this.isPointInPolygon(p.x, p.y, poly));

        if (trapped.length === 0 && encircledStones.length === 0 && encircledPillars.length === 0) continue;

        this.loopTriggerCooldown = 1.25;
        this.stats.resonantLoopsTriggered += 1;
        sound.playLoopResonance();
        this.screenShake = 14;
        this.hitStopTimer = 0.04;
        this.encircleFlash = { points: poly, life: 0.55, maxLife: 0.55 };

        // Awaken Encircled Resonant Power Stones (給增益＋自動開火!)
        if (encircledStones.length > 0) {
          for (const { stone } of encircledStones) {
            stone.activeTimer = stone.maxActiveTimer;
            stone.fireCooldown = 0.1;
            const col = stone.buffType === 'atk' ? '#f59e0b' : stone.buffType === 'spd' ? '#22d3ee' : '#34d399';
            this.slashArcs.push({ x: stone.x, y: stone.y, angle: 0, radius: 170, life: 0.45, maxLife: 0.45, color: col, fullCircle: true });
            if (stone.buffType === 'atk') {
              this.addTempBuff({ id: 'stone_atk', name: '星石狂攻 +40%', icon: '🪨', color: '#f59e0b', timer: 12.0, dmgMult: 0.40, critAdd: 0.15 });
            } else if (stone.buffType === 'spd') {
              this.addTempBuff({ id: 'stone_spd', name: '星石疾行 +25%', icon: '🪨', color: '#22d3ee', timer: 12.0, speedMult: 0.25, reloadMult: 0.35 });
            } else {
              this.addTempBuff({ id: 'stone_shield', name: '星石守護 +25%傷', icon: '🪨', color: '#34d399', timer: 12.0, dmgMult: 0.25 });
              this.snakeShield = Math.min(this.snakeMaxShield, this.snakeShield + 45);
            }
            this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + 60);
          }
          this.actionBanner = {
            text: `🪨 星石共鳴喚醒！獲得強力增益並啟動 24 秒自動援護開火！`,
            color: '#34d399',
            timer: 2.2,
            maxTimer: 2.2,
          };
        }

        // Shatter Encircled Boss HP-Lock Pillars!
        if (encircledPillars.length > 0) {
          const affectedBossIds = new Set<string>();
          for (const pillar of encircledPillars) {
            pillar.broken = true;
            affectedBossIds.add(pillar.bossId);
            this.slashArcs.push({ x: pillar.x, y: pillar.y, angle: 0, radius: 200, life: 0.5, maxLife: 0.5, color: '#facc15', fullCircle: true });
            this.addDamageNumber(pillar.x, pillar.y - 24, '💥 護盾柱粉碎!', '#facc15');
            const boss = this.enemies.find((e) => e.id === pillar.bossId);
            if (boss) {
              this.addLightningEffect(pillar.x, pillar.y, boss.x, boss.y, '#facc15');
            }
          }
          for (const bossId of affectedBossIds) {
            const remaining = this.bossPillars.filter((p) => p.bossId === bossId && !p.broken).length;
            if (remaining === 0) {
              this.bossLockedIds.delete(bossId);
              this.bossBreakCritTimer[bossId] = 9.0;
              const boss = this.enemies.find((e) => e.id === bossId);
              if (boss) {
                boss.stunTimer = Math.max(boss.stunTimer || 0, 3.0);
                this.slashArcs.push({ x: boss.x, y: boss.y, angle: 0, radius: 320, life: 0.65, maxLife: 0.65, color: '#facc15', fullCircle: true });
              }
              this.screenShake = 20;
              this.actionBanner = {
                text: '💥 鎖血柱全數粉碎！BOSS 破防暈眩 — 9 秒全攻擊必爆 ×2.5！！',
                color: '#facc15',
                timer: 3.2,
                maxTimer: 3.2,
              };
            } else {
              this.actionBanner = {
                text: `⚡ 粉碎鎖血柱！剩餘 ${remaining} 根柱子即可解除鎖血必爆！`,
                color: '#fb923c',
                timer: 2.2,
                maxTimer: 2.2,
              };
            }
          }
        }

        // Encirclement Damage to Trapped Enemies
        if (trapped.length > 0) {
          const loopDamage = (3200 + this.level * 320) * this.globalDamageMult * (1 + this.segments.length * 0.14);
          let totalDealt = 0;
          for (const enemy of trapped) {
            this.applyDamageToEnemy(enemy, loopDamage, '蛇環包圍絞殺');
            totalDealt += Math.round(loopDamage);
            this.addLightningEffect(centroidX, centroidY, enemy.x, enemy.y, '#facc15');
            this.applyElementalStatus(enemy, 'SHOCK');
          }

          this.addTempBuff({ id: 'encircle_fury', name: '蛇環絞殺增傷 +50%', icon: '🌀', color: '#facc15', timer: 5.0, dmgMult: 0.50 });
          this.overdriveGauge = Math.min(100, this.overdriveGauge + 30);
          this.snakeHp = Math.min(this.snakeMaxHp, this.snakeHp + Math.round(this.snakeMaxHp * 0.18));
          if (encircledPillars.length === 0 && encircledStones.length === 0) {
            this.actionBanner = {
              text: `🌀 蛇環包圍絞殺！圈內 ${trapped.length} 敵人遭受 ${totalDealt.toLocaleString()} 毀滅傷害（+50% 臨時增傷）！`,
              color: '#facc15',
              timer: 2.0,
              maxTimer: 2.0,
            };
          }
        }

        for (let a = 0; a < Math.PI * 2; a += 0.25) {
          this.addParticle(
            centroidX + Math.cos(a) * 80,
            centroidY + Math.sin(a) * 80,
            Math.cos(a) * 160,
            Math.sin(a) * 160,
            '#facc15',
            0.45,
            6,
            'square'
          );
        }
        break;
      }
    }
  }

  private addLightningEffect(x1: number, y1: number, x2: number, y2: number, color: string) {
    const steps = 6;
    let prevX = x1;
    let prevY = y1;

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const targetX = x1 + (x2 - x1) * t + (i < steps ? (Math.random() - 0.5) * 25 : 0);
      const targetY = y1 + (y2 - y1) * t + (i < steps ? (Math.random() - 0.5) * 25 : 0);

      this.addParticle(
        (prevX + targetX) / 2,
        (prevY + targetY) / 2,
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 20,
        color,
        0.18,
        4,
        'triangle'
      );

      prevX = targetX;
      prevY = targetY;
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  private addParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    life: number,
    size: number,
    shape: 'square' | 'triangle' | 'circle' = 'circle'
  ) {
    if (this.particles.length >= 115) return;
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life,
      maxLife: life,
      color,
      size,
      shape,
    });
  }

  private updateDamageNumbers(dt: number) {
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const dn = this.damageNumbers[i];
      dn.life -= dt;
      dn.y -= dt * 38;
      if (dn.life <= 0) {
        this.damageNumbers.splice(i, 1);
      }
    }
  }

  private addDamageNumber(x: number, y: number, text: string, color: string) {
    if (this.damageNumbers.length >= 42) {
      this.damageNumbers.shift();
    }
    this.damageNumbers.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 16,
      vy: -38,
      text,
      color,
      life: 0.8,
      maxLife: 0.8,
    });
  }

  private updateCamera() {
    // Find nearest active Boss within engagement range so far-away Bosses NEVER yank the camera!
    let nearestBoss: Enemy | null = null;
    let nearestBossDist = Infinity;
    for (const e of this.enemies) {
      if (!e.isBoss) continue;
      const d = Math.hypot(e.x - this.snakeX, e.y - this.snakeY);
      if (d < nearestBossDist) {
        nearestBossDist = d;
        nearestBoss = e;
      }
    }

    const inBossRange = nearestBoss !== null && nearestBossDist <= 1050;
    this.targetZoom = inBossRange ? this.bossZoom : this.baseZoom;
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * 0.045;

    let targetCamX = this.snakeX;
    let targetCamY = this.snakeY;

    if (nearestBoss && inBossRange) {
      // Smooth distance-faded & clamped Boss framing: keeps snake comfortably centered, never yanks off-screen!
      const falloff = nearestBossDist <= 680 ? 1 : Math.max(0, 1 - (nearestBossDist - 680) / 370);
      const rawOffX = (nearestBoss.x - this.snakeX) * 0.22 * falloff;
      const rawOffY = (nearestBoss.y - this.snakeY) * 0.22 * falloff;
      const maxPull = 155;
      const pullMag = Math.hypot(rawOffX, rawOffY);
      if (pullMag > maxPull) {
        targetCamX += (rawOffX / pullMag) * maxPull;
        targetCamY += (rawOffY / pullMag) * maxPull;
      } else {
        targetCamX += rawOffX;
        targetCamY += rawOffY;
      }
    }

    this.cameraX += (targetCamX - this.cameraX) * 0.14;
    this.cameraY += (targetCamY - this.cameraY) * 0.14;
  }

  private distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  private gameOver(victory: boolean) {
    this.stop();
    if (this.onGameOver) {
      this.onGameOver(victory);
    }
  }

  // --- RENDERING ---

  public render() {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;
    if (!width || !height || width < 2 || height < 2 || !Number.isFinite(this.snakeX) || !Number.isFinite(this.snakeY)) {
      return;
    }
    if (!Number.isFinite(this.cameraX) || !Number.isFinite(this.cameraY)) {
      this.cameraX = this.snakeX;
      this.cameraY = this.snakeY;
    }

    // Always reset root canvas transform & state so no transient error can ever corrupt the camera!
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);

    const isBossWave = this.wave === 3 || this.wave === 5 || this.enemies.some((e) => e.isBoss);

    ctx.save();
    try {
    // Ethereal deep space gradient backdrop
    const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, Math.max(width, height) * 0.85);
    if (isBossWave) {
      bgGrad.addColorStop(0, '#150912');
      bgGrad.addColorStop(0.5, '#0a0408');
      bgGrad.addColorStop(1, '#050204');
    } else {
      bgGrad.addColorStop(0, '#091528');
      bgGrad.addColorStop(0.4, '#060d1a');
      bgGrad.addColorStop(1, '#02050b');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Multi-layer Parallax Deep-Space Depth Backdrop (多層視差縱深背景)
    this.drawParallaxDepth(ctx, width, height, isBossWave);

    const shakeX = (Math.random() - 0.5) * this.screenShake;
    const shakeY = (Math.random() - 0.5) * this.screenShake;

    // Dynamic zoom punch during Overdrive Burst / Perfect Parry / Slow-Mo / Aim Bullet-Time
    // Plus proportional viewport scaling so mobile screens match desktop FOV cleanly without crowding!
    const viewportFitScale = Math.max(0.56, Math.min(1.0, Math.min(width / 960, height / 580)));
    const actionZoomBoost =
      this.overdriveActiveTimer > 0
        ? 1.05
        : this.parryFlashTimer > 0
        ? 1.07
        : this.slowMoTimer > 0 || this.isBulletTimeAiming
        ? 1.035
        : 1.0;
    const effectiveZoom = this.cameraZoom * viewportFitScale * actionZoomBoost;

    // Apply subtle 2.5D depth tilt while preserving rich original artwork
    ctx.save();
    try {
      ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
      ctx.scale(effectiveZoom, effectiveZoom * this.PERSPECTIVE_Y);
      ctx.translate(-this.cameraX, -this.cameraY);

      const bounds = this.getVisibleBounds();
      const visW = bounds.maxX - bounds.minX;
      const visH = bounds.maxY - bounds.minY;

      const safeDraw = (fn: () => void) => {
        ctx.save();
        try {
          fn();
        } catch (err) {
          console.error('[Astral Serpent] Layer draw recovered:', err);
        } finally {
          ctx.restore();
        }
      };

      // 1. Dynamic Subsurface Terrain Sectors & Semi-transparent Glass Plates
      safeDraw(() => this.environment.drawTerrainUnderlay(ctx, bounds.minX, bounds.minY, visW, visH, isBossWave));

      // 2. Circular Cybernetic Perimeter Defense Bounds (邊界為圓形)
      safeDraw(() => this.drawArena(ctx, isBossWave));

      // 4. Radiant Glass Floor Reflection & Under-Glow Beneath Serpent Body
      safeDraw(() => {
        const anchor = this.getCoreAnchorPoint();
        const snakePoints = [
          { x: this.snakeX, y: this.snakeY },
          ...this.segments.map((s) => ({ x: s.x, y: s.y })),
          { x: anchor.x, y: anchor.y },
        ];
        this.environment.drawSnakeGroundReflection(ctx, snakePoints, this.snakeAngle);
      });

      // 5. Radar Holographic Sweep, Sonar Waves & Laser Scanline
      safeDraw(() => this.environment.drawRadarAndScanlines(ctx, this.originX, this.originY, bounds.minX, bounds.minY, visW, visH, isBossWave));

      // 6. Floating Atmospheric Dust Motes & Cosmic Shimmer
      safeDraw(() => this.environment.drawAtmosphericDust(ctx, bounds.minX, bounds.minY, visW, visH));

      // 7. Active High-Contrast Entities (Each layer isolated so nothing can ever hide the snake or enemies!)
      safeDraw(() => this.drawFloorHazards(ctx));
      safeDraw(() => this.drawSanctuaryOutpost(ctx));
      safeDraw(() => this.drawAbyssLandmarks(ctx));
      safeDraw(() => this.drawBattlefieldEvents(ctx));
      safeDraw(() => this.drawVoidMirrorEncounter(ctx));
      safeDraw(() => this.draw25DShadows(ctx));
      safeDraw(() => this.drawItems(ctx));
      safeDraw(() => this.drawSnake(ctx));
      safeDraw(() => this.drawTacticalCombatFX(ctx));
      safeDraw(() => this.drawDrones(ctx));
      safeDraw(() => this.drawGeometricEnemies(ctx));
      safeDraw(() => this.drawProjectiles(ctx));
      safeDraw(() => this.drawMuzzleFlashes(ctx));
      safeDraw(() => this.drawParticles(ctx));
      safeDraw(() => this.drawDamageNumbers(ctx));
    } finally {
      ctx.restore(); // Always restore camera transform
    }

    // 8. Screen Space Depth Vignette, Top Boss Health Bar & Tactical Overlay
    this.drawDepthAtmosphere(ctx, width, height, isBossWave);
    this.drawBossScreenHealthBar(ctx, width, height);
    this.drawTacticalOverlay(ctx, width, height);
    } finally {
      ctx.restore(); // Always restore root canvas state
    }
  }

  private drawParallaxDepth(ctx: CanvasRenderingContext2D, width: number, height: number, isBossWave: boolean) {
    ctx.save();
    // Layer 1: Far Parallax Starfield (0.15x camera speed)
    const farOffX = (-this.cameraX * 0.15) % 240;
    const farOffY = (-this.cameraY * 0.15) % 240;
    ctx.fillStyle = isBossWave ? 'rgba(244, 63, 94, 0.35)' : 'rgba(125, 211, 252, 0.35)';
    for (let x = farOffX - 240; x < width + 240; x += 240) {
      for (let y = farOffY - 240; y < height + 240; y += 240) {
        ctx.fillRect(x + 30, y + 40, 2, 2);
        ctx.fillRect(x + 140, y + 95, 2.5, 2.5);
        ctx.fillRect(x + 85, y + 190, 1.8, 1.8);
        ctx.fillRect(x + 205, y + 150, 2, 2);
      }
    }

    // Layer 2: Mid-Depth Subsurface Cyber Grid (0.4x camera speed for strong 2.5D depth)
    const midStep = 180;
    const midOffX = (-this.cameraX * 0.4) % midStep;
    const midOffY = (-this.cameraY * 0.4) % midStep;
    ctx.strokeStyle = isBossWave ? 'rgba(239, 68, 68, 0.08)' : 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = midOffX - midStep; x < width + midStep; x += midStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = midOffY - midStep; y < height + midStep; y += midStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawDepthAtmosphere(ctx: CanvasRenderingContext2D, width: number, height: number, isBossWave: boolean) {
    ctx.save();
    // Subtle top horizon fog & bottom foreground depth vignette
    const fogGrad = ctx.createLinearGradient(0, 0, 0, height);
    fogGrad.addColorStop(0, isBossWave ? 'rgba(20, 4, 12, 0.45)' : 'rgba(2, 8, 22, 0.42)');
    fogGrad.addColorStop(0.22, 'rgba(0, 0, 0, 0)');
    fogGrad.addColorStop(0.82, 'rgba(0, 0, 0, 0)');
    fogGrad.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  private draw25DShadows(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';

    // Snake head & segments drop shadows for 2.5D floating depth
    ctx.beginPath();
    ctx.ellipse(this.snakeX, this.snakeY + 22, SNAKE_HEAD_RADIUS * 1.15, SNAKE_HEAD_RADIUS * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const seg of this.segments) {
      ctx.beginPath();
      ctx.ellipse(seg.x, seg.y + 18, SNAKE_BODY_RADIUS * 1.05, SNAKE_BODY_RADIUS * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemy shadows
    for (const e of this.enemies) {
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + Math.max(14, e.radius * 0.65), e.radius * 1.05, e.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private spawnVoidMirrorEncounter(st: ChunkStructure) {
    const decoyAngle = Math.atan2(st.y, st.x) + 1.15;
    const decoyDist = 1950; // ~1 biome away so player must venture out to sabotage it!
    const segCount = Math.max(22, this.segments.length + 6);
    const startX = st.x + 170;
    const startY = st.y;
    const segs: { x: number; y: number }[] = [];
    const hist: { x: number; y: number }[] = [];
    for (let i = 0; i < segCount; i++) {
      segs.push({ x: startX, y: startY + i * SEGMENT_DISTANCE });
    }
    for (let i = 0; i < segCount * 6; i++) {
      hist.push({ x: startX, y: startY + i * 6 });
    }

    this.voidMirrorEncounter = {
      gateId: st.id,
      gateX: st.x,
      gateY: st.y,
      phase: 'GUARDING',
      pillar: { x: st.x, y: st.y, radius: 48, hp: 320, maxHp: 320, shielded: true, broken: false },
      decoy: {
        x: st.x + Math.cos(decoyAngle) * decoyDist,
        y: st.y + Math.sin(decoyAngle) * decoyDist,
        radius: 40,
        hp: 260,
        maxHp: 260,
        broken: false,
        repairTimer: 0,
      },
      boss: {
        x: startX,
        y: startY,
        angle: -Math.PI / 2,
        speed: Math.max(295, this.snakeSpeed * 1.06),
        maxTurnRate: 4.3,
        boostTimer: 0,
        boostCooldown: 1.5,
        segments: segs,
        pathHistory: hist,
      },
      arenaRadius: 1280,
      initialArenaRadius: 1280,
      duelTimer: 0,
      savedTerrain: [],
    };

    sound.playBossAlarm();
    this.actionBanner = {
      text: '🌀 發現 50,000m 虛無域門！虛無鏡像正守護包圍柱，請依箭頭前往 1 生態域內破壞【X 干擾核心】引開他！',
      color: '#c084fc',
      timer: 5.0,
      maxTimer: 5.0,
    };
  }

  private isPointEnclosedBySegments(px: number, py: number, pts: { x: number; y: number }[]): boolean {
    if (pts.length < 12) return false;
    // Check if total signed winding angle around (px, py) exceeds ~300 degrees (true encirclement!)
    let totalAngle = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a1 = Math.atan2(pts[i].y - py, pts[i].x - px);
      const a2 = Math.atan2(pts[i + 1].y - py, pts[i + 1].x - px);
      let d = a2 - a1;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      totalAngle += d;
    }
    return Math.abs(totalAngle) >= Math.PI * 1.72;
  }

  private updateVoidMirrorEncounter(dt: number) {
    const enc = this.voidMirrorEncounter;
    if (!enc) return;

    const b = enc.boss;
    const distPlayerToGate = Math.hypot(this.snakeX - enc.gateX, this.snakeY - enc.gateY);

    // If player abandons the region completely (> 4200px away) during Phase 1, keep it paused
    if (enc.phase !== 'DUEL' && distPlayerToGate > 4200) return;

    // 1. Check player weapons / ramming against X-Artifact Decoy (Phase GUARDING)
    if (enc.phase === 'GUARDING' && !enc.decoy.broken) {
      const dDecoy = Math.hypot(this.snakeX - enc.decoy.x, this.snakeY - enc.decoy.y);
      if (dDecoy <= enc.decoy.radius + SNAKE_HEAD_RADIUS + 26) {
        enc.decoy.hp -= 190 * dt;
      }
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        if (p.source === 'player' && Math.hypot(p.x - enc.decoy.x, p.y - enc.decoy.y) <= enc.decoy.radius + p.radius + 10) {
          enc.decoy.hp -= Math.max(25, p.damage * 0.4);
          this.projectiles.splice(i, 1);
        }
      }
      if (enc.decoy.hp <= 0) {
        enc.decoy.broken = true;
        enc.decoy.repairTimer = 15.0;
        enc.phase = 'REPAIRING_DECOY';
        sound.playExplosion();
        this.screenShake = Math.max(this.screenShake, 12);
        this.slashArcs.push({ x: enc.decoy.x, y: enc.decoy.y, angle: 0, radius: 180, life: 0.4, maxLife: 0.4, color: '#c084fc', fullCircle: true });
        this.actionBanner = {
          text: '⚡ 【X 干擾核心】已破壞！虛無鏡像正高速前往修復，趁現在趕回並破壞他的【虛無包圍柱】！',
          color: '#facc15',
          timer: 4.5,
          maxTimer: 4.5,
        };
      }
    }

    // 2. Check Void Pillar vulnerability when Boss is distracted away from pillar
    const bossDistToPillar = Math.hypot(b.x - enc.pillar.x, b.y - enc.pillar.y);
    enc.pillar.shielded = enc.phase === 'GUARDING' || bossDistToPillar < 520;

    if (enc.phase === 'REPAIRING_DECOY' && !enc.pillar.broken) {
      if (!enc.pillar.shielded) {
        const dPillar = Math.hypot(this.snakeX - enc.pillar.x, this.snakeY - enc.pillar.y);
        if (dPillar <= enc.pillar.radius + SNAKE_HEAD_RADIUS + 34) {
          enc.pillar.hp -= 240 * dt;
        }
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const p = this.projectiles[i];
          if (p.source === 'player' && Math.hypot(p.x - enc.pillar.x, p.y - enc.pillar.y) <= enc.pillar.radius + p.radius + 10) {
            enc.pillar.hp -= Math.max(30, p.damage * 0.45);
            this.projectiles.splice(i, 1);
          }
        }
        // Encircling the pillar immediately shatters it!
        const playerPts = [{ x: this.snakeX, y: this.snakeY }, ...this.segments.map((s) => ({ x: s.x, y: s.y }))];
        if (this.isPointEnclosedBySegments(enc.pillar.x, enc.pillar.y, playerPts)) {
          enc.pillar.hp = 0;
        }
      }

      if (enc.pillar.hp <= 0) {
        enc.pillar.broken = true;
        enc.phase = 'DUEL';
        enc.duelTimer = 0;
        enc.arenaRadius = enc.initialArenaRadius;

        // Clear all surrounding terrain obstacles for a pure open Duel Arena & save them to restore after Duel!
        enc.savedTerrain = [];
        const gcx = Math.floor(enc.gateX / CHUNK_SIZE);
        const gcy = Math.floor(enc.gateY / CHUNK_SIZE);
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const ch = this.chunks.get(`${gcx + dx},${gcy + dy}`);
            if (ch && ch.terrain.length > 0) {
              enc.savedTerrain.push({ chunkKey: ch.key, terrain: [...ch.terrain] });
              ch.terrain = [];
            }
          }
        }

        // Clear non-duel mobs & projectiles for a pure 1v1 True Snake Duel! (Dead mobs NEVER respawn!)
        this.enemies = [];
        this.projectiles = [];
        // Position Void Mirror Boss across the Duel Arena from player
        const oppA = Math.atan2(this.snakeY - enc.gateY, this.snakeX - enc.gateX) + Math.PI;
        b.x = enc.gateX + Math.cos(oppA) * 520;
        b.y = enc.gateY + Math.sin(oppA) * 520;
        b.angle = oppA + Math.PI;
        b.pathHistory = [];
        for (let i = 0; i < b.segments.length; i++) {
          b.segments[i].x = b.x - Math.cos(b.angle) * (i + 1) * SEGMENT_DISTANCE;
          b.segments[i].y = b.y - Math.sin(b.angle) * (i + 1) * SEGMENT_DISTANCE;
        }
        for (let i = 0; i < b.segments.length * 6; i++) {
          b.pathHistory.push({ x: b.x - Math.cos(b.angle) * i * 6, y: b.y - Math.sin(b.angle) * i * 6 });
        }
        sound.playBossAlarm();
        this.screenShake = 18;
        this.slashArcs.push({ x: enc.pillar.x, y: enc.pillar.y, angle: 0, radius: 260, life: 0.5, maxLife: 0.5, color: '#ef4444', fullCircle: true });
        this.actionBanner = {
          text: '⚔️ 包圍柱已破！真實貪吃蛇毒圈決戰！場景已清空，毒圈持續縮小（碰邊即死），以蛇身截斷對手獲勝！',
          color: '#ef4444',
          timer: 5.5,
          maxTimer: 5.5,
        };
      }
    }

    // 3. Void Mirror Serpent Steering AI
    let desiredAngle = b.angle;
    let wantBoost = false;

    if (enc.phase === 'GUARDING') {
      // Tightly orbit & guard its Void Pillar
      const orbitA = Math.atan2(b.y - enc.pillar.y, b.x - enc.pillar.x) + 0.55;
      const targetX = enc.pillar.x + Math.cos(orbitA) * 190;
      const targetY = enc.pillar.y + Math.sin(orbitA) * 190;
      desiredAngle = Math.atan2(targetY - b.y, targetX - b.x);
    } else if (enc.phase === 'REPAIRING_DECOY') {
      const dToDecoy = Math.hypot(enc.decoy.x - b.x, enc.decoy.y - b.y);
      if (dToDecoy > 110) {
        desiredAngle = Math.atan2(enc.decoy.y - b.y, enc.decoy.x - b.x);
        wantBoost = true;
      } else {
        // Orbit decoy while repairing it
        const orbitA = Math.atan2(b.y - enc.decoy.y, b.x - enc.decoy.x) + 0.65;
        desiredAngle = Math.atan2(enc.decoy.y + Math.sin(orbitA) * 110 - b.y, enc.decoy.x + Math.cos(orbitA) * 110 - b.x);
        enc.decoy.repairTimer -= dt;
        if (enc.decoy.repairTimer <= 0) {
          enc.decoy.broken = false;
          enc.decoy.hp = enc.decoy.maxHp;
          enc.phase = 'GUARDING';
          this.actionBanner = {
            text: '⚠️ 虛無鏡像修復了 X 干擾核心，正返回守護包圍柱！',
            color: '#f97316',
            timer: 3.0,
            maxTimer: 3.0,
          };
        }
      }
    } else if (enc.phase === 'DUEL') {
      enc.duelTimer += dt;
      // Suppress regular weapons during pure True Snake Duel!
      this.projectiles = [];

      // Battle-Royale Poison Ring shrinks steadily! Touching the ring = INSTANT DEATH!
      enc.arenaRadius = Math.max(240, enc.arenaRadius - 26 * dt);
      if (enc.duelTimer > 1.2 && distPlayerToGate >= enc.arenaRadius - SNAKE_HEAD_RADIUS * 0.45) {
        this.restoreVoidDuelTerrain(enc);
        this.actionBanner = {
          text: '☠️ 觸碰虛無毒圈邊界！即時陣亡！',
          color: '#ef4444',
          timer: 4.0,
          maxTimer: 4.0,
        };
        this.snakeShield = 0;
        this.snakeHp = 0;
        this.voidMirrorEncounter = null;
        return;
      }

      // ELITE SLITHER AI: 9-ray multi-step lookahead + predictive head-cutoff + aggressive coiling!
      const leadDist = Math.min(280, Math.hypot(this.snakeX - b.x, this.snakeY - b.y) * 0.62);
      const interceptX = this.snakeX + Math.cos(this.snakeAngle) * leadDist;
      const interceptY = this.snakeY + Math.sin(this.snakeAngle) * leadDist;

      let bestAngle = b.angle;
      let bestScore = -1e9;
      for (let k = -4; k <= 4; k++) {
        const candA = b.angle + k * 0.34;
        let score = 0;

        // Multi-step collision avoidance against player's body segments & arena wall
        for (const stepDist of [110, 230, 360]) {
          const sx = b.x + Math.cos(candA) * stepDist;
          const sy = b.y + Math.sin(candA) * stepDist;

          // Arena boundary avoidance
          const dGate = Math.hypot(sx - enc.gateX, sy - enc.gateY);
          if (dGate > enc.arenaRadius - 75) {
            score -= (dGate - (enc.arenaRadius - 75)) * 18;
          }

          // Player body segment danger avoidance (never recklessly crash into player's body!)
          for (let si = 0; si < this.segments.length; si++) {
            const seg = this.segments[si];
            const dSeg = Math.hypot(sx - seg.x, sy - seg.y);
            if (dSeg < 105) {
              score -= (105 - dSeg) * (stepDist === 110 ? 34 : 14);
            }
          }
        }

        // Aggressive head-cutoff & intercept reward
        const nextX = b.x + Math.cos(candA) * 180;
        const nextY = b.y + Math.sin(candA) * 180;
        const dIntercept = Math.hypot(nextX - interceptX, nextY - interceptY);
        score -= dIntercept * 1.45;

        // Slight preference for smooth steering when scores tie
        score -= Math.abs(k) * 4;

        if (score > bestScore) {
          bestScore = score;
          bestAngle = candA;
        }
      }
      desiredAngle = bestAngle;

      // Trigger AI Turbo Boost when lining up a lethal head-cutoff!
      const distHeadToIntercept = Math.hypot(b.x - interceptX, b.y - interceptY);
      if (b.boostCooldown > 0) b.boostCooldown -= dt;
      if (b.boostTimer > 0) {
        b.boostTimer -= dt;
        wantBoost = true;
      } else if (b.boostCooldown <= 0 && distHeadToIntercept > 140 && distHeadToIntercept < 440 && bestScore > -1500) {
        b.boostTimer = 1.05;
        b.boostCooldown = 2.6;
        wantBoost = true;
      }
    }

    // Apply turning-circle steering & advance Void Mirror Boss
    let diff = desiredAngle - b.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxStep = b.maxTurnRate * dt;
    b.angle += Math.abs(diff) <= maxStep ? diff : Math.sign(diff) * maxStep;

    const moveSpd = b.speed * (wantBoost ? 1.58 : 1.0);
    b.x += Math.cos(b.angle) * moveSpd * dt;
    b.y += Math.sin(b.angle) * moveSpd * dt;

    // Check if Boss touches the shrinking Poison Ring -> Boss dies, Player wins!
    if (enc.phase === 'DUEL') {
      const bGateD = Math.hypot(b.x - enc.gateX, b.y - enc.gateY);
      if (enc.duelTimer > 1.2 && bGateD >= enc.arenaRadius - 12) {
        this.restoreVoidDuelTerrain(enc);
        for (const ch of this.chunks.values()) {
          if (ch.structure?.id === enc.gateId) {
            ch.structure.cleared = true;
            ch.structure.name = `🌀 虛無域門（通往第 ${this.abyssFloor + 1} 大關・二周目入口）`;
          }
        }
        this.bossesDefeatedCount += 1;
        this.scrap += 1500;
        this.stats.scrapsGained += 1500;
        this.addExp(5000);
        sound.playBossDeath();
        this.screenShake = 24;
        this.slashArcs.push({ x: b.x, y: b.y, angle: 0, radius: 320, life: 0.65, maxLife: 0.65, color: '#facc15', fullCircle: true });
        this.actionBanner = {
          text: `👑 虛無鏡像撞入毒圈殲滅！域門已開啟：進入即可前往第 ${this.abyssFloor + 1} 大關（二周目）！`,
          color: '#facc15',
          timer: 6.0,
          maxTimer: 6.0,
        };
        this.voidMirrorEncounter = null;
        return;
      }
    }

    // Update Void Mirror Serpent exact path history & trailing body segments
    b.pathHistory.unshift({ x: b.x, y: b.y });
    const maxHist = b.segments.length * 10 + 40;
    if (b.pathHistory.length > maxHist) b.pathHistory.length = maxHist;

    let histIdx = 0;
    let accum = 0;
    for (let i = 0; i < b.segments.length; i++) {
      const targetDist = (i + 1) * SEGMENT_DISTANCE;
      while (histIdx < b.pathHistory.length - 1 && accum < targetDist) {
        const p0 = b.pathHistory[histIdx];
        const p1 = b.pathHistory[histIdx + 1];
        accum += Math.hypot(p1.x - p0.x, p1.y - p0.y);
        histIdx++;
      }
      const pt = b.pathHistory[Math.min(histIdx, b.pathHistory.length - 1)];
      if (pt) {
        b.segments[i].x = pt.x;
        b.segments[i].y = pt.y;
      }
    }

    // 4. DUEL Win / Lose Detection (True Slither Rules: body blocks head OR encirclement!)
    if (enc.phase === 'DUEL' && enc.duelTimer > 1.2) {
      // Check WIN: Boss head hits ANY of player's body segments!
      let playerWon = false;
      for (const seg of this.segments) {
        if (Math.hypot(b.x - seg.x, b.y - seg.y) <= SNAKE_BODY_RADIUS + 20) {
          playerWon = true;
          break;
        }
      }
      // Or player encircles Boss's head!
      if (!playerWon) {
        const playerPts = [{ x: this.snakeX, y: this.snakeY }, ...this.segments.map((s) => ({ x: s.x, y: s.y }))];
        if (this.isPointEnclosedBySegments(b.x, b.y, playerPts)) {
          playerWon = true;
        }
      }

      if (playerWon) {
        this.restoreVoidDuelTerrain(enc);
        for (const ch of this.chunks.values()) {
          if (ch.structure?.id === enc.gateId) {
            ch.structure.cleared = true;
            ch.structure.name = `🌀 虛無域門（通往第 ${this.abyssFloor + 1} 大關・二周目入口）`;
          }
        }
        this.bossesDefeatedCount += 1;
        this.scrap += 1500;
        this.stats.scrapsGained += 1500;
        this.addExp(5000);
        sound.playBossDeath();
        this.screenShake = 24;
        this.slashArcs.push({ x: b.x, y: b.y, angle: 0, radius: 320, life: 0.65, maxLife: 0.65, color: '#facc15', fullCircle: true });
        this.actionBanner = {
          text: `👑 虛無鏡像擊破！域門已開啟：進入域門可前往第 ${this.abyssFloor + 1} 大關（二周目增怪增血）！`,
          color: '#facc15',
          timer: 6.0,
          maxTimer: 6.0,
        };
        this.voidMirrorEncounter = null;
        return;
      }

      // Check LOSE: Player head hits ANY of Boss's body segments OR Boss encircles player!
      let playerLost = false;
      for (const seg of b.segments) {
        if (Math.hypot(this.snakeX - seg.x, this.snakeY - seg.y) <= SNAKE_HEAD_RADIUS + 14) {
          playerLost = true;
          break;
        }
      }
      if (!playerLost) {
        const bossPts = [{ x: b.x, y: b.y }, ...b.segments];
        if (this.isPointEnclosedBySegments(this.snakeX, this.snakeY, bossPts)) {
          playerLost = true;
        }
      }

      if (playerLost) {
        this.restoreVoidDuelTerrain(enc);
        this.actionBanner = {
          text: '💀 遭虛無鏡像截斷／包圍！貪吃蛇決戰敗北！',
          color: '#ef4444',
          timer: 4.0,
          maxTimer: 4.0,
        };
        this.snakeShield = 0;
        this.snakeHp = 0;
        this.voidMirrorEncounter = null;
      }
    }
  }

  private restoreVoidDuelTerrain(enc: NonNullable<GameEngine['voidMirrorEncounter']>) {
    for (const saved of enc.savedTerrain) {
      const ch = this.chunks.get(saved.chunkKey);
      if (ch) {
        ch.terrain = saved.terrain;
      }
    }
    enc.savedTerrain = [];
  }

  private drawVoidMirrorEncounter(ctx: CanvasRenderingContext2D) {
    const enc = this.voidMirrorEncounter;
    if (!enc) return;

    const time = performance.now() / 1000;
    ctx.save();

    // 1. Shrinking Lethal Poison Ring during DUEL (Battle-Royale style!)
    if (enc.phase === 'DUEL') {
      // Toxic lethal haze outside arenaRadius
      ctx.save();
      ctx.beginPath();
      ctx.arc(enc.gateX, enc.gateY, enc.initialArenaRadius + 1400, 0, Math.PI * 2);
      ctx.arc(enc.gateX, enc.gateY, enc.arenaRadius, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.34)';
      ctx.fill('evenodd');
      ctx.restore();

      // Pulsing lethal crimson-violet poison border
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(enc.gateX, enc.gateY, enc.arenaRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.setLineDash([20, 14]);
      ctx.beginPath();
      ctx.arc(enc.gateX, enc.gateY, enc.arenaRadius - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Poison ring warning label above player
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        `☠️ 虛無毒圈縮小中：半徑 ${Math.round(enc.arenaRadius)}m（觸碰邊界即死）`,
        this.snakeX,
        this.snakeY - 56
      );
    }

    // 2. Void Encirclement Pillar (at gate center)
    if (!enc.pillar.broken) {
      const p = enc.pillar;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.shielded ? 'rgba(168, 85, 247, 0.25)' : 'rgba(239, 68, 68, 0.30)';
      ctx.strokeStyle = p.shielded ? '#c084fc' : '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + (p.shielded ? 18 : 6) + Math.sin(time * 5) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pillar core hex
      ctx.fillStyle = p.shielded ? '#581c87' : '#dc2626';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + time * 0.6;
        const rx = Math.cos(a) * p.radius * 0.72;
        const ry = Math.sin(a) * p.radius * 0.72;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        p.shielded ? '🛡️ 虛無包圍柱（鏡像守護無敵中）' : `⚡ 虛無包圍柱（破防！快破壞 ${Math.ceil(p.hp)}）`,
        0,
        -p.radius - 26
      );
      ctx.restore();
    }

    // 3. X-Artifact Decoy (1 biome away)
    if (enc.phase !== 'DUEL' && !enc.decoy.broken) {
      const d = enc.decoy;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.strokeStyle = '#facc15';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, d.radius + Math.sin(time * 6) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bold glowing "X" emblem
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, -16);
      ctx.lineTo(16, 16);
      ctx.moveTo(16, -16);
      ctx.lineTo(-16, 16);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🎯 【X 干擾核心】破壞以引開鏡像 (${Math.ceil(d.hp)})`, 0, -d.radius - 14);
      ctx.restore();
    }

    // 4. Directional Waypoint Arrow around Player pointing to X-Artifact or Vulnerable Pillar
    if (enc.phase === 'GUARDING' || enc.phase === 'REPAIRING_DECOY') {
      const target = enc.phase === 'GUARDING' ? enc.decoy : enc.pillar;
      const dx = target.x - this.snakeX;
      const dy = target.y - this.snakeY;
      const dist = Math.hypot(dx, dy);
      if (dist > 260) {
        const ang = Math.atan2(dy, dx);
        const ax = this.snakeX + Math.cos(ang) * 145;
        const ay = this.snakeY + Math.sin(ang) * 145;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = enc.phase === 'GUARDING' ? '#facc15' : '#ef4444';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-10, -11);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-10, 11);
        ctx.closePath();
        ctx.fill();
        ctx.rotate(-ang);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          enc.phase === 'GUARDING' ? `X核心 ${Math.round(dist)}m` : `虛無柱 ${Math.round(dist)}m`,
          0,
          -18
        );
        ctx.restore();
      }
    }

    // 5. Render Void Mirror Serpent (Dark Obsidian + Crimson/Violet Mirrored Player Snake)
    const b = enc.boss;
    // Draw body segments tail-to-head
    for (let i = b.segments.length - 1; i >= 0; i--) {
      const seg = b.segments[i];
      const frac = 1 - i / b.segments.length;
      const r = 13 + frac * 7;
      ctx.fillStyle = i % 2 === 0 ? '#1e0b2e' : '#2e1038';
      ctx.strokeStyle = i % 3 === 0 ? '#ef4444' : '#a855f7';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing crimson spine node
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(seg.x, seg.y, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Void Mirror Head
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = '#0f0518';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-14, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Crimson Mirror Eyes
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(8, -8, 4.5, 0, Math.PI * 2);
    ctx.arc(8, 8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9, -8, 1.8, 0, Math.PI * 2);
    ctx.arc(9, 8, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Boss Nameplate
    ctx.fillStyle = '#f43f5e';
    ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      enc.phase === 'DUEL'
        ? '👑 虛無鏡像蛇王（貪吃蛇決戰：用蛇身截斷他！）'
        : enc.phase === 'REPAIRING_DECOY'
        ? '⚠️ 虛無鏡像（分心修復 X 核心中）'
        : '👁️ 虛無鏡像（守護包圍柱中）',
      b.x,
      b.y - 38
    );

    ctx.restore();
  }

  private drawBattlefieldEvents(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // 1. Energy Relay Capture Zone
    if (this.activeRelay) {
      const r = this.activeRelay;
      const pulse = 0.8 + Math.sin(performance.now() * 0.008) * 0.2;
      ctx.save();
      ctx.translate(r.x, r.y);

      // Outer pulsing ring
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.75 * pulse;
      ctx.beginPath();
      ctx.arc(0, 0, r.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Fill area
      ctx.fillStyle = 'rgba(34, 211, 238, 0.12)';
      ctx.fill();

      // Progress arc
      if (r.progress > 0) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(0, 0, r.radius - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r.progress);
        ctx.stroke();
      }

      // Label
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ 能源中繼塔 ${Math.round(r.progress * 100)}% (${Math.ceil(r.timeLeft)}s)`, 0, -r.radius - 10);
      ctx.restore();
    }

    // 1b. Meteorite Crystal Vein (星隕秘寶礦脈)
    if (this.activeMeteorVein) {
      const mv = this.activeMeteorVein;
      const pct = Math.max(0, mv.hp / mv.maxHp);
      ctx.save();
      ctx.translate(mv.x, mv.y);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, mv.radius + 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Faceted golden meteorite crystal
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + performance.now() * 0.001;
        const rad = k % 2 === 0 ? mv.radius : mv.radius * 0.72;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`☄️ 星隕礦脈 ${Math.round(pct * 100)}% (${Math.ceil(mv.timeLeft)}s)`, 0, -mv.radius - 22);
      ctx.restore();
    }

    // 1c. Void Rift Surge (虛空裂隙)
    if (this.activeVoidRift) {
      const vr = this.activeVoidRift;
      ctx.save();
      ctx.translate(vr.x, vr.y);
      ctx.fillStyle = 'rgba(192, 132, 252, 0.16)';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, vr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (vr.progress > 0) {
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, vr.radius - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * vr.progress);
        ctx.stroke();
      }
      ctx.fillStyle = '#f5d0fe';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🌀 虛空裂隙封印 ${Math.round(vr.progress * 100)}% (${Math.ceil(vr.timeLeft)}s)`, 0, -vr.radius - 10);
      ctx.restore();
    }

    // 1d. Astral Overcharge Leyline (星穹超頻地脈)
    if (this.activeLeyline) {
      const ly = this.activeLeyline;
      ctx.save();
      ctx.translate(ly.x, ly.y);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.15)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, ly.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      if (ly.progress > 0) {
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, ly.radius - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ly.progress);
        ctx.stroke();
      }
      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`⚡ 星穹超頻地脈 ${Math.round(ly.progress * 100)}% (${Math.ceil(ly.timeLeft)}s)`, 0, -ly.radius - 10);
      ctx.restore();
    }

    // 2. Ion Storm Telegraphed Strike Zones
    for (const zone of this.ionStrikes) {
      const progress = 1 - Math.max(0, zone.timer / zone.maxTimer);
      ctx.save();
      ctx.translate(zone.x, zone.y);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, zone.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Expanding inner warning fill
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, zone.radius * progress, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Bounty Anomaly & Elemental Status Indicators on Enemies
    for (const e of this.enemies) {
      if (e.isBounty) {
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 12 + Math.sin(performance.now() * 0.015) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`💎 懸賞 ${Math.ceil(e.bountyTimer || 0)}s`, e.x, e.y - e.radius - 16);
        ctx.restore();
      }
      // Elemental marks (small colored orbs above enemy)
      const marks: string[] = [];
      if (e.frostTimer && e.frostTimer > 0) marks.push('#38bdf8');
      if (e.burnTimer > 0) marks.push('#f97316');
      if (e.shockTimer && e.shockTimer > 0) marks.push('#c084fc');
      if (e.corrodeTimer && e.corrodeTimer > 0) marks.push('#4ade80');
      if (e.vulnerableTimer && e.vulnerableTimer > 0) marks.push('#f43f5e');
      if (marks.length > 0) {
        const startX = e.x - ((marks.length - 1) * 9) / 2;
        marks.forEach((col, idx) => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(startX + idx * 9, e.y - e.radius - 6, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }

    ctx.restore();
  }

  private drawTacticalCombatFX(ctx: CanvasRenderingContext2D) {
    ctx.save();

    // 0. Brawl-Stars Style Hold-to-Aim TRUE Actual Damage Range Preview + 3-Bar Ammo Arc!
    ctx.save();
    ctx.translate(this.snakeX, this.snakeY);
    const armed = this.armedCard;
    const aiming = (this.isBulletTimeAiming || (this.isTouchAimActive && this.touchAimDragged)) && !this.isTouchAimCancelled;
    const angle = this.aimAngle;

    if (aiming) {
      const col = armed ? armed.color : '#38bdf8';
      ctx.save();

      if (!armed) {
        // Exact Basic Attack Preview: 705px single-lane heavy burst corridor (half-width 15px) + 155px melee cleave arc
        ctx.rotate(angle);
        const len = 705;
        const halfW = 15;
        const grad = ctx.createLinearGradient(28, 0, len, 0);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.38)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
        ctx.fillStyle = grad;
        ctx.fillRect(28, -halfW, len - 28, halfW * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.lineWidth = 2.2;
        ctx.strokeRect(28, -halfW, len - 28, halfW * 2);

        // Center bullet-stream guide line
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
        ctx.setLineDash([10, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(28, 0);
        ctx.lineTo(len, 0);
        ctx.stroke();
        ctx.setLineDash([]);

        // Close-range melee cleave arc (155px, ±0.85 rad)
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 155, -0.85, 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (armed.kind === 'VOLLEY') {
        // Exact 3-Wave Railgun fan: ±0.35 rad, 660px true projectile travel distance
        ctx.rotate(angle);
        const range = 660;
        const halfSpread = 0.35;
        ctx.fillStyle = `${col}2e`;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.arc(0, 0, range, -halfSpread, halfSpread);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Draw exact projectile lane lines
        const perWave = 5 + armed.tier * 2;
        ctx.strokeStyle = `${col}88`;
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 1.2;
        for (let i = 0; i < perWave; i++) {
          const off = ((i / (perWave - 1)) - 0.5) * (halfSpread * 2);
          ctx.beginPath();
          ctx.moveTo(28, 0);
          ctx.lineTo(Math.cos(off) * range, Math.sin(off) * range);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      } else if (armed.kind === 'PLASMA') {
        // Lobbed Parabolic Wall-Passing Cluster Nuke Preview (可穿牆投擲核彈!)
        const aoe = 175 + armed.tier * 55;
        let throwDist = 420;
        if (this.mousePos && this.controlMode === 'PC') {
          throwDist = Math.max(150, Math.min(580, Math.hypot(this.mousePos.x - this.snakeX, this.mousePos.y - this.snakeY)));
        }

        ctx.save();
        ctx.rotate(angle);
        // Parabolic throw trajectory arc (dashed, shows it arcs OVER walls!)
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.quadraticCurveTo(throwDist * 0.5, -Math.min(115, throwDist * 0.25), throwDist, 0);
        ctx.stroke();
        ctx.setLineDash([]);

        // Exact landing blast circle
        ctx.fillStyle = `${col}33`;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(throwDist, 0, aoe, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Secondary cluster scatter ring
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(throwDist, 0, aoe + 85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (armed.kind === 'TESLA') {
        // Exact 820px lightning lock-on radius + (280 + tier*55) shockwave ring + live target lock lines!
        const lockRange = 820;
        const shockR = 280 + armed.tier * 55;

        ctx.strokeStyle = `${col}88`;
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, lockRange, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = `${col}22`;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, shockR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Preview exact locked targets inside 820px
        const targets = [...this.enemies]
          .filter((e) => Math.hypot(e.x - this.snakeX, e.y - this.snakeY) < lockRange)
          .sort((a, b) => Math.hypot(a.x - this.snakeX, a.y - this.snakeY) - Math.hypot(b.x - this.snakeX, b.y - this.snakeY));
        const branches = Math.min(targets.length, 2 + armed.tier);
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 2.2;
        for (let b = 0; b < branches; b++) {
          const tx = targets[b].x - this.snakeX;
          const ty = targets[b].y - this.snakeY;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(tx, ty, targets[b].radius + 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (armed.kind === 'CRYO') {
        // Exact ice shard fan (±0.525 rad, 760px) + instant freeze & shatter circle (380 + tier*60)
        const freezeR = 380 + armed.tier * 60;
        ctx.fillStyle = 'rgba(125, 211, 252, 0.16)';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, freezeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.rotate(angle);
        const shardRange = 760;
        const halfSpread = 0.525;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(26, 0);
        ctx.arc(0, 0, shardRange, -halfSpread, halfSpread);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (armed.kind === 'FLAME') {
        // Exact twin-spiral flame cone (±0.625 rad, 540px) + inner flame arc (260 + tier*45)
        ctx.rotate(angle);
        const flameRange = 540;
        const halfSpread = 0.625;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.arc(0, 0, flameRange, -halfSpread, halfSpread);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const innerR = 260 + armed.tier * 45;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, innerR, -halfSpread, halfSpread);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (armed.kind === 'GRAVITY') {
        // Exact Black Hole center at 230px ahead + exact collapse radius (320 + tier*65)
        const fx = Math.cos(angle) * 230;
        const fy = Math.sin(angle) * 230;
        const r = 320 + armed.tier * 65;
        ctx.strokeStyle = `${col}99`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(fx, fy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(192, 132, 252, 0.24)';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(fx, fy, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (armed.kind === 'COMBO_THERMAL') {
        const fx = Math.cos(angle) * 180;
        const fy = Math.sin(angle) * 180;
        const r = 340;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.26)';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(fx, fy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (armed.kind === 'COMBO_ORBITAL') {
        ctx.rotate(angle);
        const range = 1150;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(32, 0);
        ctx.arc(0, 0, range, -0.18, 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (armed.kind === 'COMBO_STORM') {
        const r = 360;
        ctx.fillStyle = 'rgba(232, 121, 249, 0.24)';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Subtle resting direction indicator when not holding left-click
      ctx.save();
      ctx.rotate(angle);
      const coneLen = armed ? 220 : 160;
      const coneSpread = armed ? 0.22 : 0.14;
      const aimGrad = ctx.createLinearGradient(28, 0, coneLen, 0);
      aimGrad.addColorStop(0, armed ? `${armed.color}44` : 'rgba(56, 189, 248, 0.18)');
      aimGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aimGrad;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.arc(0, 0, coneLen, -coneSpread, coneSpread);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (armed) {
      ctx.fillStyle = armed.color;
      ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        aiming
          ? `🎯 瞄準中【${armed.icon} ${armed.name}】放開左鍵發射！（右鍵取消）`
          : `🎯 ${armed.icon} ${armed.name}（剩 ${armed.usesLeft} 次 · 長按左鍵瞄準範圍）`,
        0,
        -SNAKE_HEAD_RADIUS - 16
      );
    }

    // Subtle green healing pulse ring while out-of-combat auto-healing
    if (this.isAutoHealing) {
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 10 + Math.sin(performance.now() * 0.01) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3-Bar Brawl-Stars Ammo Meter right below snake head!
    const barW = 16;
    const barGap = 4;
    const totalW = barW * 3 + barGap * 2;
    const startX = -totalW / 2;
    const barY = SNAKE_HEAD_RADIUS + 14;
    for (let b = 0; b < 3; b++) {
      const fill = Math.max(0, Math.min(1, this.ammo - b));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(startX + b * (barW + barGap), barY, barW, 5);
      ctx.fillStyle = fill >= 1 ? '#f97316' : '#fbbf2488';
      ctx.fillRect(startX + b * (barW + barGap), barY, barW * fill, 5);
    }
    ctx.restore();

    // 0.25 Encirclement Ring Filled Energy Polygon Flash!
    if (this.encircleFlash && this.encircleFlash.points.length >= 3) {
      const t = Math.max(0, this.encircleFlash.life / this.encircleFlash.maxLife);
      ctx.save();
      ctx.beginPath();
      this.encircleFlash.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
      ctx.fillStyle = `rgba(250, 204, 21, ${0.34 * t})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.95 * t})`;
      ctx.lineWidth = 6 * t + 2;
      ctx.stroke();
      ctx.restore();
    }

    // 0.3 Active Black Hole Vortex Visuals
    for (const bh of this.blackHoles) {
      const t = Math.max(0, bh.life / bh.maxLife);
      ctx.save();
      ctx.translate(bh.x, bh.y);
      const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, bh.radius);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.95)');
      grad.addColorStop(0.28, 'rgba(168, 85, 247, 0.55)');
      grad.addColorStop(0.7, 'rgba(192, 132, 252, 0.16)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 3;
      const spin = performance.now() * 0.006;
      ctx.beginPath();
      ctx.arc(0, 0, bh.radius * (0.35 + t * 0.45), spin, spin + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    }

    // 0.5 Active Tactical Stance Ring Aura around Snake Head
    const stanceColor = this.tacticalStance === 'ASSAULT' ? '#f43f5e' : this.tacticalStance === 'AEGIS' ? '#38bdf8' : '#c084fc';
    ctx.save();
    ctx.translate(this.snakeX, this.snakeY);
    ctx.strokeStyle = stanceColor;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.45;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 1. Dodge Afterimages
    for (const img of this.dodgeAfterimages) {
      ctx.save();
      ctx.translate(img.x, img.y);
      ctx.rotate(img.angle);
      ctx.globalAlpha = Math.max(0, img.alpha * 0.55);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Block / Perfect Parry Aegis Shield
    if (this.isBlocking || this.parryFlashTimer > 0) {
      const aegisBonus = this.tacticalStance === 'AEGIS' ? 0.1 : 0;
      const isParryWindow = this.blockHoldTime <= this.PARRY_WINDOW + aegisBonus || this.parryFlashTimer > 0;
      ctx.save();
      ctx.translate(this.snakeX, this.snakeY);
      ctx.rotate(this.snakeAngle);
      ctx.strokeStyle = isParryWindow ? '#facc15' : '#60a5fa';
      ctx.lineWidth = isParryWindow ? 6 : 4;
      ctx.shadowColor = isParryWindow ? '#facc15' : '#38bdf8';
      ctx.shadowBlur = isParryWindow ? 22 : 12;
      ctx.beginPath();
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 26, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.stroke();

      ctx.globalAlpha = 0.18;
      ctx.fillStyle = isParryWindow ? '#facc15' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 26, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Arc Slash & Pulse Rings
    for (const arc of this.slashArcs) {
      const t = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.translate(arc.x, arc.y);
      ctx.globalAlpha = t * 0.85;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.fullCircle ? 14 * t + 4 : 18 * t + 4;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 0;
      ctx.beginPath();
      if (arc.fullCircle) {
        ctx.arc(0, 0, arc.radius * (1.15 - t * 0.25), 0, Math.PI * 2);
      } else {
        ctx.arc(0, 0, arc.radius, arc.angle - Math.PI * 0.6, arc.angle + Math.PI * 0.6);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Overdrive Golden Aura when active
    if (this.overdriveActiveTimer > 0) {
      ctx.save();
      ctx.translate(this.snakeX, this.snakeY);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 34 + Math.sin(performance.now() * 0.02) * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawTacticalOverlay(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.save();

    // Directional Red Screen-Border Glow (沿受擊螢幕邊緣拉長亮紅，只亮指向攻擊來源的那一側)
    if (this.directionalHits.length > 0) {
      const cx = width / 2;
      const cy = height / 2;
      const minDim = Math.min(width, height);
      const maxDim = Math.max(width, height);
      for (const hit of this.directionalHits) {
        const ratio = Math.min(1, hit.timer / hit.maxTimer);
        const alpha = Math.min(1, ratio * hit.intensity);
        const cosA = Math.cos(hit.angle);
        const sinA = Math.sin(hit.angle);

        // Project ray from screen center to exact viewport border intersection
        const tx = Math.abs(cosA) > 1e-4 ? (cosA > 0 ? width - cx : -cx) / cosA : Infinity;
        const ty = Math.abs(sinA) > 1e-4 ? (sinA > 0 ? height - cy : -cy) / sinA : Infinity;
        const tEdge = Math.min(Math.abs(tx), Math.abs(ty));
        const edgeX = cx + cosA * tEdge;
        const edgeY = cy + sinA * tEdge;
        const isHorizontalEdge = Math.abs(ty) < Math.abs(tx);

        // 1. Elongated directional red edge glow stretched along the hit border
        ctx.save();
        ctx.translate(edgeX, edgeY);
        ctx.scale(isHorizontalEdge ? 1.75 : 0.72, isHorizontalEdge ? 0.72 : 1.75);
        const glowRadius = minDim * 0.36;
        const dirGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowRadius);
        dirGrad.addColorStop(0, `rgba(239, 68, 68, ${0.78 * alpha})`);
        dirGrad.addColorStop(0.5, `rgba(220, 38, 38, ${0.32 * alpha})`);
        dirGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = dirGrad;
        ctx.beginPath();
        ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. Wide, elongated directional red screen border along the attacker's side
        const borderRadius = maxDim * 0.44;
        const borderGrad = ctx.createRadialGradient(edgeX, edgeY, 0, edgeX, edgeY, borderRadius);
        borderGrad.addColorStop(0, `rgba(255, 45, 45, ${1.0 * alpha})`);
        borderGrad.addColorStop(0.6, `rgba(239, 68, 68, ${0.68 * alpha})`);
        borderGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.strokeStyle = borderGrad;
        ctx.lineWidth = 26 * ratio + 8;
        ctx.strokeRect(0, 0, width, height);
      }
    }

    // Animated Rainbow Border Aura during Rainbow Godmode!
    if (this.rainbowGodTimer > 0) {
      const hue = (performance.now() * 0.25) % 360;
      ctx.strokeStyle = `hsla(${hue}, 95%, 60%, 0.9)`;
      ctx.lineWidth = 12;
      ctx.strokeRect(0, 0, width, height);
    }

    // Golden edge vignette during Overdrive Burst or cyan during Bullet-Time / True Hold-Aiming
    if (this.overdriveActiveTimer > 0 || this.slowMoTimer > 0 || this.isBulletTimeAiming) {
      const grad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, this.overdriveActiveTimer > 0 ? 'rgba(250, 204, 21, 0.25)' : 'rgba(56, 189, 248, 0.26)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      if (this.isBulletTimeAiming) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '800 13px "Microsoft JhengHei", sans-serif';
        ctx.fillStyle = '#7dd3fc';
        ctx.shadowColor = '#0284c7';
        ctx.shadowBlur = 10;
        ctx.fillText('⏱️ 子彈時間 · 放開左鍵發射（右鍵取消）', width / 2, 34);
        ctx.restore();
      }
    }

    // Live Resonance Chain Counter (right side)
    if (this.comboCount >= 2) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.font = 'italic 900 44px "Segoe UI", "Microsoft JhengHei", sans-serif';
      ctx.fillStyle = this.comboCount >= 50 ? '#facc15' : '#38bdf8';
      ctx.shadowColor = this.comboCount >= 50 ? '#f59e0b' : '#0284c7';
      ctx.shadowBlur = 16;
      ctx.fillText(`${this.comboCount} HIT`, width - 36, height * 0.34);
      ctx.font = '700 15px "Microsoft JhengHei", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.shadowBlur = 0;
      ctx.fillText(this.comboCount >= 50 ? '極限共振！！' : 'RESONANCE CHAIN', width - 36, height * 0.34 + 24);
      ctx.restore();
    }

    // Center-top Action Banner (auto-scales font size so it never overflows narrow screens!)
    if (this.actionBanner && this.actionBanner.timer > 0 && !this.isDying) {
      const alpha = Math.min(1, this.actionBanner.timer * 2.5);
      const bannerFontPx = Math.min(28, Math.max(15, Math.floor(width / 28)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = `italic 900 ${bannerFontPx}px "Microsoft JhengHei", sans-serif`;
      ctx.fillStyle = this.actionBanner.color;
      ctx.shadowColor = this.actionBanner.color;
      ctx.shadowBlur = 12;
      ctx.fillText(this.actionBanner.text, width / 2, height * 0.22, width - 32);
      ctx.restore();
    }

    // Cinematic Death Meltdown Overlay & Smooth Fade-Out to Home Screen!
    if (this.isDying) {
      const progress = 1 - Math.max(0, this.deathAnimTimer / this.deathAnimDuration);
      // Deep crimson meltdown vignette
      const vGrad = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.12, width / 2, height / 2, Math.max(width, height) * 0.72);
      vGrad.addColorStop(0, `rgba(127, 29, 29, ${0.15 + progress * 0.35})`);
      vGrad.addColorStop(1, `rgba(15, 2, 6, ${0.55 + progress * 0.45})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, width, height);

      // Final smooth black fade-out over the last 35% of the death animation
      if (progress > 0.62) {
        const fade = Math.min(1, (progress - 0.62) / 0.38);
        ctx.fillStyle = `rgba(2, 6, 23, ${fade})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Center Meltdown Status Banner
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'italic 900 34px "Microsoft JhengHei", sans-serif';
      ctx.fillStyle = '#fca5a5';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 22;
      ctx.fillText('⚠️ 機體核心解體 · 潛航終止', width / 2, height * 0.46);

      ctx.font = '700 15px "Microsoft JhengHei", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.shadowBlur = 6;
      ctx.fillText(
        `已自動回收 +${this.scrap} 零件與戰績，${Math.max(0, this.deathAnimTimer).toFixed(1)} 秒後返回星港首頁...`,
        width / 2,
        height * 0.46 + 34
      );
      ctx.restore();
    }

    ctx.restore();
  }

  private drawBossScreenHealthBar(ctx: CanvasRenderingContext2D, width: number, height: number) {
    if (!this.currentBoss || this.currentBoss.hp <= 0) return;

    const boss = this.currentBoss;
    const maxHp = boss.maxHp;
    const currentHp = Math.max(0, boss.hp);
    const singleLayer = maxHp / 10;
    const layer = Math.min(10, Math.max(1, Math.ceil(currentHp / singleLayer)));
    const layerHp = currentHp - (layer - 1) * singleLayer;
    const layerPercent = Math.max(0, Math.min(1, layerHp / singleLayer));

    // 10 distinct layer colors (10 layers stacked)
    const LAYER_COLORS = [
      '#991b1b', // Layer 1: Dark Red
      '#ef4444', // Layer 2: Crimson
      '#f97316', // Layer 3: Orange
      '#eab308', // Layer 4: Yellow
      '#84cc16', // Layer 5: Lime
      '#10b981', // Layer 6: Emerald
      '#38bdf8', // Layer 7: Sky Blue
      '#06b6d4', // Layer 8: Cyan
      '#a855f7', // Layer 9: Purple
      '#f59e0b', // Layer 10: Radiant Aurora Gold
    ];

    const curColor = LAYER_COLORS[layer - 1];
    const underColor = layer > 1 ? LAYER_COLORS[layer - 2] : '#1e293b';

    const barW = Math.min(680, width * 0.82);
    const barH = 18;
    const barX = (width - barW) / 2;
    const barY = 22;

    ctx.save();

    // Subtle dark backdrop box
    ctx.fillStyle = 'rgba(6, 11, 24, 0.90)';
    ctx.fillRect(barX - 8, barY - 24, barW + 80, barH + 34);
    ctx.strokeStyle = curColor + '88';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(barX - 8, barY - 24, barW + 80, barH + 34);

    // Boss Name & Subtitle
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    const bossTitle = boss.isBionicBoss
      ? `🧬 仿生巨獸 BOSS: ${boss.displayName || '原初仿生利維坦'}`
      : boss.displayName
      ? `⚠️ 幾何巨神 BOSS: ${boss.displayName}`
      : boss.type === 'boss_tesseract'
      ? '⚠️ BOSS: 超維泰坦·幾何巨擘'
      : boss.type === 'boss_icosahedron'
      ? '⚠️ BOSS: 二十面晶體仲裁者'
      : boss.type === 'boss_hyper_ring'
      ? '⚠️ BOSS: 星環軌道矩陣·環神'
      : boss.type === 'boss_prism_monolith'
      ? '⚠️ BOSS: 多稜鏡光塔·審判方碑'
      : boss.type === 'boss_world_eater'
      ? '⚠️ BOSS: 終焉星蝕·萬象幾何原初巨神'
      : '⚠️ BOSS: 虛空湮滅星核·主宰';
    const bossLocked = this.bossLockedIds.has(boss.id);
    const breakCritLeft = this.bossBreakCritTimer[boss.id] || 0;
    const statusSuffix = bossLocked
      ? ' 🔒【鎖血護盾！包圍紅柱破防】'
      : breakCritLeft > 0
      ? ` 💥【破防必爆 ×2.5 (${breakCritLeft.toFixed(1)}s)】`
      : ' [10層超維防護壁]';
    ctx.fillStyle = bossLocked ? '#fda4af' : breakCritLeft > 0 ? '#fde047' : '#ffffff';
    ctx.fillText(`${bossTitle}${statusSuffix}`, barX, barY - 8);

    // Right side: Remaining Total HP
    ctx.textAlign = 'right';
    ctx.fillStyle = curColor;
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${Math.round(currentHp)} / ${maxHp}`, barX + barW, barY - 8);

    // Frame
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, barH);

    // Underlying next-layer bar (shows what's underneath as current drains)
    ctx.fillStyle = underColor;
    ctx.fillRect(barX + 2, barY + 2, barW - 4, barH - 4);

    // Current layer bar
    ctx.fillStyle = curColor;
    ctx.fillRect(barX + 2, barY + 2, (barW - 4) * layerPercent, barH - 4);

    // White leading edge spark
    if (layerPercent > 0.01) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(barX + 2 + (barW - 4) * layerPercent - 3, barY + 1, 3, barH - 2);
    }

    // 10 Layer Tick Division Lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 1.2;
    for (let t = 1; t < 10; t++) {
      const tx = barX + (barW / 10) * t;
      ctx.beginPath();
      ctx.moveTo(tx, barY);
      ctx.lineTo(tx, barY + barH);
      ctx.stroke();
    }

    // Layer Count Badge (e.g., x10 ~ x1)
    const badgeW = 56;
    const badgeH = 26;
    const badgeX = barX + barW + 10;
    const badgeY = barY - 4;

    ctx.fillStyle = curColor;
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(badgeX, badgeY, badgeW, badgeH);

    // Animated glow pulse on layer break
    if (this.bossLayerBreakTimer > 0) {
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 18;
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`x${layer}`, badgeX + badgeW / 2, badgeY + badgeH / 2);

    ctx.restore();
  }

  private drawMuzzleFlashes(ctx: CanvasRenderingContext2D) {
    for (const mf of this.muzzleFlashes) {
      const progress = mf.life / mf.maxLife; // 1 down to 0
      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.angle);

      const r = mf.size * progress;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = mf.color;
      ctx.shadowBlur = 16;

      switch (mf.turretType) {
        case 'GATLING': {
          // Sharp dynamic 6-ray starburst
          ctx.strokeStyle = mf.color;
          ctx.lineWidth = 2.5 * progress;
          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const ang = (a / 6) * Math.PI * 2;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(ang) * r * 1.5, Math.sin(ang) * r * 1.5);
          }
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'LASER': {
          // Intense blooming lens flare & cross diffraction
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3 * progress;
          ctx.beginPath();
          ctx.moveTo(-r * 2, 0);
          ctx.lineTo(r * 2.5, 0);
          ctx.moveTo(0, -r * 0.8);
          ctx.lineTo(0, r * 0.8);
          ctx.stroke();

          ctx.fillStyle = mf.color;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'FLAME': {
          // Billowing fiery plasma flare
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(r * 0.8, 0, r * 1.2, -Math.PI * 0.4, Math.PI * 0.4);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(r * 0.3, 0, r * 0.6, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'PLASMA': {
          // Concentric shockwave ring + core blast
          ctx.strokeStyle = mf.color;
          ctx.lineWidth = 3.5 * progress;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#f3e8ff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'TESLA': {
          // High-voltage electric corona sparks
          ctx.strokeStyle = '#06b6d4';
          ctx.lineWidth = 2 * progress;
          ctx.beginPath();
          for (let s = 0; s < 4; s++) {
            const sang = (s / 4) * Math.PI * 2 + Math.random() * 0.3;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(sang) * r * 1.6, Math.sin(sang) * r * 1.6);
          }
          ctx.stroke();
          break;
        }

        default: {
          ctx.fillStyle = mf.color;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private drawArena(ctx: CanvasRenderingContext2D, _isBossWave: boolean = false) {
    // Seamless, GPU-safe Full-Viewport Biome Ground Wash + Camera-Centered 5x5 Chunk Terrain Coverage
    const bounds = this.getVisibleBounds();
    const visW = bounds.maxX - bounds.minX;
    const visH = bounds.maxY - bounds.minY;
    const camCx = Math.floor(this.cameraX / CHUNK_SIZE);
    const camCy = Math.floor(this.cameraY / CHUNK_SIZE);
    this.currentChunkX = Math.floor(this.snakeX / CHUNK_SIZE);
    this.currentChunkY = Math.floor(this.snakeY / CHUNK_SIZE);
    const time = performance.now() / 1000;
    ctx.save();

    // Pass 1: Silky-smooth RGB cross-fading full-viewport biome ambient wash (zero cutoff edge at any zoom!)
    const m = this.currentBiome.bgTint.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
    if (m) {
      const tr = parseFloat(m[1]);
      const tg = parseFloat(m[2]);
      const tb = parseFloat(m[3]);
      const ta = m[4] !== undefined ? parseFloat(m[4]) : 0.18;
      const blend = 0.035;
      this.smoothBiomeRgba.r += (tr - this.smoothBiomeRgba.r) * blend;
      this.smoothBiomeRgba.g += (tg - this.smoothBiomeRgba.g) * blend;
      this.smoothBiomeRgba.b += (tb - this.smoothBiomeRgba.b) * blend;
      this.smoothBiomeRgba.a += (ta - this.smoothBiomeRgba.a) * blend;
    }
    const smoothTint = `rgba(${Math.round(this.smoothBiomeRgba.r)}, ${Math.round(this.smoothBiomeRgba.g)}, ${Math.round(this.smoothBiomeRgba.b)}, ${this.smoothBiomeRgba.a.toFixed(3)})`;
    const smoothEdge = `rgba(${Math.round(this.smoothBiomeRgba.r)}, ${Math.round(this.smoothBiomeRgba.g)}, ${Math.round(this.smoothBiomeRgba.b)}, ${(this.smoothBiomeRgba.a * 0.45).toFixed(3)})`;
    const washR = Math.max(CHUNK_SIZE * 1.35, Math.hypot(visW, visH) * 0.72);
    const washGrad = ctx.createRadialGradient(this.cameraX, this.cameraY, washR * 0.08, this.cameraX, this.cameraY, washR);
    washGrad.addColorStop(0, smoothTint);
    washGrad.addColorStop(0.7, smoothTint);
    washGrad.addColorStop(1, smoothEdge);
    ctx.fillStyle = washGrad;
    ctx.fillRect(bounds.minX - 240, bounds.minY - 240, visW + 480, visH + 480);

    // Pass 2: Distinct 2.5D Terrain Landforms & Obstacles across camera-centered 5x5 chunks with strict viewport culling
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const ch = this.getOrCreateChunk(camCx + dx, camCy + dy);
        if (!ch) continue;

        for (const tf of ch.terrain) {
          const pad = tf.radius + 90;
          if (
            tf.x + pad < bounds.minX ||
            tf.x - pad > bounds.maxX ||
            tf.y + pad < bounds.minY ||
            tf.y - pad > bounds.maxY
          ) {
            continue;
          }
          ctx.save();
          ctx.translate(tf.x, tf.y);
          ctx.rotate(tf.rotation);

          const traceOrganicBlob = (rad: number) => {
            ctx.beginPath();
            const pts: { x: number; y: number }[] = [];
            for (let s = 0; s < tf.sides; s++) {
              const a = (s / tf.sides) * Math.PI * 2;
              const wobble = 0.85 + ((s * 37) % 10) * 0.03;
              pts.push({ x: Math.cos(a) * rad * wobble, y: Math.sin(a) * rad * wobble });
            }
            for (let s = 0; s < pts.length; s++) {
              const p0 = pts[s];
              const p1 = pts[(s + 1) % pts.length];
              const mx = (p0.x + p1.x) / 2;
              const my = (p0.y + p1.y) / 2;
              if (s === 0) ctx.moveTo(mx, my);
              else ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
            }
            const pFirst = pts[0];
            const pSecond = pts[1];
            ctx.quadraticCurveTo(pFirst.x, pFirst.y, (pFirst.x + pSecond.x) / 2, (pFirst.y + pSecond.y) / 2);
            ctx.closePath();
          };

          const traceSharpPoly = (rad: number) => {
            ctx.beginPath();
            for (let s = 0; s < tf.sides; s++) {
              const a = (s / tf.sides) * Math.PI * 2;
              const wobble = tf.kind === 'spike' ? (s % 2 === 0 ? 1.15 : 0.62) : 0.88 + ((s * 37) % 10) * 0.025;
              const vx = Math.cos(a) * rad * wobble;
              const vy = Math.sin(a) * rad * wobble;
              if (s === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
          };

          if (tf.solid) {
            // 2.5D Elevation Shadow
            ctx.save();
            ctx.translate(0, 14);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
            if (tf.kind === 'tree' || tf.kind === 'mushroom') traceOrganicBlob(tf.radius * 1.04);
            else traceSharpPoly(tf.radius * 1.05);
            ctx.fill();
            ctx.restore();

            if (tf.kind === 'tree') {
              // Astral Plains Bioluminescent Tree Canopy
              ctx.fillStyle = tf.color;
              ctx.strokeStyle = tf.edgeColor;
              ctx.lineWidth = 2.5;
              traceOrganicBlob(tf.radius);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
              traceOrganicBlob(tf.radius * 0.62);
              ctx.fill();
              ctx.fillStyle = '#a7f3d0';
              ctx.beginPath();
              ctx.arc(0, 0, tf.radius * 0.18, 0, Math.PI * 2);
              ctx.fill();
            } else if (tf.kind === 'mushroom') {
              // Venom Marsh Glowing Spore Cap
              ctx.fillStyle = tf.color;
              ctx.strokeStyle = tf.edgeColor;
              ctx.lineWidth = 2.5;
              traceOrganicBlob(tf.radius);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = 'rgba(190, 242, 100, 0.5)';
              for (let b = 0; b < 4; b++) {
                const ba = (b / 4) * Math.PI * 2 + 0.4;
                ctx.beginPath();
                ctx.arc(Math.cos(ba) * tf.radius * 0.42, Math.sin(ba) * tf.radius * 0.42, tf.radius * 0.14, 0, Math.PI * 2);
                ctx.fill();
              }
            } else {
              // Sharp Rock / Ice Spike / Obsidian / Void Crystal
              ctx.fillStyle = tf.color;
              ctx.strokeStyle = tf.edgeColor;
              ctx.lineWidth = 2.6;
              traceSharpPoly(tf.radius);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = `${tf.edgeColor}35`;
              traceSharpPoly(tf.radius * 0.55);
              ctx.fill();
            }
          } else {
            // Smooth Curved Organic Ground Feature (Water / Ice / Lava / Marsh)
            ctx.fillStyle = tf.color;
            ctx.strokeStyle = `${tf.edgeColor}99`;
            ctx.lineWidth = 2.2;
            traceOrganicBlob(tf.radius);
            ctx.fill();
            ctx.stroke();

            // Inner glowing core / ripple
            if (tf.kind === 'lava') {
              ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
              traceOrganicBlob(tf.radius * (0.52 + Math.sin(time * 3 + tf.x) * 0.05));
              ctx.fill();
            } else if (tf.kind === 'marsh') {
              // Bubbling acid spores
              ctx.strokeStyle = 'rgba(190, 242, 100, 0.55)';
              ctx.lineWidth = 1.5;
              const br = ((time * 18 + tf.x) % 24) + 6;
              ctx.beginPath();
              ctx.arc(tf.radius * 0.2, -tf.radius * 0.15, br * 0.45, 0, Math.PI * 2);
              ctx.stroke();
            } else {
              ctx.strokeStyle = `${tf.edgeColor}44`;
              ctx.lineWidth = 1.2;
              traceOrganicBlob(tf.radius * 0.65);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  private drawFloorHazards(ctx: CanvasRenderingContext2D) {
    for (const p of this.venomPuddles) {
      ctx.save();
      ctx.fillStyle = '#0284c733';
      ctx.strokeStyle = '#38bdf888';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (const m of this.mines) {
      ctx.save();
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSanctuaryOutpost(ctx: CanvasRenderingContext2D) {
    const ox = this.originX;
    const oy = this.originY;
    const time = performance.now() / 1000;
    const pulse = (Math.sin(time * 2.5) + 1) * 6;

    ctx.save();
    // Safe Repair Zone Field (Non-destructible Outpost)
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ox, oy, SANCTUARY_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.arc(ox, oy, SANCTUARY_RADIUS + 12 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🛡️ 星港補給站 · 進入自動修復血盾', ox, oy - SANCTUARY_RADIUS - 12);
    ctx.restore();
  }

  private drawAbyssLandmarks(ctx: CanvasRenderingContext2D) {
    const time = performance.now() / 1000;
    const pcx = Math.floor(this.cameraX / CHUNK_SIZE);
    const pcy = Math.floor(this.cameraY / CHUNK_SIZE);
    ctx.save();

    // Render all Procedural Structures & Chests in camera-centered 5x5 chunks
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const ch = this.chunks.get(`${pcx + dx},${pcy + dy}`);
        if (!ch) continue;

        // 1. Chunk Treasure Chest
        if (ch.chest && !ch.chest.opened) {
          const chest = ch.chest;
          const col = chest.rarity === 'legendary' ? '#facc15' : chest.rarity === 'epic' ? '#c084fc' : '#38bdf8';
          ctx.save();
          ctx.translate(chest.x, chest.y);
          ctx.fillStyle = `${col}33`;
          ctx.strokeStyle = col;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 26 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.fillRect(-10, -8, 20, 16);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.strokeRect(-10, -8, 20, 16);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 10px "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(chest.rarity === 'legendary' ? '📦 傳說寶箱' : chest.rarity === 'epic' ? '📦 稀有寶箱' : '📦 探索寶箱', 0, -32);
          ctx.restore();
        }

        // 2. Chunk Procedural Structure
        const st = ch.structure;
        if (!st || (st.x === 0 && st.y === 0)) continue;
        ctx.save();
        ctx.translate(st.x, st.y);
        if (st.type === 'OUTPOST') {
          ctx.strokeStyle = st.unlocked ? '#22d3ee' : '#64748b';
          ctx.lineWidth = st.unlocked ? 3 : 2;
          ctx.fillStyle = st.unlocked ? 'rgba(34, 211, 238, 0.14)' : 'rgba(100, 116, 139, 0.1)';
          ctx.beginPath();
          ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = st.unlocked ? '#67e8f9' : '#94a3b8';
          ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(st.unlocked ? `🌀 ${st.name} (回血/可傳送)` : `🌀 ${st.name} (靠近解鎖)`, 0, -st.radius - 10);
        } else if (!st.cleared) {
          ctx.strokeStyle = st.color;
          ctx.lineWidth = st.type === 'BOSS_CITADEL' ? 4 : 2.5;
          ctx.fillStyle = `${st.color}1c`;
          ctx.setLineDash(st.type === 'BOSS_CITADEL' ? [] : [10, 8]);
          ctx.beginPath();
          ctx.arc(0, 0, st.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = st.color;
          ctx.font = 'bold 13px "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center';
          const icon = st.type === 'BOSS_CITADEL' ? '👑' : st.type === 'DUNGEON' ? '🏰' : st.type === 'TEMPLE' ? '🏛️' : '💎';
          ctx.fillText(`${icon} ${st.name} (Lv.${st.level})`, 0, -st.radius - 10);
        }
        ctx.restore();
      }
    }

    // 2.5 Encircleable Resonant Power Stones (包圍後給增益並自動開火支援!)
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const ch = this.chunks.get(`${pcx + dx},${pcy + dy}`);
        if (!ch || !ch.resonantStones) continue;
        for (const stone of ch.resonantStones) {
          const isActive = stone.activeTimer > 0;
          const col = stone.buffType === 'atk' ? '#f59e0b' : stone.buffType === 'spd' ? '#22d3ee' : '#34d399';
          ctx.save();
          ctx.translate(stone.x, stone.y);

          // Pulsing encircle hint ring
          ctx.strokeStyle = isActive ? col : `${col}88`;
          ctx.lineWidth = isActive ? 3 : 2;
          ctx.setLineDash(isActive ? [] : [6, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, stone.radius + 14 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Active countdown arc
          if (isActive) {
            const pct = stone.activeTimer / stone.maxActiveTimer;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.arc(0, 0, stone.radius + 20, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
            ctx.stroke();
          }

          // Floating hexagonal monolith crystal
          ctx.rotate(isActive ? time * 2.4 : time * 0.4);
          ctx.fillStyle = isActive ? col : '#0f172a';
          ctx.strokeStyle = col;
          ctx.shadowColor = col;
          ctx.shadowBlur = isActive ? 18 : 8;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s * Math.PI) / 3;
            const px = Math.cos(a) * stone.radius;
            const py = Math.sin(a) * stone.radius;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.rotate(isActive ? -time * 2.4 : -time * 0.4);

          ctx.fillStyle = isActive ? '#fef08a' : '#e2e8f0';
          ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            isActive ? `⚡ 援護開火中 (${stone.activeTimer.toFixed(0)}s)` : '🌀 包圍喚醒星石',
            0,
            -stone.radius - 20
          );
          ctx.restore();
        }
      }
    }

    // 2.6 Mechanic Boss HP-Lock Pillars & Energy Tether Beams!
    for (const pillar of this.bossPillars) {
      if (pillar.broken) continue;
      const boss = this.enemies.find((e) => e.id === pillar.bossId && e.hp > 0);
      if (boss) {
        // Pulsing crimson-gold energy tether from pillar to locked Boss
        ctx.save();
        ctx.strokeStyle = '#f43f5e';
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 4 + Math.sin(time * 12) * 1.5;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -time * 80;
        ctx.beginPath();
        ctx.moveTo(pillar.x, pillar.y);
        ctx.lineTo(boss.x, boss.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Boss impenetrable lock barrier ring
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, boss.radius + 18 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw the Resonance Pillar itself
      ctx.save();
      ctx.translate(pillar.x, pillar.y);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, pillar.radius + 16 + Math.sin(time * 7) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.rotate(-time * 1.8);
      ctx.fillStyle = '#4c0519';
      ctx.strokeStyle = '#fb7185';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let s = 0; s < 4; s++) {
        const a = (s * Math.PI) / 2;
        const px = Math.cos(a) * pillar.radius;
        const py = Math.sin(a) * pillar.radius;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.rotate(time * 1.8);

      ctx.fillStyle = '#fda4af';
      ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 鎖血柱（蛇身包圍粉碎！）', 0, -pillar.radius - 22);
      ctx.restore();
    }

    // 3. Custom Navigation Pin & Compass Arrow
    if (this.customPin) {
      ctx.save();
      ctx.translate(this.customPin.x, this.customPin.y);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 34 + Math.sin(time * 6) * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`📍 ${this.customPin.label}`, 0, -44);
      ctx.restore();

      const dx = this.customPin.x - this.snakeX;
      const dy = this.customPin.y - this.snakeY;
      if (Math.hypot(dx, dy) > 200) {
        const ang = Math.atan2(dy, dx);
        ctx.save();
        ctx.translate(this.snakeX + Math.cos(ang) * 86, this.snakeY + Math.sin(ang) * 86);
        ctx.rotate(ang);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-6, -7);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-6, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawSnake(ctx: CanvasRenderingContext2D) {
    const time = performance.now() / 1000;

    // 1. Build ordered chain of nodes: [Head, Segment 0, ..., Segment N-1]
    const chainPoints: { x: number; y: number }[] = [
      { x: this.snakeX, y: this.snakeY },
      ...this.segments.map((s) => ({ x: s.x, y: s.y })),
    ];

    const M = chainPoints.length;
    if (M < 2) return;

    // Resolve full-body & head palette by equipped avatar skin
    const avatarId = this.equippedAvatar || 'vanguard_striker';
    const prismHue = (time * 110) % 360;
    const isPrism = avatarId === 'prism_overlord';

    let primaryColor = '#00f0ff';
    let secondaryColor = '#38bdf8';
    let accentColor = '#67e8f9';
    let eyeColor = '#00f0ff';
    let hullFill = 'rgba(6, 26, 46, 0.78)';

    switch (avatarId) {
      case 'titan_aegis':
        primaryColor = '#f59e0b';
        secondaryColor = '#fbbf24';
        accentColor = '#fef08a';
        eyeColor = '#fef08a';
        hullFill = 'rgba(42, 24, 6, 0.84)';
        break;
      case 'void_conductor':
        primaryColor = '#a855f7';
        secondaryColor = '#c084fc';
        accentColor = '#e879f9';
        eyeColor = '#f0abfc';
        hullFill = 'rgba(26, 10, 48, 0.84)';
        break;
      case 'fission_archon':
        primaryColor = '#ec4899';
        secondaryColor = '#ef4444';
        accentColor = '#facc15';
        eyeColor = '#fef08a';
        hullFill = 'rgba(46, 8, 22, 0.86)';
        break;
      case 'jade_dragon':
        primaryColor = '#10b981';
        secondaryColor = '#34d399';
        accentColor = '#fde047';
        eyeColor = '#fde047';
        hullFill = 'rgba(5, 38, 28, 0.84)';
        break;
      case 'frost_wyrm':
        primaryColor = '#38bdf8';
        secondaryColor = '#bae6fd';
        accentColor = '#ffffff';
        eyeColor = '#e0f2fe';
        hullFill = 'rgba(10, 32, 58, 0.84)';
        break;
      case 'solar_phoenix':
        primaryColor = '#f97316';
        secondaryColor = '#facc15';
        accentColor = '#fef08a';
        eyeColor = '#ffffff';
        hullFill = 'rgba(52, 18, 6, 0.84)';
        break;
      case 'cyber_samurai':
        primaryColor = '#f8fafc';
        secondaryColor = '#f43f5e';
        accentColor = '#fb7185';
        eyeColor = '#f43f5e';
        hullFill = 'rgba(24, 14, 28, 0.88)';
        break;
      case 'prism_overlord':
        primaryColor = `hsl(${prismHue}, 95%, 62%)`;
        secondaryColor = `hsl(${(prismHue + 90) % 360}, 95%, 66%)`;
        accentColor = `hsl(${(prismHue + 180) % 360}, 95%, 74%)`;
        eyeColor = '#ffffff';
        hullFill = 'rgba(18, 12, 36, 0.84)';
        break;
      default: // vanguard_striker
        primaryColor = '#00f0ff';
        secondaryColor = '#38bdf8';
        accentColor = '#67e8f9';
        eyeColor = '#00f0ff';
        hullFill = 'rgba(6, 26, 46, 0.78)';
        break;
    }

    // 2. Compute normal vectors and multi-rail coordinates along the spine
    const leftRails: { x: number; y: number }[] = [];
    const rightRails: { x: number; y: number }[] = [];
    const innerLeftRails: { x: number; y: number }[] = [];
    const innerRightRails: { x: number; y: number }[] = [];
    const segDirs: { dx: number; dy: number; nx: number; ny: number; w: number }[] = [];

    const headWidthBase = avatarId === 'titan_aegis' ? 27 : avatarId === 'fission_archon' || avatarId === 'prism_overlord' ? 25 : 23;

    for (let i = 0; i < M; i++) {
      let tx: number, ty: number;
      if (i === 0) {
        tx = chainPoints[1].x - chainPoints[0].x;
        ty = chainPoints[1].y - chainPoints[0].y;
      } else if (i === M - 1) {
        tx = chainPoints[M - 1].x - chainPoints[M - 2].x;
        ty = chainPoints[M - 1].y - chainPoints[M - 2].y;
      } else {
        tx = chainPoints[i + 1].x - chainPoints[i - 1].x;
        ty = chainPoints[i + 1].y - chainPoints[i - 1].y;
      }

      const len = Math.hypot(tx, ty) || 1;
      const dx = tx / len;
      const dy = ty / len;
      const nx = -dy;
      const ny = dx;

      const t = i / (M - 1);
      const w = headWidthBase * (1 - t) + 12 * t;

      segDirs.push({ dx, dy, nx, ny, w });
      leftRails.push({ x: chainPoints[i].x + nx * w, y: chainPoints[i].y + ny * w });
      rightRails.push({ x: chainPoints[i].x - nx * w, y: chainPoints[i].y - ny * w });
      innerLeftRails.push({ x: chainPoints[i].x + nx * (w * 0.45), y: chainPoints[i].y + ny * (w * 0.45) });
      innerRightRails.push({ x: chainPoints[i].x - nx * (w * 0.45), y: chainPoints[i].y - ny * (w * 0.45) });
    }

    // --- LAYER 0: Solid 3D Translucent Armored Hull Body Fill + Tapered Tail Fin ---
    ctx.save();
    ctx.fillStyle = hullFill;
    ctx.beginPath();
    ctx.moveTo(leftRails[0].x, leftRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(leftRails[i].x, leftRails[i].y);
    // Tapered glowing tail spear at the back
    const tailPt = chainPoints[M - 1];
    const tailDir = segDirs[M - 1];
    const tailTipX = tailPt.x + tailDir.dx * 28;
    const tailTipY = tailPt.y + tailDir.dy * 28;
    ctx.lineTo(tailTipX, tailTipY);
    for (let i = M - 1; i >= 0; i--) ctx.lineTo(rightRails[i].x, rightRails[i].y);
    ctx.closePath();
    ctx.fill();

    // Glowing Tail Fin outline
    ctx.strokeStyle = primaryColor;
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(leftRails[M - 1].x, leftRails[M - 1].y);
    ctx.lineTo(tailTipX, tailTipY);
    ctx.lineTo(rightRails[M - 1].x, rightRails[M - 1].y);
    ctx.stroke();

    // --- LAYER 1: Skin-Specific Body Scales / Armor Plates / Fins / Spikes ---
    ctx.shadowBlur = 0;
    for (let i = 1; i < M; i++) {
      const p = chainPoints[i];
      const { dx, dy, nx, ny, w } = segDirs[i];
      const segColor = isPrism ? `hsl(${(prismHue + i * 24) % 360}, 95%, 64%)` : primaryColor;

      if (avatarId === 'titan_aegis') {
        // Heavy Golden Side Shield Plates
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(p.x + nx * (w + 4) - dx * 6, p.y + ny * (w + 4) - dy * 6);
        ctx.lineTo(p.x + nx * (w + 4) + dx * 6, p.y + ny * (w + 4) + dy * 6);
        ctx.moveTo(p.x - nx * (w + 4) - dx * 6, p.y - ny * (w + 4) - dy * 6);
        ctx.lineTo(p.x - nx * (w + 4) + dx * 6, p.y - ny * (w + 4) + dy * 6);
        ctx.stroke();
      } else if (avatarId === 'jade_dragon') {
        // Overlapping Emerald & Gold Diamond Dragon Scales
        ctx.strokeStyle = i % 2 === 0 ? accentColor : secondaryColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(p.x - dx * 9, p.y - dy * 9);
        ctx.lineTo(p.x + nx * (w * 0.85), p.y + ny * (w * 0.85));
        ctx.lineTo(p.x + dx * 11, p.y + dy * 11);
        ctx.lineTo(p.x - nx * (w * 0.85), p.y - ny * (w * 0.85));
        ctx.closePath();
        ctx.stroke();
      } else if (avatarId === 'frost_wyrm') {
        // Swept-back Crystalline Icicle Spikes on both sides
        ctx.fillStyle = secondaryColor;
        ctx.beginPath();
        ctx.moveTo(leftRails[i].x, leftRails[i].y);
        ctx.lineTo(p.x + nx * (w + 13) + dx * 10, p.y + ny * (w + 13) + dy * 10);
        ctx.lineTo(p.x + nx * (w * 0.8) + dx * 6, p.y + ny * (w * 0.8) + dy * 6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(rightRails[i].x, rightRails[i].y);
        ctx.lineTo(p.x - nx * (w + 13) + dx * 10, p.y - ny * (w + 13) + dy * 10);
        ctx.lineTo(p.x - nx * (w * 0.8) + dx * 6, p.y - ny * (w * 0.8) + dy * 6);
        ctx.closePath();
        ctx.fill();
      } else if (avatarId === 'solar_phoenix') {
        // Flaming Swept Feather Plumes on alternating segments
        if (i % 2 === 1) {
          ctx.strokeStyle = secondaryColor;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(leftRails[i].x, leftRails[i].y);
          ctx.lineTo(p.x + nx * (w + 16) + dx * 14, p.y + ny * (w + 16) + dy * 14);
          ctx.moveTo(rightRails[i].x, rightRails[i].y);
          ctx.lineTo(p.x - nx * (w + 16) + dx * 14, p.y - ny * (w + 16) + dy * 14);
          ctx.stroke();
        }
      } else if (avatarId === 'cyber_samurai') {
        // Layered Samurai Lamellar Chevron Plates with Crimson Trim
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(leftRails[i].x, leftRails[i].y);
        ctx.lineTo(p.x - dx * 8, p.y - dy * 8);
        ctx.lineTo(rightRails[i].x, rightRails[i].y);
        ctx.stroke();
      } else if (avatarId === 'fission_archon') {
        // Jagged Crimson Sawtooth Fins
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(leftRails[i].x, leftRails[i].y);
        ctx.lineTo(p.x + nx * (w + 10) + dx * 4, p.y + ny * (w + 10) + dy * 4);
        ctx.moveTo(rightRails[i].x, rightRails[i].y);
        ctx.lineTo(p.x - nx * (w + 10) + dx * 4, p.y - ny * (w + 10) + dy * 4);
        ctx.stroke();
      } else if (avatarId === 'void_conductor') {
        // Orbiting Quantum Violet Shards
        if (i % 2 === 0) {
          const orbit = Math.sin(time * 5 + i) * 7;
          ctx.fillStyle = accentColor;
          ctx.beginPath();
          ctx.arc(p.x + nx * (w + 10 + orbit), p.y + ny * (w + 10 + orbit), 2.8, 0, Math.PI * 2);
          ctx.arc(p.x - nx * (w + 10 - orbit), p.y - ny * (w + 10 - orbit), 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (isPrism) {
        // Iridescent Rainbow Prism Scales
        ctx.strokeStyle = segColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(leftRails[i].x, leftRails[i].y);
        ctx.lineTo(p.x - dx * 9, p.y - dy * 9);
        ctx.lineTo(rightRails[i].x, rightRails[i].y);
        ctx.stroke();
      } else {
        // SV-01 Striker: Sleek Aerodynamic Stabilizer Winglets
        if (i % 2 === 1) {
          ctx.strokeStyle = secondaryColor;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(leftRails[i].x, leftRails[i].y);
          ctx.lineTo(p.x + nx * (w + 9) + dx * 8, p.y + ny * (w + 9) + dy * 8);
          ctx.moveTo(rightRails[i].x, rightRails[i].y);
          ctx.lineTo(p.x - nx * (w + 9) + dx * 8, p.y - ny * (w + 9) + dy * 8);
          ctx.stroke();
        }
      }
    }

    // --- LAYER 2: Transverse Exoskeleton Cross-Truss & Rib Rungs ---
    ctx.strokeStyle = primaryColor;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < M - 1; i++) {
      ctx.moveTo(leftRails[i].x, leftRails[i].y);
      ctx.lineTo(rightRails[i + 1].x, rightRails[i + 1].y);
      ctx.moveTo(rightRails[i].x, rightRails[i].y);
      ctx.lineTo(leftRails[i + 1].x, leftRails[i + 1].y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (let i = 0; i < M; i++) {
      const ribCol = isPrism ? `hsl(${(prismHue + i * 24) % 360}, 95%, 65%)` : secondaryColor;
      ctx.strokeStyle = ribCol;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(leftRails[i].x, leftRails[i].y);
      ctx.lineTo(rightRails[i].x, rightRails[i].y);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.arc(leftRails[i].x, leftRails[i].y, 2.6, 0, Math.PI * 2);
      ctx.arc(rightRails[i].x, rightRails[i].y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- LAYER 3: Dual Outer Glowing Structural Rails (3-pass bloom + laser + core) ---
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = primaryColor;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 6.5;

    ctx.beginPath();
    ctx.moveTo(leftRails[0].x, leftRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(leftRails[i].x, leftRails[i].y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(rightRails[0].x, rightRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(rightRails[i].x, rightRails[i].y);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.shadowBlur = 8;
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2.8;

    ctx.beginPath();
    ctx.moveTo(leftRails[0].x, leftRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(leftRails[i].x, leftRails[i].y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(rightRails[0].x, rightRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(rightRails[i].x, rightRails[i].y);
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.0;

    ctx.beginPath();
    ctx.moveTo(leftRails[0].x, leftRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(leftRails[i].x, leftRails[i].y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(rightRails[0].x, rightRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(rightRails[i].x, rightRails[i].y);
    ctx.stroke();

    // --- LAYER 4: Dual Inner Pulsing Data/Energy Conduits ---
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time * 55;
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    ctx.moveTo(innerLeftRails[0].x, innerLeftRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(innerLeftRails[i].x, innerLeftRails[i].y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(innerRightRails[0].x, innerRightRails[0].y);
    for (let i = 1; i < M; i++) ctx.lineTo(innerRightRails[i].x, innerRightRails[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // --- LAYER 5: Central Crackling Plasma Spine ---
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(chainPoints[0].x, chainPoints[0].y);
    for (let i = 1; i < M; i++) {
      const jitter = (Math.sin(i * 4 + time * 18) + Math.cos(i * 7 - time * 12)) * 1.8;
      const len = Math.hypot(chainPoints[i].x - chainPoints[i - 1].x, chainPoints[i].y - chainPoints[i - 1].y) || 1;
      const nx = -(chainPoints[i].y - chainPoints[i - 1].y) / len;
      const ny = (chainPoints[i].x - chainPoints[i - 1].x) / len;
      ctx.lineTo(chainPoints[i].x + nx * jitter, chainPoints[i].y + ny * jitter);
    }
    ctx.stroke();
    ctx.restore();

    // --- LAYER 6: Wireframe Turret Hardpoints along segments ---
    for (let i = 0; i < this.segments.length; i++) {
      const seg = this.segments[i];
      const def = TURRET_CATALOG[seg.turretType];
      const turretColor = def ? def.color : primaryColor;

      ctx.save();
      ctx.translate(seg.x, seg.y);

      ctx.rotate(seg.angle);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = turretColor;
      ctx.lineWidth = 2.0;

      const hexR = 14;
      ctx.beginPath();
      for (let h = 0; h < 6; h++) {
        const hAngle = (h * Math.PI) / 3;
        const hx = Math.cos(hAngle) * hexR;
        const hy = Math.sin(hAngle) * hexR;
        if (h === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(seg.targetAngle - seg.angle);

      ctx.strokeStyle = turretColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(3, -4);
      ctx.lineTo(19, -4);
      ctx.moveTo(3, 4);
      ctx.lineTo(19, 4);
      ctx.moveTo(8, -6);
      ctx.lineTo(8, 6);
      ctx.moveTo(14, -6);
      ctx.lineTo(14, 6);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(19, -4, 1.5, 0, Math.PI * 2);
      ctx.arc(19, 4, 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = turretColor + '44';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(75, 0);
      ctx.stroke();

      ctx.restore();
    }

    // --- LAYER 8: Snake Head (Bespoke 3D Cyber Warhead per Avatar Skin) ---
    ctx.save();
    ctx.translate(this.snakeX, this.snakeY);
    ctx.rotate(this.snakeAngle);

    if (this.isDashing) {
      // 衝刺狀態：機械血盆大口完全張開！配合造型專屬色系
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 24;

      const vortexGrad = ctx.createRadialGradient(8, 0, 2, 8, 0, 22);
      vortexGrad.addColorStop(0, '#ffffff');
      vortexGrad.addColorStop(0.35, primaryColor);
      vortexGrad.addColorStop(0.85, secondaryColor);
      vortexGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = vortexGrad;
      ctx.beginPath();
      ctx.arc(8, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(SNAKE_HEAD_RADIUS + 24, -15);
      ctx.lineTo(SNAKE_HEAD_RADIUS + 4, -6);
      ctx.lineTo(2, -SNAKE_HEAD_RADIUS - 5);
      ctx.lineTo(-SNAKE_HEAD_RADIUS + 6, -SNAKE_HEAD_RADIUS);
      ctx.lineTo(-SNAKE_HEAD_RADIUS - 2, 0);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(SNAKE_HEAD_RADIUS + 24, 15);
      ctx.lineTo(SNAKE_HEAD_RADIUS + 4, 6);
      ctx.lineTo(2, SNAKE_HEAD_RADIUS + 5);
      ctx.lineTo(-SNAKE_HEAD_RADIUS + 6, SNAKE_HEAD_RADIUS);
      ctx.lineTo(-SNAKE_HEAD_RADIUS - 2, 0);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      for (let f = 0; f < 3; f++) {
        const fx = 8 + f * 5;
        const fy = -10 + f * 1.5;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 2.5, fy - 6.5);
        ctx.lineTo(fx + 5, fy);
        ctx.closePath();
        ctx.fill();
      }
      for (let f = 0; f < 3; f++) {
        const fx = 8 + f * 5;
        const fy = 10 - f * 1.5;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + 2.5, fy + 6.5);
        ctx.lineTo(fx + 5, fy);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = eyeColor;
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = 14;
      ctx.fillRect(8, -14, 9, 3.8);
      ctx.fillRect(8, 11, 9, 3.8);
    } else {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 18;
      ctx.fillStyle = hullFill;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 3.0;

      if (avatarId === 'titan_aegis') {
        // --- SV-02 泰坦重盾 (升級版)：黃金六角重裝艦首 + 雙側重盾能量翼 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 14, -11);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 19, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 14, 11);
        ctx.lineTo(4, SNAKE_HEAD_RADIUS + 10);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 3, SNAKE_HEAD_RADIUS + 7);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 5, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 3, -SNAKE_HEAD_RADIUS - 7);
        ctx.lineTo(4, -SNAKE_HEAD_RADIUS - 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(-10, -SNAKE_HEAD_RADIUS - 15, 20, 5);
        ctx.strokeRect(-10, SNAKE_HEAD_RADIUS + 10, 20, 5);

        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 19, 0);
        ctx.lineTo(-6, 0);
        ctx.moveTo(4, -SNAKE_HEAD_RADIUS - 10);
        ctx.lineTo(-4, 0);
        ctx.lineTo(4, SNAKE_HEAD_RADIUS + 10);
        ctx.stroke();
      } else if (avatarId === 'void_conductor') {
        // --- SV-03 虛空超導 (升級版)：紫晶銳利星針 + 雙反向旋轉量子星環 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 25, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 5, -SNAKE_HEAD_RADIUS - 2);
        ctx.lineTo(-2, -SNAKE_HEAD_RADIUS + 2);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 2, -SNAKE_HEAD_RADIUS - 6);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 2, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 2, SNAKE_HEAD_RADIUS + 6);
        ctx.lineTo(-2, SNAKE_HEAD_RADIUS - 2);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 5, SNAKE_HEAD_RADIUS + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(time * 2.2);
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(-2, 0, SNAKE_HEAD_RADIUS + 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.rotate(-time * 3.1);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 7]);
        ctx.beginPath();
        ctx.arc(-2, 0, SNAKE_HEAD_RADIUS + 19, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (avatarId === 'fission_archon') {
        // --- SV-04 裂變巨神 (升級版)：緋紅鋸齒帝王龍冠 + 熔岩裂隙核 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 26, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 9, -6);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 20, -18);
        ctx.lineTo(2, -SNAKE_HEAD_RADIUS - 7);
        ctx.lineTo(-8, -SNAKE_HEAD_RADIUS - 12);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 2, -SNAKE_HEAD_RADIUS);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 5, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 2, SNAKE_HEAD_RADIUS);
        ctx.lineTo(-8, SNAKE_HEAD_RADIUS + 12);
        ctx.lineTo(2, SNAKE_HEAD_RADIUS + 7);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 20, 18);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 9, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 14, 0);
        ctx.lineTo(5, -5);
        ctx.lineTo(0, 5);
        ctx.lineTo(-10, 0);
        ctx.stroke();
      } else if (avatarId === 'jade_dragon') {
        // --- SV-05 蒼龍星鱗：東方神龍首 + 雙金龍角 + 動態飄逸龍鬚 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 20, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 4, -12);
        ctx.lineTo(0, -SNAKE_HEAD_RADIUS - 3);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 4, -SNAKE_HEAD_RADIUS + 2);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 3, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 4, SNAKE_HEAD_RADIUS - 2);
        ctx.lineTo(0, SNAKE_HEAD_RADIUS + 3);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 4, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Curved Golden Dragon Antlers (金龍角)
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-2, -12);
        ctx.quadraticCurveTo(-14, -26, -26, -20);
        ctx.moveTo(-12, -21);
        ctx.lineTo(-18, -30);
        ctx.moveTo(-2, 12);
        ctx.quadraticCurveTo(-14, 26, -26, 20);
        ctx.moveTo(-12, 21);
        ctx.lineTo(-18, 30);
        ctx.stroke();

        // Flowing Animated Dragon Whiskers (飄逸龍鬚)
        const wave = Math.sin(time * 9) * 5;
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 10, -8);
        ctx.quadraticCurveTo(4, -24 + wave, -16, -28 - wave);
        ctx.moveTo(SNAKE_HEAD_RADIUS + 10, 8);
        ctx.quadraticCurveTo(4, 24 - wave, -16, 28 + wave);
        ctx.stroke();
      } else if (avatarId === 'frost_wyrm') {
        // --- SV-06 霜穹冰龍：極寒冰晶稜首 + 多層冰棘皇冠 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 26, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 2, -11);
        ctx.lineTo(-4, -SNAKE_HEAD_RADIUS - 8);
        ctx.lineTo(-14, -SNAKE_HEAD_RADIUS - 14);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 2, -SNAKE_HEAD_RADIUS + 2);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 6, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 2, SNAKE_HEAD_RADIUS - 2);
        ctx.lineTo(-14, SNAKE_HEAD_RADIUS + 14);
        ctx.lineTo(-4, SNAKE_HEAD_RADIUS + 8);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 2, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 26, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 6, 0);
        ctx.moveTo(SNAKE_HEAD_RADIUS + 2, -11);
        ctx.lineTo(-6, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 2, 11);
        ctx.stroke();
      } else if (avatarId === 'solar_phoenix') {
        // --- SV-07 熾陽鳳凰：流線鳳喙 + 展開雙層烈焰光翼 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 24, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 2, -12);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 4, -SNAKE_HEAD_RADIUS);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 4, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 4, SNAKE_HEAD_RADIUS);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 2, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Swept Phoenix Energy Wings (熾陽雙翼)
        const flap = Math.sin(time * 8) * 3;
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(4, -14);
        ctx.lineTo(-12, -34 + flap);
        ctx.lineTo(-22, -24 + flap);
        ctx.moveTo(0, -14);
        ctx.lineTo(-20, -38 + flap);
        ctx.moveTo(4, 14);
        ctx.lineTo(-12, 34 - flap);
        ctx.lineTo(-22, 24 - flap);
        ctx.moveTo(0, 14);
        ctx.lineTo(-20, 38 - flap);
        ctx.stroke();
      } else if (avatarId === 'cyber_samurai') {
        // --- SV-08 朧月機武：武士兜甲 + 銀白新月前立 + 緋櫻光刃 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 18, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 2, -SNAKE_HEAD_RADIUS);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 4, -SNAKE_HEAD_RADIUS - 3);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 4, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 4, SNAKE_HEAD_RADIUS + 3);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 2, SNAKE_HEAD_RADIUS);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Iconic Crescent Kabuto Crest (新月前立)
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 12, -20);
        ctx.quadraticCurveTo(6, -10, 4, 0);
        ctx.quadraticCurveTo(6, 10, SNAKE_HEAD_RADIUS + 12, 20);
        ctx.stroke();

        // Katana Side Blades
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-4, -SNAKE_HEAD_RADIUS - 4);
        ctx.lineTo(-24, -SNAKE_HEAD_RADIUS - 14);
        ctx.moveTo(-4, SNAKE_HEAD_RADIUS + 4);
        ctx.lineTo(-24, SNAKE_HEAD_RADIUS + 14);
        ctx.stroke();
      } else if (isPrism) {
        // --- SV-09 虹彩星神：稜鏡星冠戰首 + 雙層旋轉全光譜星環 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 26, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 4, -14);
        ctx.lineTo(-4, -SNAKE_HEAD_RADIUS - 8);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 4, 0);
        ctx.lineTo(-4, SNAKE_HEAD_RADIUS + 8);
        ctx.lineTo(SNAKE_HEAD_RADIUS + 4, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.rotate(time * 2.5);
        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const rOuter = SNAKE_HEAD_RADIUS + 18;
          const rInner = SNAKE_HEAD_RADIUS + 9;
          ctx.moveTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
          ctx.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        // --- SV-01 先鋒獵手 (升級版)：超導流線艦首 + 雙側進氣翼 ---
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 18, 0);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 3, -SNAKE_HEAD_RADIUS - 3);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 6, -SNAKE_HEAD_RADIUS + 3);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 4, 0);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 6, SNAKE_HEAD_RADIUS - 3);
        ctx.lineTo(SNAKE_HEAD_RADIUS - 3, SNAKE_HEAD_RADIUS + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = secondaryColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(SNAKE_HEAD_RADIUS + 18, 0);
        ctx.lineTo(2, -8);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 6, -SNAKE_HEAD_RADIUS + 3);
        ctx.moveTo(SNAKE_HEAD_RADIUS + 18, 0);
        ctx.lineTo(2, 8);
        ctx.lineTo(-SNAKE_HEAD_RADIUS + 6, SNAKE_HEAD_RADIUS - 3);
        ctx.moveTo(2, -8);
        ctx.lineTo(-SNAKE_HEAD_RADIUS - 4, 0);
        ctx.lineTo(2, 8);
        ctx.stroke();
      }

      // Twin Forward Railgun Cannons (matching skin primary color)
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(6, -12);
      ctx.lineTo(28, -12);
      ctx.moveTo(12, -15);
      ctx.lineTo(12, -9);
      ctx.moveTo(20, -15);
      ctx.lineTo(20, -9);
      ctx.moveTo(6, 12);
      ctx.lineTo(28, 12);
      ctx.moveTo(12, 9);
      ctx.lineTo(12, 15);
      ctx.moveTo(20, 9);
      ctx.lineTo(20, 15);
      ctx.stroke();

      // Center Pulsing Energy Core (matching skin accent color)
      const plasmaPulse = (Math.sin(time * 8) + 1) * 2;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(16 + plasmaPulse, 0);
      ctx.lineTo(8, -5);
      ctx.lineTo(0, 0);
      ctx.lineTo(8, 5);
      ctx.closePath();
      ctx.stroke();

      // Glowing Neon Visor Eyes
      ctx.fillStyle = eyeColor;
      ctx.shadowColor = eyeColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(10, -9);
      ctx.lineTo(16, -7);
      ctx.lineTo(9, -5.5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(10, 9);
      ctx.lineTo(16, 7);
      ctx.lineTo(9, 5.5);
      ctx.closePath();
      ctx.fill();
    }

    // Active Resonant Energy Shield Mesh Aura (matching skin color)
    if (this.snakeShield > 0) {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = primaryColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.2;

      ctx.beginPath();
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 16, -Math.PI / 3, Math.PI / 3);
      ctx.stroke();

      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, SNAKE_HEAD_RADIUS + 20, -Math.PI / 2.5, Math.PI / 2.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  private drawDrones(ctx: CanvasRenderingContext2D) {
    for (const drone of this.drones) {
      const dx = this.snakeX + Math.cos(drone.angle) * drone.distance;
      const dy = this.snakeY + Math.sin(drone.angle) * drone.distance;

      ctx.save();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(dx, dy, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#38bdf866';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dx, dy, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Procedural rendering of geometric enemies:
   * Triangle, Square, Pentagon, Hexagon, Diamond, Octagon, Star, and Super-Bosses!
   */
  /**
   * Multi-part Sci-Fi Biomech Leviathan Super Boss (每 10 大關超級科幻生物首領)
   * Parts: 6 articulated tentacles + 2 armored mandible wings + pulsing bio-crystal thorax + 3 cyber eyes + halo ring
   */
  private renderSuperBossCreature(ctx: CanvasRenderingContext2D, enemy: Enemy) {
    const r = enemy.radius;
    const t = performance.now() * 0.003;
    const pulse = 1 + Math.sin(t * 2.2) * 0.06;
    const variant = enemy.bionicVariant || 'leviathan';

    // Distinct Multi-Part Bionic Boss Archetypes — ALL cohesive Crimson/Blood-Red Enemy Legion palette!
    if (variant === 'mantis') {
      // 猩紅霜翼巨螳 (Crimson Bionic Mantis): Twin Blood-Red Razor Scythes + Crimson Glass Wings!
      ctx.save();
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(1, side);
        ctx.rotate(Math.sin(t * 3.5) * 0.14);
        ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, r * 0.15);
        ctx.quadraticCurveTo(-r * 0.9, r * 1.15, -r * 1.25, r * 0.45);
        ctx.quadraticCurveTo(-r * 0.7, r * 0.2, -r * 0.1, r * 0.15);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(r * 0.25, r * 0.25);
        ctx.lineTo(r * 1.05, r * 0.75 + Math.sin(t * 4) * 8);
        ctx.lineTo(r * 1.42, r * 0.12);
        ctx.lineTo(r * 0.75, r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.85, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(r * 0.52, -r * 0.2, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.52, r * 0.2, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (variant === 'scorpion') {
      // 終焉猩紅巨蠍 (Crimson Abyssal Scorpion)
      ctx.save();
      for (let s = 1; s <= 5; s++) {
        const sx = -r * (0.35 + s * 0.2);
        const sy = Math.sin(t * 3 + s * 0.7) * (8 + s * 4);
        ctx.fillStyle = s === 5 ? '#ef4444' : '#7f1d1d';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r * (0.32 - s * 0.035), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(1, side);
        const clamp = Math.sin(t * 4.2) * 0.18;
        ctx.fillStyle = '#991b1b';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r * 0.85, r * 0.55, r * 0.36, 0.3 + clamp, Math.PI * 1.7 - clamp);
        ctx.lineTo(r * 0.75, r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(r * 0.4, -r * 0.18, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.4, r * 0.18, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (variant === 'shark') {
      // 血海雷暴巨鯊 (Crimson Cyber-Shark)
      ctx.save();
      const tailWag = Math.sin(t * 5) * r * 0.22;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(1, side);
        ctx.fillStyle = '#991b1b';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(r * 0.25, r * 0.32);
        ctx.lineTo(-r * 0.45, r * 1.25);
        ctx.lineTo(-r * 0.55, r * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, 0);
      ctx.lineTo(-r * 1.38, -r * 0.55 + tailWag);
      ctx.lineTo(-r * 1.05, tailWag * 0.5);
      ctx.lineTo(-r * 1.38, r * 0.55 + tailWag);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(r * 1.18, 0);
      ctx.quadraticCurveTo(r * 0.45, -r * 0.62, -r * 0.88, -r * 0.22);
      ctx.lineTo(-r * 0.88, r * 0.22);
      ctx.quadraticCurveTo(r * 0.45, r * 0.62, r * 1.18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.22, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.62, r * 0.22, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (variant === 'kitsune') {
      // 緋紅九尾機狐 (Crimson Mech-Kitsune): 7 Waving Blood-Crimson Tails + Cyber Fox Mask!
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const fanA = Math.PI + ((i - 3) / 3) * 0.95 + Math.sin(t * 3.2 + i) * 0.12;
        ctx.save();
        ctx.rotate(fanA);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(220, 38, 38, 0.78)' : 'rgba(153, 27, 27, 0.72)';
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(r * 0.7, -r * 0.28, r * 1.48, 0);
        ctx.quadraticCurveTo(r * 0.7, r * 0.28, 0, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.95, 0);
      ctx.lineTo(r * 0.1, -r * 0.68);
      ctx.lineTo(-r * 0.55, -r * 0.36);
      ctx.lineTo(-r * 0.55, r * 0.36);
      ctx.lineTo(r * 0.1, r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(r * 0.35, -r * 0.2, r * 0.14, r * 0.07, 0.3, 0, Math.PI * 2);
      ctx.ellipse(r * 0.35, r * 0.2, r * 0.14, r * 0.07, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Default: Original 6-Tentacle Void Leviathan
    // 1. Outer Rotating Containment Halo Ring
    ctx.save();
    ctx.rotate(t * 0.4);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Six Articulated Sci-Fi Biomech Tentacles (multi-jointed waving limbs)
    for (let i = 0; i < 6; i++) {
      const baseAngle = (i * Math.PI * 2) / 6 + Math.sin(t + i) * 0.12;
      ctx.save();
      ctx.rotate(baseAngle);
      let px = r * 0.45;
      let py = 0;
      for (let seg = 1; seg <= 4; seg++) {
        const segLen = r * 0.24;
        const sway = Math.sin(t * 2.5 + i * 1.3 + seg * 0.9) * (10 + seg * 5);
        const nx = px + segLen;
        const ny = sway;
        // Limb bone (tinted by biome boss color!)
        ctx.strokeStyle = seg % 2 === 0 ? (enemy.color || '#a855f7') : '#f59e0b';
        ctx.lineWidth = Math.max(4, 14 - seg * 2.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        // Glowing bio-joint node
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(nx, ny, Math.max(3, 7 - seg), 0, Math.PI * 2);
        ctx.fill();
        px = nx;
        py = ny;
      }
      ctx.restore();
    }

    // 3. Left & Right Armored Mandible Pincer Wings (animated opening/closing)
    const jawOpen = 0.22 + Math.sin(t * 1.8) * 0.14;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      ctx.rotate(jawOpen);
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r * 0.15, r * 0.25);
      ctx.quadraticCurveTo(r * 0.75, r * 0.85, r * 1.05, r * 0.28);
      ctx.lineTo(r * 0.65, r * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Plasma tip
      ctx.fillStyle = '#f43f5e';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(r * 1.02, r * 0.29, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Central Organic-Crystal Carapace Thorax
    ctx.save();
    ctx.scale(pulse, pulse);
    const bodyGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.68);
    bodyGrad.addColorStop(0, '#fef08a');
    bodyGrad.addColorStop(0.35, '#ef4444');
    bodyGrad.addColorStop(0.75, '#4c1d95');
    bodyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const rad = i % 2 === 0 ? r * 0.68 : r * 0.54;
      const vx = Math.cos(a) * rad;
      const vy = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 5. Three Glowing Cyber-Organic Eyes
    const eyes = [
      { x: r * 0.22, y: 0, s: 11 },
      { x: r * 0.08, y: -r * 0.22, s: 7.5 },
      { x: r * 0.08, y: r * 0.22, s: 7.5 },
    ];
    for (const eye of eyes) {
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, eye.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(eye.x + 2, eye.y, eye.s * 0.52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawGeometricEnemies(ctx: CanvasRenderingContext2D) {
    for (const enemy of this.enemies) {
      // Suicide Bomber Armed Countdown Blast Ring Warning!
      if (enemy.isBomber && enemy.bomberFuse && enemy.bomberFuse > 0) {
        const fuseFrac = 1 - Math.max(0, enemy.bomberFuse / 0.65);
        ctx.save();
        ctx.translate(enemy.x, enemy.y);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.14 + fuseFrac * 0.26})`;
        ctx.strokeStyle = Math.floor(performance.now() / 65) % 2 === 0 ? '#ffffff' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 165, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, 165 * fuseFrac, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Synchronized Harmonic Charging Ring + Directional Aim Guide (all aggroed mobs pulse in unison!)
      if (enemy.isCharging && !enemy.isBoss && enemy.aggroed) {
        const cp = enemy.chargeProgress || 0;
        const chargeCol = enemy.isElite ? '#facc15' : '#fb7185';
        ctx.save();
        // Contracting synchronized harmonic ring
        ctx.strokeStyle = chargeCol;
        ctx.globalAlpha = 0.25 + cp * 0.65;
        ctx.lineWidth = enemy.isElite ? 2.8 : 2.0;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y, enemy.radius * (2.05 - cp * 0.95), 0, Math.PI * 2);
        ctx.stroke();

        // Clean directional firing guide line
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.6;
        const targetA = enemy.angle ?? Math.atan2(this.snakeY - enemy.y, this.snakeX - enemy.x);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(enemy.x + Math.cos(targetA) * (enemy.isElite ? 95 : 68), enemy.y + Math.sin(targetA) * (enemy.isElite ? 95 : 68));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Elite Gleaming Rotating Crimson Aura Halo (unified red enemy legion!)
      if (enemy.isElite && !enemy.isBoss) {
        const et = performance.now() * 0.0025;
        ctx.save();
        ctx.translate(enemy.x, enemy.y);
        ctx.rotate(-et);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.82)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius * 1.28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.rotate(enemy.rotation);

      if (enemy.isBoss) {
        if (enemy.isBionicBoss || this.stageConfig.isSuperBoss) {
          this.renderSuperBossCreature(ctx, enemy);
        } else {
          this.renderBossGeometry(ctx, enemy);
        }
      } else {
        this.renderRegularGeometry(ctx, enemy);
      }

      ctx.restore();

      // Enemy Level Badge & HP Bar (color-coded by enemyLevel vs player level)
      const eLvl = enemy.enemyLevel || 1;
      const lvlDiff = eLvl - this.level;
      const lvlColor =
        lvlDiff >= 7 ? '#ef4444' :
        lvlDiff >= 3 ? '#f97316' :
        lvlDiff >= -2 ? '#e2e8f0' : '#4ade80';
      const yOffset = enemy.isBoss ? enemy.radius + 20 : enemy.radius + 6;

      if (enemy.hp < enemy.maxHp || enemy.isBoss || enemy.isElite) {
        const barW = enemy.isBoss ? Math.max(180, enemy.radius * 1.5) : enemy.isElite ? 48 : 26;
        const barH = enemy.isBoss ? 8 : enemy.isElite ? 4.5 : 3.5;
        const ratio = Math.max(0, enemy.hp / enemy.maxHp);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(enemy.x - barW / 2, enemy.y - yOffset, barW, barH);
        ctx.fillStyle = enemy.isBoss ? '#ef4444' : enemy.isElite ? '#f59e0b' : '#38bdf8';
        ctx.fillRect(enemy.x - barW / 2, enemy.y - yOffset, barW * ratio, barH);

        if (enemy.isBoss) {
          ctx.strokeStyle = '#ffffff66';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(enemy.x - barW / 2, enemy.y - yOffset, barW, barH);
        }
      }

      // Level Label above every enemy
      ctx.fillStyle = lvlColor;
      ctx.font = enemy.isBoss ? 'bold 12px monospace' : enemy.isElite ? 'bold 10px monospace' : 'bold 9px monospace';
      ctx.textAlign = 'center';
      const lvlText = enemy.isBoss
        ? `👑 Lv.${eLvl} 深淵層主 · ${Math.round(enemy.hp)}/${enemy.maxHp}`
        : enemy.isFieldBoss
        ? `⚔️ Lv.${eLvl} ${enemy.displayName || '野外頭目'}`
        : lvlDiff >= 15
        ? `💀 壓制不可敵 Lv.${eLvl} ${enemy.displayName || ''}`
        : lvlDiff >= 7
        ? `💀 Lv.${eLvl} ${enemy.displayName || ''}`
        : enemy.isElite
        ? `★ Lv.${eLvl} ${enemy.displayName || ''}`
        : `Lv.${eLvl} ${enemy.displayName || ''}`;
      ctx.fillText(lvlText, enemy.x, enemy.y - yOffset - 4);

      // Show live Elemental Stack Counters above enemy (e.g. 🔥3 ❄️4 🌌2)
      if (enemy.elementalStacks) {
        const iconMap: Record<string, string> = {
          BURN: '🔥',
          FROST: '❄️',
          SHOCK: '⚡',
          CORRODE: '☣️',
          VOID: '🌌',
        };
        const stackParts: string[] = [];
        for (const [el, cnt] of Object.entries(enemy.elementalStacks)) {
          if (cnt && cnt > 0) stackParts.push(`${iconMap[el] || ''}${cnt}`);
        }
        if (stackParts.length > 0) {
          ctx.font = 'bold 11px "Segoe UI", sans-serif';
          ctx.fillStyle = '#fef08a';
          ctx.fillText(stackParts.join(' '), enemy.x, enemy.y - yOffset - 18);
        }
      }
    }
  }

  private renderRegularGeometry(ctx: CanvasRenderingContext2D, enemy: Enemy) {
    const r = enemy.radius;
    const time = performance.now() / 1000;

    // Fast crisp neon style without expensive per-enemy CPU Gaussian shadowBlur!
    ctx.shadowBlur = 0;

    // Synchronized Charging Focus Ring
    if (enemy.isCharging) {
      const chargeRatio = Math.max(0, Math.min(1, enemy.chargeProgress || 0));
      const ringRadius = r * (1.9 - chargeRatio * 0.7);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = enemy.color;
    ctx.strokeStyle = enemy.isCharging ? '#ffffff' : enemy.color;
    ctx.lineWidth = enemy.isElite ? 3 : 2;

    switch (enemy.type) {
      case 'geo_sawblade': {
        // 8-Toothed Spinning Buzzsaw Wheel + Glowing Hub
        ctx.beginPath();
        const teeth = 8;
        for (let i = 0; i < teeth * 2; i++) {
          const a = (i / (teeth * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r * 1.08 : r * 0.62;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'geo_obelisk_turret': {
        // Tall Diamond Prism Obelisk with Glowing Rune Core
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.18);
        ctx.lineTo(r * 0.68, 0);
        ctx.lineTo(0, r * 1.18);
        ctx.lineTo(-r * 0.68, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-r * 0.26, -r * 0.26, r * 0.52, r * 0.52);
        break;
      }

      case 'geo_crescent_wraith': {
        // Sleek Swept Lunar Crescent Blade
        ctx.beginPath();
        ctx.arc(0, 0, r, -Math.PI * 0.72, Math.PI * 0.72, false);
        ctx.quadraticCurveTo(r * 0.15, 0, Math.cos(-Math.PI * 0.72) * r, Math.sin(-Math.PI * 0.72) * r);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r * 0.36, 0, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'geo_crystal_beetle': {
        // Spiky Armored Blood-Red Beetle Shell + Pale Crimson Spikes + Twin Mandibles
        const spikes = 10;
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const a = (i / (spikes * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r * 1.24 : r * 0.78;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.84, r * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(r * 0.65, -r * 0.28);
        ctx.lineTo(r * 1.28, -r * 0.12);
        ctx.moveTo(r * 0.65, r * 0.28);
        ctx.lineTo(r * 1.28, r * 0.12);
        ctx.stroke();
        break;
      }

      case 'geo_nova_orb': {
        // Spiky Volatile Crimson Suicide Bomber Core (flashes red/white when armed!)
        const armedFlash = enemy.bomberFuse && enemy.bomberFuse > 0 && Math.floor(time * 22) % 2 === 0;
        ctx.fillStyle = armedFlash ? '#ffffff' : '#ef4444';
        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = 2.4;
        const spikes = 12;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const a = (i / (spikes * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r * 1.22 : r * 0.68;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = armedFlash ? '#ef4444' : '#fecaca';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'geo_triangle': {
        // Equilateral triangle
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner glowing core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'geo_square': {
        // Heavy square
        ctx.beginPath();
        ctx.rect(-r, -r, r * 2, r * 2);
        ctx.fill();
        ctx.stroke();

        // Inset rotated diamond armor
        ctx.strokeStyle = '#ffffff88';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r, 0);
        ctx.lineTo(0, r);
        ctx.lineTo(-r, 0);
        ctx.closePath();
        ctx.stroke();
        break;
      }

      case 'geo_pentagon': {
        // Pentagon (5-sided)
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Core eye
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'geo_hexagon': {
        // Hexagon (6-sided)
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'geo_diamond': {
        // Diamond / Rhombus
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.3);
        ctx.lineTo(r * 0.8, 0);
        ctx.lineTo(0, r * 1.3);
        ctx.lineTo(-r * 0.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'geo_octagon': {
        // Octagon (8-sided) with outer revolving shield
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Orbiting shield facets
        ctx.strokeStyle = '#ffffffaa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'geo_star': {
        // 12-pointed spiky star
        ctx.beginPath();
        const points = 12;
        for (let i = 0; i < points * 2; i++) {
          const a = (i / (points * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? r : r * 0.45;
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'geo_vortex_triangle': {
        // 3-blade curved shuriken turbine
        ctx.beginPath();
        for (let b = 0; b < 3; b++) {
          const baseA = (b / 3) * Math.PI * 2;
          const tipX = Math.cos(baseA) * (r * 1.35);
          const tipY = Math.sin(baseA) * (r * 1.35);
          const midA = baseA + 0.45;
          const midX = Math.cos(midA) * (r * 0.5);
          const midY = Math.sin(midA) * (r * 0.5);
          if (b === 0) ctx.moveTo(tipX, tipY);
          else ctx.lineTo(tipX, tipY);
          ctx.quadraticCurveTo(0, 0, midX, midY);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Central vortex core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'geo_pulsar_ring': {
        // Double concentric neon torus rings with 3 orbiting micro-satellites
        ctx.strokeStyle = enemy.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.stroke();

        // 3 Orbiting energy satellites
        ctx.fillStyle = '#ffffff';
        for (let s = 0; s < 3; s++) {
          const sa = enemy.rotation * 2.5 + (s / 3) * Math.PI * 2;
          const sx = Math.cos(sa) * (r * 0.8);
          const sy = Math.sin(sa) * (r * 0.8);
          ctx.beginPath();
          ctx.arc(sx, sy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'geo_prism_dart': {
        // Bifurcated dual-prong chevron crystal dart with cyan rear thruster glow
        ctx.beginPath();
        ctx.moveTo(r * 1.4, 0); // Apex point
        ctx.lineTo(-r * 0.8, -r * 0.9); // Left prong
        ctx.lineTo(-r * 0.3, 0); // Center notch
        ctx.lineTo(-r * 0.8, r * 0.9); // Right prong
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Internal neon power conduit
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(r * 1.1, 0);
        ctx.lineTo(-r * 0.2, 0);
        ctx.stroke();
        break;
      }

      case 'geo_helix_spiral': {
        // Twin intertwined glowing geometric lattice nodes
        const sep = r * 0.65;
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.arc(-sep, 0, r * 0.55, 0, Math.PI * 2);
        ctx.arc(sep, 0, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Energy tether line
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-sep, 0);
        ctx.lineTo(sep, 0);
        ctx.stroke();

        // Orbiting electron rings
        ctx.strokeStyle = '#ffffffaa';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.1, r * 0.45, enemy.rotation * 1.5, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'geo_cube_sentinel': {
        // Heavy floating hollow hypercube with rotated diamond core and outer protective shield plates
        ctx.fillStyle = enemy.color;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.strokeRect(-r, -r, r * 2, r * 2);

        // Hollow inner window
        ctx.fillStyle = '#060a12';
        ctx.fillRect(-r * 0.5, -r * 0.5, r, r);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-r * 0.5, -r * 0.5, r, r);

        // Rotating core crystal
        ctx.save();
        ctx.rotate(enemy.rotation * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-3.5, -3.5, 7, 7);
        ctx.restore();
        break;
      }
    }
  }

  private renderBossGeometry(ctx: CanvasRenderingContext2D, enemy: Enemy) {
    const r = enemy.radius;
    const time = performance.now() / 1000;

    // Colossal Outer Glow
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 28;

    if (enemy.type === 'boss_icosahedron') {
      // 二十面晶體仲裁者: Rotating multi-layer geodesic crystal wireframe + pulsing core!
      ctx.fillStyle = enemy.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + time * 0.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner counter-rotating geodesic star facets
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a1 = (i / 5) * Math.PI * 2 - time * 0.9;
        const a2 = ((i + 2) / 5) * Math.PI * 2 - time * 0.9;
        ctx.moveTo(Math.cos(a1) * r * 0.72, Math.sin(a1) * r * 0.72);
        ctx.lineTo(Math.cos(a2) * r * 0.72, Math.sin(a2) * r * 0.72);
      }
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      return;
    }

    if (enemy.type === 'boss_hyper_ring') {
      // 星環軌道矩陣・環神: 3 Counter-Rotating Gyroscope Rings + Orbiting Satellite Nodes!
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.rotate(time * (ring % 2 === 0 ? 1.1 : -1.4) + ring);
        ctx.strokeStyle = ring === 0 ? enemy.color : ring === 1 ? '#facc15' : '#ffffff';
        ctx.lineWidth = 5 - ring;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1.05 - ring * 0.16), r * (0.55 + ring * 0.12), 0, 0, Math.PI * 2);
        ctx.stroke();
        // Orbiting satellite node
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(r * (1.05 - ring * 0.16), 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = enemy.color;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.shadowBlur = 0;
      return;
    }

    if (enemy.type === 'boss_prism_monolith') {
      // 多稜鏡光塔・審判方碑: Diamond-Cut Crimson Multi-Prism Obelisk!
      ctx.save();
      ctx.rotate(time * 0.65);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#991b1b';
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.12);
        ctx.lineTo(r * 0.32, -r * 0.28);
        ctx.lineTo(0, 0);
        ctx.lineTo(-r * 0.32, -r * 0.28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.shadowBlur = 0;
      return;
    }

    if (enemy.type === 'boss_tesseract') {
      // 4-Dimensional Hypercube projection (Outer square + Inset rotating hyper-cube)
      ctx.fillStyle = enemy.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;

      // Outer Square Citadel
      ctx.beginPath();
      ctx.rect(-r, -r, r * 2, r * 2);
      ctx.stroke();

      // Middle Counter-rotating square
      const midR = r * 0.75;
      ctx.save();
      ctx.rotate(-enemy.rotation * 1.5);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(-midR, -midR, midR * 2, midR * 2);
      ctx.restore();

      // Inner Core Hypercube
      const innerR = r * 0.48;
      ctx.save();
      ctx.rotate(enemy.rotation * 2.2);
      ctx.fillStyle = '#ec489966';
      ctx.fillRect(-innerR, -innerR, innerR * 2, innerR * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(-innerR, -innerR, innerR * 2, innerR * 2);
      ctx.restore();

      // Connecting Hypercube diagonal struts
      ctx.strokeStyle = '#ffffffaa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(-innerR, -innerR);
      ctx.moveTo(r, -r);
      ctx.lineTo(innerR, -innerR);
      ctx.moveTo(r, r);
      ctx.lineTo(innerR, innerR);
      ctx.moveTo(-r, r);
      ctx.lineTo(-innerR, innerR);
      ctx.stroke();

      // Orbiting Sub-Diamonds
      for (let i = 0; i < 4; i++) {
        const orbitA = enemy.rotation * 1.8 + (i / 4) * Math.PI * 2;
        const ox = Math.cos(orbitA) * (r + 26);
        const oy = Math.sin(orbitA) * (r + 26);
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.arc(ox, oy, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer Aegis Defense Ring
      ctx.strokeStyle = '#ec489988';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 14]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (enemy.type === 'boss_void_star') {
      // 16-point Void Star with concentric pulsating rings
      ctx.fillStyle = enemy.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;

      ctx.beginPath();
      const pts = 16;
      for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.52;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Outer revolving geometric runic ring
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 22, 0, Math.PI * 2);
      ctx.stroke();

      // Inner pulsating void singularity
      ctx.fillStyle = '#0f071a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      // Colossal World Eater / Primordial Doom Polygon (Wave 5 Final Titan)
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;

      // 12-sided colossal dreadnought hull
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner faceted octagon armor
      const midR = r * 0.65;
      ctx.save();
      ctx.rotate(-time * 0.8);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const px = Math.cos(a) * midR;
        const py = Math.sin(a) * midR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Triple concentric rotating outer shield barriers
      ctx.strokeStyle = '#ef4444aa';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r + 25, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b88';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([16, 12]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Central apocalyptic singularity
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 0;
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D) {
    const time = performance.now() / 1000;

    ctx.save();
    ctx.globalAlpha = 0.60; // 子彈半透明，增加視野清晰度

    for (const p of this.projectiles) {
      if (p.lobbed && p.targetX !== undefined && p.targetY !== undefined && p.maxFlightTime) {
        const frac = Math.min(1, (p.flightTime || 0) / p.maxFlightTime);
        const liftY = Math.sin(frac * Math.PI) * (p.arcHeight || 150);
        const scale = 1 + Math.sin(frac * Math.PI) * 0.65;

        // 1. Pulsing ground landing zone reticle & blast radius ring
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(p.targetX, p.targetY, p.aoeRadius || 120, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `${p.color}22`;
        ctx.beginPath();
        ctx.arc(p.targetX, p.targetY, (p.aoeRadius || 120) * frac, 0, Math.PI * 2);
        ctx.fill();

        // 2. Ground shadow beneath flying warhead
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.radius * 0.9, p.radius * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3. Airborne parabolic warhead high above walls!
        ctx.globalAlpha = 0.96;
        ctx.translate(p.x, p.y - liftY);
        ctx.scale(scale, scale);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      ctx.save();
      ctx.globalAlpha = p.source === 'enemy' ? 0.96 : 0.65;
      ctx.translate(p.x, p.y);

      if (p.source === 'enemy') {
        // High-contrast enemy threat halo so enemy bullets are unmistakably clear from player shots
        ctx.fillStyle = 'rgba(220, 38, 38, 0.34)';
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 1.15, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (p.isLaser && p.laserEndX !== undefined && p.laserEndY !== undefined) {
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 5;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.laserEndX, p.laserEndY);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const pAngle = Math.atan2(p.vy, p.vx);

      // Silky-smooth velocity motion streak trail (zero per-bullet shadowBlur lag!)
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 60) {
        const tailLen = Math.min(36, Math.max(12, spd * 0.055));
        const tx = -Math.cos(pAngle) * tailLen;
        const ty = -Math.sin(pAngle) * tailLen;
        const grad = ctx.createLinearGradient(0, 0, tx, ty);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2.5, p.radius * 1.15);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      ctx.rotate(pAngle);
      ctx.fillStyle = p.color;

      switch (p.shape) {
        case 'shard': {
          // Elongated supersonic piercing razor needle
          ctx.beginPath();
          ctx.moveTo(p.radius * 2.0, 0);
          ctx.lineTo(-p.radius, -p.radius * 0.55);
          ctx.lineTo(-p.radius * 0.4, 0);
          ctx.lineTo(-p.radius, p.radius * 0.55);
          ctx.closePath();
          ctx.fill();

          // White center energy streak
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-p.radius * 0.5, -1, p.radius * 1.8, 2);
          break;
        }

        case 'ring': {
          // Hollow expanding circular shockwave pulse ring
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#ffffffaa';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(2, p.radius - 3), 0, Math.PI * 2);
          ctx.stroke();
          break;
        }

        case 'cross': {
          // 4-point rotating cross star
          ctx.rotate(time * 6);
          const r = p.radius;
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.5);
          ctx.lineTo(r * 0.4, -r * 0.4);
          ctx.lineTo(r * 1.5, 0);
          ctx.lineTo(r * 0.4, r * 0.4);
          ctx.lineTo(0, r * 1.5);
          ctx.lineTo(-r * 0.4, r * 0.4);
          ctx.lineTo(-r * 1.5, 0);
          ctx.lineTo(-r * 0.4, -r * 0.4);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
          ctx.fill();
          break;
        }

        case 'helix_orb': {
          // Double rotating orbital plasma orbs
          ctx.rotate(time * 8);
          const orbR = p.radius * 0.5;
          const dist = p.radius * 0.7;
          ctx.beginPath();
          ctx.arc(-dist, 0, orbR, 0, Math.PI * 2);
          ctx.arc(dist, 0, orbR, 0, Math.PI * 2);
          ctx.fill();

          // Connective plasma filament
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-dist, 0);
          ctx.lineTo(dist, 0);
          ctx.stroke();
          break;
        }

        case 'crescent': {
          // Curved rotating crescent scythe blade
          ctx.rotate(time * 9);
          const r = p.radius * 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, r, -Math.PI * 0.7, Math.PI * 0.7);
          ctx.quadraticCurveTo(r * 0.2, 0, Math.cos(-Math.PI * 0.7) * r, Math.sin(-Math.PI * 0.7) * r);
          ctx.closePath();
          ctx.fill();
          break;
        }

        case 'diamond': {
          // Refractive geometric diamond
          const r = p.radius;
          ctx.beginPath();
          ctx.moveTo(r * 1.3, 0);
          ctx.lineTo(0, -r * 0.75);
          ctx.lineTo(-r * 1.1, 0);
          ctx.lineTo(0, r * 0.75);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#ffffffaa';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          break;
        }

        case 'circle':
        default: {
          if (p.burnDamage) {
            // Flame: Billowing turbulent plasma fireball with flickering fire tongues
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(0, 0, p.radius * (1.1 + Math.sin(time * 16) * 0.2), 0, Math.PI * 2);
            ctx.fill();

            // White hot core
            ctx.fillStyle = '#ffedd5';
            ctx.beginPath();
            ctx.arc(p.radius * 0.25, 0, p.radius * 0.5, 0, Math.PI * 2);
            ctx.fill();

            // Flickering plasma trail sparks
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(-p.radius * 0.8, (Math.sin(time * 24) - 0.5) * p.radius, p.radius * 0.4, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.slowAmount) {
            // Cryo: 6-pointed spinning ice snowflake crystal needle
            ctx.rotate(time * 7);
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 1.8;
            for (let a = 0; a < 6; a++) {
              const ang = (a / 6) * Math.PI * 2;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(ang) * p.radius * 1.3, Math.sin(ang) * p.radius * 1.3);
              ctx.stroke();
            }
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, p.radius * 0.35, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.aoeRadius) {
            // Plasma Mortar: Heavy swirling ion vortex with satellite spark ring
            ctx.rotate(time * 8);
            ctx.fillStyle = '#c084fc';
            ctx.beginPath();
            ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Orbiting high-energy ion spark
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(Math.cos(time * 14) * (p.radius + 3), Math.sin(time * 14) * (p.radius + 3), 3, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.color === '#38bdf8' || p.color === '#00f0ff') {
            // Gatling: Supersonic kinetic tracer dart with white-hot core & speed streak
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(p.radius * 1.8, 0);
            ctx.lineTo(-p.radius * 2.8, 0);
            ctx.stroke();

            ctx.fillStyle = '#00f0ff';
            ctx.beginPath();
            ctx.arc(p.radius * 0.4, 0, p.radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(p.radius * 0.4, 0, p.radius * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Classic projectile
            ctx.beginPath();
            ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
      }

      ctx.restore();
    }
    ctx.restore();
  }

  private drawItems(ctx: CanvasRenderingContext2D) {
    for (const item of this.items) {
      ctx.save();
      if (item.type === 'exp') {
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.moveTo(item.x, item.y - item.radius);
        ctx.lineTo(item.x + item.radius, item.y);
        ctx.lineTo(item.x, item.y + item.radius);
        ctx.lineTo(item.x - item.radius, item.y);
        ctx.closePath();
        ctx.fill();
      } else if (item.type === 'scrap') {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(item.x - item.radius, item.y - item.radius, item.radius * 2, item.radius * 2);
      } else if (item.type === 'repair') {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(item.x - 2, item.y - 6, 4, 12);
        ctx.fillRect(item.x - 6, item.y - 2, 12, 4);
      } else if (item.type === 'nuke') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      ctx.save();
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      if (p.shape === 'square') {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else if (p.shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.size);
        ctx.lineTo(p.x + p.size, p.y + p.size);
        ctx.lineTo(p.x - p.size, p.y + p.size);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawDamageNumbers(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    for (const dn of this.damageNumbers) {
      const alpha = Math.max(0, dn.life / dn.maxLife);
      const isBig = dn.color === '#f59e0b' || dn.color === '#facc15' || dn.color === '#ef4444' || dn.text.length > 5;
      ctx.font = isBig ? '900 18px "Segoe UI", "Microsoft JhengHei", sans-serif' : '800 15px "Segoe UI", monospace';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.strokeText(dn.text, dn.x, dn.y);
      ctx.fillStyle = dn.color;
      ctx.fillText(dn.text, dn.x, dn.y);
    }
    ctx.restore();
  }
}

if ((import.meta as any).hot) {
  (import.meta as any).hot.accept(() => {
    window.location.reload();
  });
}
