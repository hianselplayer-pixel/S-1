/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { RefreshCw, Sparkles, Star } from 'lucide-react';
import { TurretType, UpgradeOption } from '../types/game';

interface UpgradeModalProps {
  options: UpgradeOption[];
  onSelect: (option: UpgradeOption) => void;
  onReroll: () => void;
  rerollsAvailable: number;
  onAutoPickAndEnable?: (best: UpgradeOption) => void;
}

function pickOptimalOption(options: UpgradeOption[]): UpgradeOption | null {
  if (!options.length) return null;
  const tierScore: Record<string, number> = { neon: 60, crimson: 50, gold: 40, purple: 30, blue: 20, white: 10 };
  return [...options].sort((a, b) => {
    const sa = (tierScore[a.tierRarity || 'white'] || 10) + (a.starLevel || 1) * 3 + (a.isWeaponRune ? 8 : 0);
    const sb = (tierScore[b.tierRarity || 'white'] || 10) + (b.starLevel || 1) * 3 + (b.isWeaponRune ? 8 : 0);
    return sb - sa;
  })[0];
}

/** Unique custom SVG weapon portrait for each of the 6 core weapons */
const WeaponPortrait: React.FC<{ weapon?: TurretType; accent: string; isRune?: boolean }> = ({
  weapon,
  accent,
  isRune,
}) => {
  return (
    <div
      className="relative w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border-2 overflow-hidden"
      style={{
        borderColor: accent,
        background: `radial-gradient(circle at 30% 30%, ${accent}38, rgba(2,6,23,0.92))`,
        boxShadow: `0 0 14px ${accent}44`,
      }}
    >
      <svg viewBox="0 0 48 48" className="w-9 h-9">
        {weapon === 'GATLING' && (
          <g stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round">
            <rect x="6" y="18" width="14" height="12" rx="2" fill={`${accent}33`} />
            <line x1="20" y1="20" x2="40" y2="20" />
            <line x1="20" y1="24" x2="42" y2="24" stroke="#ffffff" />
            <line x1="20" y1="28" x2="40" y2="28" />
            <circle cx="43" cy="24" r="2.2" fill="#fef08a" stroke="none" />
          </g>
        )}
        {weapon === 'LASER' && (
          <g stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round">
            <polygon points="8,16 20,20 20,28 8,32" fill={`${accent}44`} />
            <line x1="20" y1="24" x2="44" y2="24" stroke="#ffffff" strokeWidth="3.5" />
            <line x1="22" y1="18" x2="38" y2="18" strokeOpacity="0.65" />
            <line x1="22" y1="30" x2="38" y2="30" strokeOpacity="0.65" />
          </g>
        )}
        {weapon === 'CRYO' && (
          <g stroke={accent} strokeWidth="2.3" fill="none" strokeLinecap="round">
            <line x1="24" y1="7" x2="24" y2="41" />
            <line x1="9" y1="15.5" x2="39" y2="32.5" />
            <line x1="39" y1="15.5" x2="9" y2="32.5" />
            <circle cx="24" cy="24" r="5" fill="#e0f2fe" stroke={accent} />
          </g>
        )}
        {weapon === 'TESLA' && (
          <g stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="24" cy="11" r="4.5" fill="#ffffff" />
            <polyline points="24,15 16,24 27,25 18,38" stroke="#fef08a" strokeWidth="2.8" />
            <path d="M11 19 Q24 14 37 19" strokeOpacity="0.6" />
          </g>
        )}
        {weapon === 'PLASMA' && (
          <g stroke={accent} strokeWidth="2.2" fill="none">
            <circle cx="24" cy="24" r="11" fill={`${accent}33`} />
            <circle cx="24" cy="24" r="5.5" fill="#fef08a" stroke="#ffffff" />
            <ellipse cx="24" cy="24" rx="17" ry="6.5" transform="rotate(-25 24 24)" />
          </g>
        )}
        {weapon === 'DRONE' && (
          <g stroke={accent} strokeWidth="2.2" fill="none">
            <polygon points="24,10 34,20 24,30 14,20" fill={`${accent}33`} />
            <circle cx="24" cy="20" r="3" fill="#ffffff" stroke="none" />
            <circle cx="11" cy="34" r="4" fill={`${accent}44`} />
            <circle cx="37" cy="34" r="4" fill={`${accent}44`} />
          </g>
        )}
        {!weapon && (
          <polygon points="24,8 38,16 38,32 24,40 10,32 10,16" stroke={accent} strokeWidth="2.4" fill={`${accent}33`} />
        )}
      </svg>

      {isRune && (
        <span className="absolute -bottom-0.5 -right-0.5 px-1 py-0.2 rounded-tl-md bg-amber-400 text-slate-950 text-[8px] font-black leading-tight">
          符文
        </span>
      )}
    </div>
  );
};

