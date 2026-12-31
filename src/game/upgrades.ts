/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { TURRET_CATALOG } from './constants';
import { GameEngine } from './GameEngine';
import { TurretType, UpgradeOption } from '../types/game';

export function generateUpgradeOptions(engine: GameEngine): UpgradeOption[] {
  const allTurretTypes = Object.keys(TURRET_CATALOG) as TurretType[];
  const currentBodyTypes = Array.from(new Set(engine.segments.map((s) => s.turretType)));
  const currentHeadTypes = Array.from(new Set(engine.headWeapons.map((w) => w.type)));
  const combinedTypes = Array.from(new Set([...currentHeadTypes, ...currentBodyTypes]));

  const candidates: UpgradeOption[] = [];

  // 1. Head Battery Heavy Upgrades (蛇頭主砲升級)
  currentHeadTypes.forEach((type) => {
    const def = TURRET_CATALOG[type];
    candidates.push({
      id: `head_upgrade_${type}_${Math.random()}`,
      title: `蛇頭旗艦砲超頻：${def.nameZh}`,
      subtitle: `Head Flagship ${def.name} ++`,
      description: `大幅強化蛇頭搭載的「${def.nameZh}」，傷害提升 40%，彈道速度提升 25%，射程額外延伸。`,
      rarity: 'epic',
      category: 'head_mount',
      icon: 'ChevronsUp',
      targetTurret: type,
      apply: () => {
        engine.upgradeTurretsOfType(type);
      },
    });
  });

  // 2. Mount New Battery on Head
  const unmountedOnHead = allTurretTypes.filter((t) => !currentHeadTypes.includes(t));
  unmountedOnHead.slice(0, 3).forEach((type) => {
    const def = TURRET_CATALOG[type];
    candidates.push({
      id: `head_mount_${type}_${Math.random()}`,
      title: `蛇頭增設副砲：${def.nameZh}`,
      subtitle: `Mount ${def.name} on Head`,
      description: `直接在蛇頭主戰裝甲上擴充安裝「${def.nameZh}」，前方火力傾瀉直接翻倍！`,
      rarity: def.rarity === 'common' ? 'rare' : 'epic',
      category: 'head_mount',
      icon: def.icon,
      targetTurret: type,
      apply: () => {
        engine.addHeadWeapon(type);
      },
    });
  });

  // 3. Body Segment Additions
  allTurretTypes.forEach((type) => {
    const def = TURRET_CATALOG[type];
    candidates.push({
      id: `add_seg_${type}_${Math.random()}`,
      title: `蛇身掛載：${def.nameZh}`,
      subtitle: `${def.name} Segment`,
      description: `在巨蛇身軀後方新增一節防禦裝甲，安裝「${def.nameZh}」，擴大身軀長度與共振力場。`,
      rarity: def.rarity,
      category: 'module_add',
      icon: def.icon,
      targetTurret: type,
      apply: () => {
        engine.addSegment(type);
      },
    });
  });

  // 4. Upgrade All Types
  combinedTypes.forEach((type) => {
    const def = TURRET_CATALOG[type];
    candidates.push({
      id: `upgrade_${type}_${Math.random()}`,
      title: `全軍超頻：${def.nameZh}`,
      subtitle: `${def.name} Fleet Overclock`,
      description: `蛇頭與蛇身所有「${def.nameZh}」等級 +1，射速 +25%，威力全面升級。`,
      rarity: def.rarity === 'common' ? 'rare' : 'epic',
      category: 'module_upgrade',
      icon: 'ChevronsUp',
      targetTurret: type,
      apply: () => {
        engine.upgradeTurretsOfType(type);
      },
    });
  });

  // 5. Head Range & Multi-Target Radar
  candidates.push({
    id: `head_range_${Math.random()}`,
    title: '長程廣域幾何雷達陣列',
    subtitle: 'Ultra-Range Targeting Array',
    description: '蛇頭與所有砲塔射程增加 40%，鎖敵距離大幅延伸至戰場邊緣，極限狙殺敵軍！',
    rarity: 'rare',
    category: 'snake_hull',
    icon: 'Radio',
    apply: () => {
      engine.globalDamageMult += 0.15;
    },
  });

  // 6. Kinetic Ram Blades
  candidates.push({
    id: `ram_upgrade_${Math.random()}`,
    title: '重型動能破城衝角',
    subtitle: 'Kinetic Ram Prow',
    description: '蛇頭撞擊傷害提升 60%，衝刺撞擊將直接粉碎沿途幾何敵軍並爆發衝擊波。',
    rarity: 'rare',
    category: 'snake_hull',
    icon: 'ShieldAlert',
    apply: () => {
      engine.ramDamage = Math.round(engine.ramDamage * 1.6);
    },
  });

  // 7. Turbo Dash
  candidates.push({
    id: `dash_cooldown_${Math.random()}`,
    title: '渦輪推進超頻冷卻',
    subtitle: 'Turbo Dash Supercharger',
    description: '衝刺冷卻時間縮短 30%，並在啟動時向周圍爆射破片。',
    rarity: 'rare',
    category: 'snake_hull',
    icon: 'FastForward',
    apply: () => {
      engine.maxDashCooldown = Math.max(1.0, engine.maxDashCooldown * 0.7);
    },
  });

  // 8. Resonant Loop Overload
  candidates.push({
    id: `resonant_overload_${Math.random()}`,
    title: '烏洛波羅斯幾何共振環爆',
    subtitle: 'Ouroboros Resonance Loop',
    description: '蛇身自繞成環時觸發的「超導幾何共振」威力提升 120%，瞬間秒殺環內密集蟲群！',
    rarity: 'epic',
    category: 'relic',
    icon: 'Zap',
    apply: () => {
      engine.globalDamageMult += 0.25;
    },
  });

  // 9. Emergency Abyss Nanite Repair (No Reactor Core!)
  candidates.push({
    id: `core_repair_${Math.random()}`,
    title: '深淵奈米緊急修復與超頻',
    subtitle: 'Abyssal Nanite Restoration',
    description: '立即修復巨蛇 60% 最大生命並補滿護盾，同時獲得本層深淵全傷害 +12% 永久增幅！',
    rarity: 'rare',
    category: 'core_defense',
    icon: 'Wrench',
    apply: () => {
      engine.snakeHp = Math.min(engine.snakeMaxHp, engine.snakeHp + Math.round(engine.snakeMaxHp * 0.6));
      engine.snakeShield = engine.snakeMaxShield;
      engine.abyssDamageBonus += 0.12;
    },
  });

  // 10. Nanite Serpent Chassis
  candidates.push({
    id: `hull_armor_${Math.random()}`,
    title: '奈米合金重裝甲',
    subtitle: 'Nanite Serpent Chassis',
    description: '巨蛇最大生命值 +100，護盾上限 +40，並立即完全修復目前受損生命。',
    rarity: 'common',
    category: 'snake_hull',
    icon: 'HeartPulse',
    apply: () => {
      engine.snakeMaxHp += 100;
      engine.snakeHp = engine.snakeMaxHp;
      engine.snakeMaxShield += 40;
      engine.snakeShield = engine.snakeMaxShield;
    },
  });

  // 11. Elemental Catalyst Core (元素反應流)
  candidates.push({
    id: `elemental_catalyst_${Math.random()}`,
    title: '元素催化共振核心',
    subtitle: 'Elemental Catalyst Matrix',
    description: '熱震碎裂、超導脆化、電漿超載與劇毒爆燃傷害 +45%，爆發半徑擴大 30%！',
    rarity: 'epic',
    category: 'relic',
    icon: 'Zap',
    apply: () => {
      engine.elementalDamageMult += 0.45;
      engine.elementalRadiusMult += 0.3;
    },
  });

  // 12. Tri-Stance Overclock Converter (三態切換流)
  candidates.push({
    id: `stance_converter_${Math.random()}`,
    title: '三態超頻轉換器',
    subtitle: 'Tri-Stance Shift Capacitor',
    description: '切換突擊／堡壘／奇點姿態時，脈衝衝擊波威力翻倍並立即回復 +35 點共振護盾！',
    rarity: 'rare',
    category: 'snake_hull',
    icon: 'ShieldAlert',
    apply: () => {
      engine.stanceShiftBonusShield += 35;
    },
  });

  // 13. Singularity Gravity Capacitor (奇點過載流)
  candidates.push({
    id: `singularity_cap_${Math.random()}`,
    title: '奇點重力擴容電容',
    subtitle: 'Singularity Gravity Capacitor',
    description: '星核過載充能速度 +30%，奇點重力脈衝 [R] 冷卻縮短並額外施加劇毒腐蝕！',
    rarity: 'epic',
    category: 'relic',
    icon: 'Radio',
    apply: () => {
      engine.overdriveGainBonus += 0.3;
      engine.gravityPulseCorrode = true;
    },
  });

  // 14. Serpent Auto-Defense Pulse Shield
  candidates.push({
    id: `reactor_sync_pulse_${Math.random()}`,
    title: '機體自動脈衝護盾',
    subtitle: 'Autonomous Aegis Pulse',
    description: '巨蛇定期自動釋放高壓防衛電漿波震退周邊敵軍，並同步補充大量共振護盾！',
    rarity: 'rare',
    category: 'core_defense',
    icon: 'Wrench',
    apply: () => {
      engine.reactorAutoShieldLevel += 1;
      engine.reactorAutoPulseTimer = 1.5;
    },
  });

  const shuffled = [...candidates].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 3);
}
