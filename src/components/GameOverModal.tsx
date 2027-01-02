/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { RotateCcw, Wrench, Trophy, Skull, Home } from 'lucide-react';
import { GameStats } from '../types/game';

interface GameOverModalProps {
  victory: boolean;
  stats: GameStats;
  scrapsEarned: number;
  onRestart: () => void;
  onOpenHangar: () => void;
  onBackToHome?: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  victory,
  stats,
  scrapsEarned,
  onRestart,
  onOpenHangar,
  onBackToHome,
}) => {
  useEffect(() => {
    if (victory) {
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore if not supported
      }
    }
  }, [victory]);

  // Space returns to Home Screen, R restarts immediately
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (onBackToHome) onBackToHome();
        else onRestart();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        onRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBackToHome, onRestart]);

  const mins = Math.floor(stats.timeSurvived / 60);
  const secs = Math.floor(stats.timeSurvived % 60);
  const timeFormatted = `${mins} 分 ${secs} 秒`;

  // Sort weapons by damage
  const weaponEntries = Object.entries(stats.weaponDamage).sort((a, b) => b[1] - a[1]);
  const totalDmg = Math.max(1, stats.damageDealt);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto touch-pan-y flex items-start sm:items-center justify-center bg-slate-950/88 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-700">
      <div className="w-full max-w-xl max-h-[94dvh] overflow-y-auto touch-pan-y my-auto bg-slate-900/95 border border-slate-700/80 rounded-2xl p-5 sm:p-8 flex flex-col shadow-2xl animate-in fade-in slide-in-from-bottom-6 zoom-in-95 duration-700">
        {/* Header Icon & Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <div
            className={`p-3.5 rounded-2xl mb-3 ${
              victory
                ? 'bg-amber-500/10 border border-amber-500/30 text-amber-400'
                : 'bg-red-500/10 border border-red-500/30 text-red-400'
            }`}
          >
            {victory ? <Trophy className="w-8 h-8" /> : <Skull className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">
            {victory ? '深淵探索凱旋歸來' : '機體損毀 · 深淵潛航終止'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {victory
              ? '星穹機蛇滿載深淵秘寶歸返，所有戰利品與生涯戰績已自動儲存！'
              : '機體裝甲在深淵探索中歸零，已回收本趟所有零件並記錄最深潛航深度。'}
          </p>
        </div>

        {/* Core Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-center">
            <div className="text-[11px] text-slate-500 font-medium">深淵最深紀錄</div>
            <div className="text-lg font-bold font-mono tabular-nums text-cyan-300 mt-0.5">
              F{stats.abyssFloorReached || 1} · {stats.maxDepthMeters || 0}m
            </div>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-center">
            <div className="text-[11px] text-slate-500 font-medium">殲滅敵軍</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-0.5">
              {stats.kills} 隻
            </div>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-center">
            <div className="text-[11px] text-slate-500 font-medium">存活時間</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-100 mt-0.5">
              {timeFormatted}
            </div>
          </div>

          <div className="bg-slate-950/60 p-3 rounded-lg border border-slate-800 text-center">
            <div className="text-[11px] text-slate-500 font-medium">環形共振</div>
            <div className="text-lg font-bold font-mono tabular-nums text-cyan-400 mt-0.5">
              {stats.resonantLoopsTriggered} 次
            </div>
          </div>
        </div>

        {/* Weapon Performance Breakdown */}
        {weaponEntries.length > 0 && (
          <div className="mb-6 bg-slate-950/50 p-4 rounded-xl border border-slate-800">
            <div className="text-xs font-semibold text-slate-300 mb-2.5 flex items-center justify-between">
              <span>戰術武裝輸出統計 (Damage Breakdown)</span>
              <span className="font-mono text-[11px] text-slate-500">
                總傷害: {stats.damageDealt.toLocaleString()}
              </span>
            </div>
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {weaponEntries.slice(0, 5).map(([wName, dmg]) => {
                const pct = Math.round((dmg / totalDmg) * 100);
                return (
                  <div key={wName} className="text-xs">
                    <div className="flex justify-between text-slate-400 mb-1">
                      <span className="truncate pr-2 font-medium">{wName}</span>
                      <span className="font-mono tabular-nums text-slate-300">
                        {dmg.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-cyan-500 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Scraps Collected Notification */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-amber-950/20 border border-amber-500/30 rounded-lg text-xs text-amber-300 mb-6 font-mono">
          <span>本局回收可用核心零件：</span>
          <span className="text-sm font-bold text-amber-400 tabular-nums">+{scrapsEarned} 零件</span>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {onBackToHome && (
            <button
              onClick={onBackToHome}
              className="w-full sm:flex-1 py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-cyan-500/25"
            >
              <Home className="w-4 h-4" />
              <span>回到首頁</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-950/25 text-[10px] font-mono">[Space]</kbd>
            </button>
          )}
          <button
            onClick={onRestart}
            className="w-full sm:flex-1 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border border-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>立即重啟出擊</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-950/50 text-[10px] font-mono text-slate-400">[R]</kbd>
          </button>

          <button
            onClick={onOpenHangar}
            className="w-full sm:flex-1 py-2.5 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 border border-slate-700 transition-colors cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>前往機庫改裝</span>
          </button>
        </div>
      </div>
    </div>
  );
};