const TIER_STYLES: Record<
  'white' | 'blue' | 'purple' | 'gold' | 'crimson' | 'neon',
  { label: string; color: string; border: string; bg: string; glow: string }
> = {
  white: {
    label: '常規 · 白階',
    color: '#e2e8f0',
    border: '#cbd5e1',
    bg: 'linear-gradient(155deg, rgba(226,232,240,0.16), rgba(15,23,42,0.92))',
    glow: 'rgba(226,232,240,0.22)',
  },
  blue: {
    label: 'R · 精良藍階',
    color: '#38bdf8',
    border: '#38bdf8',
    bg: 'linear-gradient(155deg, rgba(56,189,248,0.24), rgba(10,20,42,0.94))',
    glow: 'rgba(56,189,248,0.38)',
  },
  purple: {
    label: 'SR · 史詩紫階',
    color: '#c084fc',
    border: '#a855f7',
    bg: 'linear-gradient(155deg, rgba(168,85,247,0.28), rgba(22,10,42,0.94))',
    glow: 'rgba(168,85,247,0.45)',
  },
  gold: {
    label: 'SSR · 傳說金階',
    color: '#facc15',
    border: '#f59e0b',
    bg: 'linear-gradient(155deg, rgba(245,158,11,0.30), rgba(32,18,6,0.95))',
    glow: 'rgba(250,204,21,0.50)',
  },
  crimson: {
    label: 'UR · 猩紅神話',
    color: '#ef4444',
    border: '#ef4444',
    bg: 'linear-gradient(155deg, rgba(239,68,68,0.34), rgba(36,8,10,0.96))',
    glow: 'rgba(239,68,68,0.58)',
  },
  neon: {
    label: '🌈 真霓虹 · 虹彩',
    color: '#22d3ee',
    border: '#f472b6',
    bg: 'linear-gradient(135deg, rgba(244,63,94,0.32), rgba(250,204,21,0.24), rgba(34,211,238,0.30), rgba(168,85,247,0.34))',
    glow: 'rgba(236,72,153,0.72)',
  },
};

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  options,
  onSelect,
  onReroll,
  rerollsAvailable,
  onAutoPickAndEnable,
}) => {
  const bestOption = pickOptimalOption(options);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '1' && options[0]) onSelect(options[0]);
      if (e.key === '2' && options[1]) onSelect(options[1]);
      if (e.key === '3' && options[2]) onSelect(options[2]);
      if (e.key === 'r' && rerollsAvailable > 0) onReroll();
      if ((e.key === 'a' || e.key === 'A') && bestOption) {
        if (onAutoPickAndEnable) onAutoPickAndEnable(bestOption);
        else onSelect(bestOption);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [options, onSelect, onReroll, rerollsAvailable, bestOption, onAutoPickAndEnable]);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto touch-pan-y flex items-center justify-center bg-slate-950/82 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-3xl flex flex-col items-center my-auto py-1">
        {/* Compact Header */}
        <div className="text-center mb-3">
          <div className="text-[10px] uppercase tracking-[0.26em] text-cyan-400 font-mono">
            CORE WEAPON EVOLUTION · 1-3★白 → 4-5★藍 → 6-7★紫 → 8-9★金 → 10★+UR
          </div>
          <h2 className="text-lg sm:text-2xl font-black text-white mt-0.5">
            核心矩陣升級 · 3 選 1 武裝升星
          </h2>
        </div>

        {/* Compact 3-Card Row (Always fits cleanly without overflow!) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 w-full">
          {options.map((opt, idx) => {
            const tierKey = opt.tierRarity || 'white';
            const style = TIER_STYLES[tierKey];
            const starLv = opt.starLevel || 1;
            const cappedStars = Math.min(5, starLv);

            return (
              <button
                key={opt.id}
                onClick={() => onSelect(opt)}
                className="flex flex-col text-left p-3 sm:p-3.5 rounded-xl border-2 transition-all duration-150 cursor-pointer group hover:-translate-y-0.5"
                style={{
                  borderColor: style.border,
                  background: style.bg,
                  boxShadow: `0 0 18px ${style.glow}`,
                }}
              >
                {/* Top Tier + Star Badge Row */}
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span
                    className="text-[10px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                    style={{ backgroundColor: style.color }}
                  >
                    {style.label}
                  </span>
                  <div className="flex items-center gap-1">
                    {bestOption?.id === opt.id && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/70 text-emerald-200 text-[9px] font-black">
                        最優
                      </span>
                    )}
                    <span className="font-mono text-slate-400 text-[10px]">[{idx + 1}]</span>
                  </div>
                </div>

                {/* Weapon Portrait + Name + Star Rating */}
                <div className="flex items-center gap-2.5 mb-2">
                  <WeaponPortrait weapon={opt.weaponKey} accent={style.color} isRune={opt.isWeaponRune} />
                  <div className="min-w-0">
                    <h3 className="text-sm font-black text-white leading-tight truncate group-hover:text-cyan-200">
                      {opt.title}
                    </h3>
                    <div className="flex items-center gap-0.5 mt-1" style={{ color: style.color }}>
                      {Array.from({ length: cappedStars }).map((_, sIdx) => (
                        <Star key={sIdx} className="w-3 h-3 fill-current" />
                      ))}
                      <span className="text-[11px] font-mono font-black ml-1">★{starLv}</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] sm:text-xs text-slate-200/90 leading-snug flex-grow line-clamp-3">
                  {opt.description}
                </p>

                <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between text-[10px]">
                  <span className="font-mono text-slate-300/80">
                    {opt.isWeaponRune ? '💎 專屬武器符文' : '⚡ 核心武器升星'}
                  </span>
                  <span className="font-black group-hover:translate-x-0.5 transition-transform" style={{ color: style.color }}>
                    選擇安裝 →
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Compact Footer Actions */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
          {bestOption && onAutoPickAndEnable && (
            <button
              onClick={() => onAutoPickAndEnable(bestOption)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border-2 border-emerald-400/80 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 text-xs font-black shadow-[0_0_16px_rgba(16,185,129,0.3)] transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
              <span>🤖 自動選最優解（並開啟自動升級）</span>
              <kbd className="hidden sm:inline px-1.5 py-0.5 bg-emerald-950/90 border border-emerald-500/50 rounded text-[10px] text-emerald-300 font-mono">
                [A]
              </kbd>
            </button>
          )}
          <button
            onClick={onReroll}
            disabled={rerollsAvailable <= 0}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold transition-all ${
              rerollsAvailable > 0
                ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200 cursor-pointer'
                : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>重置抽牌 ({rerollsAvailable})</span>
            <kbd className="hidden sm:inline px-1 bg-slate-800 rounded text-[10px] text-slate-400 font-mono">[R]</kbd>
          </button>
        </div>
      </div>
    </div>
  );
};
