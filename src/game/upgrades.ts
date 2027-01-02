/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TURRET_CATALOG } from './constants';
import { GameEngine } from './GameEngine';
import { TurretType, UpgradeOption } from '../types/game';

/**
 * 6 Fixed Core Weapons for Level-Up 3-Pick-1 — each has its own unique weapon portrait & dedicated weapon rune!
 */
export const CORE_UPGRADE_WEAPONS: TurretType[] = [
  'GATLING',
  'LASER',
  'CRYO',
  'TESLA',
  'PLASMA',
  'DRONE',
];

const WEAPON_RUNE_INFO: Record<
  TurretType,
  { runeName: string; runeDesc: string; bonusFn: (engine: GameEngine) => void }
> = {
  GATLING: {
    runeName: '火神彈鏈符文',
    runeDesc: '【火神機砲專屬符文】強化所有火神機砲射速與貫穿火力，全傷害 +14%！',
    bonusFn: (engine) => {
      engine.upgradeTurretsOfType('GATLING');
      engine.globalDamageMult += 0.14;
    },
  },
  LASER: {
    runeName: '極光折射符文',
    runeDesc: '【貫穿雷射專屬符文】強化所有貫穿雷射軸，暴擊率 +6%，全傷害 +16%！',
    bonusFn: (engine) => {
      engine.upgradeTurretsOfType('LASER');
      engine.critChance += 0.06;
      engine.globalDamageMult += 0.16;
    },
  },
  CRYO: {
    runeName: '絕對霜裂符文',
    runeDesc: '【急凍射線專屬符文】強化所有急凍射線，元素反應傷害 +25%，護盾 +35！',
    bonusFn: (engine) => {
      engine.upgradeTurretsOfType('CRYO');
      engine.elementalDamageMult += 0.25;
      engine.snakeMaxShield += 35;
      engine.snakeShield = Math.min(engine.snakeMaxShield, engine.snakeShield + 35);
    },
  },
  TESLA: {
    runeName: '高壓連鎖符文',
    runeDesc: '【泰斯拉電弧專屬符文】強化所有電弧跳躍威力，元素半徑 +20%，過載充能 +15%！',
    bonusFn: (engine) => {
      engine.upgradeTurretsOfType('TESLA');
      engine.elementalRadiusMult += 0.2;
      engine.overdriveGainBonus += 0.15;
    },
  },
  PLASMA: {
    runeName: '聚變星核符文',
    runeDesc: '【電漿迫擊砲專屬符文】強化所有電漿迫擊砲爆破範圍，全傷害 +18%！',
    bonusFn: (engine) => {
      engine.upgradeTurretsOfType('PLASMA');
      engine.globalDamageMult += 0.18;
    },
  },
  DRONE: {
    runeName: '蜂群協同符文',
    runeDesc: '【無人機群專屬符文】強化所有守護無人機，生命上限 +90 並回復 40% 生命！',
    bonusFn: (engine) => {
      engine.upgradeTurretsOfType('DRONE');
      engine.snakeMaxHp += 90;
      engine.snakeHp = Math.min(engine.snakeMaxHp, engine.snakeHp + Math.round(engine.snakeMaxHp * 0.4));
    },
  },
  FLAME: {
    runeName: '烈焰符文',
    runeDesc: '強化烈焰火力。',
    bonusFn: (engine) => engine.upgradeTurretsOfType('FLAME'),
  },
  MINE_LAYER: {
    runeName: '地雷符文',
    runeDesc: '強化地雷火力。',
    bonusFn: (engine) => engine.upgradeTurretsOfType('MINE_LAYER'),
  },
  VENOM_TRAIL: {
    runeName: '腐蝕符文',
    runeDesc: '強化腐蝕尾流。',
    bonusFn: (engine) => engine.upgradeTurretsOfType('VENOM_TRAIL'),
  },
  SHIELD_GEN: {
    runeName: '神盾符文',
    runeDesc: '強化神盾力場。',
    bonusFn: (engine) => engine.upgradeTurretsOfType('SHIELD_GEN'),
  },
};

/**
 * Star-Tier Rarity Progression (Matches Gacha):
 * ★1 ~ ★3 -> white (常規白)
 * ★4 ~ ★5 -> blue  (精良藍 R)
 * ★6 ~ ★7 -> purple (史詩紫 SR)
 * ★8 ~ ★9 -> gold  (傳說金 SSR)
 * ★10 ~ ★11 -> crimson (猩紅神話 UR)
 * ★12+    -> neon  (🌈 真霓虹虹彩神域)
 */
