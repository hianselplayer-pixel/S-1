/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Play, Wrench, Sparkles, RefreshCw, Zap, Shield, ChevronRight, Swords, Flame } from 'lucide-react';
import { MetaUpgrades } from '../types/game';

interface TitleMenuProps {
  onStartGame: () => void;
  onOpenGacha: () => void;
  onOpenHangar: () => void;
  onOpenCodex: () => void;
  scrapCount: number;
  combatPower: number;
  equippedAvatarName: string;
  equippedAvatarColor: string;
  equippedTalismansCount: number;
  meta: MetaUpgrades;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  onStartGame,
  onOpenGacha,
  onOpenHangar,
  onOpenCodex,
  scrapCount,
  combatPower,
  equippedAvatarName,
  equippedAvatarColor,
  equippedTalismansCount,
}) => {
  return (
    <div className="relative min-h-[calc(100vh-53px)] w-full flex items-center justify-center p-5 sm:p-8 bg-[#030712] overflow-hidden select-none">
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
        {/* LEFT COLUMN (7 cols): Hero Title, Musou Controls & Primary Launch CTA */}
        <div className="lg:col-span-7 flex flex-col items-start text-left">
          {/* AAA Game Title Logo Block */}
          <div className="relative mb-6">
            {/* Subtle diagonal energy slash behind title */}
            <div className="absolute -inset-x-6 top-1/2 -translate-y-1/2 h-10 bg-gradient-to-r from-cyan-500/20 via-amber-400/25 to-transparent -skew-x-12 blur-md pointer-events-none" />

            {/* Overline */}
            <div className="flex items-center gap-3 mb-2">
              <span className="h-[2px] w-8 bg-gradient-to-r from-cyan-400 to-transparent" />
              <span className="text-[11px] sm:text-xs font-mono font-bold tracking-[0.32em] text-cyan-300/90 uppercase">
                PROJECT S-1 // CYBER SERPENT
              </span>
            </div>

            {/* Layered 3D Metallic Game Logo */}
            <h1 className="relative flex flex-wrap items-baseline gap-x-2 tracking-tight leading-none select-none">
              <span
                className="text-5xl sm:text-7xl font-black italic bg-gradient-to-b from-white via-cyan-100 to-sky-400 bg-clip-text text-transparent"
                style={{
                  filter: 'drop-shadow(0 4px 0 rgba(8, 47, 73, 0.95)) drop-shadow(0 0 24px rgba(56, 189, 248, 0.45))',
                }}
              >
                貪食蛇
              </span>
              <span
                className="text-6xl sm:text-8xl font-black italic bg-gradient-to-b from-yellow-100 via-amber-300 to-orange-500 bg-clip-text text-transparent"
                style={{
                  filter: 'drop-shadow(0 5px 0 rgba(120, 53, 15, 0.95)) drop-shadow(0 0 32px rgba(245, 158, 11, 0.65))',
                }}
              >
                無雙
              </span>
            </h1>

            {/* Glowing Game Subtitle Divider */}
            <div className="flex items-center gap-3 mt-3">
              <span className="h-[2px] flex-1 max-w-[140px] bg-gradient-to-r from-cyan-400 via-amber-300 to-transparent" />
              <span className="text-xs sm:text-sm font-black tracking-[0.25em] text-amber-200/95">
                MUSOU EDITION
              </span>
            </div>
          </div>

          <p className="text-sm sm:text-base text-slate-300/90 max-w-xl leading-relaxed mb-6">
            錨定中央反應爐，化身無雙機甲巨蛇！施展<span className="text-cyan-300 font-semibold">三段無雙連斬</span>、
            <span className="text-amber-300 font-semibold"> 0.28 秒完美格擋彈反</span>與
            <span className="text-sky-300 font-semibold">極限閃避回血</span>，橫掃幾何軍團與 10 層血量巨型首領。
          </p>

          {/* Compact Musou Combat Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full mb-7">
            <div className="bg-slate-900/75 backdrop-blur-md border border-amber-500/35 rounded-xl px-3 py-2.5">
              <div className="text-amber-400 font-bold text-xs flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> 完美格擋
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">Shift / 右鍵</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-sky-500/35 rounded-xl px-3 py-2.5">
              <div className="text-sky-400 font-bold text-xs flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" /> 閃避回血
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">Space / K</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-cyan-500/35 rounded-xl px-3 py-2.5">
              <div className="text-cyan-300 font-bold text-xs flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" /> 三段連斬
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">左鍵 / F</div>
            </div>
            <div className="bg-slate-900/75 backdrop-blur-md border border-yellow-500/35 rounded-xl px-3 py-2.5">
              <div className="text-yellow-300 font-bold text-xs flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> 無雙亂舞
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">E / Q (滿氣)</div>
            </div>
          </div>

          {/* Primary Launch Button */}
          <button
            onClick={onStartGame}
            className="group relative w-full sm:w-auto min-w-[290px] py-4 px-8 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-amber-300 hover:from-cyan-300 hover:to-amber-200 text-slate-950 font-black text-lg flex items-center justify-center gap-3 shadow-[0_0_32px_rgba(56,189,248,0.35)] transition-all duration-200 hover:scale-[1.03] active:scale-[0.99] cursor-pointer"
          >
            <Play className="w-5 h-5 fill-slate-950 transition-transform group-hover:translate-x-0.5" />
            <span>啟動出擊 · 守衛反應爐</span>
          </button>
        </div>

        {/* RIGHT COLUMN (5 cols): Mecha Loadout Panel & Command Dock */}
        <div className="lg:col-span-5 flex flex-col gap-4 w-full">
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
                onClick={onOpenGacha}
                className="w-full py-3.5 px-4 rounded-xl bg-slate-950/90 hover:bg-slate-800/90 text-slate-100 border border-cyan-500/40 hover:border-cyan-400 font-bold text-sm flex items-center justify-between transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <RefreshCw className="w-4 h-4 text-cyan-400" />
                  <span>量子軍備庫 · 護符與六邊形屬性</span>
                </div>
                <ChevronRight className="w-4 h-4 text-cyan-400" />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={onOpenHangar}
                  className="py-3 px-4 rounded-xl bg-slate-950/75 hover:bg-slate-800/90 text-slate-200 border border-slate-800 hover:border-amber-400/50 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Wrench className="w-4 h-4 text-amber-400" />
                  <span>機庫科技強化</span>
                </button>

                <button
                  onClick={onOpenCodex}
                  className="py-3 px-4 rounded-xl bg-slate-950/75 hover:bg-slate-800/90 text-slate-200 border border-slate-800 hover:border-emerald-400/50 font-semibold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-emerald-400" />
                  <span>幾何情報圖鑑</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
