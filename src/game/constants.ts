/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TurretDefinition, TurretType } from '../types/game';

export const TURRET_CATALOG: Record<TurretType, TurretDefinition> = {
  GATLING: {
    type: 'GATLING',
    name: 'Gatling Cannon',
    nameZh: '雙聯裝火神機砲',
    description: '極速傾瀉高速實體彈幕，射程大增，強力壓制前方大群幾何敵軍。',
    rarity: 'common',
    baseDamage: 22,
    fireInterval: 0.12,
    color: '#38bdf8', // Sky cyan
    range: 520, // Extended range
    icon: 'Crosshair',
  },
  PLASMA: {
    type: 'PLASMA',
    name: 'Plasma Mortar',
    nameZh: '重型電漿迫擊砲',
    description: '發射超大範圍高爆電漿球，遠程轟炸密集幾何群體。',
    rarity: 'rare',
    baseDamage: 65,
    fireInterval: 0.95,
    color: '#3b82f6', // Cobalt blue
    range: 580,
    icon: 'Radio',
  },
  TESLA: {
    type: 'TESLA',
    name: 'Tesla Spire',
    nameZh: '高壓泰斯拉電弧',
    description: '超長程跳躍連鎖高壓閃電，穿梭於 5~8 個幾何敵人之間並麻痺目標。',
    rarity: 'rare',
    baseDamage: 40,
    fireInterval: 0.75,
    color: '#00f0ff', // Electric cyan blue
    range: 500,
    icon: 'Zap',
  },
  CRYO: {
    type: 'CRYO',
    name: 'Cryo Emitter',
    nameZh: '絕對零度急凍射線',
    description: '長程寒霜冰束貫穿敵人，造成 50% 冰凍減速與持續低溫崩解。',
    rarity: 'common',
    baseDamage: 20,
    fireInterval: 0.45,
    color: '#60a5fa', // Azure frost blue
    range: 540,
    icon: 'Snowflake',
  },
  FLAME: {
    type: 'FLAME',
    name: 'Flame Projector',
    nameZh: '超能蒼藍烈焰發射器',
    description: '大幅擴展的扇形超高溫蒼藍烈焰，令整片扇區敵人陷入持續灼燒。',
    rarity: 'common',
    baseDamage: 32,
    fireInterval: 0.35,
    color: '#0284c7', // Cerulean blue fire
    range: 380,
    icon: 'Flame',
  },
  LASER: {
    type: 'LASER',
    name: 'Laser Lance',
    nameZh: '超載貫穿雷射軸',
    description: '超長距離直達戰場邊緣的深藍光束，瞬間蒸發路徑上所有幾何單位。',
    rarity: 'epic',
    baseDamage: 60,
    fireInterval: 1.0,
    color: '#2563eb', // Royal blue
    range: 720,
    icon: 'Activity',
  },
  DRONE: {
    type: 'DRONE',
    name: 'Orbital Drone Hub',
    nameZh: '守護者蜂群無人機',
    description: '放出伴隨蛇身巡邏的智慧無人機，超遠程自主狙擊進犯敵軍。',
    rarity: 'epic',
    baseDamage: 26,
    fireInterval: 0.4,
    color: '#38bdf8', // Cyan blue
    range: 480,
    icon: 'Disc',
  },
  MINE_LAYER: {
    type: 'MINE_LAYER',
    name: 'Tail Mine Layer',
    nameZh: '尾部烈性地雷散佈艙',
    description: '隨遊走在蛇尾留下一排感應地雷，任何追尾的怪物踩中立即引爆。',
    rarity: 'rare',
    baseDamage: 85,
    fireInterval: 1.1,
    color: '#0ea5e9', // Ocean blue
    range: 120,
    icon: 'Bomb',
  },
  VENOM_TRAIL: {
    type: 'VENOM_TRAIL',
    name: 'Venom Sprayer',
    nameZh: '深藍腐蝕尾流閥',
    description: '在移動軌跡上留下大範圍強酸泥淖，敵軍踏入防禦瓦解並劇烈失血。',
    rarity: 'common',
    baseDamage: 25,
    fireInterval: 0.3,
    color: '#0369a1', // Deep azure blue
    range: 100,
    icon: 'Droplets',
  },
  SHIELD_GEN: {
    type: 'SHIELD_GEN',
    name: 'Aegis Field',
    nameZh: '神盾共振力場儀',
    description: '展開大範圍衝擊波力場，抵擋幾何彈幕並大距離擊退逼近敵潮。',
    rarity: 'legendary',
    baseDamage: 45,
    fireInterval: 2.8,
    color: '#00f0ff', // Cyan blue
    range: 350,
    icon: 'Shield',
  },
};

