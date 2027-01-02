/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Volume2, VolumeX, Pause, Play, Sparkles, Save, Maximize2, Minimize2, Monitor, Smartphone, Download, Cloud, Trophy } from 'lucide-react';
import { GameState } from '../types/game';

interface TopBarProps {
  gameState: GameState;
  onNavigate: (state: GameState) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  isPaused: boolean;
  onTogglePause: () => void;
  scrapCount: number;
  onOpenSaveModal: () => void;
  controlMode: 'PC' | 'MOBILE';
  onToggleControlMode: () => void;
  cloudUserEmail?: string | null;
  canInstallPwa?: boolean;
  onInstallPwa?: () => void;
  claimableAchievements?: number;
  onOpenAchievements?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  gameState,
  onNavigate,
  isMuted,
  onToggleMute,
  isPaused,
  onTogglePause,
  scrapCount,
  onOpenSaveModal,
  controlMode,
  onToggleControlMode,
  cloudUserEmail,
  canInstallPwa,
  onInstallPwa,
  claimableAchievements = 0,
  onOpenAchievements,
}) => {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        try {
          await (screen.orientation as any)?.lock?.('landscape');
        } catch {
          // ignore if orientation lock unsupported
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen blocked
    }
  };

  return (
    <header
      className={`w-full shrink-0 flex items-center justify-between gap-2 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80 select-none z-30 overflow-hidden whitespace-nowrap ${
        controlMode === 'MOBILE' ? 'h-8 px-2 py-0.5' : 'h-10 sm:h-[53px] px-3 sm:px-8 py-1.5 sm:py-2.5'
      }`}
    >
      {/* Zone 1: Single text element wordmark */}
      <button
        onClick={() => onNavigate('TITLE_MENU')}
        className="text-left group cursor-pointer"
      >
        <span
          className={`font-bold tracking-wider text-slate-100 group-hover:text-cyan-400 transition-colors uppercase font-mono ${
            controlMode === 'MOBILE' ? 'text-xs' : 'text-base sm:text-lg'
          }`}
        >
          ASTRAL SERPENT
        </span>
      </button>

      {/* Zone 2: Navigation Links */}
      <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
        <button
          onClick={() => onNavigate(gameState === 'TITLE_MENU' ? 'TITLE_MENU' : 'PLAYING')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'PLAYING' || gameState === 'TITLE_MENU' ? 'text-cyan-400' : ''
          }`}
        >
          戰場防衛
        </button>
        <button
          onClick={() => onNavigate('HANGAR')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'HANGAR' ? 'text-cyan-400' : ''
          }`}
        >
          六邊形機庫整備
        </button>
        <button
          onClick={() => onNavigate('GACHA')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'GACHA' ? 'text-cyan-400' : ''
          }`}
        >
          星穹輪盤召喚
        </button>
        <button
          onClick={() => onNavigate('CODEX')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'CODEX' ? 'text-cyan-400' : ''
          }`}
        >
          戰術情報庫
        </button>
        {onOpenAchievements && (
          <button
            onClick={onOpenAchievements}
            className="relative flex items-center gap-1 hover:text-amber-300 text-amber-400/90 transition-colors cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>成就殿堂</span>
            {claimableAchievements > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black leading-tight animate-pulse">
                {claimableAchievements}
              </span>
            )}
          </button>
        )}
      </nav>

      {/* Zone 3: Actions */}
      <div className={`flex items-center ${controlMode === 'MOBILE' ? 'gap-1.5' : 'gap-3'}`}>
        <div
          className={`flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-md font-mono text-amber-400 ${
            controlMode === 'MOBILE' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
          }`}
        >
          <Sparkles className={controlMode === 'MOBILE' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
          <span className="tabular-nums font-semibold">{scrapCount}</span>
          {controlMode !== 'MOBILE' && <span className="text-slate-500 text-[10px]">零件</span>}
        </div>

        <button
          onClick={onToggleControlMode}
          className={`flex items-center gap-1 rounded-md border font-bold transition-colors cursor-pointer ${
            controlMode === 'MOBILE'
              ? 'px-1.5 py-0.5 text-[10px] bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/70 text-amber-300'
              : 'px-2 py-1.5 text-xs bg-slate-900 hover:bg-slate-800 border-cyan-500/40 hover:border-cyan-400 text-cyan-200'
          }`}
          title="自動偵測設備操作模式，點擊可隨時在「電腦鍵鼠」與「手機雙搖桿」之間切換"
        >
          {controlMode === 'MOBILE' ? (
            <>
              <Smartphone className="w-3 h-3" />
              <span>手機</span>
            </>
          ) : (
            <>
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">電腦模式</span>
            </>
          )}
        </button>

        <button
          onClick={toggleFullscreen}
          className={`flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400 rounded-md font-bold text-slate-200 transition-colors cursor-pointer ${
            controlMode === 'MOBILE' ? 'p-1 text-[10px]' : 'px-2 py-1.5 text-xs'
          }`}
          title="切換全螢幕模式"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-cyan-300" /> : <Maximize2 className="w-3.5 h-3.5 text-cyan-300" />}
          {controlMode !== 'MOBILE' && <span className="hidden sm:inline">{isFullscreen ? '退出全螢幕' : '全螢幕'}</span>}
        </button>

        {canInstallPwa && onInstallPwa && (
          <button
            onClick={onInstallPwa}
            className={`flex items-center gap-1 rounded-md border font-bold transition-colors cursor-pointer bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/70 text-emerald-200 ${
              controlMode === 'MOBILE' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1.5 text-xs'
            }`}
            title="將遊戲下載安裝成手機／電腦離線軟體（支援離線隨開隨玩）"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">安裝軟體</span>
          </button>
        )}

        <button
          onClick={onOpenSaveModal}
          className={`flex items-center gap-1 bg-slate-900 hover:bg-slate-800 border rounded-md font-bold transition-colors cursor-pointer ${
            cloudUserEmail
              ? 'border-emerald-400/60 hover:border-emerald-300 text-emerald-300'
              : 'border-cyan-500/40 hover:border-cyan-400 text-cyan-300'
          } ${
            controlMode === 'MOBILE' ? 'p-1 text-[10px]' : 'px-2.5 py-1.5 text-xs'
          }`}
          title={cloudUserEmail ? `已綁定雲端帳號：${cloudUserEmail}` : '存檔管理與雲端帳號綁定'}
        >
          {cloudUserEmail ? <Cloud className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          {controlMode !== 'MOBILE' && <span className="hidden sm:inline">{cloudUserEmail ? '雲端已綁' : '帳號/存檔'}</span>}
        </button>

        {gameState === 'PLAYING' && (
          <button
            onClick={onTogglePause}
            className={`text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-md transition-colors cursor-pointer ${
              controlMode === 'MOBILE' ? 'p-1' : 'p-1.5'
            }`}
            title={isPaused ? '繼續遊戲' : '暫停遊戲'}
          >
            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
        )}

        <button
          onClick={onToggleMute}
          className={`text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-md transition-colors cursor-pointer ${
            controlMode === 'MOBILE' ? 'p-1' : 'p-1.5'
          }`}
          title={isMuted ? '開啟音效' : '靜音'}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
};
