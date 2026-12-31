/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sparkles, Flame, Layers } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { TacticalCard } from '../types/game';

interface CardDockProps {
  engine: GameEngine;
}

const HOTKEYS = ['Z', 'X', 'C', 'V', 'B'];

export const CardDock: React.FC<CardDockProps> = ({ engine }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragOverPlay, setDragOverPlay] = useState<boolean>(false);

  const selectedCard = engine.hand.find((c) => c.id === selectedId) || null;
  const burstMult = engine.getCardBurstMult();
  const burstPct = Math.min(100, Math.round((engine.cardBurstTimer / engine.cardBurstDuration) * 100));
  const drawPct = engine.hand.length >= engine.maxHandSize
    ? 100
    : Math.min(100, Math.round(((engine.cardDrawInterval - engine.cardDrawTimer) / engine.cardDrawInterval) * 100));

  // Check if ANY mergeable pair exists in hand
  let hasAnyMerge = false;
  for (let i = 0; i < engine.hand.length && !hasAnyMerge; i++) {
    for (let j = i + 1; j < engine.hand.length; j++) {
      if (engine.getMergePreview(engine.hand[i], engine.hand[j])) {
        hasAnyMerge = true;
        break;
      }
    }
  }

  const handleCardClick = (card: TacticalCard) => {
    if (!selectedCard) {
      setSelectedId(card.id);
      return;
    }
    if (selectedCard.id === card.id) {
      // Clicking the already-selected card plays it immediately!
      engine.playCard(card.id);
      setSelectedId(null);
      return;
    }
    // Check if selectedCard + clicked card can merge or combo!
    if (engine.getMergePreview(selectedCard, card)) {
      engine.mergeCards(selectedCard.id, card.id);
      setSelectedId(null);
    } else {
      setSelectedId(card.id);
    }
  };

  const handlePlayZoneClick = () => {
    if (selectedCard) {
      engine.playCard(selectedCard.id);
      setSelectedId(null);
    }
  };

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1.5 select-none">
      {/* 1. PLAY ZONE & Timed Burst Damage Window Banner */}
      <div
        onClick={handlePlayZoneClick}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverPlay(true);
        }}
        onDragLeave={() => setDragOverPlay(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverPlay(false);
          const cid = e.dataTransfer.getData('text/plain');
          if (cid) {
            engine.playCard(cid);
            setSelectedId(null);
          }
        }}
        className={`relative w-72 sm:w-96 px-3 py-1.5 rounded-xl border transition-all text-center cursor-pointer backdrop-blur-md ${
          dragOverPlay || selectedCard
            ? 'bg-amber-500/25 border-amber-300 shadow-[0_0_20px_rgba(250,204,21,0.35)] scale-[1.02]'
            : engine.cardBurstTimer > 0
            ? 'bg-orange-950/75 border-orange-400/70 shadow-[0_0_16px_rgba(249,115,22,0.3)]'
            : 'bg-slate-950/70 border-slate-700/70 hover:border-cyan-400/60'
        }`}
      >
        {engine.cardBurstTimer > 0 ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="text-amber-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400 animate-pulse" />
                出牌區 · 爆發增傷 ×{burstMult.toFixed(2)}（趁計時內出牌！）
              </span>
              <span className="font-mono text-orange-200">{engine.cardBurstTimer.toFixed(1)}s</span>
            </div>
            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-200 transition-all duration-100"
                style={{ width: `${burstPct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="text-[11px] font-bold text-slate-300 flex items-center justify-center gap-2">
            <span>
              {selectedCard
                ? `⚡ 點擊此處打出「${selectedCard.name}」（或點發光卡合成）`
                : '⚡ 戰術出牌區 · 拖曳 / 雙擊卡牌 / 按 Z~B 出牌觸發限時爆發'}
            </span>
          </div>
        )}
      </div>

      {/* 2. Hand of Cards + Quick Merge + Draw Progress */}
      <div className="flex items-end gap-1.5 bg-slate-950/75 backdrop-blur-md px-2.5 py-2 rounded-2xl border border-slate-800/90 shadow-xl">
        {engine.hand.length === 0 ? (
          <div className="px-6 py-3 text-xs font-mono text-slate-400 flex items-center gap-2">
            <span>手牌已用完 · 等待抽取新牌 ({engine.cardDrawTimer.toFixed(1)}s)</span>
          </div>
        ) : (
          engine.hand.map((card, idx) => {
            const isSelected = selectedCard?.id === card.id;
            const mergeInfo = selectedCard && !isSelected ? engine.getMergePreview(selectedCard, card) : null;
            return (
              <div
                key={card.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', card.id);
                  setSelectedId(card.id);
                }}
                onClick={() => handleCardClick(card)}
                onDoubleClick={() => {
                  engine.playCard(card.id);
                  setSelectedId(null);
                }}
                className={`relative w-16 sm:w-20 p-1.5 rounded-xl border transition-all cursor-pointer flex flex-col items-center text-center ${
                  isSelected
                    ? '-translate-y-2.5 bg-slate-800 border-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.45)]'
                    : mergeInfo
                    ? '-translate-y-1.5 bg-fuchsia-950/80 border-fuchsia-400 animate-pulse shadow-[0_0_14px_rgba(232,121,249,0.5)]'
                    : card.isCombo
                    ? 'bg-gradient-to-b from-amber-950/80 to-slate-900 border-amber-400/80 hover:-translate-y-1'
                    : 'bg-slate-900/90 border-slate-700/80 hover:border-cyan-400/70 hover:-translate-y-1'
                }`}
                title={`${card.name} (★${card.tier}) — ${card.shortDesc} | 雙擊或按 ${HOTKEYS[idx]} 出牌`}
              >
                {/* Hotkey & Star Tier */}
                <div className="w-full flex items-center justify-between text-[9px] font-mono mb-0.5">
                  <span className="text-slate-400">{HOTKEYS[idx]}</span>
                  <span className={card.tier >= 3 || card.isCombo ? 'text-yellow-300 font-black' : 'text-amber-400'}>
                    {'★'.repeat(card.tier)}
                  </span>
                </div>

                {/* Icon */}
                <div className="text-xl leading-none my-0.5">{card.icon}</div>

                {/* Name */}
                <div className="text-[10px] font-black truncate w-full" style={{ color: card.color }}>
                  {card.name}
                </div>
                <div className="text-[8px] text-slate-400 truncate w-full">{card.shortDesc}</div>

                {/* Merge Indicator Badge */}
                {mergeInfo && (
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded-full bg-fuchsia-500 text-white text-[8px] font-black shadow">
                    {mergeInfo.type === 'combo' ? '✨組合' : '⬆升星'}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Right Side: Draw Timer & Quick Merge Button */}
        <div className="flex flex-col items-center justify-between gap-1.5 pl-1.5 border-l border-slate-800 ml-0.5 min-w-[68px]">
          <button
            disabled={!hasAnyMerge}
            onClick={() => {
              engine.autoMergeAvailable();
              setSelectedId(null);
            }}
            className={`w-full py-1 px-1.5 rounded-lg border text-[10px] font-black flex items-center justify-center gap-1 transition-all ${
              hasAnyMerge
                ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-200 hover:bg-fuchsia-500/40 cursor-pointer animate-pulse'
                : 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
            title="自動合成手中可升星或可組合的兩張卡牌 [G]"
          >
            <Sparkles className="w-3 h-3" />
            <span>合成 G</span>
          </button>

          <div className="w-full">
            <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 mb-0.5">
              <span className="flex items-center gap-0.5"><Layers className="w-2.5 h-2.5" /> 抽牌</span>
              <span>{engine.hand.length >= engine.maxHandSize ? '滿' : `${engine.cardDrawTimer.toFixed(1)}s`}</span>
            </div>
            <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${drawPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
