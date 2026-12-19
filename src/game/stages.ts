/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EnemyType } from '../types/game';

export interface StageConfig {
  stage: number;
  name: string;
  subtitle: string;
  isSuperBoss: boolean;
  enemyPool: EnemyType[];
  mobDesc: string;
  bossType: EnemyType;
  bossName: string;
  bossColor: string;
  hpScale: number;
  speedScale: number;
  spawnRateScale: number;
}

const STAGE_THEMES: {
  name: string;
  subtitle: string;
  enemyPool: EnemyType[];
  mobDesc: string;
  bossType: EnemyType;
  bossName: string;
  bossColor: string;
}[] = [
  {
    name: '前哨偵察線',
    subtitle: '三角追獵與重方前鋒',
    enemyPool: ['geo_triangle', 'geo_square', 'geo_hexagon'],
    mobDesc: '銳角三角追獵者 · 重方甲堡壘 · 六角蜂群',
    bossType: 'boss_tesseract',
    bossName: '超維方碑・阿爾法',
    bossColor: '#38bdf8',
  },
  {
    name: '散射星雲帶',
    subtitle: '五角散彈與高速蜂群',
    enemyPool: ['geo_pentagon', 'geo_hexagon', 'geo_diamond'],
    mobDesc: '五角散彈晶體 · 六角蜂群 · 菱形幽影',
    bossType: 'boss_void_star',
    bossName: '星雲散射核・貝塔',
    bossColor: '#a855f7',
  },
  {
    name: '旋風裂隙區',
    subtitle: '螺旋突襲與疾刺刃群',
    enemyPool: ['geo_vortex_triangle', 'geo_prism_dart', 'geo_triangle'],
    mobDesc: '旋風三稜旋刃 · 晶棱疾刺 · 銳角追獵者',
    bossType: 'boss_tesseract',
    bossName: '旋風超立方・伽瑪',
    bossColor: '#06b6d4',
  },
  {
    name: '脈衝共振場',
    subtitle: '星環脈衝與雙螺旋陣',
    enemyPool: ['geo_pulsar_ring', 'geo_helix_spiral', 'geo_pentagon'],
    mobDesc: '脈衝光環 · 雙螺旋共振體 · 五角散彈',
    bossType: 'boss_void_star',
    bossName: '脈衝主宰・德爾塔',
    bossColor: '#ec4899',
  },
  {
    name: '自爆星核礦區',
    subtitle: '高爆星核與重裝方陣',
    enemyPool: ['geo_star', 'geo_square', 'geo_octagon'],
    mobDesc: '十二芒自爆星核 · 重方堡壘 · 八角巨怪',
    bossType: 'boss_world_eater',
    bossName: '星核爆裂母體・艾普西隆',
    bossColor: '#f97316',
  },
  {
    name: '禁衛聖方要塞',
    subtitle: '護盾方碑與幽影刺客',
    enemyPool: ['geo_cube_sentinel', 'geo_diamond', 'geo_prism_dart'],
    mobDesc: '禁衛方碑 · 菱形相位幽影 · 晶棱疾刺',
    bossType: 'boss_tesseract',
    bossName: '聖方禁衛長・澤塔',
    bossColor: '#eab308',
  },
  {
    name: '深淵雙旋迴廊',
    subtitle: '共振螺旋與八角暴君',
    enemyPool: ['geo_helix_spiral', 'geo_octagon', 'geo_vortex_triangle'],
    mobDesc: '雙螺旋共振體 · 八角暴君巨怪 · 旋風三稜',
    bossType: 'boss_void_star',
    bossName: '深淵雙旋王・伊塔',
    bossColor: '#8b5cf6',
  },
  {
    name: '星環封鎖陣線',
    subtitle: '光環彈幕與自爆突擊',
    enemyPool: ['geo_pulsar_ring', 'geo_star', 'geo_pentagon'],
    mobDesc: '脈衝光環 · 自爆星核 · 五角散彈',
    bossType: 'boss_world_eater',
    bossName: '星環封鎖者・西塔',
    bossColor: '#f43f5e',
  },
  {
    name: '終焉前夜防線',
    subtitle: '全精銳混合幾何軍團',
    enemyPool: ['geo_octagon', 'geo_cube_sentinel', 'geo_prism_dart', 'geo_star'],
    mobDesc: '八角巨怪 · 禁衛方碑 · 晶棱疾刺 · 自爆星核',
    bossType: 'boss_void_star',
    bossName: '終焉先鋒・約塔',
    bossColor: '#ef4444',
  },
];

export function getStageConfig(stageNum: number): StageConfig {
  const stage = Math.max(1, Math.floor(stageNum));
  const isSuperBoss = stage % 10 === 0;
  const tier = Math.floor((stage - 1) / 10);

  if (isSuperBoss) {
    const superTier = stage / 10;
    const superNames = [
      '【超級首領】原初萬象幾何帝皇',
      '【超級首領】虛空湮滅創世神',
      '【超級首領】超維終焉星穹主宰',
    ];
    return {
      stage,
      name: `第 ${stage} 大關 · 超級科幻巨獸決戰`,
      subtitle: '每十大關終極試煉 · 科幻生體巨獸降臨',
      isSuperBoss: true,
      enemyPool: ['geo_octagon', 'geo_cube_sentinel', 'geo_star', 'geo_pulsar_ring', 'geo_prism_dart'],
      mobDesc: '全精英幾何軍團總動員（八角巨怪・禁衛方碑・自爆星核・脈衝光環）',
      bossType: 'boss_world_eater',
      bossName: superNames[(superTier - 1) % superNames.length] + (superTier > 3 ? ` Mk.${superTier}` : ''),
      bossColor: '#facc15',
      hpScale: 1 + (stage - 1) * 0.22 + 0.85,
      speedScale: 1 + Math.min(0.6, (stage - 1) * 0.03),
      spawnRateScale: 1 + Math.min(0.8, (stage - 1) * 0.05),
    };
  }

  const theme = STAGE_THEMES[(stage - 1) % STAGE_THEMES.length];
  return {
    stage,
    name: `第 ${stage} 大關 · ${theme.name}`,
    subtitle: theme.subtitle,
    isSuperBoss: false,
    enemyPool: theme.enemyPool,
    mobDesc: theme.mobDesc,
    bossType: theme.bossType,
    bossName: tier > 0 ? `${theme.bossName} Mk.${tier + 1}` : theme.bossName,
    bossColor: theme.bossColor,
    hpScale: 1 + (stage - 1) * 0.18,
    speedScale: 1 + Math.min(0.5, (stage - 1) * 0.025),
    spawnRateScale: 1 + Math.min(0.7, (stage - 1) * 0.04),
  };
}

