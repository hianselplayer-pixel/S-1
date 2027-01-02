/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Rarity = 'R' | 'SR' | 'SSR' | 'UR' | 'NEON';

export const RARITY_CONFIG: Record<
  Rarity,
  { label: string; color: string; glow: string; border: string; bg: string; isRainbow?: boolean }
> = {
  R: {
    label: 'R級·常規藍',
    color: '#38bdf8', // Blue
    glow: 'rgba(56, 189, 248, 0.4)',
    border: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.12)',
  },
  SR: {
    label: 'SR級·史詩紫',
    color: '#a855f7', // Purple
    glow: 'rgba(168, 85, 247, 0.4)',
    border: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.14)',
  },
  SSR: {
    label: 'SSR級·傳說金',
    color: '#f59e0b', // Gold
    glow: 'rgba(245, 158, 11, 0.5)',
    border: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.16)',
  },
  UR: {
    label: 'UR級·猩紅神話',
    color: '#ef4444', // Pure Crimson Red (NOT rainbow!)
    glow: 'rgba(239, 68, 68, 0.6)',
    border: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.20)',
  },
  NEON: {
    label: '🌈 真霓虹·虹彩神域',
    color: '#22d3ee', // Rainbow Prismatic (highest tier above UR!)
    glow: 'rgba(236, 72, 153, 0.72)',
    border: '#f472b6',
    bg: 'linear-gradient(135deg, rgba(244,63,94,0.24), rgba(250,204,21,0.20), rgba(34,211,238,0.24), rgba(168,85,247,0.26))',
    isRainbow: true,
  },
};

export type SnakeSkinStyle =
  | 'striker'
  | 'titan'
  | 'void'
  | 'fission'
  | 'jade_dragon'
  | 'frost_wyrm'
  | 'solar_phoenix'
  | 'cyber_samurai'
  | 'prism_overlord';

export interface SerpentAvatar {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  color: string;
  glowColor: string;
  accentColor: string;
  skinStyle: SnakeSkinStyle;
  description: string;
  combatPower: number;
  stats: {
    hpBonus: number;
    speedBonus: number;
    damageMult: number;
    fireRateMult: number;
    critBonus: number;
    specialDesc: string;
  };
}

export type ElementalAffixType = 'BURN' | 'FROST' | 'SHOCK' | 'CORRODE' | 'VOID';

export interface Talisman {
  id: string;
  name: string;
  title: string;
  rarity: Rarity;
  color: string;
  icon: string;
  description: string;
  combatPower: number;
  stats: {
    damageMult?: number;
    fireRateMult?: number;
    hpBonus?: number;
    magnetBonus?: number;
    critBonus?: number;
    dashCooldownMult?: number;
    ramDamageMult?: number;
    pierceBonus?: number;
    bossDamageBonus?: number;
    regenHpPerSec?: number;
    onHitElement?: {
      element: ElementalAffixType;
      chance: number; // 0..1+ (stacks with star level!)
    };
  };
}

export interface GachaInventory {
  ownedAvatars: string[];     // avatar ids
  equippedAvatar: string;     // current avatar id
  ownedTalismans: string[];   // talisman ids
  talismanLevels: Record<string, number>; // talismanId -> stack level (1, 2, 3...)
  equippedTalismans: string[]; // up to 6 talisman ids (can have duplicates!)
  pityCounter: number;
}
