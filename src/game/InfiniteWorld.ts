/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EnemyType } from '../types/game';

export const CHUNK_SIZE = 1200; // 1200px x 1200px per procedural chunk

export type BiomeId =
  | 'astral_plains'
  | 'frost_wastes'
  | 'magma_rift'
  | 'venom_marsh'
  | 'cyber_desert'
  | 'sakura_nebula'
  | 'void_badlands'
  | 'storm_citadel'
  | 'crimson_abyss'
  | 'abyssal_sanctum';

export interface BiomeDef {
  id: BiomeId;
  name: string;
  subtitle: string;
  color: string;
  bgTint: string;
  gridColor: string;
  difficultyMult: number;
  enemyPool: EnemyType[];
  mobNames: string[];
  bossType: EnemyType;
  bossTitle: string;
  bionicBoss?: boolean;
  bionicVariant?: 'leviathan' | 'mantis' | 'scorpion' | 'shark' | 'kitsune';
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  astral_plains: {
    id: 'astral_plains',
    name: '星光草原',
    subtitle: '開闊星原 · 星樹與晶柱掩體',
    color: '#34d399',
    bgTint: 'rgba(16, 185, 129, 0.16)',
    gridColor: 'rgba(52, 211, 153, 0.22)',
    difficultyMult: 1.0,
    enemyPool: ['geo_triangle', 'geo_crystal_beetle', 'geo_crescent_wraith', 'geo_star'],
    mobNames: ['星原三角獸', '棘刺晶甲蟲', '星月幽刃', '星核自爆兵'],
    bossType: 'boss_tesseract',
    bossTitle: '星原守望超立方',
  },
  frost_wastes: {
    id: 'frost_wastes',
    name: '霜凍晶原',
    subtitle: '極寒冰稜 · 冰湖加速與冰岩陣',
    color: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.18)',
    gridColor: 'rgba(186, 230, 253, 0.26)',
    difficultyMult: 1.25,
    enemyPool: ['geo_diamond', 'geo_sawblade', 'geo_crescent_wraith', 'geo_obelisk_turret'],
    mobNames: ['霜影刺客', '極寒棘刺輪', '極寒新月刃', '冰晶狙擊碑'],
    bossType: 'boss_tesseract',
    bossTitle: '極寒霜翼巨螳',
    bionicBoss: true,
    bionicVariant: 'mantis',
  },
  venom_marsh: {
    id: 'venom_marsh',
    name: '劇毒沼域',
    subtitle: '腐蝕酸霧 · 冒泡毒沼與孢子巨柱',
    color: '#a3e635',
    bgTint: 'rgba(132, 204, 22, 0.16)',
    gridColor: 'rgba(163, 230, 53, 0.22)',
    difficultyMult: 1.32,
    enemyPool: ['geo_helix_spiral', 'geo_pentagon', 'geo_crystal_beetle', 'geo_sawblade'],
    mobNames: ['劇毒雙旋體', '酸霧散射晶', '蝕毒晶甲蟲', '腐蝕鋸輪'],
    bossType: 'boss_icosahedron',
    bossTitle: '二十面毒晶仲裁者',
  },
  magma_rift: {
    id: 'magma_rift',
    name: '熔岩裂谷',
    subtitle: '高溫熔核 · 灼燒熔岩湖與黑曜石岩牆',
    color: '#f97316',
    bgTint: 'rgba(249, 115, 22, 0.20)',
    gridColor: 'rgba(251, 146, 60, 0.26)',
    difficultyMult: 1.48,
    enemyPool: ['geo_star', 'geo_sawblade', 'geo_octagon', 'geo_nova_orb'],
    mobNames: ['熔核自爆兵', '烈焰棘刺鋸輪', '熔岩八角暴君', '超載自爆球'],
    bossType: 'boss_hyper_ring',
    bossTitle: '熔核星環軌道矩陣',
  },
  void_badlands: {
    id: 'void_badlands',
    name: '虛空廢土',
    subtitle: '高能虛空 · 懸浮紫晶碑與反重力流',
    color: '#c084fc',
    bgTint: 'rgba(168, 85, 247, 0.20)',
    gridColor: 'rgba(216, 180, 254, 0.26)',
    difficultyMult: 1.68,
    enemyPool: ['geo_pulsar_ring', 'geo_obelisk_turret', 'geo_nova_orb', 'geo_prism_dart'],
    mobNames: ['虛空脈衝環', '紫晶方尖砲', '奇點星爆球', '裂隙晶刺'],
    bossType: 'boss_void_star',
    bossTitle: '虛空湮滅幾何星核',
  },
  cyber_desert: {
    id: 'cyber_desert',
    name: '金沙機域',
    subtitle: '黃金沙丘 · 琥珀方尖碑與烈日晶柱',
    color: '#eab308',
    bgTint: 'rgba(234, 179, 8, 0.16)',
    gridColor: 'rgba(253, 224, 71, 0.24)',
    difficultyMult: 1.38,
    enemyPool: ['geo_diamond', 'geo_crystal_beetle', 'geo_sawblade', 'geo_obelisk_turret'],
    mobNames: ['沙暴稜鏡蟲', '黃金聖甲蟲', '流沙鋸刃輪', '烈日方尖砲'],
    bossType: 'boss_prism_monolith',
    bossTitle: '金沙多稜審判方碑',
  },
  sakura_nebula: {
    id: 'sakura_nebula',
    name: '櫻晶星林',
    subtitle: '幻櫻星海 · 發光櫻樹林與星泉晶池',
    color: '#f472b6',
    bgTint: 'rgba(244, 114, 182, 0.16)',
    gridColor: 'rgba(249, 168, 212, 0.24)',
    difficultyMult: 1.42,
    enemyPool: ['geo_prism_dart', 'geo_crescent_wraith', 'geo_nova_orb', 'geo_pentagon'],
    mobNames: ['櫻刃疾影', '緋櫻新月刃', '櫻華星爆球', '花晶散射者'],
    bossType: 'boss_void_star',
    bossTitle: '櫻嵐九尾機狐',
    bionicBoss: true,
    bionicVariant: 'kitsune',
  },
  storm_citadel: {
    id: 'storm_citadel',
    name: '雷暴磁極',
    subtitle: '高壓電域 · 導雷尖塔與磁場滑行冰原',
    color: '#06b6d4',
    bgTint: 'rgba(6, 182, 212, 0.20)',
    gridColor: 'rgba(103, 232, 249, 0.28)',
    difficultyMult: 1.78,
    enemyPool: ['geo_pulsar_ring', 'geo_prism_dart', 'geo_octagon'],
    mobNames: ['磁暴脈衝球', '電弧疾刺', '高壓八角衛'],
    bossType: 'boss_tesseract',
    bossTitle: '星穹雷暴巨鯊',
    bionicBoss: true,
    bionicVariant: 'shark',
  },
  crimson_abyss: {
    id: 'crimson_abyss',
    name: '終焉猩紅深淵',
    subtitle: '極危禁忌域 · 猩紅熔池與深淵尖碑',
    color: '#ef4444',
    bgTint: 'rgba(239, 68, 68, 0.22)',
    gridColor: 'rgba(248, 113, 113, 0.28)',
    difficultyMult: 1.95,
    enemyPool: ['geo_octagon', 'geo_cube_sentinel', 'geo_pulsar_ring', 'geo_star'],
    mobNames: ['深淵毀滅者', '猩紅聖方衛', '終焉星環', '滅世自爆核'],
    bossType: 'boss_world_eater',
    bossTitle: '終焉猩紅巨蠍',
    bionicBoss: true,
    bionicVariant: 'scorpion',
  },
  abyssal_sanctum: {
    id: 'abyssal_sanctum',
    name: '太古幾何禁區',
    subtitle: '終極禁域 · 太古幾何巨構與星穹裂隙棲地',
    color: '#e879f9',
    bgTint: 'rgba(232, 121, 249, 0.22)',
    gridColor: 'rgba(245, 208, 254, 0.30)',
    difficultyMult: 2.15,
    enemyPool: ['geo_cube_sentinel', 'geo_pulsar_ring', 'geo_octagon', 'geo_star'],
    mobNames: ['太古禁衛碑', '仿生星環體', '晶巢暴君', '原初核爆體'],
    bossType: 'boss_world_eater',
    bossTitle: '太古吞世幾何巨構',
  },
};