export const ARENA_WIDTH = 10000;
export const ARENA_HEIGHT = 10000;
export const WORLD_RADIUS = 4600; // Expansive Open-World Abyss radius
export const ARENA_RADIUS = WORLD_RADIUS;
export const SANCTUARY_RADIUS = 140; // Origin repair & supply beacon (non-destructible)
export const BASE_SNAKE_SPEED = 270; // Faster open-world cruising speed
export const DASH_SPEED_MULTIPLIER = 2.35;
export const SEGMENT_DISTANCE = 34;
export const SNAKE_HEAD_RADIUS = 26;
export const SNAKE_BODY_RADIUS = 16;
export const REACTOR_RADIUS = 65; // Legacy constant kept for environment compatibility
export const REACTOR_MAX_HP = 1200;
export const BASE_EXP_REQUIREMENT = 60;

export const TOTAL_GAME_DURATION = 99999; // Open-ended Abyss delve
export const TOTAL_WAVES = 5;
export const WAVE_DURATION = 60;

export interface AbyssZoneInfo {
  index: number;
  name: string;
  subtitle: string;
  minDist: number;
  maxDist: number;
  minLevelOffset: number;
  maxLevelOffset: number;
  color: string;
  accent: string;
}

export const ABYSS_ZONES: AbyssZoneInfo[] = [
  {
    index: 1,
    name: '第一帶 · 星港外環',
    subtitle: '淺層偵察帶 · 適合初期練等與補給',
    minDist: 0,
    maxDist: 900,
    minLevelOffset: 0,
    maxLevelOffset: 4,
    color: '#38bdf8',
    accent: '#0284c7',
  },
  {
    index: 2,
    name: '第二帶 · 裂隙荒原',
    subtitle: '菁英據點散佈 · 旋風與散射軍團',
    minDist: 900,
    maxDist: 1900,
    minLevelOffset: 5,
    maxLevelOffset: 11,
    color: '#10b981',
    accent: '#059669',
  },
  {
    index: 3,
    name: '第三帶 · 熔核礦脈',
    subtitle: '高壓星核與重裝方陣 · 高額零件產出',
    minDist: 1900,
    maxDist: 3000,
    minLevelOffset: 12,
    maxLevelOffset: 20,
    color: '#f59e0b',
    accent: '#d97706',
  },
  {
    index: 4,
    name: '第四帶 · 虛空迴廊',
    subtitle: '高階共振精英群 · 越級挑戰高倍經驗',
    minDist: 3000,
    maxDist: 3900,
    minLevelOffset: 21,
    maxLevelOffset: 31,
    color: '#a855f7',
    accent: '#7e22ce',
  },
  {
    index: 5,
    name: '第五帶 · 終焉深淵底層',
    subtitle: '深淵層主盤踞處 · 擊破開啟下層躍遷門',
    minDist: 3900,
    maxDist: WORLD_RADIUS,
    minLevelOffset: 32,
    maxLevelOffset: 44,
    color: '#ef4444',
    accent: '#b91c1c',
  },
];

export function getAbyssZoneByDist(dist: number): AbyssZoneInfo {
  for (let i = ABYSS_ZONES.length - 1; i >= 0; i--) {
    if (dist >= ABYSS_ZONES[i].minDist) return ABYSS_ZONES[i];
  }
  return ABYSS_ZONES[0];
}

// Dynamic Tactical Camera Zoom constants
export const BASE_CAMERA_ZOOM = 0.78;
export const BOSS_CAMERA_ZOOM = 0.62;
