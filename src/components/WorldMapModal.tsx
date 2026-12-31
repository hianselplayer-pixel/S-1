/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { X, Compass, MapPin, Navigation, Sparkles } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { ABYSS_ZONES, WORLD_RADIUS } from '../game/constants';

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

  const isCellExplored = (wx: number, wy: number): boolean => {
    const N = engine.fogGridSize;
    if (engine.exploredCells.length !== N * N) return true;
    const minCoord = engine.originX - WORLD_RADIUS;
    const gx = Math.max(0, Math.min(N - 1, Math.floor(((wx - minCoord) / (WORLD_RADIUS * 2)) * N)));
    const gy = Math.max(0, Math.min(N - 1, Math.floor(((wy - minCoord) / (WORLD_RADIUS * 2)) * N)));
    return !!engine.exploredCells[gy * N + gx];
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const center = size / 2;
    const mapRadius = center - 20;
    const scale = mapRadius / WORLD_RADIUS;
    const toX = (wx: number) => center + (wx - engine.originX) * scale;
    const toY = (wy: number) => center + (wy - engine.originY) * scale;

    ctx.clearRect(0, 0, size, size);

    // Background
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, mapRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#040914';
    ctx.fill();
    ctx.clip();

    // 1. 5 Concentric Abyss Depth Zones
    for (let i = ABYSS_ZONES.length - 1; i >= 0; i--) {
      const z = ABYSS_ZONES[i];
      const r = (z.maxDist / WORLD_RADIUS) * mapRadius;
      ctx.beginPath();
      ctx.arc(center, center, r, 0, Math.PI * 2);
      ctx.fillStyle = `${z.color}12`;
      ctx.fill();
      ctx.strokeStyle = `${z.color}55`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 2. Fog of War overlay for unexplored grid cells
    const N = engine.fogGridSize;
    const cellPx = (mapRadius * 2) / N;
    const startX = center - mapRadius;
    const startY = center - mapRadius;
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        if (!engine.exploredCells[gy * N + gx]) {
          ctx.fillStyle = 'rgba(2, 6, 16, 0.72)';
          ctx.fillRect(startX + gx * cellPx, startY + gy * cellPx, cellPx + 0.5, cellPx + 0.5);
        }
      }
    }

    // 3. Wild Monster Habitats (red/orange dots when explored)
    for (const pack of engine.wildPacks) {
      if (!isCellExplored(pack.x, pack.y) && !pack.isFieldBoss) continue;
      const px = toX(pack.x);
      const py = toY(pack.y);
      if (pack.isFieldBoss) {
        ctx.fillStyle = pack.respawnTimer > 0 ? '#475569' : '#f43f5e';
        ctx.beginPath();
        ctx.arc(px, py, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fecdd3';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#fecdd3';
        ctx.font = 'bold 9px "Microsoft JhengHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`⚔️Lv.${pack.level}`, px, py - 9);
      } else {
        ctx.fillStyle = pack.respawnTimer > 0 ? 'rgba(100,116,139,0.4)' : 'rgba(248,113,113,0.75)';
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Elite Camps
    for (const camp of engine.abyssCamps) {
      const cx = toX(camp.x);
      const cy = toY(camp.y);
      ctx.fillStyle = camp.cleared ? '#334155' : camp.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      if (!camp.cleared) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 5. Treasure Chests (visible when explored)
    for (const chest of engine.chests) {
      if (chest.opened || !isCellExplored(chest.x, chest.y)) continue;
      const cx = toX(chest.x);
      const cy = toY(chest.y);
      const col = chest.rarity === 'legendary' ? '#facc15' : chest.rarity === 'epic' ? '#c084fc' : '#38bdf8';
      ctx.fillStyle = col;
      ctx.fillRect(cx - 4, cy - 3.5, 8, 7);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 4, cy - 3.5, 8, 7);
    }

    // 6. Ancient Shrines
    for (const shrine of engine.shrines) {
      if (shrine.activated) continue;
      const sx = toX(shrine.x);
      const sy = toY(shrine.y);
      ctx.fillStyle = shrine.color;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.lineTo(sx + 5, sy);
      ctx.lineTo(sx, sy + 6);
      ctx.lineTo(sx - 5, sy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 7. Waypoints (Fast Travel)
    for (const wp of engine.waypoints) {
      const wx = toX(wp.x);
      const wy = toY(wp.y);
      ctx.beginPath();
      ctx.arc(wx, wy, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = wp.unlocked ? '#22d3ee' : '#475569';
      ctx.fill();
      ctx.strokeStyle = wp.unlocked ? '#e0f2fe' : '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 8. Sanctuary Outpost (Origin)
    ctx.beginPath();
    ctx.arc(center, center, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
    ctx.strokeStyle = '#d1fae5';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#a7f3d0';
    ctx.font = 'bold 10px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🛡️ 星港補給站', center, center - 12);

    // 9. Floor Boss Lair / Descent Portal
    const bossPt = engine.abyssPortal || engine.bossLairPos;
    const bx = toX(bossPt.x);
    const by = toY(bossPt.y);
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fillStyle = engine.abyssPortal ? '#22d3ee' : '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = engine.abyssPortal ? '#67e8f9' : '#fca5a5';
    ctx.font = 'bold 10px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(engine.abyssPortal ? `🌀 下層躍遷門` : `👑 第${engine.abyssFloor}層主`, bx, by - 14);

    // 10. Custom Navigation Pin
    if (engine.customPin) {
      const px = toX(engine.customPin.x);
      const py = toY(engine.customPin.y);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px "Microsoft JhengHei", sans-serif';
      ctx.fillText('📍 導航目標', px, py - 12);
    }

    // 11. Player Position (Bright Emerald Arrow)
    const hx = toX(engine.snakeX);
    const hy = toY(engine.snakeY);
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(engine.snakeAngle);
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer bezel
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(center, center, mapRadius, 0, Math.PI * 2);
    ctx.stroke();
  }, [engine, engine.explorationPercent, engine.customPin, engine.waypoints, engine.chests, engine.shrines]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const clickY = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const center = canvas.width / 2;
    const mapRadius = center - 20;
    const wx = engine.originX + ((clickX - center) / mapRadius) * WORLD_RADIUS;
    const wy = engine.originY + ((clickY - center) / mapRadius) * WORLD_RADIUS;
    if (Math.hypot(wx - engine.originX, wy - engine.originY) <= WORLD_RADIUS) {
      engine.setCustomPin(wx, wy, `座標 (${Math.round(wx - engine.originX)}, ${Math.round(wy - engine.originY)})`);
      onClose();
    }
  };

  const unlockedWps = engine.waypoints.filter((w) => w.unlocked);
  const openedChests = engine.chests.filter((c) => c.opened).length;
  const activatedShrines = engine.shrines.filter((s) => s.activated).length;
  const clearedCamps = engine.abyssCamps.filter((c) => c.cleared).length;
  const fieldBossPacks = engine.wildPacks.filter((p) => p.isFieldBoss);
  const defeatedFieldBosses = fieldBossPacks.filter((p) => p.respawnTimer > 0).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 select-none">
      <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-900 border border-cyan-500/40 shadow-2xl p-5 flex flex-col lg:flex-row gap-5">
        {/* Left: Interactive Full Abyss World Map */}
        <div className="flex flex-col items-center flex-1">
          <div className="w-full flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-cyan-400" />
              <div>
                <h2 className="text-base sm:text-lg font-black text-slate-100">
                  深淵第 {engine.abyssFloor} 層 · 開放世界大地圖
                </h2>
                <p className="text-[11px] text-slate-400">
                  點擊地圖任意處設定 📍 導航目標點 · 已解鎖傳送錨點可於右側快速傳送
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="關閉地圖 [M]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <canvas
            ref={canvasRef}
            width={480}
            height={480}
            onClick={handleCanvasClick}
            className="w-full max-w-[480px] aspect-square rounded-full cursor-crosshair shadow-[0_0_30px_rgba(34,211,238,0.18)]"
          />

          {/* Map Legend */}
          <div className="flex flex-wrap justify-center gap-3 mt-3 text-[11px] text-slate-300">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> 玩家/補給站</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" /> 傳送錨點</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-yellow-400 inline-block" /> 探索寶箱</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rotate-45 bg-fuchsia-400 inline-block" /> 遠古神龕</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> 菁英據點</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> 野外頭目/層主</span>
          </div>
        </div>

        {/* Right: RPG Exploration Progress & Fast Travel Dock */}
        <div className="w-full lg:w-80 flex flex-col gap-3.5">
          {/* Exploration Progress */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
            <div className="flex justify-between items-center text-xs font-bold mb-1.5">
              <span className="text-cyan-400">🗺️ 本層地圖探索度</span>
              <span className="font-mono text-cyan-300">{engine.explorationPercent}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mb-3">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all"
                style={{ width: `${engine.explorationPercent}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">📦 寶箱</span>
                <span className="text-yellow-300 font-bold">{openedChests}/{engine.chests.length}</span>
              </div>
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">🗿 神龕</span>
                <span className="text-fuchsia-300 font-bold">{activatedShrines}/{engine.shrines.length}</span>
              </div>
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">🏕️ 據點</span>
                <span className="text-amber-300 font-bold">{clearedCamps}/{engine.abyssCamps.length}</span>
              </div>
              <div className="bg-slate-900/90 px-2.5 py-1.5 rounded-lg flex justify-between">
                <span className="text-slate-400">⚔️ 頭目</span>
                <span className="text-rose-300 font-bold">{defeatedFieldBosses}/{fieldBossPacks.length}</span>
              </div>
            </div>
          </div>

          {/* Fast Travel Waypoints */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex-1">
            <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5 mb-2.5">
              <Navigation className="w-3.5 h-3.5" /> 快速傳送錨點 ({unlockedWps.length + 1}/{engine.waypoints.length + 1})
            </div>
            <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-1">
              <button
                onClick={() => onFastTravel(engine.originX, engine.originY, '星港補給站')}
                className="w-full px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-left flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="text-emerald-300 font-bold">🛡️ 星港補給站（安全回血）</span>
                <span className="text-[10px] font-mono text-emerald-200">傳送</span>
              </button>

              {engine.waypoints.map((wp) => (
                <button
                  key={wp.id}
                  disabled={!wp.unlocked}
                  onClick={() => onFastTravel(wp.x, wp.y, wp.name)}
                  className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between text-xs transition-all ${
                    wp.unlocked
                      ? 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/40 text-cyan-200 cursor-pointer'
                      : 'bg-slate-900/50 border-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="font-semibold">🌀 {wp.name}</span>
                  <span className="text-[10px] font-mono">{wp.unlocked ? '傳送' : '未探索'}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Active Shrine Buffs & Pin Clear */}
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px]">
            <div className="font-bold text-amber-300 flex items-center gap-1.5 mb-1.5">
              <Sparkles className="w-3.5 h-3.5" /> 本層深淵祝福狀態
            </div>
            <div className="text-slate-300 space-y-0.5 font-mono">
              <div>傷害增幅：+{Math.round(engine.abyssDamageBonus * 100)}%</div>
              <div>移速祝福：+{Math.round(engine.shrineSpeedBonus * 100)}%</div>
              <div>擊殺吸血：+{engine.lifestealBonus} HP</div>
            </div>
            {engine.customPin && (
              <button
                onClick={() => {
                  engine.clearCustomPin();
                  onClose();
                }}
                className="mt-2.5 w-full py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" /> 清除導航標記
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
