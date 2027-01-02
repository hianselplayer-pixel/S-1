/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { Play, Wrench, Sparkles, RefreshCw, Zap, Shield, ChevronRight, ChevronLeft, Swords, Flame, Lock, Crown, RotateCcw, Brain, Bot, Trophy } from 'lucide-react';
import { MetaUpgrades } from '../types/game';
import { getStageConfig } from '../game/stages';
import { RunSnapshot } from '../utils/saveSystem';
import { NeuralConfig, TrainingIntensity, sharedSerpentBrain } from '../game/neuralNet';

interface TitleMenuProps {
  onStartGame: () => void;
  onResumeGame?: () => void;
  activeRun?: RunSnapshot | null;
  onOpenGacha: () => void;
  onOpenHangar: () => void;
  onOpenCodex: () => void;
  onOpenNeuralNet: () => void;
  onOpenAchievements: () => void;
  claimableAchievements: number;
  neuralConfig: NeuralConfig;
  onChangeNeuralConfig: (next: NeuralConfig) => void;
  scrapCount: number;
  combatPower: number;
  equippedAvatarName: string;
  equippedAvatarColor: string;
  equippedTalismansCount: number;
  meta: MetaUpgrades;
  unlockedStage: number;
  selectedStage: number;
  onSelectStage: (stage: number) => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  onStartGame,
  onResumeGame,
  activeRun,
  onOpenGacha,
  onOpenHangar,
  onOpenCodex,
  onOpenNeuralNet,
  onOpenAchievements,
  claimableAchievements,
  neuralConfig,
  onChangeNeuralConfig,
  scrapCount,
  combatPower,
  equippedAvatarName,
  equippedAvatarColor,
  equippedTalismansCount,
  unlockedStage,
  selectedStage,
  onSelectStage,
}) => {
  const stageCfg = getStageConfig(selectedStage);
  const canPrev = selectedStage > 1;
  const canNext = selectedStage < unlockedStage;

  // Press Space on Title Screen to immediately start / resume!
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (activeRun && onResumeGame) onResumeGame();
        else onStartGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRun, onResumeGame, onStartGame]);
  return (
    <div className="relative h-full w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#030712] select-none">
      <div className="relative min-h-full w-full flex items-start lg:items-center justify-center p-4 sm:p-8">
      {/* ============================================================
          LAYER 0 (z-0): Deep Cosmic Gradient + 3D Perspective Grid
      ============================================================ */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 30%, rgba(14, 165, 233, 0.16), transparent 50%), radial-gradient(circle at 82% 72%, rgba(245, 158, 11, 0.14), transparent 52%), linear-gradient(180deg, #030712 0%, #071226 55%, #090d1a 100%)',
          }}
        />
        {/* 2.5D Receding Cyber Horizon Grid */}
        <div
          className="absolute inset-x-0 bottom-0 h-[48vh] opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56, 189, 248, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.22) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            transform: 'perspective(520px) rotateX(68deg)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,0.95), transparent 90%)',
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.95), transparent 90%)',
          }}
        />
      </div>

      {/* ============================================================
          LAYER 1 (z-10): Holographic Reactor Core & Ambient Glows
      ============================================================ */}
      <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden">
        <div
          className="absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: equippedAvatarColor }}
        />
        <div className="absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-amber-500/15 blur-3xl" />

        {/* Giant Holographic Hex Ring Backdrop */}
        <svg
          className="absolute right-[-8%] top-1/2 -translate-y-1/2 w-[540px] h-[540px] opacity-[0.14] animate-[spin_50s_linear_infinite]"
          viewBox="0 0 400 400"
          fill="none"
        >
          <circle cx="200" cy="200" r="180" stroke="#38bdf8" strokeWidth="1" strokeDasharray="8 8" />
          <circle cx="200" cy="200" r="138" stroke="#f59e0b" strokeWidth="1.2" strokeDasharray="24 12" />
          <polygon
            points="200,32 345,116 345,284 200,368 55,284 55,116"
            stroke="#38bdf8"
            strokeWidth="1.5"
          />
          <polygon
            points="200,76 307,138 307,262 200,324 93,262 93,138"
            stroke="#facc15"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* ============================================================
          LAYER 2 (z-20): Cockpit Corner Frame Brackets
      ============================================================ */}
      <div className="absolute inset-4 z-20 pointer-events-none hidden sm:block">
        <div className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-cyan-400/50 rounded-tl-md" />
        <div className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-amber-400/50 rounded-tr-md" />
        <div className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-cyan-400/50 rounded-bl-md" />
        <div className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-amber-400/50 rounded-br-md" />
      </div>

      {/* ============================================================
          LAYER 3 (z-30): Main Two-Column AAA Interactive Interface
      ============================================================ */}
      <div className="relative z-30 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* LEFT COLUMN (7 cols): Hero Title, Tactical Controls & Primary Launch CTA */}
        <div className="lg:col-span-7 flex flex-col items-start text-left">
          {/* Cyberpunk Neon-Outline Game Title Block */}
          <div className="relative mb-6 px-5 py-4 rounded-2xl border border-cyan-400/70 bg-slate-950/60 shadow-[0_0_28px_rgba(34,211,238,0.28),inset_0_0_18px_rgba(34,211,238,0.16)] backdrop-blur-md">
            {/* Outer neon corner accents */}
            <span className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-fuchsia-400 shadow-[0_0_10px_#e879f9]" />
            <span className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-cyan-300 shadow-[0_0_10px_#22d3ee]" />

            {/* Overline */}
            <div className="flex items-center gap-3 mb-2">
              <span className="h-[2px] w-8 bg-gradient-to-r from-fuchsia-400 to-cyan-400 shadow-[0_0_8px_#22d3ee]" />
              <span className="text-[11px] sm:text-xs font-mono font-bold tracking-[0.32em] text-cyan-300 uppercase">
                NEON MECHA // PROJECT S-1
              </span>
            </div>

            {/* Neon Outline Game Title */}
            <h1 className="relative flex flex-wrap items-baseline gap-x-3 tracking-tight leading-none select-none">
              <span
                className="text-5xl sm:text-7xl font-black italic text-transparent"
                style={{
                  WebkitTextStroke: '2px #22d3ee',
                  textShadow: '0 0 10px rgba(34,211,238,0.9), 0 0 26px rgba(14,165,233,0.75)',
                }}
              >
                星穹機蛇
              </span>
              <span
                className="text-5xl sm:text-7xl font-black italic text-transparent"
                style={{
                  WebkitTextStroke: '2px #f472b6',
                  textShadow: '0 0 12px rgba(244,114,182,0.95), 0 0 30px rgba(217,70,239,0.8)',
                }}
              >
                星穹深淵
              </span>
            </h1>

            {/* Glowing Subtitle Divider */}
            <div className="flex items-center gap-3 mt-3">
              <span className="h-[2px] flex-1 max-w-[140px] bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-transparent shadow-[0_0_8px_#e879f9]" />
              <span className="text-xs sm:text-sm font-black tracking-[0.26em] text-fuchsia-200 drop-shadow-[0_0_8px_rgba(232,121,249,0.8)]">
                ASTRAL ABYSS · OPEN WORLD DELVE
              </span>
            </div>
          </div>

          {/* Primary Launch & Resume Buttons RIGHT UNDER THE TITLE! */}
          <div className="flex flex-wrap items-center gap-3 w-full mb-6">
            <button
              onClick={onStartGame}
              className="group relative flex-1 sm:flex-none min-w-[240px] py-4 px-7 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-300 hover:from-cyan-300 hover:to-amber-200 text-slate-950 font-black text-lg flex items-center justify-center gap-3 shadow-[0_0_32px_rgba(56,189,248,0.4)] transition-all duration-200 hover:scale-[1.03] active:scale-[0.99] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-slate-950 transition-transform group-hover:translate-x-0.5" />
              <span>啟動探索 · 深淵第 {selectedStage} 層</span>
              <kbd className="hidden sm:inline px-1.5 py-0.5 rounded bg-slate-950/20 text-[11px] font-mono">[Space]</kbd>
            </button>

            {activeRun && onResumeGame && (
              <button
                onClick={onResumeGame}
                className="flex-1 sm:flex-none py-4 px-5 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/70 text-emerald-200 font-black text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition-all cursor-pointer"
                title="還原上次自動儲存的深淵潛航進度"
              >
                <RotateCcw className="w-4 h-4" />
                <span>繼續潛航（F{activeRun.abyssFloor || activeRun.stageNumber} · Lv.{activeRun.level}）</span>
              </button>
            )}
          </div>

          {/* Global Shared Neural Network Pre-Launch Bar */}
          <div className="w-full mb-5 p-3 rounded-2xl bg-slate-900/80 backdrop-blur-md border border-cyan-500/35 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-bold text-cyan-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={neuralConfig.autoPilotOnStart}
                  onChange={(e) => onChangeNeuralConfig({ ...neuralConfig, autoPilotOnStart: e.target.checked })}
                  className="w-3.5 h-3.5 accent-cyan-400 cursor-pointer"
                />
                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                <span>開局 AI 代打</span>
              </label>

              <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={neuralConfig.trainingEnabled}
                  onChange={(e) => onChangeNeuralConfig({ ...neuralConfig, trainingEnabled: e.target.checked })}
                  className="w-3.5 h-3.5 accent-emerald-400 cursor-pointer"
                />
                <span>全球共享訓練</span>
              </label>

              <div className="flex items-center gap-1 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800">
                {(['low', 'medium', 'high'] as TrainingIntensity[]).map((lv) => (
                  <button
                    key={lv}
                    onClick={() => onChangeNeuralConfig({ ...neuralConfig, intensity: lv })}
                    className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer transition-all ${
                      neuralConfig.intensity === lv
                        ? 'bg-cyan-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {lv === 'low' ? '輕' : lv === 'medium' ? '標' : '狂'}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={onOpenNeuralNet}
              className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Brain className="w-3.5 h-3.5 text-cyan-300" />
              <span>神經網路編輯 (Gen #{sharedSerpentBrain.generation})</span>
            </button>
          </div>

          {/* Compact Tactical Keybind Strip below Start Button */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full">
            <div className="bg-slate-900/75 backdrop-blur-md border border-rose-500/35 rounded-xl px-3 py-2">
              <div className="text-rose-300 font-bold text-xs flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> 三態切換
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">1 / 2 / 3 / Tab</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-amber-500/35 rounded-xl px-3 py-2">
              <div className="text-amber-400 font-bold text-xs flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> 完美彈反
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">Shift / 右鍵</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-sky-500/35 rounded-xl px-3 py-2">
              <div className="text-sky-400 font-bold text-xs flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" /> 極限閃避
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">Space / K</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-cyan-500/35 rounded-xl px-3 py-2">
              <div className="text-cyan-300 font-bold text-xs flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" /> 長按瞄準射擊
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">左鍵長按子彈時間</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-purple-500/35 rounded-xl px-3 py-2">
              <div className="text-purple-300 font-bold text-xs flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> 即時地圖
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">M 鍵邊走邊看</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-yellow-500/35 rounded-xl px-3 py-2">
              <div className="text-yellow-300 font-bold text-xs flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> 星穹過載解放
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">E / Q (100%)</div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Stage Selector + Mecha Loadout Panel & Command Dock */}
        <div className="lg:col-span-5 flex flex-col gap-4 w-full">
          {/* Stage Progression Selector Card */}
          <div className="p-4 rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-cyan-500/40 shadow-xl">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-mono uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                {stageCfg.isSuperBoss && <Crown className="w-3.5 h-3.5 text-yellow-300" />}
                CHAPTER SELECT · 已解鎖至第 {unlockedStage} 大關
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => canPrev && onSelectStage(selectedStage - 1)}
                  disabled={!canPrev}
                  className="p-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 disabled:opacity-35 hover:border-cyan-400 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono font-black px-2 text-slate-100">
                  第 {selectedStage} 大關
                </span>
                <button
                  onClick={() => canNext && onSelectStage(selectedStage + 1)}
                  disabled={!canNext}
                  className="p-1 rounded-lg bg-slate-950 border border-slate-700 text-slate-200 disabled:opacity-35 hover:border-cyan-400 cursor-pointer disabled:cursor-not-allowed"
                  title={canNext ? '下一關' : '通關後解鎖下一關'}
                >
                  {canNext ? <ChevronRight className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5 text-slate-500" />}
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black text-slate-100">{stageCfg.name}</span>
                {stageCfg.isSuperBoss && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-yellow-400/20 text-yellow-300 border border-yellow-400/50">
                    每10大關超級科幻巨獸
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                <span className="text-cyan-400 font-semibold">小怪組合：</span>
                {stageCfg.mobDesc}
              </div>
              <div className="text-[11px] mt-1">
                <span className="text-amber-400 font-semibold">關卡首領：</span>
                <span className="font-bold" style={{ color: stageCfg.bossColor }}>{stageCfg.bossName}</span>
              </div>
            </div>
          </div>
          {/* Active Mecha Status Card */}
          <div className="p-5 rounded-2xl bg-slate-900/80 backdrop-blur-xl border border-slate-700/80 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-mono uppercase tracking-widest text-slate-400">
                ACTIVE MECHA LOADOUT
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-mono text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                {scrapCount} 零件
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center border-2 shadow-lg shrink-0"
                  style={{
                    borderColor: equippedAvatarColor,
                    backgroundColor: equippedAvatarColor + '22',
                    boxShadow: `0 0 20px ${equippedAvatarColor}33`,
                  }}
                >
                  <Zap className="w-7 h-7" style={{ color: equippedAvatarColor }} />
                </div>
                <div>
                  <div className="text-base font-black text-slate-100">{equippedAvatarName}</div>
                  <div className="text-xs text-purple-300 font-mono mt-1">
                    已裝備護符：{equippedTalismansCount} / 6
                  </div>
                </div>
              </div>

              <div className="text-right">
                <div className="text-[10px] font-mono text-cyan-400/80 uppercase">綜合戰力 CP</div>
                <div className="text-3xl font-black text-cyan-300 font-mono tracking-tight">
                  {combatPower}
                </div>
              </div>
            </div>

            {/* Structured Command Dock */}
            <div className="flex flex-col gap-2.5 mt-4">
              <button
                onClick={onOpenHangar}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-950/90 hover:bg-slate-800/90 text-slate-100 border border-cyan-500/40 hover:border-cyan-400 font-bold text-sm flex items-center justify-between transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Wrench className="w-4 h-4 text-cyan-400" />
                  <span>六邊形戰力 · 機庫與符文整備</span>
                </div>
                <ChevronRight className="w-4 h-4 text-cyan-400" />
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={onOpenGacha}
                  className="py-3 px-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800/90 text-slate-200 border border-slate-800 hover:border-purple-400/50 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span>星穹召喚</span>
                </button>

                <button
                  onClick={onOpenAchievements}
                  className="relative py-3 px-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800/90 text-amber-200 border border-amber-500/35 hover:border-amber-400 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>成就殿堂</span>
                  {claimableAchievements > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black shadow animate-pulse">
                      {claimableAchievements}
                    </span>
                  )}
                </button>

                <button
                  onClick={onOpenCodex}
                  className="py-3 px-2.5 rounded-xl bg-slate-950/75 hover:bg-slate-800/90 text-slate-200 border border-slate-800 hover:border-emerald-400/50 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>情報圖鑑</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};
