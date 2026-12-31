/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Save, Download, Upload, Trash2, X, CheckCircle2, RotateCcw, Trophy, HardDrive } from 'lucide-react';
import {
  CareerStats,
  SaveDataBundle,
  SaveSlotSummary,
  formatSaveTime,
} from '../utils/saveSystem';

interface SaveModalProps {
  lastSavedAt: string;
  careerStats: CareerStats;
  slots: SaveSlotSummary[];
  hasActiveRun: boolean;
  isInGame: boolean;
  onManualSaveNow: () => void;
  onSaveSlot: (slotId: number) => void;
  onLoadSlot: (slotId: number) => void;
  onDeleteSlot: (slotId: number) => void;
  onExportJson: () => void;
  onImportJson: (text: string) => boolean;
  onResetAll: () => void;
  onClose: () => void;
}

export const SaveModal: React.FC<SaveModalProps> = ({
  lastSavedAt,
  careerStats,
  slots,
  hasActiveRun,
  isInGame,
  onManualSaveNow,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onExportJson,
  onImportJson,
  onResetAll,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const flash = (text: string, ok: boolean = true) => {
    setFeedback({ text, ok });
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result || ''));
      flash(ok ? '✅ 存檔匯入成功！資料已還原' : '❌ 檔案格式無效，請選擇正確的 JSON 存檔', ok);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 select-none">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-slate-900 border border-cyan-500/40 shadow-2xl shadow-cyan-950/50 p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-lg font-black text-slate-100">雲端感本地存檔管理系統</h2>
              <p className="text-xs text-slate-400">
                自動存檔已啟用 · 上次儲存：<span className="font-mono text-cyan-300">{formatSaveTime(lastSavedAt)}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-4 px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              feedback.ok
                ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                : 'bg-red-950/70 border-red-500/50 text-red-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Quick Auto-Save & File Backup Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
          <button
            onClick={() => {
              onManualSaveNow();
              flash(isInGame ? '✅ 已立即儲存戰場進度與帳號資料！' : '✅ 已立即儲存帳號資料！');
            }}
            className="py-2.5 px-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isInGame ? '立即儲存戰場進度' : '立即手動存檔'}</span>
          </button>

          <button
            onClick={() => {
              onExportJson();
              flash('✅ 已匯出 JSON 存檔備份檔！');
            }}
            className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>匯出 JSON 備份</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-emerald-400" />
            <span>匯入 JSON 存檔</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* Career Stats Summary */}
        <div className="mb-5 p-3.5 rounded-xl bg-slate-950/75 border border-slate-800">
          <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5 mb-2.5">
            <Trophy className="w-3.5 h-3.5" /> 生涯累積戰績（自動持久化）
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
            <div className="bg-slate-900/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">最高分</div>
              <div className="text-xs font-mono font-bold text-amber-300">{careerStats.bestScore.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">總擊殺</div>
              <div className="text-xs font-mono font-bold text-cyan-300">{careerStats.totalKills.toLocaleString()}</div>
            </div>
            <div className="bg-slate-900/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">出擊次數</div>
              <div className="text-xs font-mono font-bold text-slate-200">{careerStats.totalRuns}</div>
            </div>
            <div className="bg-slate-900/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">通關次數</div>
              <div className="text-xs font-mono font-bold text-emerald-400">{careerStats.totalVictories}</div>
            </div>
            <div className="bg-slate-900/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">元素反應</div>
              <div className="text-xs font-mono font-bold text-fuchsia-300">{careerStats.totalReactions}</div>
            </div>
            <div className="bg-slate-900/80 rounded-lg p-2">
              <div className="text-[10px] text-slate-400">中繼佔領</div>
              <div className="text-xs font-mono font-bold text-sky-300">{careerStats.totalRelays}</div>
            </div>
          </div>
        </div>

        {/* 3 Manual Save Slots */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-300">手動存檔槽（支援儲存目前戰場進度）</span>
            {hasActiveRun && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                含中斷續玩存檔
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2.5">
            {slots.map((slot) => (
              <div
                key={slot.slotId}
                className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div>
                  <div className="text-xs font-black text-slate-100 flex items-center gap-2">
                    <span>存檔槽 #{slot.slotId}</span>
                    {!slot.empty && slot.hasActiveRun && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono">
                        戰役中 · 第{slot.activeRunStage}關 波次{slot.activeRunWave}
                      </span>
                    )}
                  </div>
                  {slot.empty ? (
                    <div className="text-[11px] text-slate-500 mt-0.5">空槽位 — 尚未寫入資料</div>
                  ) : (
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex flex-wrap gap-3">
                      <span>已解鎖第 {slot.unlockedStage} 大關</span>
                      <span>零件 {slot.scrapCount}</span>
                      <span>最高分 {slot.bestScore?.toLocaleString()}</span>
                      <span className="text-slate-500">{formatSaveTime(slot.savedAt)}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      onSaveSlot(slot.slotId);
                      flash(`✅ 已寫入存檔槽 #${slot.slotId}`);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-200 text-xs font-bold cursor-pointer"
                  >
                    存入
                  </button>
                  <button
                    disabled={slot.empty}
                    onClick={() => {
                      onLoadSlot(slot.slotId);
                      flash(`✅ 已讀取存檔槽 #${slot.slotId}`);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-35 border border-amber-500/50 text-amber-200 text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                  >
                    讀取
                  </button>
                  <button
                    disabled={slot.empty}
                    onClick={() => {
                      onDeleteSlot(slot.slotId);
                      flash(`🗑️ 已清除存檔槽 #${slot.slotId}`);
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/50 disabled:opacity-35 border border-slate-700 text-slate-400 hover:text-red-300 cursor-pointer disabled:cursor-not-allowed"
                    title="刪除此槽位"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Danger Zone: Reset */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500">所有資料儲存在本機瀏覽器 localStorage，並可隨時匯出 JSON 檔案備份。</span>
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-2.5 py-1 rounded-lg text-[11px] text-red-400 hover:bg-red-950/60 border border-red-900/60 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> 重置全部資料
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  flash('🔄 已重置所有存檔資料');
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-600 text-white cursor-pointer"
              >
                確認重置
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 rounded-lg text-[11px] bg-slate-800 text-slate-300 cursor-pointer"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
