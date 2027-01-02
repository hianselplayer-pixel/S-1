/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Volume2, VolumeX, Pause, Play, Sparkles, Save, Maximize2, Minimize2, Monitor, Smartphone } from 'lucide-react';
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
    <header className="w-full h-10 sm:h-[53px] shrink-0 flex items-center justify-between gap-2 px-3 sm:px-8 py-1.5 sm:py-2.5 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80 select-none z-30 overflow-hidden whitespace-nowrap">
      {/* Zone 1: Single text element wordmark */}
      <button
        onClick={() => onNavigate('TITLE_MENU')}
        className="text-left group cursor-pointer"
      >
        <span className="text-base sm:text-lg font-bold tracking-wider text-slate-100 group-hover:text-cyan-400 transition-colors uppercase font-mono">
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
          onClick={() => onNavigate('GACHA')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'GACHA' ? 'text-cyan-400' : ''
          }`}
        >
          輪盤軍備
        </button>
        <button
          onClick={() => onNavigate('HANGAR')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'HANGAR' ? 'text-cyan-400' : ''
          }`}
        >
          機庫整備
        </button>
        <button
          onClick={() => onNavigate('CODEX')}
          className={`hover:text-slate-100 transition-colors cursor-pointer ${
            gameState === 'CODEX' ? 'text-cyan-400' : ''
          }`}
        >
          戰術情報庫
        </button>
      </nav>

      {/* Zone 3: Actions */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-slate-800 rounded-md text-xs font-mono text-amber-400">
          <Sparkles className="w-3.5 h-3.5" />
          <span className="tabular-nums font-semibold">{scrapCount}</span>
          <span className="text-slate-500 text-[10px]">零件</span>
        </div>

        <button
          onClick={onToggleControlMode}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-md border text-xs font-bold transition-colors cursor-pointer ${
            controlMode === 'MOBILE'
              ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/70 text-amber-300'
              : 'bg-slate-900 hover:bg-slate-800 border-cyan-500/40 hover:border-cyan-400 text-cyan-200'
          }`}
          title="自動偵測設備操作模式，點擊可隨時在「電腦鍵鼠」與「手機雙搖桿」之間切換"
        >
          {controlMode === 'MOBILE' ? (
            <>
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">手機模式</span>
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
          className="flex items-center gap-1 px-2 py-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-cyan-400 rounded-md text-xs font-bold text-slate-200 transition-colors cursor-pointer"
          title="切換全螢幕模式"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-cyan-300" /> : <Maximize2 className="w-3.5 h-3.5 text-cyan-300" />}
          <span className="hidden sm:inline">{isFullscreen ? '退出全螢幕' : '全螢幕'}</span>
        </button>

        <button
          onClick={onOpenSaveModal}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 hover:border-cyan-400 rounded-md text-xs font-bold text-cyan-300 transition-colors cursor-pointer"
          title="存檔管理（自動存檔 / 3 槽位 / 匯出與匯入備份）"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">存檔</span>
        </button>

        {gameState === 'PLAYING' && (
          <button
            onClick={onTogglePause}
            className="p-1.5 text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-md transition-colors cursor-pointer"
            title={isPaused ? '繼續遊戲' : '暫停遊戲'}
          >
            {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        )}

        <button
          onClick={onToggleMute}
          className="p-1.5 text-slate-400 hover:text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-md transition-colors cursor-pointer"
          title={isMuted ? '開啟音效' : '靜音'}
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
};
