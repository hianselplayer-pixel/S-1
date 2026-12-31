/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sparkles, Flame, Layers, Crosshair } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { TacticalCard } from '../types/game';

interface CardDockProps {
  engine: GameEngine;
}

const HOTKEYS = ['Z', 'X', 'C', 'V', 'B'];

export const CardDock: React.FC<CardDockProps> = ({ engine }) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverPlay, setDragOverPlay] = useState<boolean>(false);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const draggingCard = engine.hand.find((c) => c.id === draggingId) || null;
  const burstMult = engine.getCardBurstMult();
  const burstPct = Math.min(100, Math.round((engine.cardBurstTimer / engine.cardBurstDuration) * 100));
  const drawPct = engine.hand.length >= engine.maxHandSize
    ? 100
    : Math.min(100, Math.round(((engine.cardDrawInterval - engine.cardDrawTimer) / engine.cardDrawInterval) * 100));

  let hasAnyMerge = false;
  for (let i = 0; i < engine.hand.length && !hasAnyMerge; i++) {
    for (let j = i + 1; j < engine.hand.length; j++) {
      if (engine.getMergePreview(engine.hand[i], engine.hand[j])) {
        hasAnyMerge = true;
        break;
      }
    }
  }

  const totalCards = engine.hand.length;

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-2 select-none">
      {/* 1. PLAY ZONE (Drop Card Here to Arm -> Then Click Battlefield to Fire!) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverPlay(true);
        }}
        onDragLeave={() => setDragOverPlay(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOverPlay(false);
          const cid = e.dataTransfer.getData('text/plain') || draggingId;
          if (cid) {
            engine.playCard(cid);
          }
          setDraggingId(null);
          setDragOverCardId(null);
        }}
        className={`relative w-80 sm:w-[400px] px-3.5 py-2 rounded-2xl border-2 border-dashed transition-all text-center backdrop-blur-md ${
          dragOverPlay
            ? 'bg-amber-500/30 border-amber-300 shadow-[0_0_26px_rgba(250,204,21,0.5)] scale-[1.04]'
            : engine.armedCard
            ? 'bg-cyan-950/85 border-cyan-300 shadow-[0_0_22px_rgba(34,211,238,0.45)] animate-pulse'
            : engine.cardBurstTimer > 0
            ? 'bg-orange-950/75 border-orange-400/80 shadow-[0_0_16px_rgba(249,115,22,0.3)]'
            : 'bg-slate-950/65 border-slate-600/70'
        }`}
      >
        {engine.armedCard ? (
          <div className="flex items-center justify-center gap-2 text-xs font-black text-cyan-200">
            <Crosshair className="w-4 h-4 text-cyan-300 animate-spin" />
            <span>
              已打出【{engine.armedCard.icon} {engine.armedCard.tier > 1 ? `★${engine.armedCard.tier} ` : ''}{engine.armedCard.name}】· 請點擊戰場發射！
            </span>
          </div>
        ) : engine.cardBurstTimer > 0 ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="text-amber-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400 animate-pulse" />
                出牌區 · 限時爆發 ×{burstMult.toFixed(2)}（拖曳卡牌到此裝填！）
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
          <div className="text-[11px] font-bold text-slate-300">
            {draggingCard
              ? `⬆️ 放開滑鼠將「${draggingCard.name}」打入出牌區（打出後點擊戰場發射）`
              : '⚡ 戰術出牌區 · 拖曳卡牌至此打出（再點戰場發射）｜拖曳互疊可合成'}
          </div>
        )}
      </div>

      {/* 2. PTCG-Style Rectangular Curved Fan Hand (長方扇形手牌) + Draw/Merge Controls */}
      <div className="relative flex items-end justify-center gap-3 pt-4 pb-1 px-3">
        {/* Fan Hand Container */}
        <div className="relative flex items-end justify-center min-h-[126px] min-w-[260px]">
          {engine.hand.length === 0 ? (
            <div className="px-6 py-4 rounded-xl bg-slate-950/75 border border-slate-800 text-xs font-mono text-slate-400">
              手牌已用完 · 等待抽取新牌 ({engine.cardDrawTimer.toFixed(1)}s)
            </div>
          ) : (
            engine.hand.map((card: TacticalCard, idx: number) => {
              const mid = (totalCards - 1) / 2;
              const offset = idx - mid; // e.g. -2, -1, 0, +1, +2
              const fanAngle = offset * 7.5; // PTCG fan rotation!
              const fanDropY = Math.abs(offset) * Math.abs(offset) * 4.5; // Curved arc!

              const isHovered = hoveredId === card.id;
              const isDragging = draggingId === card.id;
              const mergeInfo =
                draggingCard && draggingCard.id !== card.id
                  ? engine.getMergePreview(draggingCard, card)
                  : null;
              const isDropMergeTarget = dragOverCardId === card.id && !!mergeInfo;

              const transformStyle = isHovered
                ? 'translateY(-26px) rotate(0deg) scale(1.14)'
                : isDropMergeTarget
                ? 'translateY(-18px) rotate(0deg) scale(1.10)'
                : `translateY(${fanDropY}px) rotate(${fanAngle}deg)`;

              return (
                <div
                  key={card.id}
                  draggable
                  onMouseEnter={() => setHoveredId(card.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', card.id);
                    e.dataTransfer.effectAllowed = 'move';
                    setDraggingId(card.id);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverPlay(false);
                    setDragOverCardId(null);
                  }}
                  onDragOver={(e) => {
                    if (draggingCard && draggingCard.id !== card.id && engine.getMergePreview(draggingCard, card)) {
                      e.preventDefault();
                      setDragOverCardId(card.id);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverCardId === card.id) setDragOverCardId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const srcId = e.dataTransfer.getData('text/plain') || draggingId;
                    if (srcId && srcId !== card.id) {
                      engine.mergeCards(srcId, card.id);
                    }
                    setDraggingId(null);
                    setDragOverCardId(null);
                  }}
                  onDoubleClick={() => engine.playCard(card.id)}
                  style={{
                    transform: transformStyle,
                    zIndex: isHovered ? 40 : isDropMergeTarget ? 35 : 10 + idx,
                    borderColor: isDropMergeTarget
                      ? '#e879f9'
                      : card.isCombo
                      ? '#facc15'
                      : `${card.color}cc`,
                  }}
                  className={`relative -mx-2 w-[78px] h-[112px] sm:w-[88px] sm:h-[126px] rounded-xl border-2 p-1.5 transition-all duration-150 cursor-grab active:cursor-grabbing flex flex-col justify-between shadow-xl ${
                    isDragging
                      ? 'opacity-45'
                      : card.isCombo
                      ? 'bg-gradient-to-b from-amber-950 via-slate-900 to-slate-950 shadow-amber-500/30'
                      : 'bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950'
                  }`}
                  title={`拖曳到上方「出牌區」裝填（再點擊戰場發射），或拖曳到可合成卡牌上合體！快捷鍵 [${HOTKEYS[idx]}]`}
                >
                  {/* PTCG Top Title Strip */}
                  <div className="w-full flex items-center justify-between text-[9px] font-mono border-b border-slate-700/70 pb-0.5">
                    <span className="px-1 rounded bg-slate-950/80 text-slate-300 font-bold">{HOTKEYS[idx]}</span>
                    <span className={card.tier >= 3 || card.isCombo ? 'text-yellow-300 font-black' : 'text-amber-400'}>
                      {'★'.repeat(card.tier)}
                    </span>
                  </div>

                  {/* PTCG Art Box */}
                  <div
                    className="w-full flex-1 my-1 rounded-lg flex items-center justify-center border border-white/10"
                    style={{
                      background: `radial-gradient(circle at center, ${card.color}38, rgba(15,23,42,0.85))`,
                    }}
                  >
                    <span className="text-2xl sm:text-3xl drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]">{card.icon}</span>
                  </div>

                  {/* PTCG Bottom Name & Effect Box */}
                  <div className="w-full bg-slate-950/80 rounded-md px-1 py-0.5 text-center border border-slate-800">
                    <div className="text-[10px] font-black truncate leading-tight" style={{ color: card.color }}>
                      {card.name}
                    </div>
                    <div className="text-[8px] text-slate-400 truncate leading-tight">{card.shortDesc}</div>
                  </div>

                  {/* Drag-to-Merge Glow Badge */}
                  {mergeInfo && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded-full bg-fuchsia-500 text-white text-[8px] font-black shadow-lg animate-bounce">
                      {mergeInfo.type === 'combo' ? '✨拖來組合' : '⬆拖來升星'}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Side Compact Draw & Quick Merge Column */}
        <div className="flex flex-col items-center gap-1.5 bg-slate-950/75 backdrop-blur-md p-2 rounded-xl border border-slate-800/90 min-w-[74px]">
          <button
            disabled={!hasAnyMerge}
            onClick={() => engine.autoMergeAvailable()}
            className={`w-full py-1 px-1.5 rounded-lg border text-[10px] font-black flex items-center justify-center gap-1 transition-all ${
              hasAnyMerge
                ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-200 hover:bg-fuchsia-500/40 cursor-pointer animate-pulse'
                : 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
            title="一鍵合成手中可升星或可組合的兩張卡牌 [G]"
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
