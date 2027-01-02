/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, Flame, Layers, Crosshair } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { TacticalCard } from '../types/game';

interface CardDockProps {
  engine: GameEngine;
  isMobileMode?: boolean;
}

const HOTKEYS = ['Z', 'X', 'C', 'V', 'B'];
const PULL_UP_PLAY_THRESHOLD = -70; // Pull card upward >= 70px to play!

interface ActiveDrag {
  cardId: string;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
}

export const CardDock: React.FC<CardDockProps> = ({ engine, isMobileMode = false }) => {
  const [drag, setDrag] = useState<ActiveDrag | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const draggingCard = drag ? engine.hand.find((c) => c.id === drag.cardId) || null : null;
  const isPullingUpToPlay = !!drag && drag.dy <= PULL_UP_PLAY_THRESHOLD && !mergeTargetId;

  useEffect(() => {
    if (!drag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setDrag((prev) => (prev ? { ...prev, dx, dy } : null));

      // Check if pointer is hovering over another identical mergeable card in hand
      const srcCard = engine.hand.find((c) => c.id === drag.cardId);
      let foundTarget: string | null = null;
      if (srcCard && dy > PULL_UP_PLAY_THRESHOLD) {
        for (const other of engine.hand) {
          if (other.id === srcCard.id) continue;
          if (!engine.getMergePreview(srcCard, other)) continue;
          const el = cardRefs.current[other.id];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (
            e.clientX >= rect.left - 8 &&
            e.clientX <= rect.right + 8 &&
            e.clientY >= rect.top - 12 &&
            e.clientY <= rect.bottom + 12
          ) {
            foundTarget = other.id;
            break;
          }
        }
      }
      setMergeTargetId(foundTarget);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dy = e.clientY - drag.startY;
      const srcCard = engine.hand.find((c) => c.id === drag.cardId);

      if (srcCard) {
        // 1. Check merge target first
        let merged = false;
        if (dy > PULL_UP_PLAY_THRESHOLD) {
          for (const other of engine.hand) {
            if (other.id === srcCard.id) continue;
            if (!engine.getMergePreview(srcCard, other)) continue;
            const el = cardRefs.current[other.id];
            if (!el) continue;
            const rect = el.getBoundingClientRect();
            if (
              e.clientX >= rect.left - 8 &&
              e.clientX <= rect.right + 8 &&
              e.clientY >= rect.top - 12 &&
              e.clientY <= rect.bottom + 12
            ) {
              engine.mergeCards(srcCard.id, other.id);
              merged = true;
              break;
            }
          }
        }
        // 2. Pulled upward past threshold -> Play & Arm card immediately!
        if (!merged && dy <= PULL_UP_PLAY_THRESHOLD) {
          engine.playCard(srcCard.id);
        }
      }

      setDrag(null);
      setMergeTargetId(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [drag?.cardId, drag?.startX, drag?.startY, engine]);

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
    <div
      className={`pointer-events-auto flex flex-col items-center select-none touch-none origin-bottom ${
        isMobileMode
          ? 'gap-0.5 scale-[0.50] -mb-2'
          : 'gap-1.5 scale-[0.68] sm:scale-[0.78] lg:scale-100 [@media(max-height:640px)]:scale-[0.76] [@media(max-height:520px)]:scale-[0.60]'
      }`}
    >
      {/* 1. Status & Pull-Up Play Zone Indicator */}
      <div
        className={`relative w-80 sm:w-[400px] px-3.5 py-2 rounded-2xl border-2 border-dashed transition-all text-center backdrop-blur-md ${
          isPullingUpToPlay
            ? 'bg-amber-500/35 border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.55)] scale-[1.04]'
            : engine.armedCard
            ? 'bg-cyan-950/85 border-cyan-300 shadow-[0_0_22px_rgba(34,211,238,0.45)] animate-pulse'
            : engine.cardBurstTimer > 0
            ? 'bg-orange-950/75 border-orange-400/80 shadow-[0_0_16px_rgba(249,115,22,0.3)]'
            : 'bg-slate-950/65 border-slate-600/70'
        }`}
      >
        {isPullingUpToPlay && draggingCard ? (
          <div className="text-xs font-black text-amber-200 animate-pulse">
            ⬆️ 放開滑鼠立即打出【{draggingCard.icon} {draggingCard.name}】！
          </div>
        ) : engine.armedCard ? (
          <div className="flex items-center justify-center gap-2 text-xs font-black text-cyan-200">
            <Crosshair className="w-4 h-4 text-cyan-300 animate-spin" />
            <span>
              已裝填【{engine.armedCard.icon} {engine.armedCard.tier > 1 ? `★${engine.armedCard.tier} ` : ''}{engine.armedCard.name}】
              <span className="ml-1 px-1.5 py-0.5 rounded bg-cyan-500/30 text-yellow-200 font-mono">
                剩 {engine.armedCard.usesLeft}/{engine.armedCard.maxUses} 次 · 不限時
              </span>
              · 長按戰場瞄準範圍，放開發射！
            </span>
          </div>
        ) : engine.cardBurstTimer > 0 ? (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="text-amber-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400 animate-pulse" />
                限時爆發 ×{burstMult.toFixed(2)}（往上拉卡牌連出！）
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
            ⬆️ 任一卡牌「往上拉」即可打出（打出後點擊戰場發射）｜同款互疊升星
          </div>
        )}
      </div>

      {/* 2. PTCG-Style Rectangular Curved Fan Hand (Smooth Pointer Drag!) */}
      <div className="relative flex items-end justify-center gap-3 pt-4 pb-1 px-3">
        <div className="relative flex items-end justify-center min-h-[126px] min-w-[260px]">
          {engine.hand.length === 0 ? (
            <div className="px-6 py-4 rounded-xl bg-slate-950/75 border border-slate-800 text-xs font-mono text-slate-400">
              手牌已用完 · 等待抽取新牌 ({engine.cardDrawTimer.toFixed(1)}s)
            </div>
          ) : (
            engine.hand.map((card: TacticalCard, idx: number) => {
              const mid = (totalCards - 1) / 2;
              const offset = idx - mid;
              const fanAngle = offset * 7.5;
              const fanDropY = Math.abs(offset) * Math.abs(offset) * 4.5;

              const isBeingDragged = drag?.cardId === card.id;
              const isHovered = !drag && hoveredId === card.id;
              const mergeInfo =
                draggingCard && draggingCard.id !== card.id
                  ? engine.getMergePreview(draggingCard, card)
                  : null;
              const isMergeTarget = mergeTargetId === card.id && !!mergeInfo;

              let transformStyle = `translateY(${fanDropY}px) rotate(${fanAngle}deg)`;
              if (isBeingDragged && drag) {
                const tilt = Math.max(-18, Math.min(18, drag.dx * 0.08));
                transformStyle = `translate(${drag.dx}px, ${drag.dy}px) rotate(${tilt}deg) scale(${isPullingUpToPlay ? 1.12 : 1.06})`;
              } else if (isMergeTarget) {
                transformStyle = 'translateY(-18px) rotate(0deg) scale(1.10)';
              } else if (isHovered) {
                transformStyle = 'translateY(-26px) rotate(0deg) scale(1.14)';
              }

              return (
                <div
                  key={card.id}
                  ref={(el) => {
                    cardRefs.current[card.id] = el;
                  }}
                  onMouseEnter={() => setHoveredId(card.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setDrag({
                      cardId: card.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      dx: 0,
                      dy: 0,
                    });
                  }}
                  onDoubleClick={() => engine.playCard(card.id)}
                  style={{
                    transform: transformStyle,
                    zIndex: isBeingDragged ? 60 : isHovered ? 40 : isMergeTarget ? 35 : 10 + idx,
                    borderColor: isBeingDragged && isPullingUpToPlay
                      ? '#fde047'
                      : isMergeTarget
                      ? '#e879f9'
                      : `${card.color}cc`,
                  }}
                  className={`relative -mx-2 w-[78px] h-[116px] sm:w-[88px] sm:h-[130px] rounded-xl border-2 p-1.5 flex flex-col justify-between shadow-xl cursor-grab active:cursor-grabbing ${
                    isBeingDragged ? 'transition-none shadow-[0_12px_30px_rgba(0,0,0,0.65)]' : 'transition-all duration-150'
                  } ${
                    card.rarity === 'rainbow'
                      ? 'bg-gradient-to-br from-rose-600 via-amber-400 via-emerald-500 via-sky-500 to-fuchsia-600 shadow-[0_0_26px_rgba(244,114,182,0.75)] animate-pulse'
                      : card.rarity === 'gold'
                      ? 'bg-gradient-to-b from-yellow-500 via-amber-700 to-yellow-950 shadow-[0_0_24px_rgba(250,204,21,0.65)]'
                      : card.tier >= 3
                      ? 'bg-gradient-to-b from-amber-900 via-fuchsia-950 to-slate-950 shadow-[0_0_20px_rgba(250,204,21,0.45)]'
                      : card.tier === 2
                      ? 'bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-950 shadow-[0_0_12px_rgba(168,85,247,0.3)]'
                      : 'bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950'
                  }`}
                  title={`按住往上拉即可打出（再點擊戰場發射），或拖曳到同款卡牌上升星！快捷鍵 [${HOTKEYS[idx]}]`}
                >
                  {/* PTCG Top Title Strip */}
                  <div className="w-full flex items-center justify-between text-[9px] font-mono border-b border-slate-700/70 pb-0.5 pointer-events-none">
                    <span className="px-1 rounded bg-slate-950/80 text-slate-200 font-bold">
                      {card.rarity === 'rainbow' ? '🌈神' : card.rarity === 'gold' ? '✨金' : `×${card.usesLeft}`}
                    </span>
                    <span className={card.tier >= 3 ? 'text-yellow-200 font-black' : 'text-amber-400'}>
                      {'★'.repeat(card.tier)}
                    </span>
                  </div>

                  {/* PTCG Art Box */}
                  <div
                    className="w-full flex-1 my-1 rounded-lg flex items-center justify-center border border-white/10 pointer-events-none"
                    style={{
                      background: `radial-gradient(circle at center, ${card.color}38, rgba(15,23,42,0.85))`,
                    }}
                  >
                    <span className="text-2xl sm:text-3xl drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]">{card.icon}</span>
                  </div>

                  {/* PTCG Bottom Name & Effect Box */}
                  <div className="w-full bg-slate-950/80 rounded-md px-1 py-0.5 text-center border border-slate-800 pointer-events-none">
                    <div className="text-[10px] font-black truncate leading-tight" style={{ color: card.color }}>
                      {card.name}
                    </div>
                    <div className="text-[8px] text-slate-400 truncate leading-tight">{card.shortDesc}</div>
                  </div>

                  {/* Pull-Up Ready Badge */}
                  {isBeingDragged && isPullingUpToPlay && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black shadow-lg">
                      ⬆️ 放開出牌
                    </div>
                  )}

                  {/* Identical Card Merge Glow Badge */}
                  {mergeInfo && !isBeingDragged && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded-full bg-fuchsia-500 text-white text-[8px] font-black shadow-lg animate-bounce">
                      ⬆同款升星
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
            title="一鍵合成手中同款同星卡牌 [G]"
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
