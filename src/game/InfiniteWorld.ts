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
  | 'void_badlands'
  | 'crimson_abyss';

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
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  astral_plains: {
    id: 'astral_plains',
    name: '星光草原',
    subtitle: '開闊星原 · 補給哨站與初期野怪',
    color: '#38bdf8',
    bgTint: 'rgba(14, 165, 233, 0.08)',
    gridColor: 'rgba(56, 189, 248, 0.14)',
    difficultyMult: 1.0,
    enemyPool: ['geo_triangle', 'geo_hexagon', 'geo_square'],
    mobNames: ['星原三角獸', '星光蜂群', '巡邏方甲'],
    bossType: 'boss_tesseract',
    bossTitle: '星原守望超立方',
  },
  frost_wastes: {
    id: 'frost_wastes',
    name: '霜凍晶原',
    subtitle: '極寒冰稜 · 高速幽影與旋刃群',
    color: '#7dd3fc',
    bgTint: 'rgba(125, 211, 252, 0.10)',
    gridColor: 'rgba(186, 230, 253, 0.16)',
    difficultyMult: 1.25,
    enemyPool: ['geo_diamond', 'geo_vortex_triangle', 'geo_prism_dart'],
    mobNames: ['霜影刺客', '寒冰三稜刃', '極光疾刺'],
    bossType: 'boss_tesseract',
    bossTitle: '永凍冰晶泰坦',
  },
  venom_marsh: {
    id: 'venom_marsh',
    name: '劇毒沼域',
    subtitle: '腐蝕酸霧 · 共振螺旋與遠古神殿',
    color: '#4ade80',
    bgTint: 'rgba(34, 197, 94, 0.09)',
    gridColor: 'rgba(74, 222, 128, 0.15)',
    difficultyMult: 1.32,
    enemyPool: ['geo_helix_spiral', 'geo_pentagon', 'geo_hexagon'],
    mobNames: ['劇毒雙旋體', '酸霧散射晶', '沼澤晶蜂'],
    bossType: 'boss_void_star',
    bossTitle: '腐蝕星核母體',
  },
  magma_rift: {
    id: 'magma_rift',
    name: '熔岩裂谷',
    subtitle: '高溫熔核 · 自爆星核與重裝要塞',
    color: '#f97316',
    bgTint: 'rgba(249, 115, 22, 0.10)',
    gridColor: 'rgba(251, 146, 60, 0.16)',
    difficultyMult: 1.48,
    enemyPool: ['geo_star', 'geo_square', 'geo_octagon'],
    mobNames: ['熔核自爆星', '赤鐵重方', '熔岩八角暴君'],
    bossType: 'boss_world_eater',
    bossTitle: '熔核爆裂巨像',
  },
  void_badlands: {
    id: 'void_badlands',
    name: '虛空廢土',
    subtitle: '高能虛空 · 脈衝光環與禁衛方碑',
    color: '#c084fc',
    bgTint: 'rgba(168, 85, 247, 0.11)',
    gridColor: 'rgba(192, 132, 252, 0.17)',
    difficultyMult: 1.68,
    enemyPool: ['geo_pulsar_ring', 'geo_cube_sentinel', 'geo_prism_dart'],
    mobNames: ['虛空脈衝環', '禁衛黑方碑', '裂隙晶刺'],
    bossType: 'boss_void_star',
    bossTitle: '虛空湮滅星主',
  },
  crimson_abyss: {
    id: 'crimson_abyss',
    name: '終焉猩紅深淵',
    subtitle: '極危禁忌域 · 深淵魔王城與傳說秘寶',
    color: '#ef4444',
    bgTint: 'rgba(239, 68, 68, 0.12)',
    gridColor: 'rgba(248, 113, 113, 0.18)',
    difficultyMult: 1.95,
    enemyPool: ['geo_octagon', 'geo_cube_sentinel', 'geo_pulsar_ring', 'geo_star'],
    mobNames: ['深淵毀滅者', '猩紅聖方衛', '終焉星環', '滅世自爆核'],
    bossType: 'boss_world_eater',
    bossTitle: '原初深淵帝皇',
  },
};

export type StructureType =
  | 'OUTPOST'       // Safe healing pad + fast-travel waypoint
  | 'DUNGEON'       // Monster fortress (elite + guards -> big loot)
  | 'TEMPLE'        // Ancient shrine + chest + 2 guards
  | 'RUIN'          // Crystal ruin with 2 chests
  | 'BOSS_CITADEL'; // Massive regional boss citadel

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

export type TerrainFeatureKind = 'rock' | 'lava' | 'ice' | 'water' | 'marsh' | 'crystal';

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

