/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { Radio, AlertTriangle } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { CHUNK_SIZE } from '../game/InfiniteWorld';

interface MinimapProps {
  engine: GameEngine | null;
}

export const Minimap: React.FC<MinimapProps> = ({ engine }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let animId: number;

    const renderMinimap = () => {
      const canvas = canvasRef.current;
      if (!canvas || !engine) {
        animId = requestAnimationFrame(renderMinimap);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const size = canvas.width;
      const center = size / 2;
      const radarRadius = center - 6;
      const viewRange = 1800; // 1800px radius around player
      const scale = radarRadius / viewRange;

      ctx.clearRect(0, 0, size, size);

      ctx.save();
      ctx.beginPath();
      ctx.arc(center, center, radarRadius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(4, 9, 20, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.clip();

      const px = engine.snakeX;
      const py = engine.snakeY;
      const toRX = (wx: number) => center + (wx - px) * scale;
      const toRY = (wy: number) => center + (wy - py) * scale;

      // 1. Render surrounding Organic Curved Biome Patches & Terrain Features (Player-Centered!)
      const pcx = engine.currentChunkX;
      const pcy = engine.currentChunkY;
      const chPx = CHUNK_SIZE * scale;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const ch = engine.chunks.get(`${pcx + dx},${pcy + dy}`);
          if (!ch) continue;
          const mx = toRX(ch.cx * CHUNK_SIZE + CHUNK_SIZE / 2);
          const my = toRY(ch.cy * CHUNK_SIZE + CHUNK_SIZE / 2);
          const br = chPx * 0.82;
          const grad = ctx.createRadialGradient(mx, my, br * 0.1, mx, my, br);
          grad.addColorStop(0, `${ch.biome.color}36`);
          grad.addColorStop(0.7, `${ch.biome.color}1e`);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(mx, my, br, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const ch = engine.chunks.get(`${pcx + dx},${pcy + dy}`);
          if (!ch) continue;

          // Terrain landforms (lakes, lava, ice, rocks, trees)
          for (const tf of ch.terrain) {
            const tx = toRX(tf.x);
            const ty = toRY(tf.y);
            ctx.fillStyle = tf.solid ? tf.edgeColor : tf.color;
            ctx.beginPath();
            ctx.arc(tx, ty, Math.max(1.8, tf.radius * scale), 0, Math.PI * 2);
            ctx.fill();
          }

          // Chests
          if (ch.chest && !ch.chest.opened) {
            ctx.fillStyle = ch.chest.rarity === 'legendary' ? '#facc15' : '#38bdf8';
            ctx.fillRect(toRX(ch.chest.x) - 2, toRY(ch.chest.y) - 2, 4, 4);
          }

          // Structures
          const st = ch.structure;
          if (st && (!st.cleared || st.type === 'OUTPOST')) {
            const ux = toRX(st.x);
            const uy = toRY(st.y);
            ctx.beginPath();
            ctx.arc(ux, uy, st.type === 'BOSS_CITADEL' ? 4.5 : 3.2, 0, Math.PI * 2);
            ctx.fillStyle = st.type === 'OUTPOST' ? '#34d399' : st.color;
            ctx.fill();
          }
        }
      }

      // 2. Nearby Enemies
      for (const e of engine.enemies) {
        const ex = toRX(e.x);
        const ey = toRY(e.y);
        if (e.isBoss) {
          ctx.beginPath();
          ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444';
          ctx.fill();
        } else {
          ctx.fillStyle = e.isElite ? '#f59e0b' : 'rgba(248, 113, 113, 0.8)';
          ctx.fillRect(ex - 1.2, ey - 1.2, 2.4, 2.4);
        }
      }

      // 3. Player Arrow at Center
      ctx.save();
      ctx.translate(center, center);
      ctx.rotate(engine.snakeAngle);
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3.5, -3.5);
      ctx.lineTo(-1.5, 0);
      ctx.lineTo(-3.5, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
      animId = requestAnimationFrame(renderMinimap);
    };

    animId = requestAnimationFrame(renderMinimap);
    return () => cancelAnimationFrame(animId);
  }, [engine]);

  if (!engine) return null;

  const hasBoss = engine.enemies.some((e) => e.isBoss);

  return (
    <div className="bg-slate-950/85 backdrop-blur-md p-2 rounded-xl border border-cyan-500/40 shadow-lg flex flex-col items-center gap-1.5 w-48 sm:w-56 pointer-events-auto">
      <div className="w-full flex items-center justify-between text-[10px] font-mono px-1">
        <span className="flex items-center gap-1 font-bold" style={{ color: engine.currentBiome.color }}>
          <Radio className="w-3 h-3 animate-pulse" />
          {engine.currentBiome.name}
        </span>
        <span className="text-slate-400">#{engine.worldSeed}</span>
      </div>

      <div className="relative flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={140}
          height={140}
          className="rounded-full border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.15)]"
        />
        {hasBoss && (
          <div className="absolute top-1 right-1 flex items-center gap-0.5 bg-red-950/90 text-red-300 border border-red-500/80 px-1 py-0.5 rounded text-[9px] font-mono font-bold animate-pulse">
            <AlertTriangle className="w-2.5 h-2.5" />
            BOSS
          </div>
        )}
      </div>

      <div className="w-full grid grid-cols-2 gap-1 text-[10px] font-mono text-slate-300 pt-0.5 border-t border-slate-800/80">
        <div className="flex items-center justify-between px-1 bg-slate-900/60 rounded py-0.5">
          <span className="text-slate-400">X/Y</span>
          <span className="text-cyan-300 font-bold">{Math.round(engine.snakeX / 10)},{Math.round(engine.snakeY / 10)}</span>
        </div>
        <div className="flex items-center justify-between px-1 bg-slate-900/60 rounded py-0.5">
          <span className="text-slate-400">距離</span>
          <span className="text-amber-300 font-bold">{engine.currentDepthMeters}m</span>
        </div>
      </div>
    </div>
  );
};
