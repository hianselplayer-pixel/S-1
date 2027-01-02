/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  Play,
  Shield,
  Compass,
  Sparkles,
  Plus,
  FastForward,
  HeartPulse,
  Hexagon,
  Award,
  CheckCircle,
  Star,
  Wrench,
  RefreshCw,
  RotateCcw,
  Layers,
  Cpu,
} from 'lucide-react';
import { MetaUpgrades } from '../types/game';
import { GachaInventory, Rarity, RARITY_CONFIG } from '../types/gacha';
import {
  SERPENT_AVATARS,
  TALISMANS,
  calculateCombatPower,
  computeOptimalTalismanLoadout,
  getCombinedGachaStats,
  getCombinedHexStats,
  getTalismanProfile,
} from '../game/gachaCatalog';
import { sound } from '../utils/audio';

interface HangarModalProps {
  meta: MetaUpgrades;
  inventory: GachaInventory;
  scrapCount: number;
  onUpgrade: (key: keyof MetaUpgrades, cost: number) => void;
  onReset: () => void;
  onUpdateInventory: (updater: (prev: GachaInventory) => GachaInventory) => void;
  onOpenGacha: () => void;
  onStartGame: () => void;
  onBackToMenu: () => void;
}

type HangarTab = 'TECH' | 'TALISMANS' | 'AVATARS';
type TalismanFilter = 'ALL' | 'OWNED' | Rarity;

const MAX_TALISMAN_SLOTS = 6;

const SKIN_STYLE_NAMES: Record<string, string> = {
  striker: '青藍先鋒滑軌',
  titan: '黃金泰坦重甲',
  void: '紫晶虛空折疊',
  fission: '緋紅星蝕巨神',
  jade_dragon: '翡翠蒼龍星鱗',
  frost_wyrm: '極地霜穹冰棘',
  solar_phoenix: '熾陽鳳凰光翼',
  cyber_samurai: '朧月銀櫻機武',
  prism_overlord: '動態虹彩星神',
};

