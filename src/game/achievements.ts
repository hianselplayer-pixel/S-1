/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MetaUpgrades } from '../types/game';
import { GachaInventory } from '../types/gacha';
import { CareerStats, RunSnapshot } from '../utils/saveSystem';
import { TALISMANS, SERPENT_AVATARS, calculateCombatPower } from './gachaCatalog';
import { sharedSerpentBrain } from './neuralNet';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'epic' | 'mythic' | 'neon';

export interface AchievementContext {
  career: CareerStats;
  inventory: GachaInventory;
  meta: MetaUpgrades;
  unlockedStage: number;
  activeRun: RunSnapshot | null;
  scrapCount: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  category: 'COMBAT' | 'EXPLORE' | 'COLLECTION' | 'MASTERY';
  tier: AchievementTier;
  target: number;
  rewardScrap: number;
  getValue: (ctx: AchievementContext) => number;
}

export const ACHIEVEMENT_TIER_CONFIG: Record<
  AchievementTier,
  { label: string; color: string; border: string; bg: string }
> = {
  bronze: { label: '青銅', color: '#fb923c', border: '#c2410c', bg: 'rgba(194, 65, 12, 0.14)' },
  silver: { label: '白銀', color: '#cbd5e1', border: '#64748b', bg: 'rgba(100, 116, 139, 0.16)' },
  gold: { label: '黃金', color: '#facc15', border: '#ca8a04', bg: 'rgba(202, 138, 4, 0.16)' },
  epic: { label: '史詩', color: '#c084fc', border: '#9333ea', bg: 'rgba(147, 51, 234, 0.18)' },
  mythic: { label: 'UR 猩紅', color: '#ef4444', border: '#dc2626', bg: 'rgba(220, 38, 38, 0.20)' },
  neon: {
    label: '🌈 真霓虹',
    color: '#22d3ee',
    border: '#f472b6',
    bg: 'linear-gradient(135deg, rgba(244,63,94,0.22), rgba(250,204,21,0.18), rgba(34,211,238,0.24), rgba(168,85,247,0.26))',
  },
};

const totalTechLevel = (m: MetaUpgrades) =>
  m.maxHpLevel +
  m.startingLength +
  m.magnetLevel +
  m.ramDamageLevel +
  m.dashCooldownLevel +
  m.scrapMultiplierLevel;

const countByRarity = (inv: GachaInventory, rarity: string) => {
  const tCount = inv.ownedTalismans.filter((id) => TALISMANS[id]?.rarity === rarity).length;
  const aCount = inv.ownedAvatars.filter((id) => SERPENT_AVATARS[id]?.rarity === rarity).length;
  return tCount + aCount;
};

