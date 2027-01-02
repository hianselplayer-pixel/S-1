/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Shield, Zap, Flame, Disc, Bomb, Droplets, Crosshair, Radio, Activity, Snowflake, Swords, Map } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { TurretType } from '../types/game';
import { TURRET_CATALOG, WORLD_RADIUS } from '../game/constants';
import { Minimap } from './Minimap';
import { CardDock } from './CardDock';

interface HUDProps {
  engine: GameEngine | null;
  onDash: () => void;
  onOpenWorldMap?: () => void;
  autoOptimalUpgrade?: boolean;
  onToggleAutoUpgrade?: () => void;
  isMobileMode?: boolean;
}

export const HUD: React.FC<HUDProps> = ({
  engine,
  onDash,
  onOpenWorldMap,
  autoOptimalUpgrade,
  onToggleAutoUpgrade,
  isMobileMode = false,
}) => {
  if (!engine) return null;

  const totalSurvived = Math.floor(engine.stats.timeSurvived);
  const survivedMins = Math.floor(totalSurvived / 60);
  const survivedSecs = totalSurvived % 60;
  const survivedString = `${survivedMins.toString().padStart(2, '0')}:${survivedSecs.toString().padStart(2, '0')}`;

  const waveSeconds = Math.max(0, Math.ceil(engine.waveTimer));
  const hasBoss = engine.enemies.some((e) => e.isBoss);

  const expPercent = Math.min(100, Math.round((engine.exp / engine.maxExp) * 100));
  const snakeHpPercent = Math.max(0, Math.min(100, Math.round((engine.snakeHp / engine.snakeMaxHp) * 100)));
  const snakeShieldPercent = Math.max(0, Math.min(100, Math.round((engine.snakeShield / engine.snakeMaxShield) * 100)));
  const depthPercent = Math.max(0, Math.min(100, Math.round((engine.currentDepthMeters / WORLD_RADIUS) * 100)));
  const baseFloorLv = engine.getFloorBaseLevel();
  const zoneMinLv = baseFloorLv + engine.currentZone.minLevelOffset;
  const zoneMaxLv = baseFloorLv + engine.currentZone.maxLevelOffset;
  const clearedCamps = engine.abyssCamps.filter((c) => c.cleared).length;

  // Body module counts
  const moduleCounts: Record<TurretType, number> = {} as Record<TurretType, number>;
  engine.segments.forEach((s) => {
    moduleCounts[s.turretType] = (moduleCounts[s.turretType] || 0) + 1;
  });

  const getTurretIcon = (type: TurretType) => {
    switch (type) {
      case 'GATLING': return <Crosshair className="w-3.5 h-3.5" />;
      case 'PLASMA': return <Radio className="w-3.5 h-3.5" />;
      case 'TESLA': return <Zap className="w-3.5 h-3.5" />;
      case 'CRYO': return <Snowflake className="w-3.5 h-3.5" />;
      case 'FLAME': return <Flame className="w-3.5 h-3.5" />;
      case 'LASER': return <Activity className="w-3.5 h-3.5" />;
      case 'DRONE': return <Disc className="w-3.5 h-3.5" />;
      case 'MINE_LAYER': return <Bomb className="w-3.5 h-3.5" />;
      case 'VENOM_TRAIL': return <Droplets className="w-3.5 h-3.5" />;
      case 'SHIELD_GEN': return <Shield className="w-3.5 h-3.5" />;
    }
  };

  const dashReady = engine.dashCooldown <= 0;

  return (
    <div
      className={`absolute inset-0 pointer-events-none flex flex-col justify-between select-none font-sans ${
        isMobileMode ? 'p-1.5' : 'p-2 sm:p-4'
      }`}
    >
      {/* Top HUD Row — ultra-compact landscape pills in MOBILE mode, full telemetry on PC */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Left: Health & Status Gauges */}
        <div
          className={`flex flex-col gap-1.5 origin-top-left ${
            isMobileMode
              ? 'w-36'
              : 'w-44 sm:w-56 md:w-64 [@media(max-height:620px)]:scale-[0.82] [@media(max-height:500px)]:scale-[0.68]'
          }`}
        >
          {/* Infinite Biome & Difficulty Telemetry (PC only) */}
          {!isMobileMode && (
          <div className="hidden lg:block bg-slate-950/80 backdrop-blur-md p-2.5 rounded-lg border border-slate-800">
            <div className="flex justify-between items-center text-xs font-medium mb-1">
              <span className="font-bold flex items-center gap-1.5" style={{ color: engine.currentBiome.color }}>
                <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: engine.currentBiome.color }} />
                {engine.currentBiome.name}
              </span>
              <span className="font-mono tabular-nums text-amber-300 text-[11px]">
                難度 ×{engine.currentBiome.difficultyMult.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-300 mb-1">
              <span>區域野怪約 <b className="text-cyan-300">Lv.{engine.getLevelAtPosition(engine.snakeX, engine.snakeY)}</b></span>
              <span>距離起點 <b className="text-slate-200">{engine.currentDepthMeters}m</b></span>
            </div>
            <div className="flex justify-between items-center text-[10px] font-mono text-slate-400">
              <span>{engine.inSanctuary ? '🛡️ 前哨安全區（自動回血）' : engine.currentBiome.subtitle}</span>
            </div>
          </div>
          )}

          {/* Snake Hull & Shield */}
          <div className={`bg-slate-950/75 backdrop-blur-sm rounded-lg border border-slate-800/80 ${isMobileMode ? 'px-2 py-1' : 'p-2.5'}`}>
            <div className={`flex justify-between items-center font-medium ${isMobileMode ? 'text-[10px] mb-0.5' : 'text-xs mb-1'}`}>
              <span className="text-slate-300">{isMobileMode ? 'HP' : '蛇頭戰艦機體'}</span>
              <span className="font-mono tabular-nums text-slate-300">
                {Math.round(engine.snakeHp)}/{engine.snakeMaxHp}
              </span>
            </div>
            <div className={`w-full bg-slate-800 rounded-full overflow-hidden ${isMobileMode ? 'h-1.5 mb-1' : 'h-2 mb-1.5'}`}>
              <div
                className={`h-full transition-all duration-200 ${
                  snakeHpPercent > 50 ? 'bg-emerald-500' : snakeHpPercent > 25 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${snakeHpPercent}%` }}
              />
            </div>

            {!isMobileMode && (
              <div className="flex justify-between items-center text-[11px] text-slate-400 mb-0.5">
                <span>共振護盾</span>
                <span className="font-mono tabular-nums">
                  {Math.round(engine.snakeShield)} / {engine.snakeMaxShield}
                </span>
              </div>
            )}
            <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-200"
                style={{ width: `${snakeShieldPercent}%` }}
              />
            </div>
          </div>

          {/* Infinite World Exploration Log & World Map Button (PC only) */}
          {!isMobileMode && (
          <div className="hidden lg:flex bg-slate-950/80 backdrop-blur-md p-2 rounded-lg border border-cyan-500/30 text-[10px] font-mono flex-col gap-1.5">
            <div className="flex items-center justify-between text-cyan-300 font-bold">
              <span>🗺️ {engine.exploredChunkCount} 區塊</span>
              <span>📦 {engine.chestsOpenedCount}</span>
              <span>🏰 {engine.structuresClearedCount}</span>
              <span>👑 {engine.bossesDefeatedCount}</span>
            </div>
            {onOpenWorldMap && (
              <button
                onClick={onOpenWorldMap}
                className="pointer-events-auto w-full py-1 px-2 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Map className="w-3 h-3" />
                <span>開啟無限生態域地圖 [M]</span>
              </button>
            )}
          </div>
          )}
        </div>

        {/* Center: Ultra-slim 1-line pill on Mobile Landscape, full Biome Header on PC */}
        {isMobileMode ? (
          <div className="flex flex-col items-center gap-1">
            <div className="bg-slate-950/70 backdrop-blur-sm px-2.5 py-0.5 rounded-full border border-slate-800/80 flex items-center gap-1.5 text-[10px] font-mono">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: engine.currentBiome.color }} />
              <span className="font-bold" style={{ color: engine.currentBiome.color }}>{engine.currentBiome.name}</span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-200 font-bold">{engine.currentDepthMeters}m</span>
              <span className="text-slate-500">·</span>
              <span className="text-cyan-300">擊潰 {engine.stats.kills}</span>
            </div>
            {hasBoss && (
              <div className="bg-red-950/85 border border-red-500/80 text-red-200 px-2 py-0.5 rounded-full text-[9px] font-mono font-bold animate-pulse">
                ⚠️ BOSS 降臨
              </div>
            )}
          </div>
        ) : (
        <div className="hidden lg:flex flex-col items-center gap-1.5">
          <div className="bg-slate-950/85 backdrop-blur-md px-5 py-2.5 rounded-xl border border-slate-800 flex flex-col items-center shadow-lg">
            <div className="text-[11px] font-medium tracking-wider uppercase flex items-center gap-2">
              <span className="font-mono font-bold" style={{ color: engine.currentBiome.color }}>{engine.currentBiome.name}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-mono">
                X:{Math.round(engine.snakeX / 10)} Y:{Math.round(engine.snakeY / 10)}
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-slate-100 tracking-tight flex items-center gap-2">
              <span>{engine.currentDepthMeters}m</span>
              <span className="text-xs text-cyan-400 font-normal">∞ 無限深淵</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
              <span>時間: <b className="text-slate-200">{survivedString}</b></span>
              <span className="text-slate-600">|</span>
              <span>已探區塊: <b className="text-amber-300">{engine.exploredChunkCount}</b></span>
              <span className="text-slate-600">|</span>
              <span>擊潰: <b className="text-cyan-400">{engine.stats.kills}</b></span>
            </div>
          </div>

          {/* Wide FOV & Boss Arrival Banner */}
          {hasBoss && (
            <div className="bg-red-950/90 border border-red-500/80 text-red-200 px-3.5 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-2 shadow-[0_0_15px_rgba(239,68,68,0.4)] animate-pulse">
              <span className="w-2 h-2 rounded-full bg-red-400" />
              <span>⚠️ 幾何泰坦降臨 · 廣角戰術視野展開 (FOV +35%)</span>
            </div>
          )}

          {/* Dynamic Battlefield Event Alert */}
          {engine.activeEventAlert && (
            <div
              className="bg-slate-950/90 backdrop-blur-md px-4 py-1.5 rounded-xl border text-center shadow-lg max-w-md"
              style={{ borderColor: `${engine.activeEventAlert.color}99` }}
            >
              <div className="text-xs font-black tracking-wide" style={{ color: engine.activeEventAlert.color }}>
                {engine.activeEventAlert.title}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">{engine.activeEventAlert.subtitle}</div>
            </div>
          )}

          {/* Live Temporary Buffs & Rainbow Godmode Pills */}
          {engine.tempBuffs.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5 max-w-md">
              {engine.tempBuffs.map((buff) => (
                <div
                  key={buff.id}
                  className="px-2.5 py-1 rounded-full bg-slate-950/90 border text-[11px] font-bold flex items-center gap-1.5 shadow-md"
                  style={{ borderColor: `${buff.color}99`, color: buff.color }}
                >
                  <span>{buff.icon} {buff.name}</span>
                  <span className="font-mono text-[10px] text-slate-200">{buff.timer.toFixed(1)}s</span>
                </div>
              ))}
            </div>
          )}

          {/* Live Elemental Reaction Feed */}
          {engine.lastReactionTimer > 0 && engine.lastReactionText && (
            <div className="bg-fuchsia-950/85 border border-fuchsia-400/60 text-fuchsia-200 px-3 py-1 rounded-full text-[11px] font-bold flex items-center gap-2 shadow-md">
              <span>⚗️ 元素反應觸發：{engine.lastReactionText}</span>
              <span className="font-mono text-fuchsia-300">×{engine.stats.elementalReactionsTriggered || 0}</span>
            </div>
          )}
        </div>
        )}

        {/* Right: Level & EXP + Auto-Upgrade */}
        <div
          className={`flex flex-col items-end gap-1.5 origin-top-right ${
            isMobileMode
              ? 'w-32'
              : 'w-40 sm:w-48 md:w-56 [@media(max-height:620px)]:scale-[0.82] [@media(max-height:500px)]:scale-[0.68]'
          }`}
        >
          <div className={`bg-slate-950/75 backdrop-blur-sm rounded-lg border border-slate-800/80 w-full ${isMobileMode ? 'px-2 py-1' : 'p-2.5'}`}>
            <div className={`flex justify-between items-center font-medium ${isMobileMode ? 'text-[10px] mb-0.5' : 'text-xs mb-1'}`}>
              <span className="text-cyan-400 font-bold font-mono">LV.{engine.level}</span>
              <span className={`font-mono tabular-nums text-slate-400 ${isMobileMode ? 'text-[9px]' : 'text-[11px]'}`}>
                {engine.exp}/{engine.maxExp}
              </span>
            </div>
            <div className={`w-full bg-slate-800 rounded-full overflow-hidden ${isMobileMode ? 'h-1.5' : 'h-2'}`}>
              <div
                className="h-full bg-cyan-400 transition-all duration-200"
                style={{ width: `${expPercent}%` }}
              />
            </div>
            {onToggleAutoUpgrade && (
              <button
                onClick={onToggleAutoUpgrade}
                className={`pointer-events-auto w-full rounded-md border font-black flex items-center justify-between cursor-pointer transition-all ${
                  isMobileMode ? 'mt-1 py-0.5 px-1.5 text-[9px]' : 'mt-2 py-1.5 px-2.5 text-[11px]'
                } ${
                  autoOptimalUpgrade
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                    : 'bg-amber-500/15 border-amber-400/60 text-amber-200 hover:bg-amber-500/25'
                }`}
                title="開啟後升級不再一直彈窗，自動選擇最優升級強化！"
              >
                <span>{isMobileMode ? '🤖 自動升級' : '🤖 自動選最優升級'}</span>
                <span className="font-mono px-1 py-0.2 rounded bg-black/40">{autoOptimalUpgrade ? 'ON' : 'OFF'}</span>
              </button>
            )}
          </div>

          {!isMobileMode && (
          <button
            onClick={onDash}
            disabled={!dashReady}
            className={`hidden lg:flex pointer-events-auto w-full py-2 px-3 rounded-lg border items-center justify-between text-xs font-medium transition-all ${
              dashReady
                ? 'bg-cyan-950/70 border-cyan-500 text-cyan-200 hover:bg-cyan-900/80 cursor-pointer shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                : 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>渦輪衝刺</span>
            </span>
            <span className="font-mono text-[11px]">
              {dashReady ? '[空白鍵]' : `${engine.dashCooldown.toFixed(1)}s`}
            </span>
          </button>
          )}

          {/* Tactical Radar Minimap (PC only) */}
          {!isMobileMode && (
          <div className="hidden lg:block">
            <Minimap engine={engine} />
          </div>
          )}
        </div>
      </div>

      {/* Bottom HUD: Ultra-Compact Weapon Strip (Left) + Card Hand & Play Zone (Center) + Tactical Controls (Right) */}
      <div className={`flex items-end ${isMobileMode ? 'justify-center' : 'flex-col lg:flex-row items-center lg:items-end justify-between gap-2'}`}>
        {!isMobileMode && (
        <div className="hidden xl:flex flex-wrap items-center gap-1 max-w-xs opacity-50 hover:opacity-95 transition-opacity">
          {/* Compact Head Battery Chips */}
          <div className="bg-slate-950/55 px-1.5 py-0.5 rounded-md border border-slate-800/60 flex items-center gap-1">
            <Swords className="w-2.5 h-2.5 text-cyan-400/80" />
            {engine.headWeapons.map((hw) => {
              const def = TURRET_CATALOG[hw.type];
              if (!def) return null;
              return (
                <div
                  key={hw.type}
                  className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-slate-900/60 text-[9px] font-mono"
                  title={`主砲：${def.nameZh} Lv.${hw.level}`}
                >
                  <span style={{ color: def.color }} className="scale-75">{getTurretIcon(hw.type)}</span>
                  <span className="text-slate-300">{hw.level}</span>
                </div>
              );
            })}
          </div>

          {/* Compact Body Support Chips */}
          <div className="bg-slate-950/45 px-1.5 py-0.5 rounded-md border border-slate-800/50 flex items-center gap-1">
            <span className="text-[9px] text-slate-500 font-mono">({engine.segments.length})</span>
            {(Object.keys(moduleCounts) as TurretType[]).map((type) => {
              const def = TURRET_CATALOG[type];
              if (!def) return null;
              return (
                <div
                  key={type}
                  className="flex items-center gap-0.5 text-[9px] font-mono text-slate-400"
                  title={`${def.nameZh} x${moduleCounts[type]}`}
                >
                  <span style={{ color: def.color }} className="scale-75">{getTurretIcon(type)}</span>
                  <span>{moduleCounts[type]}</span>
                </div>
              );
            })}
          </div>
        </div>
        )}

        {/* Center: Interactive Card Hand, Merge Crafting & Play Zone */}
        <CardDock engine={engine} isMobileMode={isMobileMode} />

        {!isMobileMode && (
        <div className="hidden lg:flex flex-col items-end gap-2 pointer-events-auto origin-bottom-right [@media(max-height:620px)]:scale-[0.82] [@media(max-height:500px)]:scale-[0.68]">
          {/* Resonance Chain Rank Badge */}
          {engine.comboCount >= 3 && (
            <div className="flex items-center gap-2 bg-slate-950/90 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-cyan-400/50 shadow-lg">
              <span className="text-xs text-slate-400 font-bold">共振連擊</span>
              <span className={`text-lg font-black italic ${
                engine.comboCount >= 80 ? 'text-yellow-300' :
                engine.comboCount >= 40 ? 'text-amber-400' :
                engine.comboCount >= 20 ? 'text-purple-400' : 'text-cyan-300'
              }`}>
                {engine.comboCount >= 80 ? 'SSS 極限共振' : engine.comboCount >= 40 ? 'SS' : engine.comboCount >= 20 ? 'S' : engine.comboCount >= 10 ? 'A' : 'B'}
              </span>
              <span className="text-xs font-mono text-emerald-400">
                +{Math.min(80, engine.comboCount * 2)}% 傷害
              </span>
            </div>
          )}

          {/* Tactical 3-Stance Switcher (突擊 / 堡壘 / 奇點) */}
          <div className="flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-700/80 shadow-lg">
            <button
              onClick={() => engine.setStance('ASSAULT')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                engine.tacticalStance === 'ASSAULT'
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-sm shadow-rose-500/40'
                  : 'bg-slate-900/70 border-transparent text-slate-400 hover:text-rose-200'
              }`}
              title="突擊姿態 [1]：全傷害 +28%、攻速 +20%、斬擊範圍 +15%（承傷 +20%）"
            >
              🔴 突擊 <span className="font-mono text-[10px] opacity-75">1</span>
            </button>
            <button
              onClick={() => engine.setStance('AEGIS')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                engine.tacticalStance === 'AEGIS'
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm shadow-sky-500/40'
                  : 'bg-slate-900/70 border-transparent text-slate-400 hover:text-sky-200'
              }`}
              title="堡壘姿態 [2]：減傷 -30%、護盾回充 ×2.2、彈反窗口 +0.1s、自動消彈"
            >
              🔵 堡壘 <span className="font-mono text-[10px] opacity-75">2</span>
            </button>
            <button
              onClick={() => engine.setStance('SINGULARITY')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                engine.tacticalStance === 'SINGULARITY'
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200 shadow-sm shadow-purple-500/40'
                  : 'bg-slate-900/70 border-transparent text-slate-400 hover:text-purple-200'
              }`}
              title="奇點姿態 [3]：移速 +18%、過載充能 +45%、元素反應傷 +40%、閃避冷卻 -20%"
            >
              🟣 奇點 <span className="font-mono text-[10px] opacity-75">3</span>
            </button>
          </div>

          {/* Star-Core Overdrive Gauge Bar */}
          <div className="bg-slate-950/90 backdrop-blur-md px-3.5 py-2 rounded-xl border border-amber-500/50 w-72 shadow-lg shadow-amber-950/30">
            <div className="flex justify-between items-center text-xs font-bold mb-1.5">
              <span className={engine.overdriveGauge >= 100 ? 'text-amber-300 animate-pulse' : 'text-amber-400'}>
                {engine.overdriveActiveTimer > 0
                  ? '⚡ 星穹過載解放中！'
                  : engine.overdriveGauge >= 100
                  ? '🔥 過載已滿 [按 E / Q]'
                  : engine.overdriveGauge >= 50
                  ? '🟣 重力脈衝就緒 [R] · 充能中'
                  : '星核過載槽 OVERDRIVE'}
              </span>
              <span className="font-mono text-amber-300">
                {engine.doubleOverdriveTimer > 0 ? '2X ' : ''}
                {Math.round(engine.overdriveGauge)}%
              </span>
            </div>
            <div className="relative w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              {/* 50% threshold tick mark for Gravity Pulse */}
              <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-purple-300/70 z-10" />
              <div
                className={`h-full transition-all duration-150 ${
                  engine.overdriveGauge >= 100 || engine.overdriveActiveTimer > 0
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-500'
                    : engine.overdriveGauge >= 50
                    ? 'bg-gradient-to-r from-purple-500 to-amber-400'
                    : 'bg-gradient-to-r from-amber-600 to-amber-400'
                }`}
                style={{ width: `${Math.min(100, Math.round(engine.overdriveActiveTimer > 0 ? (engine.overdriveActiveTimer / 3.8) * 100 : engine.overdriveGauge))}%` }}
              />
            </div>
          </div>

          {/* Interactive Tactical Action Buttons */}
          <div className="flex flex-wrap justify-end items-center gap-1.5">
            <button
              onMouseDown={() => engine.startBlock()}
              onMouseUp={() => engine.stopBlock()}
              onMouseLeave={() => engine.stopBlock()}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                engine.isBlocking
                  ? 'bg-amber-500/30 border-amber-400 text-amber-200 scale-95 shadow-md shadow-amber-500/30'
                  : 'bg-slate-950/85 border-slate-700 text-slate-200 hover:border-amber-400/70'
              }`}
              title="按住格擋，受擊前 0.28 秒內觸發完美彈反（堡壘姿態 +0.1s）"
            >
              🛡️ 格擋 <span className="text-[10px] text-amber-400 ml-0.5">Shift/右鍵</span>
            </button>

            <button
              onClick={onDash}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                dashReady
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200 hover:bg-sky-500/30 shadow-md shadow-sky-500/20'
                  : 'bg-slate-950/70 border-slate-800 text-slate-500'
              }`}
              title="無敵幀閃避，閃過攻擊觸發子彈時間與回血"
            >
              💨 閃避 <span className="text-[10px] text-sky-300 ml-0.5">{dashReady ? 'Space' : `${engine.dashCooldown.toFixed(1)}s`}</span>
            </button>

            <button
              onClick={() => engine.triggerPrimaryAttack()}
              className="px-2.5 py-1.5 rounded-lg border bg-cyan-500/20 border-cyan-400 text-cyan-200 hover:bg-cyan-500/30 text-xs font-bold transition-all cursor-pointer"
              title="荒野亂鬥式瞄準攻擊（消耗 1 格彈藥，共 3 格自動回充）"
            >
              🔫 射擊 <span className="text-[10px] text-cyan-300 ml-0.5">{Math.floor(engine.ammo)}/3</span>
            </button>

            <button
              onClick={() => engine.triggerGravityPulse()}
              disabled={engine.overdriveGauge < 50 || engine.gravityPulseCooldown > 0}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                engine.overdriveGauge >= 50 && engine.gravityPulseCooldown <= 0
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200 hover:bg-purple-500/35 cursor-pointer shadow-md shadow-purple-500/30'
                  : 'bg-slate-950/70 border-slate-800 text-slate-500 cursor-not-allowed'
              }`}
              title="消耗 50% 過載槽：發射奇點重力場聚怪並觸發冰雷超導脆化"
            >
              🟣 重力 <span className="text-[10px] ml-0.5">{engine.gravityPulseCooldown > 0 ? `${engine.gravityPulseCooldown.toFixed(1)}s` : 'R'}</span>
            </button>

            <button
              onClick={() => engine.triggerOverdriveBurst()}
              disabled={engine.overdriveGauge < 100}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                engine.overdriveGauge >= 100
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 border-yellow-200 text-slate-950 animate-pulse cursor-pointer shadow-lg shadow-amber-500/40'
                  : 'bg-slate-950/70 border-slate-800 text-slate-500 cursor-not-allowed'
              }`}
              title="過載槽 100% 時發動星穹過載解放（無敵風暴 + 清彈幕）"
            >
              ⚡ 過載 <span className="text-[10px] ml-0.5">E/Q</span>
            </button>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
