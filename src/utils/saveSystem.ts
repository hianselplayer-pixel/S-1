/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BodySegment, GameStats, HeadWeapon, MetaUpgrades, TacticalStance } from '../types/game';
import { GachaInventory } from '../types/gacha';
import { DEFAULT_INVENTORY } from '../game/gachaCatalog';

export interface CareerStats {
  totalKills: number;
  totalRuns: number;
  totalVictories: number;
  bestScore: number;
  totalReactions: number;
  totalRelays: number;
}

export interface RunSnapshot {
  stageNumber: number;
  abyssFloor?: number;
  worldSeed?: number;
  snakeX?: number;
  snakeY?: number;
  maxDepthMeters?: number;
  wave: number;
  waveTimer: number;
  waveKills: number;
  level: number;
  exp: number;
  maxExp: number;
  score: number;
  scrap: number;
  snakeHp: number;
  snakeMaxHp: number;
  snakeShield: number;
  snakeMaxShield: number;
  overdriveGauge: number;
  tacticalStance: TacticalStance;
  headWeapons: HeadWeapon[];
  segments: BodySegment[];
  globalDamageMult: number;
  fireRateMult: number;
  ramDamage: number;
  maxDashCooldown: number;
  elementalDamageMult: number;
  elementalRadiusMult: number;
  stanceShiftBonusShield: number;
  overdriveGainBonus: number;
  gravityPulseCorrode: boolean;
  reactorAutoShieldLevel: number;
  bossSpawnedInStage: boolean;
  wave1EliteSpawned: boolean;
  stats: GameStats;
  savedAt: string;
}

export interface SaveDataBundle {
  version: 2;
  savedAt: string;
  scrapCount: number;
  unlockedStage: number;
  selectedStage: number;
  metaUpgrades: MetaUpgrades;
  gachaInventory: GachaInventory;
  careerStats: CareerStats;
  activeRun: RunSnapshot | null;
}

export interface SaveSlotSummary {
  slotId: number;
  empty: boolean;
  savedAt?: string;
  unlockedStage?: number;
  scrapCount?: number;
  bestScore?: number;
  hasActiveRun?: boolean;
  activeRunWave?: number;
  activeRunStage?: number;
}

export const DEFAULT_META: MetaUpgrades = {
  maxHpLevel: 0,
  startingLength: 0,
  magnetLevel: 0,
  ramDamageLevel: 0,
  dashCooldownLevel: 0,
  scrapMultiplierLevel: 0,
  unlockedTurrets: ['GATLING', 'CRYO', 'FLAME', 'TESLA', 'MINE_LAYER'],
};

export const DEFAULT_CAREER: CareerStats = {
  totalKills: 0,
  totalRuns: 0,
  totalVictories: 0,
  bestScore: 0,
  totalReactions: 0,
  totalRelays: 0,
};

const AUTOSAVE_KEY = 'astral_serpent_autosave_v2';
const SLOT_PREFIX = 'astral_serpent_slot_v2_';

// Legacy v1 keys for seamless migration
const LEGACY_META = 'serpent_vanguard_meta_v1';
const LEGACY_SCRAP = 'serpent_vanguard_scrap_v1';
const LEGACY_GACHA = 'serpent_vanguard_gacha_v1';
const LEGACY_STAGE = 'serpent_vanguard_unlocked_stage_v1';

export function loadAutoSave(): SaveDataBundle {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveDataBundle>;
      return normalizeBundle(parsed);
    }
  } catch {
    // fall through to legacy migration
  }

  // Migrate from v1 keys if present
  const scrapRaw = localStorage.getItem(LEGACY_SCRAP);
  const stageRaw = localStorage.getItem(LEGACY_STAGE);
  const metaRaw = localStorage.getItem(LEGACY_META);
  const gachaRaw = localStorage.getItem(LEGACY_GACHA);

  let meta = DEFAULT_META;
  let gacha = DEFAULT_INVENTORY;
  try {
    if (metaRaw) meta = { ...DEFAULT_META, ...JSON.parse(metaRaw) };
  } catch {}
  try {
    if (gachaRaw) gacha = { ...DEFAULT_INVENTORY, ...JSON.parse(gachaRaw) };
  } catch {}

  const unlockedStage = stageRaw ? Math.max(1, parseInt(stageRaw, 10) || 1) : 1;
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    scrapCount: scrapRaw ? Math.max(0, parseInt(scrapRaw, 10) || 0) : 0,
    unlockedStage,
    selectedStage: unlockedStage,
    metaUpgrades: meta,
    gachaInventory: gacha,
    careerStats: { ...DEFAULT_CAREER },
    activeRun: null,
  };
}