export interface WorldChunk {
  key: string;
  cx: number;
  cy: number;
  biome: BiomeDef;
  baseLevel: number;
  explored: boolean;
  structure: ChunkStructure | null;
  terrain: TerrainFeature[];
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

export function getBiomeAtChunk(seed: number, cx: number, cy: number): BiomeDef {
  // Origin chunk (0,0) and immediate neighbors are always Astral Plains for a friendly start
  const distChunks = Math.hypot(cx, cy);
  if (distChunks <= 1.2) return BIOMES.astral_plains;

  // Dual-axis noise (Temperature & Void Corruption) like Minecraft biomes!
  const temp = smoothNoise(seed + 101, cx * 0.24, cy * 0.24);
  const corrupt = smoothNoise(seed + 997, cx * 0.22, cy * 0.22);

  // Farther out increases chance of Void Badlands & Crimson Abyss
  const depthBias = Math.min(0.32, distChunks * 0.035);
  const effCorrupt = Math.min(1, corrupt + depthBias);

  if (effCorrupt > 0.78) return BIOMES.crimson_abyss;
  if (effCorrupt > 0.62) return BIOMES.void_badlands;
  if (temp < 0.34) return BIOMES.frost_wastes;
  if (temp > 0.68) return BIOMES.magma_rift;
  if (corrupt > 0.42) return BIOMES.venom_marsh;
  return BIOMES.astral_plains;
}

export function getBiomeAtWorldPos(seed: number, wx: number, wy: number): BiomeDef {
  const cx = Math.floor(wx / CHUNK_SIZE);
  const cy = Math.floor(wy / CHUNK_SIZE);
  return getBiomeAtChunk(seed, cx, cy);
}

export function getLevelAtWorldPos(seed: number, wx: number, wy: number, floorOffset: number = 0): number {
  const dist = Math.hypot(wx, wy);
  const biome = getBiomeAtWorldPos(seed, wx, wy);
  const distSteps = Math.floor(dist / 320);
  return Math.max(1, Math.round((1 + floorOffset + distSteps) * biome.difficultyMult));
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
      level: 1,
      biomeId: biome.id,
      color: '#34d399',
      cleared: true,
      spawned: true,
      unlocked: true,
    };
  } else if (distChunks >= 2.2 && r1 < 0.14 && (biome.id === 'crimson_abyss' || biome.id === 'void_badlands' || biome.id === 'magma_rift' || distChunks >= 3.5)) {
    // Boss Citadel in deeper/dangerous chunks!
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

  // Generate 5~7 deterministic procedural Terrain Landforms per chunk (lakes, lava pools, ice sheets, rock ridges, crystals)
  const terrain: TerrainFeature[] = [];
  const featureCount = cx === 0 && cy === 0 ? 3 : 6;
  for (let i = 0; i < featureCount; i++) {
    const fxHash = hash2D(seed + 4100 + i * 37, cx, cy);
    const fyHash = hash2D(seed + 8200 + i * 53, cx, cy);
    const frHash = hash2D(seed + 9900 + i * 71, cx, cy);
    const fx = cx * CHUNK_SIZE + 140 + fxHash * (CHUNK_SIZE - 280);
    const fy = cy * CHUNK_SIZE + 140 + fyHash * (CHUNK_SIZE - 280);

    // Keep spawn (0,0) and structure center clear of solid obstacles
    if (Math.hypot(fx, fy) < 260) continue;
    if (structure && Math.hypot(fx - structure.x, fy - structure.y) < structure.radius + 95) continue;

    let kind: TerrainFeatureKind = 'rock';
    let solid = true;
    let color = '#1e293b';
    let edgeColor = '#475569';
    let radius = 48 + frHash * 42;
    let sides = 6 + (i % 3);

    if (biome.id === 'astral_plains') {
      if (i % 2 === 0) {
        kind = 'water'; solid = false; color = 'rgba(14, 165, 233, 0.22)'; edgeColor = '#38bdf8'; radius = 85 + frHash * 65; sides = 9;
      } else {
        kind = 'crystal'; solid = true; color = '#0f2942'; edgeColor = '#22d3ee'; radius = 38 + frHash * 26; sides = 6;
      }
    } else if (biome.id === 'frost_wastes') {
      if (i % 2 === 0) {
        kind = 'ice'; solid = false; color = 'rgba(186, 230, 253, 0.24)'; edgeColor = '#7dd3fc'; radius = 95 + frHash * 70; sides = 7;
      } else {
        kind = 'rock'; solid = true; color = '#172a45'; edgeColor = '#bae6fd'; radius = 44 + frHash * 32; sides = 5;
      }
    } else if (biome.id === 'magma_rift') {
      if (i % 2 === 0) {
        kind = 'lava'; solid = false; color = 'rgba(249, 115, 22, 0.28)'; edgeColor = '#fb923c'; radius = 80 + frHash * 65; sides = 8;
      } else {
        kind = 'rock'; solid = true; color = '#291512'; edgeColor = '#f97316'; radius = 46 + frHash * 34; sides = 6;
      }
    } else if (biome.id === 'venom_marsh') {
      if (i % 2 === 0) {
        kind = 'marsh'; solid = false; color = 'rgba(34, 197, 94, 0.22)'; edgeColor = '#4ade80'; radius = 90 + frHash * 65; sides = 9;
      } else {
        kind = 'crystal'; solid = true; color = '#0d261a'; edgeColor = '#4ade80'; radius = 40 + frHash * 26; sides = 7;
      }
    } else if (biome.id === 'void_badlands') {
      if (i % 2 === 0) {
        kind = 'ice'; solid = false; color = 'rgba(168, 85, 247, 0.22)'; edgeColor = '#c084fc'; radius = 85 + frHash * 60; sides = 6;
      } else {
        kind = 'crystal'; solid = true; color = '#23103a'; edgeColor = '#d8b4fe'; radius = 46 + frHash * 32; sides = 5;
      }
    } else {
      // crimson_abyss
      if (i % 2 === 0) {
        kind = 'lava'; solid = false; color = 'rgba(239, 68, 68, 0.30)'; edgeColor = '#f87171'; radius = 90 + frHash * 65; sides = 7;
      } else {
        kind = 'rock'; solid = true; color = '#2b0b12'; edgeColor = '#ef4444'; radius = 50 + frHash * 36; sides = 5;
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
    chest,
    wildSpawned: false,
    wildRespawnTimer: 0,
  };
}