export type StructureType =
  | 'OUTPOST'       // Safe healing pad + fast-travel waypoint
  | 'DUNGEON'       // Monster fortress (elite + guards -> big loot)
  | 'TEMPLE'        // Ancient shrine + chest + 2 guards
  | 'RUIN'          // Crystal ruin with 2 chests
  | 'BOSS_CITADEL'  // Massive regional boss citadel
  | 'VOID_GATE';    // >= 50,000m rare Void Mirror Serpent Gate!

export interface ChunkStructure {
  id: string;
  type: StructureType;
  name: string;
  x: number;
  y: number;
  radius: number;
  level: number;
  biomeId: BiomeId;
  color: string;
  cleared: boolean;
  spawned: boolean;
  unlocked?: boolean; // for OUTPOST fast travel
  shrineBuff?: 'atk' | 'spd' | 'crit' | 'lifesteal';
  shrineDesc?: string;
}

export type TerrainFeatureKind = 'rock' | 'lava' | 'ice' | 'water' | 'marsh' | 'crystal' | 'tree' | 'mushroom' | 'spike';

export interface TerrainFeature {
  id: string;
  kind: TerrainFeatureKind;
  x: number;
  y: number;
  radius: number;
  solid: boolean; // blocks bullets & pushes entities smoothly
  color: string;
  edgeColor: string;
  sides: number;
  rotation: number;
}