export const HangarModal: React.FC<HangarModalProps> = ({
  meta,
  inventory,
  scrapCount,
  onUpgrade,
  onReset,
  onUpdateInventory,
  onOpenGacha,
  onStartGame,
  onBackToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<HangarTab>('TECH');
  const [talismanFilter, setTalismanFilter] = useState<TalismanFilter>('ALL');
  const [autoEquipMsg, setAutoEquipMsg] = useState<string | null>(null);

  const totalCP = calculateCombatPower(inventory);
  const combinedStats = getCombinedGachaStats(inventory);
  const hexStats = getCombinedHexStats(inventory);
  const currentAvatar = SERPENT_AVATARS[inventory.equippedAvatar] || SERPENT_AVATARS.vanguard_striker;
  const avatarRarityConfig = RARITY_CONFIG[currentAvatar.rarity];

  const getCost = (level: number, baseCost: number = 10, mult: number = 1.4) =>
    Math.round(baseCost * Math.pow(mult, level));

  const techItems = [
    {
      key: 'maxHpLevel' as const,
      name: '巨蛇裝甲合金',
      code: 'HULL-01',
      desc: '永久提升巨蛇初始最大生命值 (+35 HP / 級)',
      level: meta.maxHpLevel,
      maxLevel: 10,
      cost: getCost(meta.maxHpLevel, 10, 1.35),
      accent: '#34d399',
      icon: <HeartPulse className="w-5 h-5 text-emerald-400" />,
      benefit: `生命 +${meta.maxHpLevel * 35} HP`,
    },
    {
      key: 'startingLength' as const,
      name: '初始身軀節段',
      code: 'CORE-02',
      desc: '每局出擊即獲得更多武裝節段 (+1 節 / 級)',
      level: meta.startingLength,
      maxLevel: 5,
      cost: getCost(meta.startingLength, 25, 1.6),
      accent: '#22d3ee',
      icon: <Plus className="w-5 h-5 text-cyan-400" />,
      benefit: `初始 ${3 + meta.startingLength} 節武裝`,
    },
    {
      key: 'magnetLevel' as const,
      name: '高導磁場增幅器',
      code: 'MAG-03',
      desc: '永久擴大吸引能量核心與零件的磁吸半徑 (+45 px / 級)',
      level: meta.magnetLevel,
      maxLevel: 8,
      cost: getCost(meta.magnetLevel, 12, 1.3),
      accent: '#fbbf24',
      icon: <Compass className="w-5 h-5 text-amber-400" />,
      benefit: `磁吸 +${meta.magnetLevel * 45} px`,
    },
    {
      key: 'ramDamageLevel' as const,
      name: '重型動能破城角',
      code: 'RAM-04',
      desc: '提升蛇頭衝撞與近戰絞殺的破壞力 (+18 傷害 / 級)',
      level: meta.ramDamageLevel,
      maxLevel: 10,
      cost: getCost(meta.ramDamageLevel, 15, 1.35),
      accent: '#818cf8',
      icon: <Shield className="w-5 h-5 text-indigo-400" />,
      benefit: `撞擊 +${meta.ramDamageLevel * 18}`,
    },
    {
      key: 'dashCooldownLevel' as const,
      name: '渦輪推進閥減壓',
      code: 'THR-05',
      desc: '縮減渦輪衝刺冷卻時間 (-0.45 秒 / 級)',
      level: meta.dashCooldownLevel,
      maxLevel: 5,
      cost: getCost(meta.dashCooldownLevel, 20, 1.5),
      accent: '#38bdf8',
      icon: <FastForward className="w-5 h-5 text-sky-400" />,
      benefit: `冷卻 -${(meta.dashCooldownLevel * 0.45).toFixed(2)}s`,
    },
    {
      key: 'scrapMultiplierLevel' as const,
      name: '資源高效採集協議',
      code: 'SCR-06',
      desc: '敵軍掉落回收零件的機率與數量額外提升 (+20% / 級)',
      level: meta.scrapMultiplierLevel,
      maxLevel: 5,
      cost: getCost(meta.scrapMultiplierLevel, 30, 1.6),
      accent: '#facc15',
      icon: <Sparkles className="w-5 h-5 text-yellow-400" />,
      benefit: `採集 +${meta.scrapMultiplierLevel * 20}%`,
    },
  ];

  const renderStarBadges = (level: number) => {
    const capped = Math.min(5, Math.max(1, level));
    return (
      <span className="inline-flex items-center gap-0.5 text-amber-300 font-mono font-black">
        {Array.from({ length: capped }).map((_, idx) => (
          <Star key={idx} className="w-2.5 h-2.5 fill-amber-300 text-amber-300" />
        ))}
        {level > 5 && <span className="text-[9px] text-amber-200">+{level - 5}</span>}
        <span className="text-[10px] ml-0.5">★{level}</span>
      </span>
    );
  };

  const handleEquipAvatar = (avatarId: string) => {
    onUpdateInventory((prev) => ({
      ...prev,
      equippedAvatar: avatarId,
    }));
    sound.playPickup();
  };

  const handleToggleTalisman = (talismanId: string) => {
    onUpdateInventory((prev) => {
      const idx = prev.equippedTalismans.indexOf(talismanId);
      if (idx !== -1) {
        const next = [...prev.equippedTalismans];
        next.splice(idx, 1);
        return { ...prev, equippedTalismans: next };
      }
      if (prev.equippedTalismans.length >= MAX_TALISMAN_SLOTS) {
        return {
          ...prev,
          equippedTalismans: [...prev.equippedTalismans.slice(1), talismanId],
        };
      }
      return {
        ...prev,
        equippedTalismans: [...prev.equippedTalismans, talismanId],
      };
    });
    sound.playPickup();
  };

  const handleRemoveTalismanAt = (slotIdx: number) => {
    onUpdateInventory((prev) => {
      const next = [...prev.equippedTalismans];
      next.splice(slotIdx, 1);
      return { ...prev, equippedTalismans: next };
    });
    sound.playPickup();
  };

  const handleAutoEquipBest = () => {
    const best = computeOptimalTalismanLoadout(inventory, MAX_TALISMAN_SLOTS);
    if (best.equippedTalismans.length === 0) return;
    onUpdateInventory((prev) => ({
      ...prev,
      equippedTalismans: best.equippedTalismans,
    }));
    sound.playLevelUp();
    const comboNames = best.activeCombos
      .map((c) => c.name.replace(/^.*?：/, ''))
      .slice(0, 3)
      .join('、');
    setAutoEquipMsg(
      `🤖 已自動配裝最強組合！有效火力 ×${best.effectiveDpsMult.toFixed(2)} · 啟動 ${best.activeCombos.length} 條連鎖符文${comboNames ? `（${comboNames}）` : ''}`
    );
  };

  // Hexagon Radar geometry (high-precision SVG)
  const hexAxes = [
    { key: 'atk', label: '攻擊', val: hexStats.atk, color: '#fb7185' },
    { key: 'def', label: '防禦', val: hexStats.def, color: '#38bdf8' },
    { key: 'spd', label: '機動', val: hexStats.spd, color: '#34d399' },
    { key: 'crit', label: '暴擊', val: hexStats.crit, color: '#facc15' },
    { key: 'overdrive', label: '過載', val: hexStats.overdrive, color: '#c084fc' },
    { key: 'regen', label: '回復', val: hexStats.regen, color: '#2dd4bf' },
  ];
  const rCx = 130;
  const rCy = 112;
  const rMax = 76;
  const hexPt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
    return { x: rCx + Math.cos(a) * r, y: rCy + Math.sin(a) * r };
  };
  const hexPolyStr = (radii: number[]) =>
    radii
      .map((r, i) => {
        const p = hexPt(i, r);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');
  const dataPoints = hexPolyStr(hexAxes.map((ax) => Math.max(8, (ax.val / 100) * rMax)));

  const equippedAffixes = inventory.equippedTalismans.flatMap((tid) => {
    const p = getTalismanProfile(tid);
    return p.affixes.map((af) => ({ tag: p.tag, text: af }));
  });

  const allTalismans = Object.values(TALISMANS).filter((t) => {
    if (talismanFilter === 'ALL') return true;
    if (talismanFilter === 'OWNED') return inventory.ownedTalismans.includes(t.id);
    return t.rarity === talismanFilter;
  });

  const totalTechLevels =
    meta.maxHpLevel +
    meta.startingLength +
    meta.magnetLevel +
    meta.ramDamageLevel +
    meta.dashCooldownLevel +
    meta.scrapMultiplierLevel;
  const maxTotalTechLevels = techItems.reduce((acc, it) => acc + it.maxLevel, 0);

  return (
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#040812] text-slate-100 select-none">
      {/* Sci-Fi Ambient Tactical Grid & Glow Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(34,211,238,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.16) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div
        className="pointer-events-none fixed -top-32 left-1/4 w-[28rem] h-[28rem] rounded-full blur-3xl opacity-15"
        style={{ backgroundColor: currentAvatar.color }}
      />
      <div className="pointer-events-none fixed -bottom-32 right-1/4 w-[28rem] h-[28rem] rounded-full bg-indigo-600/15 blur-3xl" />

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-5">
        {/* ============================================================
            1. TOP COMMAND HEADER
        ============================================================ */}
        <div className="relative rounded-2xl border border-cyan-500/30 bg-slate-950/85 backdrop-blur-xl px-4 sm:px-6 py-4 shadow-[0_0_32px_rgba(6,182,212,0.12)]">
          {/* Corner HUD accents */}
          <span className="pointer-events-none absolute top-0 left-0 w-3.5 h-3.5 border-t-2 border-l-2 border-cyan-400 rounded-tl-xl" />
          <span className="pointer-events-none absolute top-0 right-0 w-3.5 h-3.5 border-t-2 border-r-2 border-amber-400 rounded-tr-xl" />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center border-2 shrink-0"
                style={{
                  borderColor: avatarRarityConfig.border,
                  backgroundColor: avatarRarityConfig.bg,
                  boxShadow: `0 0 18px ${avatarRarityConfig.glow}`,
                }}
              >
                <Hexagon className="w-6 h-6" style={{ color: avatarRarityConfig.color }} />
              </div>
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.26em] text-cyan-400 flex items-center gap-2">
                  <span>HEXAGONAL COMBAT MATRIX</span>
                  <span className="text-slate-600">//</span>
                  <span className="text-amber-400">STANDALONE ARMORY & HANGAR</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white flex flex-wrap items-center gap-2.5">
                  <span>六邊形戰力核心 · 機庫整備中心</span>
                  <span
                    className="text-xs px-2.5 py-0.5 rounded-full font-mono font-black"
                    style={{
                      backgroundColor: avatarRarityConfig.bg,
                      color: avatarRarityConfig.color,
                      border: `1px solid ${avatarRarityConfig.border}`,
                    }}
                  >
                    CP {totalCP}
                  </span>
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 border border-amber-500/35 text-amber-300 font-mono text-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-black text-sm tabular-nums">{scrapCount}</span>
                <span className="text-slate-400 text-[10px]">零件</span>
              </div>

              <button
                onClick={onOpenGacha}
                className="px-3.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/50 text-purple-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 text-purple-300" />
                <span>星穹輪盤召喚</span>
              </button>

              <button
                onClick={onBackToMenu}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white font-semibold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>返回首頁</span>
              </button>

              <button
                onClick={onStartGame}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 hover:from-cyan-300 hover:to-sky-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-[0_0_20px_rgba(34,211,238,0.35)] transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950" />
                <span>立即出擊</span>
              </button>
            </div>
          </div>
        </div>

        {/* ============================================================
            2. HERO BENTO OVERVIEW: HEXAGON RADAR + ACTIVE MECHA + SYNERGIES
        ============================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* LEFT 5 COLS: Six-Axis Hexagon Prestige Radar */}
          <div className="lg:col-span-5 relative rounded-2xl border border-cyan-500/30 bg-gradient-to-b from-slate-900/90 to-slate-950/95 p-4 flex flex-col justify-between shadow-xl overflow-hidden">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <Hexagon className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-black tracking-wider text-cyan-300 uppercase">
                  六邊形六維戰力雷達
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                護符 {inventory.equippedTalismans.length}/{MAX_TALISMAN_SLOTS} · 科技 {totalTechLevels}/{maxTotalTechLevels}
              </span>
            </div>

            <div className="flex items-center justify-center my-1">
              <svg viewBox="0 0 260 224" className="w-full max-w-[270px] h-auto drop-shadow-[0_0_18px_rgba(34,211,238,0.22)]">
                <defs>
                  <linearGradient id="hexRadarFill" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.46" />
                    <stop offset="100%" stopColor="#a855f7" stopOpacity="0.32" />
                  </linearGradient>
                </defs>

                {/* Concentric Hex Web */}
                {[0.25, 0.5, 0.75, 1].map((lv) => (
                  <polygon
                    key={lv}
                    points={hexPolyStr(hexAxes.map(() => rMax * lv))}
                    fill={lv === 1 ? 'rgba(15, 23, 42, 0.55)' : 'none'}
                    stroke={lv === 1 ? '#38bdf866' : '#334155'}
                    strokeWidth={lv === 1 ? '1.4' : '1'}
                    strokeDasharray={lv === 0.5 ? '3 3' : undefined}
                  />
                ))}

                {/* Radial Spokes */}
                {hexAxes.map((_, i) => {
                  const p = hexPt(i, rMax);
                  return (
                    <line
                      key={i}
                      x1={rCx}
                      y1={rCy}
                      x2={p.x}
                      y2={p.y}
                      stroke="#1e293b"
                      strokeWidth="1.2"
                    />
                  );
                })}

                {/* Active Data Polygon */}
                <polygon
                  points={dataPoints}
                  fill="url(#hexRadarFill)"
                  stroke="#38bdf8"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />

                {/* Glowing Vertex Dots */}
                {hexAxes.map((ax, i) => {
                  const p = hexPt(i, Math.max(8, (ax.val / 100) * rMax));
                  return (
                    <g key={ax.key}>
                      <circle cx={p.x} cy={p.y} r="5.5" fill={ax.color} opacity="0.28" />
                      <circle cx={p.x} cy={p.y} r="3" fill={ax.color} stroke="#ffffff" strokeWidth="1" />
                    </g>
                  );
                })}

                {/* Axis Labels */}
                {hexAxes.map((ax, i) => {
                  const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
                  const lx = rCx + Math.cos(a) * (rMax + 24);
                  const ly = rCy + Math.sin(a) * (rMax + 20) + 3;
                  return (
                    <text
                      key={ax.key}
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="11"
                      fontWeight="800"
                    >
                      {ax.label}{' '}
                      <tspan fill={ax.color} fontFamily="monospace">
                        {ax.val}
                      </tspan>
                    </text>
                  );
                })}
              </svg>
            </div>

            {/* Bottom Symmetric 4-Stat Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80">
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">生命加成</div>
                <div className="text-xs font-mono font-black text-emerald-300">
                  +{combinedStats.hpBonus + meta.maxHpLevel * 35}
                </div>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">火力倍率</div>
                <div className="text-xs font-mono font-black text-rose-300">
                  ×{combinedStats.damageMult.toFixed(2)}
                </div>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">暴擊機率</div>
                <div className="text-xs font-mono font-black text-amber-300">
                  +{Math.round(combinedStats.critBonus * 100)}%
                </div>
              </div>
              <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/90 border border-slate-800 text-center">
                <div className="text-[10px] text-slate-400">機動速度</div>
                <div className="text-xs font-mono font-black text-cyan-300">
                  +{combinedStats.speedBonus}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 7 COLS: Active Mecha Showcase + Synergies & Affixes */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Active Mecha Core Card */}
            <div
              className="rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative overflow-hidden"
              style={{
                borderColor: avatarRarityConfig.border,
                background: `linear-gradient(135deg, ${avatarRarityConfig.bg}, rgba(9, 14, 28, 0.94))`,
                boxShadow: `0 0 26px ${avatarRarityConfig.glow}`,
              }}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center border-2 shrink-0"
                  style={{
                    borderColor: currentAvatar.color,
                    background:
                      currentAvatar.skinStyle === 'prism_overlord'
                        ? 'linear-gradient(135deg, rgba(244,63,94,0.35), rgba(34,211,238,0.35), rgba(168,85,247,0.35))'
                        : `linear-gradient(135deg, ${currentAvatar.color}33, ${currentAvatar.accentColor}22)`,
                    boxShadow: `0 0 16px ${currentAvatar.glowColor}`,
                  }}
                >
                  <Cpu className="w-7 h-7" style={{ color: currentAvatar.color }} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[10px] font-black px-2 py-0.5 rounded font-mono text-slate-950"
                      style={{ backgroundColor: avatarRarityConfig.color }}
                    >
                      {currentAvatar.rarity}
                    </span>
                    <h2 className="text-base sm:text-lg font-black text-white">{currentAvatar.name}</h2>
                    <span className="text-[11px] font-mono text-slate-300">
                      {SKIN_STYLE_NAMES[currentAvatar.skinStyle] || '先鋒滑軌'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2">{currentAvatar.description}</p>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center px-4 py-2 rounded-xl bg-slate-950/80 border border-slate-700/80 shrink-0">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                  COMBAT POWER
                </span>
                <span
                  className="text-2xl sm:text-3xl font-black font-mono tracking-tight"
                  style={{ color: avatarRarityConfig.color }}
                >
                  {totalCP}
                </span>
              </div>
            </div>

            {/* 2-Column Symmetric Bento: Synergy Combos + Active Affixes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
              {/* Synergy Combos */}
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-300">🔥 護符連鎖組合技</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    已啟動 {combinedStats.activeCombos.length} 條
                  </span>
                </div>
                <div className="flex flex-col gap-2 max-h-40 overflow-y-auto pr-1">
                  {combinedStats.activeCombos.length > 0 ? (
                    combinedStats.activeCombos.map((c) => (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-slate-950/85 border-l-4 border border-slate-800"
                        style={{ borderLeftColor: c.color }}
                      >
                        <div className="text-xs font-black" style={{ color: c.color }}>
                          {c.name}
                        </div>
                        <div className="text-[11px] text-emerald-300 font-semibold mt-0.5">{c.effect}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 my-auto text-center py-5 px-2 leading-relaxed">
                      裝備 2 個以上同流派護符或點擊「自動配裝最強組合」即可啟動強力連鎖技！
                    </div>
                  )}
                </div>
              </div>

              {/* Active Affixes */}
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-purple-300">✨ 已生效詞條陣列</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">
                    {equippedAffixes.length} 條詞條
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 content-start max-h-40 overflow-y-auto pr-1">
                  {equippedAffixes.length > 0 ? (
                    equippedAffixes.map((item, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] px-2 py-1 rounded-lg bg-slate-950/90 border border-slate-700/80 text-slate-200"
                      >
                        <span className="text-cyan-400 font-bold mr-1">[{item.tag}]</span>
                        {item.text}
                      </span>
                    ))
                  ) : (
                    <div className="text-xs text-slate-500 my-auto w-full text-center py-5">
                      尚未配戴護符，切換至「符文陣列」即可配戴！
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================
            3. SEGMENTED SUB-TAB MATRIX BAR
        ============================================================ */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto flex-1 max-w-2xl">
            <button
              onClick={() => setActiveTab('TECH')}
              className={`py-2.5 px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'TECH'
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.35)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              <Wrench className="w-4 h-4" />
              <span>機庫永久整備</span>
            </button>

            <button
              onClick={() => setActiveTab('TALISMANS')}
              className={`py-2.5 px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'TALISMANS'
                  ? 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.35)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>符文陣列 ({inventory.equippedTalismans.length}/6)</span>
            </button>

            <button
              onClick={() => setActiveTab('AVATARS')}
              className={`py-2.5 px-3 sm:px-5 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'AVATARS'
                  ? 'bg-gradient-to-r from-fuchsia-400 to-purple-400 text-slate-950 shadow-[0_0_16px_rgba(232,121,249,0.35)]'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>機甲外觀 ({Object.keys(SERPENT_AVATARS).length})</span>
            </button>
          </div>

          {activeTab === 'TECH' && (
            <button
              onClick={onReset}
              className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置科技返還</span>
            </button>
          )}

          {activeTab === 'TALISMANS' && (
            <button
              onClick={handleAutoEquipBest}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-[0_0_14px_rgba(16,185,129,0.35)] transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>🤖 自動配裝最強組合</span>
            </button>
          )}
        </div>

        {/* ============================================================
            4A. TAB 1: PERMANENT HANGAR TECH UPGRADES (3-COL MATRIX)
        ============================================================ */}
        {activeTab === 'TECH' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-6">
            {techItems.map((item) => {
              const isMax = item.level >= item.maxLevel;
              const canAfford = scrapCount >= item.cost;

              return (
                <div
                  key={item.key}
                  className="rounded-2xl bg-slate-900/85 border border-slate-800 hover:border-slate-600/80 p-4 flex flex-col justify-between gap-3.5 transition-all shadow-lg"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <div className="flex items-center gap-3">
                        <div
                          className="p-2.5 rounded-xl border bg-slate-950 shrink-0"
                          style={{ borderColor: `${item.accent}55`, boxShadow: `0 0 12px ${item.accent}22` }}
                        >
                          {item.icon}
                        </div>
                        <div>
                          <div className="text-[10px] font-mono text-slate-500 tracking-wider">{item.code}</div>
                          <h3 className="text-sm font-black text-slate-100">{item.name}</h3>
                        </div>
                      </div>

                      <span
                        className="text-xs font-mono font-black px-2 py-0.5 rounded-lg bg-slate-950 border"
                        style={{ color: item.accent, borderColor: `${item.accent}55` }}
                      >
                        Lv.{item.level}/{item.maxLevel}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 leading-relaxed min-h-[2.25rem]">{item.desc}</p>

                    {/* Segmented Sci-Fi LED Progress Array */}
                    <div className="flex items-center gap-1 mt-3">
                      {Array.from({ length: item.maxLevel }).map((_, idx) => {
                        const active = idx < item.level;
                        return (
                          <div
                            key={idx}
                            className="h-2 flex-1 rounded-sm transition-all"
                            style={{
                              backgroundColor: active ? item.accent : '#1e293b',
                              boxShadow: active ? `0 0 8px ${item.accent}88` : 'none',
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold" style={{ color: item.accent }}>
                      {item.benefit}
                    </span>

                    <button
                      disabled={isMax || !canAfford}
                      onClick={() => onUpgrade(item.key, item.cost)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shrink-0 ${
                        isMax
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 cursor-default'
                          : canAfford
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-400 hover:brightness-110 text-slate-950 shadow-md shadow-amber-500/20 cursor-pointer'
                          : 'bg-slate-950 text-slate-500 border border-slate-800 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <span>已達滿級</span>
                      ) : (
                        <>
                          <span>強化</span>
                          <span className="font-mono text-[11px]">({item.cost})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ============================================================
            4B. TAB 2: 6-SLOT TALISMAN ARRAY + TALISMAN VAULT MATRIX
        ============================================================ */}
        {activeTab === 'TALISMANS' && (
          <div className="flex flex-col gap-5 pb-6">
            {autoEquipMsg && (
              <div className="px-4 py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                {autoEquipMsg}
              </div>
            )}

            {/* 6-Slot Equipped Hex Array */}
            <div className="rounded-2xl bg-slate-900/75 border border-cyan-500/25 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs sm:text-sm font-black text-cyan-300 flex items-center gap-2">
                  <Shield className="w-4 h-4" />
                  <span>六槽核心符文陣列 (支援重複配戴與星級倍率)</span>
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  已裝備 {inventory.equippedTalismans.length} / {MAX_TALISMAN_SLOTS}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {Array.from({ length: MAX_TALISMAN_SLOTS }).map((_, slotIdx) => {
                  const tid = inventory.equippedTalismans[slotIdx];
                  const talisman = tid ? TALISMANS[tid] : null;
                  const level = tid ? inventory.talismanLevels[tid] || 1 : 0;
                  const cfg = talisman ? RARITY_CONFIG[talisman.rarity] : null;

                  return (
                    <div
                      key={slotIdx}
                      className={`rounded-xl p-3 flex flex-col items-center justify-between min-h-[146px] text-center transition-all ${
                        talisman && cfg
                          ? 'border-2 shadow-md'
                          : 'bg-slate-950/60 border border-dashed border-slate-700/80'
                      }`}
                      style={
                        talisman && cfg
                          ? {
                              borderColor: cfg.border,
                              backgroundColor: cfg.bg,
                              boxShadow: `0 0 14px ${cfg.glow}`,
                            }
                          : {}
                      }
                    >
                      {talisman && cfg ? (
                        <>
                          <div className="w-full flex items-center justify-between gap-1">
                            <span
                              className="text-[9px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                              style={{ backgroundColor: cfg.color }}
                            >
                              {talisman.rarity}
                            </span>
                            {renderStarBadges(level)}
                          </div>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950/75 border border-slate-700 text-cyan-300 font-bold mt-1">
                            {getTalismanProfile(talisman.id).tag}系
                          </span>
                          <span className="text-xs font-black text-white my-1 line-clamp-2">
                            {talisman.name}
                          </span>
                          <span className="text-[10px] font-mono text-slate-300">
                            CP +{Math.round(talisman.combatPower * (1 + (level - 1) * 0.3))}
                          </span>
                          <button
                            onClick={() => handleRemoveTalismanAt(slotIdx)}
                            className="mt-2 w-full text-[10px] font-bold text-rose-200 hover:text-white py-1 bg-rose-500/25 hover:bg-rose-500/45 rounded-lg cursor-pointer transition-colors"
                          >
                            卸除槽位
                          </button>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center h-full text-slate-600 gap-1.5">
                          <div className="w-8 h-8 rounded-full border border-dashed border-slate-700 flex items-center justify-center">
                            <Plus className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-mono">核心槽位 {slotIdx + 1}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Filterable Talisman Vault Matrix */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-200 flex items-center gap-2">
                  <Hexagon className="w-4 h-4 text-purple-400" />
                  <span>遠古幾何符文庫 ({inventory.ownedTalismans.length}/{Object.keys(TALISMANS).length} 已解鎖)</span>
                </h3>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['ALL', 'OWNED', 'NEON', 'UR', 'SSR', 'SR', 'R'] as TalismanFilter[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setTalismanFilter(f)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono transition-all cursor-pointer border ${
                        talismanFilter === f
                          ? f === 'NEON'
                            ? 'bg-gradient-to-r from-rose-400 via-amber-300 to-cyan-400 text-slate-950 border-white'
                            : 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-100'
                      }`}
                    >
                      {f === 'ALL' ? '全部' : f === 'OWNED' ? '已擁有' : f === 'NEON' ? '🌈 真霓虹' : f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {allTalismans.map((talisman) => {
                  const isOwned = inventory.ownedTalismans.includes(talisman.id);
                  const level = inventory.talismanLevels[talisman.id] || 0;
                  const equippedCount = inventory.equippedTalismans.filter((id) => id === talisman.id).length;
                  const cfg = RARITY_CONFIG[talisman.rarity];

                  return (
                    <div
                      key={talisman.id}
                      className={`rounded-xl p-3 flex flex-col justify-between transition-all ${
                        isOwned
                          ? 'border-2 hover:-translate-y-0.5'
                          : 'bg-slate-950/50 border border-slate-800/70 opacity-45'
                      }`}
                      style={
                        isOwned
                          ? {
                              borderColor: cfg.border + (equippedCount > 0 ? 'ff' : '77'),
                              backgroundColor: cfg.bg,
                            }
                          : {}
                      }
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[9px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                              style={{ backgroundColor: cfg.color }}
                            >
                              {talisman.rarity}
                            </span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-950/80 border border-slate-700 text-cyan-300 font-bold">
                              {getTalismanProfile(talisman.id).tag}系
                            </span>
                          </div>
                          {isOwned && renderStarBadges(level)}
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="text-xs font-black text-white truncate">{talisman.name}</h4>
                          <span className="text-[10px] font-mono font-bold shrink-0" style={{ color: cfg.color }}>
                            +{Math.round(talisman.combatPower * (1 + (Math.max(1, level) - 1) * 0.3))}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1 leading-snug line-clamp-2 min-h-[2rem]">
                          {talisman.description}
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                        <span className="text-[10px] font-mono text-cyan-300">
                          {equippedCount > 0 ? `已配戴 ${equippedCount} 件` : '未裝備'}
                        </span>
                        {isOwned ? (
                          <button
                            onClick={() => handleToggleTalisman(talisman.id)}
                            className="py-1 px-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-lg text-[11px] font-black transition-all cursor-pointer"
                          >
                            {equippedCount > 0 ? '額外配戴' : '配戴入槽'}
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-500 font-mono">輪盤解鎖</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            4C. TAB 3: SERPENT MECHA AVATAR GALLERY (3-COL MATRIX)
        ============================================================ */}
        {activeTab === 'AVATARS' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pb-6">
            {Object.values(SERPENT_AVATARS).map((avatar) => {
              const isOwned =
                inventory.ownedAvatars.includes(avatar.id) ||
                avatar.id === 'vanguard_striker' ||
                avatar.id === 'jade_dragon' ||
                avatar.id === 'cyber_samurai';
              const isEquipped = inventory.equippedAvatar === avatar.id;
              const cfg = RARITY_CONFIG[avatar.rarity];

              return (
                <div
                  key={avatar.id}
                  className={`rounded-2xl p-4 border-2 flex flex-col justify-between gap-3 transition-all ${
                    isEquipped ? 'shadow-xl' : isOwned ? 'hover:-translate-y-0.5' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{
                    borderColor: isEquipped ? cfg.border : '#334155',
                    backgroundColor: isEquipped ? cfg.bg : 'rgba(15, 23, 42, 0.72)',
                    boxShadow: isEquipped ? `0 0 22px ${cfg.glow}` : 'none',
                  }}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-6 h-6 rounded-lg border border-white/40 shrink-0"
                          style={{
                            background:
                              avatar.skinStyle === 'prism_overlord'
                                ? 'linear-gradient(135deg, #f43f5e, #facc15, #22d3ee, #a855f7)'
                                : `linear-gradient(135deg, ${avatar.color}, ${avatar.accentColor})`,
                            boxShadow: `0 0 12px ${avatar.glowColor}`,
                          }}
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="text-[9px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                              style={{ backgroundColor: cfg.color }}
                            >
                              {avatar.rarity}
                            </span>
                            <span className="font-black text-sm text-white">{avatar.name}</span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            {SKIN_STYLE_NAMES[avatar.skinStyle] || '先鋒滑軌'}
                          </div>
                        </div>
                      </div>

                      <span className="text-xs font-mono font-black shrink-0" style={{ color: cfg.color }}>
                        CP {avatar.combatPower}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed min-h-[2.5rem]">{avatar.description}</p>

                    <div className="grid grid-cols-3 gap-1.5 mt-3 text-center">
                      <div className="py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-emerald-300">
                        HP +{avatar.stats.hpBonus}
                      </div>
                      <div className="py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-cyan-300">
                        SPD +{avatar.stats.speedBonus}
                      </div>
                      <div className="py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-amber-300">
                        ATK ×{avatar.stats.damageMult}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-end">
                    {isEquipped ? (
                      <span
                        className="w-full py-2 rounded-xl bg-slate-950/75 border text-xs font-black flex items-center justify-center gap-1.5 font-mono"
                        style={{ color: cfg.color, borderColor: `${cfg.border}88` }}
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>已裝備出擊中</span>
                      </span>
                    ) : isOwned ? (
                      <button
                        onClick={() => handleEquipAvatar(avatar.id)}
                        className="w-full py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-xl text-xs font-black transition-all cursor-pointer"
                      >
                        更換此機甲出擊
                      </button>
                    ) : (
                      <button
                        onClick={() => handleEquipAvatar(avatar.id)}
                        className="w-full py-2 bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/60 text-amber-200 rounded-xl text-xs font-black transition-all cursor-pointer"
                      >
                        ✨ 免費試駕造型
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
