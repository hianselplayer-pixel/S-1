/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { Save, Download, Upload, Trash2, X, CheckCircle2, RotateCcw, Trophy, HardDrive, Cloud, LogOut, RefreshCw, Smartphone } from 'lucide-react';
import {
  CareerStats,
  SaveDataBundle,
  SaveSlotSummary,
  formatSaveTime,
} from '../utils/saveSystem';
import { CloudUser, isCloudConfigured } from '../utils/cloudSync';

interface SaveModalProps {
  lastSavedAt: string;
  careerStats: CareerStats;
  slots: SaveSlotSummary[];
  hasActiveRun: boolean;
  isInGame: boolean;
  cloudUser: CloudUser | null;
  cloudSyncStatus: string;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onGoogleLogin: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onForceCloudSync: () => Promise<void>;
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
  cloudUser,
  cloudSyncStatus,
  canInstallPwa,
  onInstallPwa,
  onGoogleLogin,
  onEmailLogin,
  onEmailSignUp,
  onLogout,
  onForceCloudSync,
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
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const cloudReady = isCloudConfigured();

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

        {/* Cloud Account Binding & Cross-Device Sync + Offline PWA Install */}
        <div className="mb-5 p-4 rounded-xl bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/40 border border-cyan-500/40">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Cloud className={`w-4 h-4 ${cloudUser ? 'text-emerald-400' : 'text-cyan-400'}`} />
              <span className="text-xs font-black text-slate-100">跨裝置帳號雲端同步（手機 ↔ 電腦進度一致）</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-cyan-300">
              {cloudSyncStatus}
            </span>
          </div>

          {cloudUser ? (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 p-3 rounded-lg border border-emerald-500/30">
              <div className="text-xs">
                <div className="font-bold text-emerald-300">
                  ✅ 已綁定：{cloudUser.displayName || cloudUser.email || '星穹指揮官'}
                </div>
                {cloudUser.email && <div className="text-[11px] font-mono text-slate-400">{cloudUser.email}</div>}
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={authBusy}
                  onClick={async () => {
                    setAuthBusy(true);
                    try {
                      await onForceCloudSync();
                      flash('✅ 已完成雲端雙向同步！');
                    } catch (err: any) {
                      flash(`❌ 同步失敗：${err?.message || '請確認網路連線'}`, false);
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${authBusy ? 'animate-spin' : ''}`} />
                  <span>立即同步</span>
                </button>
                <button
                  disabled={authBusy}
                  onClick={async () => {
                    await onLogout();
                    flash('已登出雲端帳號（本機存檔仍保留）');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>登出</span>
                </button>
              </div>
            </div>
          ) : cloudReady ? (
            <div className="flex flex-col gap-2.5">
              <button
                disabled={authBusy}
                onClick={async () => {
                  setAuthBusy(true);
                  try {
                    await onGoogleLogin();
                    flash('✅ Google 帳號綁定成功！進度已自動雲端同步');
                  } catch (err: any) {
                    flash(`❌ Google 登入失敗：${err?.message || '請重試'}`, false);
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-white hover:bg-slate-100 text-slate-900 font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                <span>🔐 使用 Google 帳號一鍵綁定並同步存檔</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Email 信箱"
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 select-text"
                />
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="密碼（至少 6 碼）"
                  className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 select-text"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={authBusy || !emailInput || passwordInput.length < 6}
                  onClick={async () => {
                    setAuthBusy(true);
                    try {
                      await onEmailLogin(emailInput, passwordInput);
                      flash('✅ Email 登入成功！已同步雲端存檔');
                    } catch (err: any) {
                      flash(`❌ 登入失敗：${err?.message || '帳號或密碼錯誤'}`, false);
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 border border-cyan-400/60 text-cyan-200 text-xs font-bold cursor-pointer"
                >
                  Email 登入
                </button>
                <button
                  disabled={authBusy || !emailInput || passwordInput.length < 6}
                  onClick={async () => {
                    setAuthBusy(true);
                    try {
                      await onEmailSignUp(emailInput, passwordInput);
                      flash('✅ 註冊並綁定成功！本機進度已備份至雲端');
                    } catch (err: any) {
                      flash(`❌ 註冊失敗：${err?.message || '請確認格式'}`, false);
                    } finally {
                      setAuthBusy(false);
                    }
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 border border-amber-400/60 text-amber-200 text-xs font-bold cursor-pointer"
                >
                  註冊新帳號並綁定
                </button>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-amber-200/90 bg-amber-950/30 border border-amber-500/30 rounded-lg p-2.5">
              ⏳ 目前為離線本機模式（尚未連結 Firebase 專案金鑰），完成 Firebase 部署後即可在此一鍵綁定 Google／Email 跨裝置同步。
            </div>
          )}

          {/* Install as Native-Like Offline App (PWA) */}
          <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>支援安裝成手機／電腦獨立軟體，無網路也能離線隨開隨玩！</span>
            </div>
            {canInstallPwa ? (
              <button
                onClick={onInstallPwa}
                className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer shadow"
              >
                📲 立即下載安裝成軟體
              </button>
            ) : (
              <span className="text-[10px] text-slate-400 font-mono">
                iOS：點「分享」➔ 加入主畫面｜Android/電腦：瀏覽器網址列安裝圖示
              </span>
            )}
          </div>
        </div>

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
