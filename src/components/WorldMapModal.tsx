/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { X, Compass, MapPin, Navigation, ZoomIn, ZoomOut, Crosshair } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { BIOMES, CHUNK_SIZE, ChunkStructure } from '../game/InfiniteWorld';

interface WorldMapModalProps {
  engine: GameEngine;
  onFastTravel: (x: number, y: number, label: string) => void;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  engine,
  onFastTravel,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState<number>(0.045); // pixels per world unit
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: engine.snakeX, y: engine.snakeY });
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; startPanX: number; startPanY: number; moved: boolean }>({
    dragging: false,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    moved: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    const toSX = (wx: number) => cx + (wx - pan.x) * zoom;
    const toSY = (wy: number) => cy + (wy - pan.y) * zoom;

    // Dark unexplored fog-of-war backdrop
    ctx.fillStyle = '#030712';
    ctx.fillRect(0, 0, w, h);

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
    ctx.lineWidth = 1;
    const chunkPx = CHUNK_SIZE * zoom;
    if (chunkPx >= 12) {
      const minChunkX = Math.floor((pan.x - cx / zoom) / CHUNK_SIZE) - 1;
      const maxChunkX = Math.ceil((pan.x + cx / zoom) / CHUNK_SIZE) + 1;
      const minChunkY = Math.floor((pan.y - cy / zoom) / CHUNK_SIZE) - 1;
      const maxChunkY = Math.ceil((pan.y + cy / zoom) / CHUNK_SIZE) + 1;
      ctx.beginPath();
      for (let gx = minChunkX; gx <= maxChunkX; gx++) {
        const sx = toSX(gx * CHUNK_SIZE);
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
      }
      for (let gy = minChunkY; gy <= maxChunkY; gy++) {
        const sy = toSY(gy * CHUNK_SIZE);
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
      }
      ctx.stroke();
    }

    // 1. Render all Explored Chunks as Organic Curved Biome Continents (NO harsh straight grid lines!)
    for (const ch of engine.chunks.values()) {
      if (!ch.explored) continue;
      const sx = toSX(ch.cx * CHUNK_SIZE + CHUNK_SIZE / 2);
      const sy = toSY(ch.cy * CHUNK_SIZE + CHUNK_SIZE / 2);
      const blobR = chunkPx * 0.82;
      if (sx + blobR < -20 || sx - blobR > w + 20 || sy + blobR < -20 || sy - blobR > h + 20) continue;

      const grad = ctx.createRadialGradient(sx, sy, blobR * 0.15, sx, sy, blobR);
      grad.addColorStop(0, `${ch.biome.color}40`);
      grad.addColorStop(0.7, `${ch.biome.color}28`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, blobR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 1.5 Render Terrain Features, Chests & Structures on top of organic biome patches
    for (const ch of engine.chunks.values()) {
      if (!ch.explored) continue;
      const sx = toSX(ch.cx * CHUNK_SIZE);
      const sy = toSY(ch.cy * CHUNK_SIZE);
      if (sx + chunkPx < -20 || sx > w + 20 || sy + chunkPx < -20 || sy > h + 20) continue;

      // Actual terrain features (lakes, ice, lava, marshes, rocks, trees, crystals)
      for (const tf of ch.terrain) {
        const tx = toSX(tf.x);
        const ty = toSY(tf.y);
        const tr = Math.max(2, tf.radius * zoom);
        ctx.fillStyle = tf.solid ? tf.edgeColor : tf.color;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
        if (!tf.solid) {
          ctx.strokeStyle = `${tf.edgeColor}88`;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }

      // Unopened Chest
      if (ch.chest && !ch.chest.opened) {
        const bx = toSX(ch.chest.x);
        const by = toSY(ch.chest.y);
        ctx.fillStyle = ch.chest.rarity === 'legendary' ? '#facc15' : ch.chest.rarity === 'epic' ? '#c084fc' : '#38bdf8';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      }

      // Chunk Structure Marker
      const st = ch.structure;
      if (st) {
        const ux = toSX(st.x);
        const uy = toSY(st.y);
        ctx.beginPath();
        ctx.arc(ux, uy, st.type === 'BOSS_CITADEL' ? 8 : 6, 0, Math.PI * 2);
        ctx.fillStyle =
          st.type === 'OUTPOST'
            ? st.unlocked ? '#22d3ee' : '#64748b'
            : st.cleared
            ? '#334155'
            : st.color;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (chunkPx >= 36) {
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 10px "Microsoft JhengHei", sans-serif';
          ctx.textAlign = 'center';
          const icon =
            st.type === 'OUTPOST' ? '🛡️' :
            st.type === 'BOSS_CITADEL' ? '👑' :
            st.type === 'DUNGEON' ? '🏰' :
            st.type === 'TEMPLE' ? '🏛️' : '💎';
          ctx.fillText(`${icon} Lv.${st.level}`, ux, uy - 10);
        }
      }
    }

    // 2. Custom Navigation Pin
    if (engine.customPin) {
      const px = toSX(engine.customPin.x);
      const py = toSY(engine.customPin.y);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 11px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`📍 ${engine.customPin.label}`, px, py - 12);
    }

    // 3. Player Arrow
    const hx = toSX(engine.snakeX);
    const hy = toSY(engine.snakeY);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(engine.snakeAngle);
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [engine, zoom, pan, engine.exploredChunkCount, engine.customPin]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: pan.x,
      startPanY: pan.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
    setPan({
      x: dragRef.current.startPanX - dx / zoom,
      y: dragRef.current.startPanY - dy / zoom,
    });
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (!wasMoved && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const clickX = ((e.clientX - rect.left) / rect.width) * canvasRef.current.width;
      const clickY = ((e.clientY - rect.top) / rect.height) * canvasRef.current.height;
      const wx = pan.x + (clickX - canvasRef.current.width / 2) / zoom;
      const wy = pan.y + (clickY - canvasRef.current.height / 2) / zoom;
      engine.setCustomPin(wx, wy, `(${Math.round(wx)}, ${Math.round(wy)})`);
      onClose();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.015, Math.min(0.14, z * (e.deltaY < 0 ? 1.18 : 0.85))));
  };

  // Collect all unlocked outposts for Fast Travel
  const outposts: ChunkStructure[] = [];
  for (const ch of engine.chunks.values()) {
    if (ch.structure && ch.structure.type === 'OUTPOST' && ch.structure.unlocked) {
      outposts.push(ch.structure);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 select-none">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-900 border border-cyan-500/40 shadow-2xl p-5 flex flex-col lg:flex-row gap-5">
        {/* Left: Infinite Pan/Zoom Biome & Terrain Map */}
        <div className="flex flex-col flex-1">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-cyan-400" />
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-100">
                  無限生態域世界地圖 · 種子 #{engine.worldSeed}
                </h2>
                <p className="text-[11px] text-slate-400">
                  拖曳平移 · 滾輪縮放 · 點擊地圖設 📍 導航點 · 座標 ({Math.round(engine.snakeX)}, {Math.round(engine.snakeY)})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setZoom((z) => Math.min(0.14, z * 1.25))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="放大"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.max(0.015, z * 0.8))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="縮小"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPan({ x: engine.snakeX, y: engine.snakeY })}
                className="p-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-300 cursor-pointer"
                title="回到玩家位置"
              >
                <Crosshair className="w-4 h-4" />
              </button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                title="關閉地圖 [M]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={560}
            height={460}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={() => { dragRef.current.dragging = false; }}
            onWheel={handleWheel}
            className="w-full h-[380px] sm:h-[460px] rounded-xl border border-slate-700 cursor-grab active:cursor-grabbing bg-slate-950"
          />

          {/* 6-Biome Color Legend */}
          <div className="flex flex-wrap gap-2.5 mt-3 text-[11px] text-slate-300">
            {Object.values(BIOMES).map((b) => (
              <span key={b.id} className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-950/70 border border-slate-800">
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: b.color }} />
                <span>{b.name}</span>
                <span className="text-[10px] font-mono text-slate-500">×{b.difficultyMult}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Right: Stats, Structures & Fast Travel */}
        <div className="w-full lg:w-76 flex flex-col gap-3.5">
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <div className="text-xs font-bold text-cyan-400 mb-2">🌍 無限世界探索紀錄</div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">已探區塊</span>
                <span className="text-cyan-300 font-bold">{engine.exploredChunkCount}</span>
              </div>
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">開啟寶箱</span>
                <span className="text-yellow-300 font-bold">{engine.chestsOpenedCount}</span>
              </div>
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">攻略結構</span>
                <span className="text-amber-300 font-bold">{engine.structuresClearedCount}</span>
              </div>
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">擊破魔王</span>
                <span className="text-rose-300 font-bold">{engine.bossesDefeatedCount}</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex-1">
            <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5 mb-2.5">
              <Navigation className="w-3.5 h-3.5" /> 已解鎖快速傳送點 ({outposts.length})
            </div>
            <div className="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
              {outposts.map((op) => (
                <button
                  key={op.id}
                  onClick={() => onFastTravel(op.x, op.y, op.name)}
                  className="w-full px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-left flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="text-cyan-200 font-bold truncate pr-2">🛡️ {op.name}</span>
                  <span className="text-[10px] font-mono text-cyan-300 shrink-0">傳送</span>
                </button>
              ))}
            </div>
          </div>

          {engine.customPin && (
            <button
              onClick={() => {
                engine.clearCustomPin();
                onClose();
              }}
              className="w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" /> 清除導航標記
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