const maxTalismanStar = (inv: GachaInventory) =>
  Math.max(0, ...Object.values(inv.talismanLevels || {}));

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- COMBAT (擊殺與戰鬥) ---
  { id: 'kill_10', title: '初次清剿', desc: '累計擊敗 10 隻幾何敵軍', category: 'COMBAT', tier: 'bronze', target: 10, rewardScrap: 80, getValue: (c) => c.career.totalKills },
  { id: 'kill_100', title: '星原獵手', desc: '累計擊敗 100 隻幾何敵軍', category: 'COMBAT', tier: 'silver', target: 100, rewardScrap: 180, getValue: (c) => c.career.totalKills },
  { id: 'kill_500', title: '鋼鐵收割者', desc: '累計擊敗 500 隻幾何敵軍', category: 'COMBAT', tier: 'gold', target: 500, rewardScrap: 400, getValue: (c) => c.career.totalKills },
  { id: 'kill_2500', title: '深淵殲滅軍團', desc: '累計擊敗 2,500 隻幾何敵軍', category: 'COMBAT', tier: 'epic', target: 2500, rewardScrap: 850, getValue: (c) => c.career.totalKills },
  { id: 'kill_10000', title: '星穹終焉主宰', desc: '累計擊敗 10,000 隻幾何敵軍', category: 'COMBAT', tier: 'mythic', target: 10000, rewardScrap: 1800, getValue: (c) => c.career.totalKills },
  { id: 'kill_30000', title: '真霓虹・萬軍破滅者', desc: '累計擊敗 30,000 隻幾何敵軍', category: 'COMBAT', tier: 'neon', target: 30000, rewardScrap: 3500, getValue: (c) => c.career.totalKills },

  { id: 'react_10', title: '元素火花', desc: '累計觸發 10 次元素共振反應', category: 'COMBAT', tier: 'bronze', target: 10, rewardScrap: 90, getValue: (c) => c.career.totalReactions },
  { id: 'react_100', title: '催化大師', desc: '累計觸發 100 次元素共振反應', category: 'COMBAT', tier: 'gold', target: 100, rewardScrap: 380, getValue: (c) => c.career.totalReactions },
  { id: 'react_500', title: '星核聚變學者', desc: '累計觸發 500 次元素共振反應', category: 'COMBAT', tier: 'epic', target: 500, rewardScrap: 900, getValue: (c) => c.career.totalReactions },

  { id: 'score_50k', title: '初露鋒芒', desc: '單局最高分突破 50,000', category: 'COMBAT', tier: 'bronze', target: 50000, rewardScrap: 120, getValue: (c) => c.career.bestScore },
  { id: 'score_250k', title: '高能壓制', desc: '單局最高分突破 250,000', category: 'COMBAT', tier: 'silver', target: 250000, rewardScrap: 300, getValue: (c) => c.career.bestScore },
  { id: 'score_1m', title: '百萬星輝', desc: '單局最高分突破 1,000,000', category: 'COMBAT', tier: 'gold', target: 1000000, rewardScrap: 750, getValue: (c) => c.career.bestScore },
  { id: 'score_5m', title: '深淵傳奇分數', desc: '單局最高分突破 5,000,000', category: 'COMBAT', tier: 'mythic', target: 5000000, rewardScrap: 2000, getValue: (c) => c.career.bestScore },

  // --- EXPLORE (探索與周目) ---
  { id: 'run_1', title: '啟航深淵', desc: '完成首次星穹出擊', category: 'EXPLORE', tier: 'bronze', target: 1, rewardScrap: 80, getValue: (c) => c.career.totalRuns },
  { id: 'run_10', title: '百戰先鋒', desc: '累計出擊 10 場', category: 'EXPLORE', tier: 'silver', target: 10, rewardScrap: 240, getValue: (c) => c.career.totalRuns },
  { id: 'run_40', title: '深淵老兵', desc: '累計出擊 40 場', category: 'EXPLORE', tier: 'epic', target: 40, rewardScrap: 720, getValue: (c) => c.career.totalRuns },

  { id: 'depth_2k', title: '走出新手星原', desc: '探索距離原點達 2,000m', category: 'EXPLORE', tier: 'bronze', target: 2000, rewardScrap: 100, getValue: (c) => c.activeRun?.maxDepthMeters || 0 },
  { id: 'depth_10k', title: '萬米遠征者', desc: '探索距離原點達 10,000m', category: 'EXPLORE', tier: 'gold', target: 10000, rewardScrap: 450, getValue: (c) => c.activeRun?.maxDepthMeters || 0 },
  { id: 'depth_30k', title: '極境探險王', desc: '探索距離原點達 30,000m', category: 'EXPLORE', tier: 'epic', target: 30000, rewardScrap: 1100, getValue: (c) => c.activeRun?.maxDepthMeters || 0 },
  { id: 'depth_50k', title: '🌈 真霓虹・五萬米虛無域門', desc: '單局抵達 50,000m 觸及虛無域門領域', category: 'EXPLORE', tier: 'neon', target: 50000, rewardScrap: 3000, getValue: (c) => c.activeRun?.maxDepthMeters || 0 },

  { id: 'stage_2', title: '突破二周目！', desc: '解鎖第 2 大關（虛無域門二周目）', category: 'EXPLORE', tier: 'gold', target: 2, rewardScrap: 600, getValue: (c) => c.unlockedStage },
  { id: 'stage_5', title: '深淵五重天', desc: '解鎖至第 5 大關', category: 'EXPLORE', tier: 'epic', target: 5, rewardScrap: 1300, getValue: (c) => c.unlockedStage },
  { id: 'stage_10', title: '🌈 真霓虹・十重深淵霸主', desc: '解鎖至第 10 大關', category: 'EXPLORE', tier: 'neon', target: 10, rewardScrap: 3200, getValue: (c) => c.unlockedStage },

  // --- COLLECTION (符文、機甲與稀有度收藏) ---
  { id: 'stone_5', title: '符文收藏家', desc: '收集 5 款不同遠古符文石', category: 'COLLECTION', tier: 'bronze', target: 5, rewardScrap: 120, getValue: (c) => c.inventory.ownedTalismans.length },
  { id: 'stone_15', title: '星石鑑賞師', desc: '收集 15 款不同遠古符文石', category: 'COLLECTION', tier: 'silver', target: 15, rewardScrap: 320, getValue: (c) => c.inventory.ownedTalismans.length },
  { id: 'stone_30', title: '幾何秘典大宗師', desc: '收集 30 款不同遠古符文石', category: 'COLLECTION', tier: 'gold', target: 30, rewardScrap: 750, getValue: (c) => c.inventory.ownedTalismans.length },
  { id: 'stone_45', title: '星穹萬石圖鑑', desc: '收集 45 款不同遠古符文石', category: 'COLLECTION', tier: 'mythic', target: 45, rewardScrap: 1800, getValue: (c) => c.inventory.ownedTalismans.length },

  { id: 'rarity_ssr', title: '金色傳說降臨', desc: '擁有至少 1 件 SSR 傳說金級符文或機甲', category: 'COLLECTION', tier: 'silver', target: 1, rewardScrap: 250, getValue: (c) => countByRarity(c.inventory, 'SSR') },
  { id: 'rarity_ur', title: '猩紅神話覺醒', desc: '擁有至少 1 件 UR 猩紅神話符文或機甲', category: 'COLLECTION', tier: 'mythic', target: 1, rewardScrap: 900, getValue: (c) => countByRarity(c.inventory, 'UR') },
  { id: 'rarity_neon', title: '🌈 真霓虹天選之人', desc: '抽中並擁有 1 件【🌈 真霓虹】虹彩神石或機甲！', category: 'COLLECTION', tier: 'neon', target: 1, rewardScrap: 2800, getValue: (c) => countByRarity(c.inventory, 'NEON') },
  { id: 'rarity_neon_3', title: '🌈 真霓虹神域主宰', desc: '收集 3 件【🌈 真霓虹】虹彩神石或機甲！', category: 'COLLECTION', tier: 'neon', target: 3, rewardScrap: 5000, getValue: (c) => countByRarity(c.inventory, 'NEON') },

  { id: 'star_5', title: '五星突破', desc: '任一顆符文石升星至 ★5', category: 'COLLECTION', tier: 'gold', target: 5, rewardScrap: 450, getValue: (c) => maxTalismanStar(c.inventory) },
  { id: 'star_10', title: '十星極限共鳴', desc: '任一顆符文石升星至 ★10', category: 'COLLECTION', tier: 'mythic', target: 10, rewardScrap: 1500, getValue: (c) => maxTalismanStar(c.inventory) },

  // --- MASTERY (戰力、機庫與神經網路) ---
  { id: 'cp_3k', title: '精銳戰艦', desc: '六邊形綜合戰力 CP 達 3,000', category: 'MASTERY', tier: 'bronze', target: 3000, rewardScrap: 150, getValue: (c) => calculateCombatPower(c.inventory) },
  { id: 'cp_10k', title: '星穹主力艦', desc: '六邊形綜合戰力 CP 達 10,000', category: 'MASTERY', tier: 'gold', target: 10000, rewardScrap: 600, getValue: (c) => calculateCombatPower(c.inventory) },
  { id: 'cp_30k', title: '超維神級巨蛇', desc: '六邊形綜合戰力 CP 達 30,000', category: 'MASTERY', tier: 'mythic', target: 30000, rewardScrap: 1900, getValue: (c) => calculateCombatPower(c.inventory) },

  { id: 'tech_10', title: '機庫工程師', desc: '機庫永久科技累計強化達 10 級', category: 'MASTERY', tier: 'silver', target: 10, rewardScrap: 220, getValue: (c) => totalTechLevel(c.meta) },
  { id: 'tech_30', title: '頂尖整備總監', desc: '機庫永久科技累計強化達 30 級', category: 'MASTERY', tier: 'epic', target: 30, rewardScrap: 950, getValue: (c) => totalTechLevel(c.meta) },

  { id: 'nn_gen5', title: 'AI 覺醒世代', desc: '全球神經網路進化至 Gen #5', category: 'MASTERY', tier: 'silver', target: 5, rewardScrap: 260, getValue: () => sharedSerpentBrain.generation },
  { id: 'nn_gen20', title: '超智慧奇點大腦', desc: '全球神經網路進化至 Gen #20', category: 'MASTERY', tier: 'epic', target: 20, rewardScrap: 1000, getValue: () => sharedSerpentBrain.generation },
];

const CLAIMED_STORAGE_KEY = 'astral_serpent_claimed_achievements_v1';

export function loadClaimedAchievements(): string[] {
  try {
    const raw = localStorage.getItem(CLAIMED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveClaimedAchievements(ids: string[]): void {
  try {
    localStorage.setItem(CLAIMED_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

export function countClaimableAchievements(ctx: AchievementContext, claimedIds: string[]): number {
  const claimedSet = new Set(claimedIds);
  let count = 0;
  for (const a of ACHIEVEMENTS) {
    if (!claimedSet.has(a.id) && a.getValue(ctx) >= a.target) {
      count += 1;
    }
  }
  return count;
}
