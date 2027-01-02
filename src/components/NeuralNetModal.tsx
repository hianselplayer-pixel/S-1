/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { X, Brain, Globe, Sparkles, RotateCcw, Zap, Sliders, Bot } from 'lucide-react';
import {
  NN_ARCH,
  NN_INPUT_LABELS,
  NN_OUTPUT_LABELS,
  NeuralConfig,
  TrainingIntensity,
  sharedSerpentBrain,
} from '../game/neuralNet';

interface NeuralNetModalProps {
  config: NeuralConfig;
  onChangeConfig: (next: NeuralConfig) => void;
  onSyncGlobal: () => Promise<string>;
  onClose: () => void;
}

export const NeuralNetModal: React.FC<NeuralNetModalProps> = ({
  config,
  onChangeConfig,
  onSyncGlobal,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [syncMsg, setSyncMsg] = useState<string>('🌐 全球玩家共同訓練同一顆星穹巨蛇大腦');
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [, setRefreshTick] = useState<number>(0);

  // Render live 4-layer Neural Topology Graph (12 -> 16 -> 8 -> 4)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = now * 0.002;

      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.65);
      bg.addColorStop(0, '#0c1528');
      bg.addColorStop(1, '#040812');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const layerXs = [86, w * 0.37, w * 0.65, w - 92];
      const nodes: { x: number; y: number; act: number }[][] = [];

      for (let l = 0; l < NN_ARCH.length; l++) {
        const count = NN_ARCH[l];
        const col: { x: number; y: number; act: number }[] = [];
        const padY = 26;
        const usableH = h - padY * 2;
        for (let i = 0; i < count; i++) {
          const y = padY + (i / (count - 1)) * usableH;
          const rawAct = sharedSerpentBrain.lastActivations[l]?.[i] ?? 0;
          const pulseAct = rawAct !== 0 ? rawAct : Math.sin(t + l * 1.1 + i * 0.55) * 0.45;
          col.push({ x: layerXs[l], y, act: pulseAct });
        }
        nodes.push(col);
      }

      // Draw weighted synapses
      let ptr = 0;
      const weights = sharedSerpentBrain.weights;
      for (let l = 0; l < NN_ARCH.length - 1; l++) {
        const prev = nodes[l];
        const next = nodes[l + 1];
        for (let j = 0; j < next.length; j++) {
          ptr++; // bias
          for (let i = 0; i < prev.length; i++) {
            const wt = weights[ptr++] || 0;
            const mag = Math.min(1, Math.abs(wt) / 0.85);
            if (mag < 0.14) continue;
            ctx.strokeStyle =
              wt >= 0
                ? `rgba(34, 211, 238, ${(0.08 + mag * 0.42).toFixed(2)})`
                : `rgba(244, 63, 94, ${(0.08 + mag * 0.42).toFixed(2)})`;
            ctx.lineWidth = 0.6 + mag * 1.4;
            ctx.beginPath();
            ctx.moveTo(prev[i].x, prev[i].y);
            ctx.lineTo(next[j].x, next[j].y);
            ctx.stroke();
          }
        }
      }

      // Draw neurons + labels
      for (let l = 0; l < nodes.length; l++) {
        const col = nodes[l];
        for (let i = 0; i < col.length; i++) {
          const nd = col[i];
          const r = l === 3 ? 11 : l === 0 ? 7.5 : 6.5;
          const pos = nd.act >= 0;
          const intensity = Math.min(1, Math.abs(nd.act));

          ctx.fillStyle = pos
            ? `rgba(34, 211, 238, ${(0.25 + intensity * 0.75).toFixed(2)})`
            : `rgba(244, 63, 94, ${(0.25 + intensity * 0.75).toFixed(2)})`;
          ctx.strokeStyle = pos ? '#67e8f9' : '#fda4af';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(nd.x, nd.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (l === 0) {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 10px "Microsoft JhengHei", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(NN_INPUT_LABELS[i] || `I${i}`, nd.x - 12, nd.y + 3.5);
          } else if (l === 3) {
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 11px "Microsoft JhengHei", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`${NN_OUTPUT_LABELS[i]} ${(nd.act * 100).toFixed(0)}%`, nd.x + 15, nd.y + 4);
          }
        }
      }

      // Layer Headers
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('INPUT (12)', layerXs[0], 13);
      ctx.fillText('HIDDEN-1 (16)', layerXs[1], 13);
      ctx.fillText('HIDDEN-2 (8)', layerXs[2], 13);
      ctx.fillText('OUTPUT (4)', layerXs[3], 13);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleGlobalSync = async () => {
    setIsSyncing(true);
    try {
      const msg = await onSyncGlobal();
      setSyncMsg(msg);
      setRefreshTick((v) => v + 1);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleManualMutate = () => {
    sharedSerpentBrain.mutateWeights(config.intensity);
    sharedSerpentBrain.generation += 1;
    sharedSerpentBrain.saveLocal();
    setSyncMsg(`⚡ 已執行手動突變進化 → Gen #${sharedSerpentBrain.generation}`);
    setRefreshTick((v) => v + 1);
  };

  const handleReset = () => {
    sharedSerpentBrain.resetBrain();
    setSyncMsg('🔄 已重置本機神經網路權重');
    setRefreshTick((v) => v + 1);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-2 sm:p-5 select-none animate-in fade-in duration-150">
      <div className="w-full max-w-4xl max-h-[94dvh] flex flex-col rounded-2xl border border-cyan-500/40 bg-[#060b18] shadow-[0_0_40px_rgba(6,182,212,0.22)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-400/50 text-cyan-300">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                <span>全球共享神經網路 · 視覺化與訓練編輯器</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/50">
                  Gen #{sharedSerpentBrain.generation}
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">{syncMsg}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Live Neural Network Topology Canvas */}
          <div className="rounded-xl border border-cyan-500/30 bg-slate-950 overflow-hidden relative">
            <canvas ref={canvasRef} width={760} height={300} className="w-full h-[240px] sm:h-[290px] block" />
            <div className="absolute bottom-2 left-3 flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-300 bg-slate-950/80 px-2.5 py-1 rounded-lg border border-slate-800">
              <span className="text-cyan-300">● 正權重突觸</span>
              <span className="text-rose-400">● 負權重突觸</span>
              <span>最佳適應度: {sharedSerpentBrain.bestFitness.toFixed(1)}</span>
              <span>全球訓練局數: {sharedSerpentBrain.totalEpisodes}</span>
            </div>
          </div>

          {/* Controls Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left: Auto-Pilot & Training Mode */}
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                <Bot className="w-4 h-4" />
                <span>代打與全球訓練設定</span>
              </div>

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-100">開局自動啟用神經網路代打</div>
                  <div className="text-[10px] text-slate-400">由 AI 接管走位、閃避、射擊與出牌（局內隨時可切回手動）</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.autoPilotOnStart}
                  onChange={(e) => onChangeConfig({ ...config, autoPilotOnStart: e.target.checked })}
                  className="w-4 h-4 accent-cyan-400 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-100">開啟世界共享神經網路訓練</div>
                  <div className="text-[10px] text-slate-400">每段實戰評估適應度並進化權重，自動同步至全球雲端大腦</div>
                </div>
                <input
                  type="checkbox"
                  checked={config.trainingEnabled}
                  onChange={(e) => onChangeConfig({ ...config, trainingEnabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-400 cursor-pointer"
                />
              </label>

              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">訓練強度（突變探索幅度）</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as TrainingIntensity[]).map((lv) => (
                    <button
                      key={lv}
                      onClick={() => onChangeConfig({ ...config, intensity: lv })}
                      className={`py-1.5 rounded-lg text-xs font-black border transition-all cursor-pointer ${
                        config.intensity === lv
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {lv === 'low' ? '輕度 0.5x' : lv === 'medium' ? '標準 1.0x' : '狂暴 2.0x'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Hyperparameter Sliders & Global Sync */}
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <Sliders className="w-4 h-4" />
                <span>神經行為偏置與雲端同步</span>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>進攻激進度 (Aggression)</span>
                  <span className="font-mono text-cyan-300">{config.aggression.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.05"
                  value={config.aggression}
                  onChange={(e) => onChangeConfig({ ...config, aggression: parseFloat(e.target.value) })}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>彈幕閃避敏感度 (Dodge Bias)</span>
                  <span className="font-mono text-amber-300">{config.dodgeBias.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.05"
                  value={config.dodgeBias}
                  onChange={(e) => onChangeConfig({ ...config, dodgeBias: parseFloat(e.target.value) })}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  disabled={isSyncing}
                  onClick={handleGlobalSync}
                  className="flex-1 py-2 px-3 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isSyncing ? '同步中...' : '🌐 同步世界神經網路'}</span>
                </button>
                <button
                  onClick={handleManualMutate}
                  className="py-2 px-3 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/50 text-purple-200 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>突變一代</span>
                </button>
                <button
                  onClick={handleReset}
                  className="py-2 px-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-300 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