export function normalizeBundle(raw: Partial<SaveDataBundle>): SaveDataBundle {
  const unlockedStage = Math.max(1, Number(raw.unlockedStage) || 1);
  const rawScrap = Math.max(0, Number(raw.scrapCount) || 0);
  // Clean up temporary 999,999,999 test scrap back to 0 automatically
  const cleanScrap = rawScrap >= 500000000 ? 0 : rawScrap;
  return {
    version: 2,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
    scrapCount: cleanScrap,
    unlockedStage,
    selectedStage: Math.max(1, Math.min(unlockedStage, Number(raw.selectedStage) || unlockedStage)),
    metaUpgrades: { ...DEFAULT_META, ...(raw.metaUpgrades || {}) },
    gachaInventory: { ...DEFAULT_INVENTORY, ...(raw.gachaInventory || {}) },
    careerStats: { ...DEFAULT_CAREER, ...(raw.careerStats || {}) },
    activeRun: raw.activeRun || null,
  };
}

export function saveAutoSave(bundle: SaveDataBundle): boolean {
  try {
    const withTime: SaveDataBundle = { ...bundle, version: 2, savedAt: new Date().toISOString() };
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(withTime));
    // Also keep legacy keys synced for safety
    localStorage.setItem(LEGACY_META, JSON.stringify(withTime.metaUpgrades));
    localStorage.setItem(LEGACY_SCRAP, String(withTime.scrapCount));
    localStorage.setItem(LEGACY_STAGE, String(withTime.unlockedStage));
    localStorage.setItem(LEGACY_GACHA, JSON.stringify(withTime.gachaInventory));
    return true;
  } catch {
    return false;
  }
}

export function saveToSlot(slotId: number, bundle: SaveDataBundle): boolean {
  try {
    const withTime: SaveDataBundle = { ...bundle, version: 2, savedAt: new Date().toISOString() };
    localStorage.setItem(`${SLOT_PREFIX}${slotId}`, JSON.stringify(withTime));
    return true;
  } catch {
    return false;
  }
}

export function loadFromSlot(slotId: number): SaveDataBundle | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slotId}`);
    if (!raw) return null;
    return normalizeBundle(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function deleteSlot(slotId: number): void {
  localStorage.removeItem(`${SLOT_PREFIX}${slotId}`);
}

export function listSaveSlots(): SaveSlotSummary[] {
  return [1, 2, 3].map((slotId) => {
    const data = loadFromSlot(slotId);
    if (!data) return { slotId, empty: true };
    return {
      slotId,
      empty: false,
      savedAt: data.savedAt,
      unlockedStage: data.unlockedStage,
      scrapCount: data.scrapCount,
      bestScore: data.careerStats.bestScore,
      hasActiveRun: !!data.activeRun,
      activeRunStage: data.activeRun?.stageNumber,
      activeRunWave: data.activeRun?.wave,
    };
  });
}

export function exportSaveToJsonFile(bundle: SaveDataBundle): void {
  const withTime: SaveDataBundle = { ...bundle, version: 2, savedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(withTime, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `astral-serpent-save-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedSave(jsonText: string): SaveDataBundle | null {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.scrapCount === undefined && !parsed.metaUpgrades && !parsed.gachaInventory) {
      return null;
    }
    return normalizeBundle(parsed);
  } catch {
    return null;
  }
}

export function formatSaveTime(iso?: string): string {
  if (!iso) return '尚未存檔';
  try {
    const d = new Date(iso);
    return d.toLocaleString('zh-TW', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return iso;
  }
}
