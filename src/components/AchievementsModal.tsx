/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X, Trophy, Sparkles, CheckCircle, Gift } from 'lucide-react';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_TIER_CONFIG,
  AchievementContext,
  AchievementTier,
} from '../game/achievements';
import { sound } from '../utils/audio';

interface AchievementsModalProps {
  context: AchievementContext;
  claimedIds: string[];
  onClaim: (ids: string[], totalScrap: number) => void;
  onClose: () => void;
}

type FilterKey = 'ALL' | 'CLAIMABLE' | AchievementTier;

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  context,
  claimedIds,
  onClaim,
  onClose,
}) => {
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const claimedSet = new Set(claimedIds);

  const enriched = ACHIEVEMENTS.map((a) => {
    const val = a.getValue(context);
    const completed = val >= a.target;
    const claimed = claimedSet.has(a.id);
    return { ...a, val, completed, claimed };
  });

  const claimableList = enriched.filter((a) => a.completed && !a.claimed);
  const completedCount = enriched.filter((a) => a.completed).length;
  const totalClaimableScrap = claimableList.reduce((acc, a) => acc + a.rewardScrap, 0);

  const visible = enriched.filter((a) => {
    if (filter === 'ALL') return true;
    if (filter === 'CLAIMABLE') return a.completed && !a.claimed;
    return a.tier === filter;
  });

  const handleClaimOne = (id: string, reward: number) => {
    onClaim([id], reward);
    sound.playLevelUp();
  };

  const handleClaimAll = () => {
    if (claimableList.length === 0) return;
    onClaim(
      claimableList.map((a) => a.id),
      totalClaimableScrap
    );
    sound.playBossDeath();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-2 sm:p-5 select-none animate-in fade-in duration-150">
      <div className="w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-2xl border border-amber-500/40 bg-[#070b17] shadow-[0_0_45px_rgba(245,158,11,0.18)] overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 bg-slate-950/85">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50 text-amber-300">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <span>星穹成就殿堂</span>
                <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/50">
                  已達成 {completedCount} / {ACHIEVEMENTS.length}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                涵蓋青銅至【🌈 真霓虹】6 大難度階級，完成試煉立即領取大量核心零件！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {claimableList.length > 0 && (
              <button
                onClick={handleClaimAll}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-[0_0_18px_rgba(250,204,21,0.45)] cursor-pointer transition-all"
              >
                <Gift className="w-4 h-4" />
                <span>一鍵領取全部 (+{totalClaimableScrap} 零件)</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-3 border-b border-slate-800/80 bg-slate-900/60">
          {(
            [
              { key: 'ALL', label: `全部 (${ACHIEVEMENTS.length})` },
              { key: 'CLAIMABLE', label: `可領取 (${claimableList.length})` },
              { key: 'bronze', label: '青銅' },
              { key: 'silver', label: '白銀' },
              { key: 'gold', label: '黃金' },
              { key: 'epic', label: '史詩' },
              { key: 'mythic', label: 'UR 猩紅' },
              { key: 'neon', label: '🌈 真霓虹' },
            ] as { key: FilterKey; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                filter === tab.key
                  ? tab.key === 'neon'
                    ? 'bg-gradient-to-r from-rose-400 via-amber-300 to-cyan-400 text-slate-950 border-white'
                    : 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Achievements Matrix */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 content-start">
          {visible.map((ach) => {
            const cfg = ACHIEVEMENT_TIER_CONFIG[ach.tier];
            const pct = Math.min(100, Math.round((ach.val / Math.max(1, ach.target)) * 100));

            return (
              <div
                key={ach.id}
                className={`rounded-xl p-3.5 border-2 flex flex-col justify-between gap-2.5 transition-all ${
                  ach.claimed ? 'opacity-65' : ach.completed ? 'ring-1 ring-amber-300/60' : ''
                }`}
                style={{
                  borderColor: ach.completed ? cfg.border : '#1e293b',
                  background: cfg.bg,
                }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className="text-[10px] font-black px-2 py-0.5 rounded font-mono text-slate-950"
                      style={{
                        background:
                          ach.tier === 'neon'
                            ? 'linear-gradient(90deg, #f43f5e, #facc15, #22d3ee, #c084fc)'
                            : cfg.color,
                      }}
                    >
                      {cfg.label}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-amber-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />+{ach.rewardScrap}
                    </span>
                  </div>

                  <h3 className="text-sm font-black text-white">{ach.title}</h3>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{ach.desc}</p>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-300 mb-1">
                    <span>
                      {Math.min(ach.val, ach.target).toLocaleString()} / {ach.target.toLocaleString()}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-950/90 overflow-hidden mb-2.5">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        background:
                          ach.tier === 'neon'
                            ? 'linear-gradient(90deg, #f43f5e, #facc15, #22d3ee, #a855f7)'
                            : cfg.color,
                      }}
                    />
                  </div>

                  {ach.claimed ? (
                    <div className="w-full py-1.5 rounded-lg bg-slate-950/70 border border-slate-800 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>已領取獎勵</span>
                    </div>
                  ) : ach.completed ? (
                    <button
                      onClick={() => handleClaimOne(ach.id, ach.rewardScrap)}
                      className="w-full py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-110 text-slate-950 font-black text-xs cursor-pointer transition-all"
                    >
                      🎁 領取 +{ach.rewardScrap} 零件
                    </button>
                  ) : (
                    <div className="w-full py-1.5 rounded-lg bg-slate-950/50 border border-slate-800/80 text-slate-500 text-xs font-mono text-center">
                      進行中...
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