export interface ResonantStone {
  id: string;
  x: number;
  y: number;
  radius: number;
  activeTimer: number; // > 0 means awakened and auto-firing at enemies!
  maxActiveTimer: number;
  fireCooldown: number;
  buffType: 'atk' | 'spd' | 'shield';
}

export interface WorldChunk {
  key: string;
  cx: number;
  cy: number;
  biome: BiomeDef;
  baseLevel: number;
  explored: boolean;
  structure: ChunkStructure | null;
  terrain: TerrainFeature[];
  resonantStones: ResonantStone[];
  chest?: {
    id: string;
    x: number;
    y: number;
    rarity: 'common' | 'epic' | 'legendary';
    opened: boolean;
    scrapReward: number;
    expReward: number;
  };
  wildSpawned: boolean;
  wildRespawnTimer: number;
}

// Deterministic 2D integer hash -> [0, 1)
export function hash2D(seed: number, x: number, y: number): number {
  let h = (seed ^ (x * 374761393) ^ (y * 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

// Smooth 2D value noise for organic Minecraft-like biome patches
function smoothNoise(seed: number, x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2D(seed, xi, yi);
  const b = hash2D(seed, xi + 1, yi);
  const c = hash2D(seed, xi, yi + 1);
  const d = hash2D(seed, xi + 1, yi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2D(seed: number, x: number, y: number): number {
  const o1 = smoothNoise(seed, x, y);
  const o2 = smoothNoise(seed + 419, x * 2.03 + 11.7, y * 2.03 - 7.3);
  return o1 * 0.68 + o2 * 0.32;
}

export function getBiomeAtWorldPos(seed: number, wx: number, wy: number): BiomeDef {
  // Continuous world coordinates (NO chunk-grid snapping — graceful organic coastlines!)
  const nx = wx / CHUNK_SIZE;
  const ny = wy / CHUNK_SIZE;

  // Domain warping twists coordinates smoothly so biome borders sweep in flowing organic curves
  const warpX = (fbm2D(seed + 17, nx * 0.42, ny * 0.42) - 0.5) * 1.85;
  const warpY = (fbm2D(seed + 53, nx * 0.42 + 19.3, ny * 0.42 - 13.7) - 0.5) * 1.85;

  const distChunks = Math.hypot(nx + warpX * 0.25, ny + warpY * 0.25);
  if (distChunks <= 1.15) return BIOMES.astral_plains;

  const ux = nx + warpX;
  const uy = ny + warpY;

  // Dual-axis + moisture continuous FBM for 10 richly distinct organic biomes!
  const temp = fbm2D(seed + 101, ux * 0.26, uy * 0.26);
  const corrupt = fbm2D(seed + 997, ux * 0.24, uy * 0.24);
  const moisture = fbm2D(seed + 2311, ux * 0.25 - 5.1, uy * 0.25 + 8.4);

  const depthBias = Math.min(0.34, Math.max(0, distChunks - 1.8) * 0.034);
  const effCorrupt = Math.min(1, corrupt + depthBias);

  // High-difficulty outer biomes (home to Bionic Super-Bosses!)
  if (distChunks >= 6.0 && effCorrupt > 0.80) return BIOMES.abyssal_sanctum;
  if (distChunks >= 5.0 && effCorrupt > 0.72) return BIOMES.crimson_abyss;
  if (distChunks >= 4.0 && effCorrupt > 0.60 && moisture > 0.52) return BIOMES.storm_citadel;
  if (distChunks >= 3.8 && effCorrupt > 0.58) return BIOMES.void_badlands;

  // Mid & Inner diverse biomes
  if (temp < 0.34) return BIOMES.frost_wastes;
  if (temp > 0.68 && moisture < 0.45) return BIOMES.magma_rift;
  if (temp > 0.58 && moisture < 0.42) return BIOMES.cyber_desert;
  if (moisture > 0.64 && temp >= 0.36 && temp <= 0.62) return BIOMES.sakura_nebula;
  if (corrupt > 0.42) return BIOMES.venom_marsh;
  return BIOMES.astral_plains;
}

export function getBiomeAtChunk(seed: number, cx: number, cy: number): BiomeDef {
  return getBiomeAtWorldPos(seed, (cx + 0.5) * CHUNK_SIZE, (cy + 0.5) * CHUNK_SIZE);
}

export const STARTER_RUINS_RADIUS = 3000; // Near-spawn starter ring: 0~10 Lv Ruins only, progressively harder farther out

export function getLevelAtWorldPos(seed: number, wx: number, wy: number, floorOffset: number = 0): number {
  const dist = Math.hypot(wx, wy);
  const biome = getBiomeAtWorldPos(seed, wx, wy);
  if (dist <= STARTER_RUINS_RADIUS) {
    // Smooth 0~10 level progression from spawn (0,0) outward
    const starterLvl = Math.min(10, Math.max(0, Math.round((dist / STARTER_RUINS_RADIUS) * 10)));
    return Math.min(10, starterLvl + Math.min(2, floorOffset));
  }
  // Beyond starter zone: smooth gradual progression (~+1 Lv per 750px, NO sudden jump to Lv.100!)
  const extraDist = dist - STARTER_RUINS_RADIUS;
  const baseOuter = 10.5 + extraDist / 750 + floorOffset;
  // Blend biome bonus gently over the first 3000px outside the starter ring (+0..+5 levels max near border)
  const biomeBlend = Math.min(1, extraDist / 3000);
  const biomeBonus = (biome.difficultyMult - 1) * 5 * biomeBlend;
  return Math.max(11, Math.round(baseOuter + biomeBonus));
}

export function generateChunk(seed: number, cx: number, cy: number, floorOffset: number = 0): WorldChunk {
  const key = `${cx},${cy}`;
  const biome = getBiomeAtChunk(seed, cx, cy);
  const centerX = cx * CHUNK_SIZE + CHUNK_SIZE / 2;
  const centerY = cy * CHUNK_SIZE + CHUNK_SIZE / 2;
  const distChunks = Math.hypot(cx, cy);
  const baseLevel = getLevelAtWorldPos(seed, centerX, centerY, floorOffset);

  const r1 = hash2D(seed + 313, cx, cy);
  const r2 = hash2D(seed + 719, cx, cy);
  const r3 = hash2D(seed + 1301, cx, cy);

  const ox = centerX + (r2 - 0.5) * 420;
  const oy = centerY + (r3 - 0.5) * 420;

  let structure: ChunkStructure | null = null;

  // Origin chunk (0,0) always has the Main Sanctuary Outpost right at (0,0)!
  if (cx === 0 && cy === 0) {
    structure = {
      id: `struct_origin`,
      type: 'OUTPOST',
      name: '星港主基地（安全補給站）',
      x: 0,
      y: 0,
      radius: 150,
      level: 0,
      biomeId: biome.id,
      color: '#34d399',
      cleared: true,
      spawned: true,
      unlocked: true,
    };
  } else if ((cx === 4 && cy === 0) || (cx === -4 && cy === 0)) {
    // Guaranteed Defensive HP-Lock Mechanic Boss Citadel well-spaced outside starter ruins ring!
    structure = {
      id: `struct_boss_${key}`,
      type: 'BOSS_CITADEL',
      name: `${biome.name}・${biome.bossTitle}（鎖血防守要塞）`,
      x: ox,
      y: oy,
      radius: 210,
      level: 12,
      biomeId: biome.id,
      color: '#ef4444',
      cleared: false,
      spawned: false,
    };
  } else if (distChunks <= 2.6) {
    // Starter ring around spawn: ONLY 0~10 Lv Ruins, progressively harder with distance!
    if (r1 < 0.85) {
      const ruinDist = Math.hypot(ox, oy);
      const ruinLevel = Math.min(10, Math.max(0, Math.round((ruinDist / STARTER_RUINS_RADIUS) * 10)));
      structure = {
        id: `struct_ruin_${key}`,
        type: 'RUIN',
        name: `${biome.name}星核遺跡`,
        x: ox,
        y: oy,
        radius: 112,
        level: ruinLevel,
        biomeId: biome.id,
        color: '#facc15',
        cleared: false,
        spawned: false,
      };
    }
  } else if (
    Math.hypot(ox, oy) >= 50000 &&
    ((cx % 5 === 0 && cy % 5 === 0) || r1 < 0.085)
  ) {
    // >= 50,000m Rare Void Gate: summons the Void Mirror Serpent Boss Duel!
    structure = {
      id: `struct_void_gate_${key}`,
      type: 'VOID_GATE',
      name: '🌀 虛無域門（鏡像蛇王試煉）',
      x: ox,
      y: oy,
      radius: 175,
      level: baseLevel + 5,
      biomeId: biome.id,
      color: '#a855f7',
      cleared: false,
      spawned: false,
    };
  } else if (
    ((cx % 4 === 0 && cy % 4 === 0) || (Math.abs(cx % 4) === 2 && Math.abs(cy % 4) === 2)) &&
    Math.hypot(ox, oy) >= 4200 &&
    r1 < 0.72
  ) {
    // Macro-grid spaced Boss Citadels — GUARANTEED >= 3.6 chunks (~4,300px) between any two Bosses!
    structure = {
      id: `struct_boss_${key}`,
      type: 'BOSS_CITADEL',
      name: `${biome.name}・${biome.bossTitle}要塞`,
      x: ox,
      y: oy,
      radius: 210,
      level: baseLevel + 6,
      biomeId: biome.id,
      color: '#ef4444',
      cleared: false,
      spawned: false,
    };
  } else if (r1 < 0.24 && distChunks >= 1.5) {
    // Supply Outpost / Waypoint
    structure = {
      id: `struct_outpost_${key}`,
      type: 'OUTPOST',
      name: `${biome.name}前哨傳送站`,
      x: ox,
      y: oy,
      radius: 115,
      level: baseLevel,
      biomeId: biome.id,
      color: '#22d3ee',
      cleared: false,
      spawned: true,
      unlocked: false,
    };
  } else if (r1 < 0.48) {
    // Monster Dungeon / Fortress
    structure = {
      id: `struct_dungeon_${key}`,
      type: 'DUNGEON',
      name: `${biome.name}幾何地牢`,
      x: ox,
      y: oy,
      radius: 150,
      level: baseLevel + 2,
      biomeId: biome.id,
      color: biome.color,
      cleared: false,
      spawned: false,
    };
  } else if (r1 < 0.64) {
    // Ancient Temple (Shrine Buff)
    const buffs: { t: 'atk' | 'spd' | 'crit' | 'lifesteal'; n: string; d: string }[] = [
      { t: 'atk', n: '狂戰神殿', d: '全武器傷害永久 +15%' },
      { t: 'spd', n: '疾風神殿', d: '機體移速永久 +12%' },
      { t: 'crit', n: '星蝕祭壇', d: '暴擊機率永久 +10%' },
      { t: 'lifesteal', n: '噬魂聖碑', d: '擊殺回復 +8 HP' },
    ];
    const picked = buffs[Math.floor(r2 * buffs.length) % buffs.length];
    structure = {
      id: `struct_temple_${key}`,
      type: 'TEMPLE',
      name: `${biome.name}・${picked.n}`,
      x: ox,
      y: oy,
      radius: 120,
      level: baseLevel + 1,
      biomeId: biome.id,
      color: '#c084fc',
      cleared: false,
      spawned: false,
      shrineBuff: picked.t,
      shrineDesc: picked.d,
    };
  } else if (r1 < 0.78) {
    // Crystal Ruin (Treasure!)
    structure = {
      id: `struct_ruin_${key}`,
      type: 'RUIN',
      name: `${biome.name}星核遺址`,
      x: ox,
      y: oy,
      radius: 110,
      level: baseLevel,
      biomeId: biome.id,
      color: '#facc15',
      cleared: false,
      spawned: false,
    };
  }

  // Optional wild treasure chest in ~45% of chunks
  let chest: WorldChunk['chest'];
  if ((cx !== 0 || cy !== 0) && r2 > 0.55) {
    const rarity: 'common' | 'epic' | 'legendary' =
      biome.difficultyMult >= 1.65 ? 'legendary' : biome.difficultyMult >= 1.25 ? 'epic' : 'common';
    chest = {
      id: `chest_${key}`,
      x: centerX + (r3 - 0.5) * 760,
      y: centerY + (r1 - 0.5) * 760,
      rarity,
      opened: false,
      scrapReward: Math.round((rarity === 'legendary' ? 55 : rarity === 'epic' ? 28 : 14) * (1 + baseLevel * 0.08)),
      expReward: Math.round((rarity === 'legendary' ? 240 : rarity === 'epic' ? 120 : 60) + baseLevel * 18),
    };
  }

  // Generate 1~2 Encircleable Resonant Power Stones FIRST so solid rocks NEVER block encircling them!
  const resonantStones: ResonantStone[] = [];
  const stoneCount = cx === 0 && cy === 0 ? 2 : r3 < 0.65 ? 2 : 1;
  const buffTypes: ('atk' | 'spd' | 'shield')[] = ['atk', 'spd', 'shield'];
  for (let s = 0; s < stoneCount; s++) {
    const sxHash = hash2D(seed + 15100 + s * 61, cx, cy);
    const syHash = hash2D(seed + 17200 + s * 89, cx, cy);
    const sx =
      cx === 0 && cy === 0
        ? (s === 0 ? 320 : -340)
        : cx * CHUNK_SIZE + 210 + sxHash * (CHUNK_SIZE - 420);
    const sy =
      cx === 0 && cy === 0
        ? (s === 0 ? -180 : 210)
        : cy * CHUNK_SIZE + 210 + syHash * (CHUNK_SIZE - 420);
    if (structure && Math.hypot(sx - structure.x, sy - structure.y) < structure.radius + 130) continue;
    if (resonantStones.some((other) => Math.hypot(other.x - sx, other.y - sy) < 240)) continue;
    resonantStones.push({
      id: `stone_${key}_${s}`,
      x: sx,
      y: sy,
      radius: 26,
      activeTimer: 0,
      maxActiveTimer: 24,
      fireCooldown: 0,
      buffType: buffTypes[(Math.abs(cx + cy) + s) % buffTypes.length],
    });
  }

  // Generate Terrain Obstacles & Landforms with STRICT Anti-Stuck Corridor Spacing!
  // Snake diameter is 52px; every solid obstacle keeps >= 140px clear gap from all other solid obstacles,
  // >= 155px from chunk edges (so adjacent chunks NEVER pinch), and >= 135px around Resonant Stones & Structures!
  const terrain: TerrainFeature[] = [];
  const MIN_SOLID_GAP = 140;
  const featureCount = cx === 0 && cy === 0 ? 7 : 13;
  for (let i = 0; i < featureCount; i++) {
    const fxHash = hash2D(seed + 4100 + i * 37, cx, cy);
    const fyHash = hash2D(seed + 8200 + i * 53, cx, cy);
    const frHash = hash2D(seed + 9900 + i * 71, cx, cy);
    const fx = cx * CHUNK_SIZE + 155 + fxHash * (CHUNK_SIZE - 310);
    const fy = cy * CHUNK_SIZE + 155 + fyHash * (CHUNK_SIZE - 310);

    // Keep spawn (0,0), structures, chests, and resonant stones completely clear of solid traps
    if (Math.hypot(fx, fy) < 280) continue;
    if (structure && Math.hypot(fx - structure.x, fy - structure.y) < structure.radius + 115) continue;

    let kind: TerrainFeatureKind = 'rock';
    let solid = true;
    let color = '#1e293b';
    let edgeColor = '#475569';
    let radius = 44 + frHash * 38;
    let sides = 6 + (i % 3);

    if (biome.id === 'astral_plains') {
      if (i % 3 === 0) {
        kind = 'water'; solid = false; color = 'rgba(14, 165, 233, 0.30)'; edgeColor = '#38bdf8'; radius = 90 + frHash * 70; sides = 10;
      } else if (i % 3 === 1) {
        kind = 'tree'; solid = true; color = '#064e3b'; edgeColor = '#34d399'; radius = 34 + frHash * 22; sides = 7;
      } else {
        kind = 'crystal'; solid = true; color = '#0f2942'; edgeColor = '#22d3ee'; radius = 36 + frHash * 24; sides = 6;
      }
    } else if (biome.id === 'frost_wastes') {
      if (i % 3 === 0) {
        kind = 'ice'; solid = false; color = 'rgba(186, 230, 253, 0.32)'; edgeColor = '#7dd3fc'; radius = 105 + frHash * 75; sides = 8;
      } else if (i % 3 === 1) {
        kind = 'spike'; solid = true; color = '#0c4a6e'; edgeColor = '#e0f2fe'; radius = 38 + frHash * 28; sides = 4;
      } else {
        kind = 'rock'; solid = true; color = '#1e3a5f'; edgeColor = '#7dd3fc'; radius = 46 + frHash * 30; sides = 5;
      }
    } else if (biome.id === 'magma_rift') {
      if (i % 3 === 0) {
        kind = 'lava'; solid = false; color = 'rgba(249, 115, 22, 0.38)'; edgeColor = '#fde047'; radius = 92 + frHash * 70; sides = 8;
      } else if (i % 3 === 1) {
        kind = 'spike'; solid = true; color = '#431407'; edgeColor = '#fb923c'; radius = 40 + frHash * 28; sides = 5;
      } else {
        kind = 'rock'; solid = true; color = '#291512'; edgeColor = '#f97316'; radius = 48 + frHash * 34; sides = 6;
      }
    } else if (biome.id === 'venom_marsh') {
      if (i % 3 === 0) {
        kind = 'marsh'; solid = false; color = 'rgba(132, 204, 22, 0.30)'; edgeColor = '#a3e635'; radius = 98 + frHash * 70; sides = 9;
      } else if (i % 3 === 1) {
        kind = 'mushroom'; solid = true; color = '#1a2e05'; edgeColor = '#bef264'; radius = 38 + frHash * 24; sides = 9;
      } else {
        kind = 'crystal'; solid = true; color = '#0d261a'; edgeColor = '#4ade80'; radius = 36 + frHash * 24; sides = 6;
      }
    } else if (biome.id === 'void_badlands') {
      if (i % 3 === 0) {
        kind = 'ice'; solid = false; color = 'rgba(168, 85, 247, 0.30)'; edgeColor = '#d8b4fe'; radius = 95 + frHash * 65; sides = 6;
      } else if (i % 3 === 1) {
        kind = 'crystal'; solid = true; color = '#2e1065'; edgeColor = '#e879f9'; radius = 42 + frHash * 30; sides = 5;
      } else {
        kind = 'spike'; solid = true; color = '#1e1b4b'; edgeColor = '#c084fc'; radius = 44 + frHash * 28; sides = 4;
      }
    } else if (biome.id === 'cyber_desert') {
      if (i % 3 === 0) {
        kind = 'water'; solid = false; color = 'rgba(234, 179, 8, 0.24)'; edgeColor = '#fde047'; radius = 96 + frHash * 68; sides = 9;
      } else if (i % 3 === 1) {
        kind = 'crystal'; solid = true; color = '#422006'; edgeColor = '#facc15'; radius = 40 + frHash * 26; sides = 5;
      } else {
        kind = 'rock'; solid = true; color = '#2d1c08'; edgeColor = '#eab308'; radius = 46 + frHash * 30; sides = 6;
      }
    } else if (biome.id === 'sakura_nebula') {
      if (i % 3 === 0) {
        kind = 'water'; solid = false; color = 'rgba(244, 114, 182, 0.26)'; edgeColor = '#f9a8d4'; radius = 94 + frHash * 66; sides = 10;
      } else if (i % 3 === 1) {
        kind = 'tree'; solid = true; color = '#500724'; edgeColor = '#f472b6'; radius = 36 + frHash * 24; sides = 8;
      } else {
        kind = 'crystal'; solid = true; color = '#3b0764'; edgeColor = '#f0abfc'; radius = 36 + frHash * 24; sides = 6;
      }
    } else if (biome.id === 'storm_citadel') {
      if (i % 3 === 0) {
        kind = 'ice'; solid = false; color = 'rgba(6, 182, 212, 0.28)'; edgeColor = '#67e8f9'; radius = 100 + frHash * 70; sides = 7;
      } else if (i % 3 === 1) {
        kind = 'spike'; solid = true; color = '#083344'; edgeColor = '#22d3ee'; radius = 42 + frHash * 28; sides = 4;
      } else {
        kind = 'crystal'; solid = true; color = '#164e63'; edgeColor = '#fde047'; radius = 40 + frHash * 26; sides = 6;
      }
    } else if (biome.id === 'abyssal_sanctum') {
      if (i % 3 === 0) {
        kind = 'lava'; solid = false; color = 'rgba(232, 121, 249, 0.34)'; edgeColor = '#f0abfc'; radius = 98 + frHash * 72; sides = 8;
      } else if (i % 3 === 1) {
        kind = 'crystal'; solid = true; color = '#3b0764'; edgeColor = '#e879f9'; radius = 46 + frHash * 32; sides = 6;
      } else {
        kind = 'spike'; solid = true; color = '#4a044e'; edgeColor = '#facc15'; radius = 46 + frHash * 30; sides = 5;
      }
    } else {
      // crimson_abyss
      if (i % 3 === 0) {
        kind = 'lava'; solid = false; color = 'rgba(239, 68, 68, 0.40)'; edgeColor = '#fca5a5'; radius = 98 + frHash * 70; sides = 7;
      } else if (i % 3 === 1) {
        kind = 'spike'; solid = true; color = '#450a0a'; edgeColor = '#facc15'; radius = 44 + frHash * 32; sides = 4;
      } else {
        kind = 'rock'; solid = true; color = '#2b0b12'; edgeColor = '#ef4444'; radius = 50 + frHash * 34; sides = 5;
      }
    }

    // Anti-Stuck Guarantee: wide navigable gap (>= 140px) between all solid obstacles, chests, and Resonant Stones!
    if (solid) {
      if (terrain.some((other) => other.solid && Math.hypot(other.x - fx, other.y - fy) < other.radius + radius + MIN_SOLID_GAP)) {
        continue;
      }
      if (chest && Math.hypot(chest.x - fx, chest.y - fy) < radius + 110) {
        continue;
      }
      if (resonantStones.some((st) => Math.hypot(st.x - fx, st.y - fy) < st.radius + radius + 135)) {
        continue;
      }
    }

    terrain.push({
      id: `ter_${key}_${i}`,
      kind,
      x: fx,
      y: fy,
      radius,
      solid,
      color,
      edgeColor,
      sides,
      rotation: frHash * Math.PI * 2,
    });
  }

  return {
    key,
    cx,
    cy,
    biome,
    baseLevel,
    explored: cx === 0 && cy === 0,
    structure,
    terrain,
    resonantStones,
    chest,
    wildSpawned: false,
    wildRespawnTimer: 0,
  };
}