export function getStarTierRarity(starLevel: number): {
  tierRarity: 'white' | 'blue' | 'purple' | 'gold' | 'crimson' | 'neon';
  rarity: UpgradeOption['rarity'];
} {
  if (starLevel >= 12) return { tierRarity: 'neon', rarity: 'legendary' };
  if (starLevel >= 10) return { tierRarity: 'crimson', rarity: 'legendary' };
  if (starLevel >= 8) return { tierRarity: 'gold', rarity: 'legendary' };
  if (starLevel >= 6) return { tierRarity: 'purple', rarity: 'epic' };
  if (starLevel >= 4) return { tierRarity: 'blue', rarity: 'rare' };
  return { tierRarity: 'white', rarity: 'common' };
}

function getCurrentWeaponStar(engine: GameEngine, type: TurretType): number {
  const segLevels = engine.segments.filter((s) => s.turretType === type).map((s) => s.turretLevel);
  const headLevels = engine.headWeapons.filter((w) => w.type === type).map((w) => w.level);
  const count = segLevels.length + headLevels.length;
  const maxLv = Math.max(0, ...segLevels, ...headLevels);
  if (count === 0) return 0;
  return maxLv + Math.max(0, count - 1);
}

export function generateUpgradeOptions(engine: GameEngine): UpgradeOption[] {
  const candidates: UpgradeOption[] = [];

  for (const type of CORE_UPGRADE_WEAPONS) {
    const def = TURRET_CATALOG[type];
    const currentStar = getCurrentWeaponStar(engine, type);
    const nextStar = currentStar + 1;
    const { tierRarity, rarity } = getStarTierRarity(nextStar);
    const hasHead = engine.headWeapons.some((w) => w.type === type);

    if (currentStar === 0) {
      // Unlock weapon (1★ White)
      candidates.push({
        id: `unlock_${type}_${Math.random()}`,
        title: def.nameZh,
        subtitle: `解鎖武器 · ${def.name}`,
        description: `掛載全新武裝節段「${def.nameZh}」，${def.description}`,
        rarity,
        tierRarity,
        starLevel: 1,
        weaponKey: type,
        isWeaponRune: false,
        category: 'module_add',
        icon: def.icon,
        targetTurret: type,
        apply: () => {
          engine.addSegment(type);
        },
      });
    } else if (!hasHead && currentStar >= 2) {
      // Promote to Head Flagship + Star Up!
      candidates.push({
        id: `head_${type}_${Math.random()}`,
        title: `${def.nameZh} · 蛇頭主砲`,
        subtitle: `升星強化 ★${nextStar}`,
        description: `於蛇頭增設「${def.nameZh}」主砲並全軍升星，前方火力與射速大幅躍升！`,
        rarity,
        tierRarity,
        starLevel: nextStar,
        weaponKey: type,
        isWeaponRune: false,
        category: 'head_mount',
        icon: def.icon,
        targetTurret: type,
        apply: () => {
          engine.addHeadWeapon(type);
          engine.upgradeTurretsOfType(type);
        },
      });
    } else {
      // Standard Weapon Star Upgrade
      candidates.push({
        id: `up_${type}_${Math.random()}`,
        title: `${def.nameZh} · 突破升星`,
        subtitle: `全體模組升星 ★${nextStar}`,
        description: `強化所有「${def.nameZh}」威力 +35%、射速 +22%，並擴充一節武裝節段！`,
        rarity,
        tierRarity,
        starLevel: nextStar,
        weaponKey: type,
        isWeaponRune: false,
        category: 'module_upgrade',
        icon: def.icon,
        targetTurret: type,
        apply: () => {
          engine.upgradeTurretsOfType(type);
          if (engine.segments.length < 24) engine.addSegment(type);
        },
      });
    }

    // Dedicated Weapon Rune Card (特定武器專屬符文，同樣顯示武器頭像與星級變色!)
    if (currentStar >= 1) {
      const rune = WEAPON_RUNE_INFO[type];
      const runeStar = currentStar + 2;
      const runeTier = getStarTierRarity(runeStar);
      candidates.push({
        id: `rune_${type}_${Math.random()}`,
        title: rune.runeName,
        subtitle: `${def.nameZh} 專屬符文 · ★${runeStar}`,
        description: rune.runeDesc,
        rarity: runeTier.rarity,
        tierRarity: runeTier.tierRarity,
        starLevel: runeStar,
        weaponKey: type,
        isWeaponRune: true,
        category: 'relic',
        icon: def.icon,
        targetTurret: type,
        apply: () => {
          rune.bonusFn(engine);
        },
      });
    }
  }

  // Pick 3 distinct weapons so the 3 cards always showcase clean, diverse weapon avatars!
  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  const picked: UpgradeOption[] = [];
  const usedWeapons = new Set<TurretType>();
  for (const c of shuffled) {
    if (c.weaponKey && !usedWeapons.has(c.weaponKey)) {
      picked.push(c);
      usedWeapons.add(c.weaponKey);
      if (picked.length === 3) break;
    }
  }
  while (picked.length < 3 && shuffled.length > picked.length) {
    const extra = shuffled.find((c) => !picked.includes(c));
    if (!extra) break;
    picked.push(extra);
  }

  return picked;
}
