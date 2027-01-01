/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  Zap,
  Shield,
  Crosshair,
  Flame,
  Award,
  ChevronRight,
  RefreshCw,
  Box,
  Disc,
  Snowflake,
  Hexagon,
  CheckCircle,
  Plus,
  Radio,
  Star,
} from 'lucide-react';
import { GachaInventory, Rarity, RARITY_CONFIG, SerpentAvatar, Talisman } from '../types/gacha';
import {
  SERPENT_AVATARS,
  TALISMANS,
  calculateCombatPower,
  computeOptimalTalismanLoadout,
  getCombinedGachaStats,
  getCombinedHexStats,
  getTalismanProfile,
} from '../game/gachaCatalog';
import { sound } from '../utils/audio';

interface GachaModalProps {
  inventory: GachaInventory;
  scrapCount: number;
  onUpdateInventory: (updater: (prev: GachaInventory) => GachaInventory) => void;
  onDeductScrap: (amount: number) => boolean;
  onAddScrap: (amount: number) => void;
  onClose: () => void;
}

export const GachaModal: React.FC<GachaModalProps> = ({
  inventory,
  scrapCount,
  onUpdateInventory,
  onDeductScrap,
  onAddScrap,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'ROLL' | 'ARMORY'>('ROLL');
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [wheelPhaseText, setWheelPhaseText] = useState<string>('✨ 星穹已就緒 · 點擊召喚伸手摘星');
  const [wheelColor, setWheelColor] = useState<string>('#38bdf8');
  const [wheelBurst, setWheelBurst] = useState<boolean>(false);
  const [wheelHighlightItem, setWheelHighlightItem] = useState<{ name: string; rarity: Rarity; isAvatar: boolean } | null>(null);
  const [autoEquipMsg, setAutoEquipMsg] = useState<string | null>(null);
  const [pullResults, setPullResults] = useState<Array<{ item: SerpentAvatar | Talisman; isNew: boolean; level: number }>>([]);

  const rollTimerRef = useRef<number | null>(null);
  const starCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const renderStarBadges = (level: number) => {
    const capped = Math.min(5, Math.max(1, level));
    return (
      <span className="inline-flex items-center gap-0.5 text-amber-300 font-mono font-black">
        {Array.from({ length: capped }).map((_, idx) => (
          <Star key={idx} className="w-3 h-3 fill-amber-300 text-amber-300" />
        ))}
        {level > 5 && <span className="text-[10px] text-amber-200">+{level - 5}</span>}
        <span className="text-[10px] ml-0.5">★{level}</span>
      </span>
    );
  };

  const handleAutoEquipBest = () => {
    const best = computeOptimalTalismanLoadout(inventory, MAX_TALISMAN_SLOTS);
    if (best.equippedTalismans.length === 0) return;
    onUpdateInventory((prev) => ({
      ...prev,
      equippedTalismans: best.equippedTalismans,
    }));
    sound.playLevelUp();
    const comboNames = best.activeCombos.map((c) => c.name.replace(/^.*?：/, '')).slice(0, 3).join('、');
    setAutoEquipMsg(
      `🤖 已自動配裝最強組合！有效火力 ×${best.effectiveDpsMult.toFixed(2)} · 啟動 ${best.activeCombos.length} 條連鎖符文${comboNames ? `（${comboNames}）` : ''}`
    );
  };

  const totalCP = calculateCombatPower(inventory);
  const combinedStats = getCombinedGachaStats(inventory);

  const PULL_COST_1X = 50;
  const PULL_COST_10X = 450;
  const MAX_TALISMAN_SLOTS = 6;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rollTimerRef.current) cancelAnimationFrame(rollTimerRef.current);
    };
  }, []);

  // Idle twinkling nebula canvas when not actively rolling
  useEffect(() => {
    if (isRolling || activeTab !== 'ROLL') return;
    const canvas = starCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;
    const bgStars = Array.from({ length: 58 }, (_, i) => ({
      x: ((i * 97) % 520),
      y: ((i * 61) % 256),
      r: 0.8 + (i % 3) * 0.65,
      phase: i * 0.7,
    }));
    const drawIdle = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = now * 0.001;
      const bgGrad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.65);
      bgGrad.addColorStop(0, '#0f172a');
      bgGrad.addColorStop(0.55, '#070b1a');
      bgGrad.addColorStop(1, '#02040c');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      for (const s of bgStars) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.8 + s.phase));
        ctx.fillStyle = `rgba(186, 230, 253, ${tw})`;
        ctx.beginPath();
        ctx.arc((s.x / 520) * w, (s.y / 256) * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle breathing constellation ring in center
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(t * 0.25);
      ctx.strokeStyle = `${wheelColor}55`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 62 + Math.sin(t * 2) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      rafId = requestAnimationFrame(drawIdle);
    };
    rafId = requestAnimationFrame(drawIdle);
    return () => cancelAnimationFrame(rafId);
  }, [isRolling, activeTab, wheelColor]);

  const handleRoll = (count: 1 | 10) => {
    const cost = count === 1 ? PULL_COST_1X : PULL_COST_10X;
    if (scrapCount < cost) {
      sound.playHitSound();
      return;
    }
    onDeductScrap(cost);

    const allAvatars = Object.values(SERPENT_AVATARS);
    const allTalismans = Object.values(TALISMANS);
    const pool = [...allAvatars, ...allTalismans];

    // 1. Pre-roll all drops
    const rawDrops: Array<SerpentAvatar | Talisman> = [];
    for (let i = 0; i < count; i++) {
      const rand = Math.random();
      let chosen: SerpentAvatar | Talisman;
      if (rand < 0.06) {
        const urPool = pool.filter((p) => p.rarity === 'UR');
        chosen = urPool[Math.floor(Math.random() * urPool.length)];
      } else if (rand < 0.28) {
        const ssrPool = pool.filter((p) => p.rarity === 'SSR');
        chosen = ssrPool[Math.floor(Math.random() * ssrPool.length)];
      } else if (rand < 0.68 || (count === 10 && i === count - 1 && !rawDrops.some((d) => d.rarity !== 'R'))) {
        const srPool = pool.filter((p) => p.rarity === 'SR');
        chosen = srPool[Math.floor(Math.random() * srPool.length)];
      } else {
        const rPool = pool.filter((p) => p.rarity === 'R');
        chosen = rPool[Math.floor(Math.random() * rPool.length)];
      }
      rawDrops.push(chosen);
    }

    // 2. Guarantee the RAREST pull is ALWAYS the LAST star! (最後一顆永遠是本次最稀有！)
    const rarityRank: Record<Rarity, number> = { R: 1, SR: 2, SSR: 3, UR: 4 };
    let rarestIdx = 0;
    for (let i = 1; i < rawDrops.length; i++) {
      if (rarityRank[rawDrops[i].rarity] > rarityRank[rawDrops[rarestIdx].rarity]) {
        rarestIdx = i;
      }
    }
    const orderedDrops = [...rawDrops];
    const [rarestDrop] = orderedDrops.splice(rarestIdx, 1);
    orderedDrops.push(rarestDrop);

    const bestRarity = rarestDrop.rarity;

    setIsRolling(true);
    setPullResults([]);
    setWheelBurst(false);
    setWheelHighlightItem(null);
    setWheelColor('#38bdf8');
    setWheelPhaseText('🌠 穿越星海 · 正在摘取命運星辰...');
    sound.playLevelUp();

    const startTime = performance.now();
    const duration = count === 1 ? (bestRarity === 'UR' ? 2800 : 2100) : (bestRarity === 'UR' ? 3900 : 3300);

    // Prepare star burst particle pool for 60fps canvas theater
    const sparks: Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number }> = [];
    const shockwaves: Array<{ x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string }> = [];
    const pluckedStars = new Set<number>();

    const spawnBurst = (x: number, y: number, color: string, countSparks: number, maxR: number) => {
      shockwaves.push({ x, y, r: 8, maxR, life: 0.45, maxLife: 0.45, color });
      for (let k = 0; k < countSparks; k++) {
        const a = (k / countSparks) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 70 + Math.random() * 240;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color,
          size: 2 + Math.random() * 3.5,
        });
      }
    };

    const drawFourPointStar = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, glow: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = glow;
      ctx.shadowBlur = r * 1.4;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.28;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let lastNow = startTime;
    const animateStarPluck = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / duration);

      const canvas = starCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const cx = w / 2;
          const cy = h / 2;
          const t = elapsed * 0.001;

          // Deep cosmic warp background
          ctx.fillStyle = 'rgba(3, 7, 20, 0.34)';
          ctx.fillRect(0, 0, w, h);

          // Speed warp starlight lines radiating from center
          ctx.save();
          ctx.strokeStyle = p > 0.65 && bestRarity === 'UR'
            ? `hsla(${(elapsed * 0.45) % 360}, 95%, 68%, 0.45)`
            : p > 0.65 && bestRarity === 'SSR'
            ? 'rgba(250, 204, 21, 0.42)'
            : 'rgba(125, 211, 252, 0.28)';
          ctx.lineWidth = 1.4;
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2 + t * 0.6;
            const r1 = 30 + ((t * 280 + i * 37) % 190);
            const r2 = r1 + 26 + p * 35;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
            ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
            ctx.stroke();
          }
          ctx.restore();

          // Orbiting plucked star constellation row at top/bottom for 10-pull
          const leadCount = orderedDrops.length - 1;
          const leadEndP = count === 1 ? 0.0 : 0.56;

          for (let i = 0; i < leadCount; i++) {
            const item = orderedDrops[i];
            const itemCol = RARITY_CONFIG[item.rarity].color;
            const starStartP = (i / leadCount) * (leadEndP * 0.85);
            const starLandP = starStartP + 0.14;
            const slotX = 46 + (i / Math.max(1, leadCount - 1)) * (w - 92);
            const slotY = h - 34;

            if (p >= starStartP && p < starLandP) {
              const sp = (p - starStartP) / (starLandP - starStartP);
              const sx = (i % 2 === 0 ? -20 : w + 20) + (slotX - (i % 2 === 0 ? -20 : w + 20)) * sp;
              const sy = -15 + (slotY + 15) * (sp * sp);
              // Shooting comet tail
              ctx.strokeStyle = itemCol;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(sx - (slotX - cx) * 0.18, sy - 24);
              ctx.stroke();
              drawFourPointStar(ctx, sx, sy, 11, itemCol, itemCol);
            } else if (p >= starLandP) {
              if (!pluckedStars.has(i)) {
                pluckedStars.add(i);
                spawnBurst(slotX, slotY, itemCol, 10, 42);
                sound.playPickup();
              }
              // Plucked mini-star resting in constellation bar
              drawFourPointStar(ctx, slotX, slotY, 9 + Math.sin(t * 6 + i) * 1.2, itemCol, itemCol);
            }
          }

          // THE GRAND FINALE: LAST STAR = RAREST PULL!
          const finaleStartP = count === 1 ? 0.08 : 0.54;
          if (p >= finaleStartP) {
            const fp = Math.min(1, (p - finaleStartP) / (1 - finaleStartP));
            const isUR = bestRarity === 'UR';
            const isSSR = bestRarity === 'SSR';
            const urEvolved = isUR && fp >= 0.52;
            const hue = (elapsed * 0.55) % 360;
            const finalCol = urEvolved
              ? `hsl(${hue}, 95%, 64%)`
              : isUR
              ? '#facc15' // UR Fakeout Gold Star before shattering into Rainbow!
              : RARITY_CONFIG[bestRarity].color;

            // Star arcs dramatically from top-right sky down to exact center (cx, cy)
            const moveP = Math.min(1, fp / 0.55);
            const easeOut = 1 - Math.pow(1 - moveP, 3);
            const sx = w * 0.88 + (cx - w * 0.88) * easeOut;
            const sy = 14 + (cy - 14) * easeOut - Math.sin(moveP * Math.PI) * 32;

            // Blazing comet trail while descending
            if (moveP < 0.98) {
              const tailGrad = ctx.createLinearGradient(sx, sy, sx + 120, sy - 75);
              tailGrad.addColorStop(0, finalCol);
              tailGrad.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.strokeStyle = tailGrad;
              ctx.lineWidth = isUR || isSSR ? 9 : 6;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(sx + 120, sy - 75);
              ctx.stroke();
            }

            // Trigger Supernova Burst when star reaches center / evolves!
            if (fp >= 0.52 && !pluckedStars.has(999)) {
              pluckedStars.add(999);
              spawnBurst(cx, cy, finalCol, isUR ? 48 : isSSR ? 34 : 22, isUR ? 240 : 170);
              setWheelBurst(true);
              sound.playLoopResonance();
            }

            // Giant Radiant Lens Flare Cross on SSR / UR finale!
            if (fp >= 0.52 && (isSSR || isUR)) {
              const flareScale = Math.min(1, (fp - 0.52) / 0.25);
              ctx.save();
              ctx.translate(cx, cy);
              ctx.strokeStyle = finalCol;
              ctx.globalAlpha = 0.75 * flareScale;
              ctx.lineWidth = isUR ? 5 : 3.5;
              ctx.beginPath();
              ctx.moveTo(-w * 0.45 * flareScale, 0);
              ctx.lineTo(w * 0.45 * flareScale, 0);
              ctx.moveTo(0, -h * 0.45 * flareScale);
              ctx.lineTo(0, h * 0.45 * flareScale);
              ctx.stroke();
              // Expanding prismatic aura rings
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(0, 0, 44 + Math.sin(t * 14) * 6, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            const starSize = fp < 0.52 ? 16 + fp * 24 : 28 + Math.sin(t * 16) * 4;
            drawFourPointStar(ctx, sx, sy, starSize, finalCol, finalCol);

            // Live status text synced with finale
            setWheelColor(finalCol);
            if (urEvolved) {
              setWheelPhaseText(`🌈 摘星破界！！最後一顆爆發【UR】虹彩創世星！！`);
            } else if (isUR) {
              setWheelPhaseText('✨ 最後一顆巨星墜落...金光出現裂痕？！');
            } else if (isSSR && fp >= 0.52) {
              setWheelPhaseText('⭐ 摘星成功！！最後一顆綻放【SSR】黃金超新星！！');
            } else if (fp >= 0.52) {
              setWheelPhaseText(`🌟 最後一顆星辰摘取完成 · 【${bestRarity}】降臨！`);
            }
          }

          // Update & draw shockwaves
          for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.life -= dt;
            if (sw.life <= 0) {
              shockwaves.splice(i, 1);
              continue;
            }
            const sp = 1 - sw.life / sw.maxLife;
            ctx.strokeStyle = sw.color;
            ctx.globalAlpha = 1 - sp;
            ctx.lineWidth = 3 * (1 - sp) + 1;
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * sp, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Update & draw starlight sparks
          for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life -= dt;
            if (s.life <= 0) {
              sparks.splice(i, 1);
              continue;
            }
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vx *= 0.94;
            s.vy *= 0.94;
            ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
      }

      if (p < 1) {
        rollTimerRef.current = requestAnimationFrame(animateStarPluck);
      } else {
        const results: Array<{ item: SerpentAvatar | Talisman; isNew: boolean; level: number }> = [];
        onUpdateInventory((prev) => {
          const newOwnedAvatars = new Set(prev.ownedAvatars);
          const newOwnedTalismans = new Set(prev.ownedTalismans);
          const newLevels = { ...prev.talismanLevels };

          for (const chosen of orderedDrops) {
            const isAvatar = 'skinStyle' in chosen;
            if (isAvatar) {
              const isNew = !newOwnedAvatars.has(chosen.id);
              newOwnedAvatars.add(chosen.id);
              results.push({ item: chosen, isNew, level: 1 });
            } else {
              const isNew = !newOwnedTalismans.has(chosen.id);
              newOwnedTalismans.add(chosen.id);
              newLevels[chosen.id] = (newLevels[chosen.id] || 0) + 1;
              results.push({ item: chosen, isNew, level: newLevels[chosen.id] });
            }
          }

          return {
            ...prev,
            ownedAvatars: Array.from(newOwnedAvatars),
            ownedTalismans: Array.from(newOwnedTalismans),
            talismanLevels: newLevels,
            pityCounter: prev.pityCounter + count,
          };
        });

        setIsRolling(false);
        setWheelHighlightItem({ name: rarestDrop.name, rarity: rarestDrop.rarity, isAvatar: 'skinStyle' in rarestDrop });
        setWheelColor(RARITY_CONFIG[bestRarity].color);
        setWheelPhaseText(`👑 壓軸最稀有星辰：【${bestRarity}】${rarestDrop.name}`);
        setPullResults(results);
        sound.playBossDeath();
      }
    };

    rollTimerRef.current = requestAnimationFrame(animateStarPluck);
  };

  const handleEquipAvatar = (avatarId: string) => {
    onUpdateInventory((prev) => ({
      ...prev,
      equippedAvatar: avatarId,
    }));
    sound.playPickup();
  };

  const handleToggleTalisman = (talismanId: string) => {
    onUpdateInventory((prev) => {
      const idx = prev.equippedTalismans.indexOf(talismanId);
      if (idx !== -1) {
        // Unequip one instance
        const next = [...prev.equippedTalismans];
        next.splice(idx, 1);
        return { ...prev, equippedTalismans: next };
      }
      if (prev.equippedTalismans.length >= MAX_TALISMAN_SLOTS) {
        // Replace first
        return {
          ...prev,
          equippedTalismans: [...prev.equippedTalismans.slice(1), talismanId],
        };
      }
      return {
        ...prev,
        equippedTalismans: [...prev.equippedTalismans, talismanId],
      };
    });
    sound.playPickup();
  };

  const handleRemoveTalismanAt = (slotIdx: number) => {
    onUpdateInventory((prev) => {
      const next = [...prev.equippedTalismans];
      next.splice(slotIdx, 1);
      return { ...prev, equippedTalismans: next };
    });
    sound.playPickup();
  };

  const currentAvatar = SERPENT_AVATARS[inventory.equippedAvatar] || SERPENT_AVATARS.vanguard_striker;
  const avatarRarityConfig = RARITY_CONFIG[currentAvatar.rarity];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-slate-950/85 backdrop-blur-md select-none animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div
              className="p-2 rounded-xl border"
              style={{
                borderColor: avatarRarityConfig.border,
                backgroundColor: avatarRarityConfig.bg,
                color: avatarRarityConfig.color,
              }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-100 flex items-center gap-2">
                <span>量子軍備庫 · 輪盤召喚</span>
                <span
                  className="text-xs px-2.5 py-0.5 rounded-full font-mono font-bold"
                  style={{
                    backgroundColor: avatarRarityConfig.bg,
                    color: avatarRarityConfig.color,
                    border: `1px solid ${avatarRarityConfig.border}`,
                  }}
                >
                  CP: {totalCP}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                抽取高階作戰巨蛇機型與遠古幾何護符，重複抽取直接突破升星，自由換裝大幅強化！
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs font-mono text-amber-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="font-bold">{scrapCount}</span>
              <span className="text-slate-500 text-[10px]">零件</span>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigator */}
        <div className="flex items-center px-6 pt-3 border-b border-slate-800/80 bg-slate-950/20 gap-3">
          <button
            onClick={() => setActiveTab('ROLL')}
            className={`pb-3 px-3 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'ROLL'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />
            <span>量子滾輪抽取</span>
          </button>

          <button
            onClick={() => setActiveTab('ARMORY')}
            className={`pb-3 px-3 text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'ARMORY'
                ? 'border-cyan-400 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Shield className="w-4 h-4 text-emerald-400" />
            <span>裝備與外觀庫 ({inventory.ownedAvatars.length} 機型 · 6 護符欄位)</span>
          </button>
        </div>

        {/* Body View Area */}
        <div className="flex-1 p-5 overflow-y-auto space-y-6">
          {activeTab === 'ROLL' && (
            <div className="flex flex-col items-center">
              {/* Rarity Level Legend Bar */}
              <div className="flex items-center gap-2 sm:gap-4 mb-4 text-[11px] font-mono">
                {(['R', 'SR', 'SSR', 'UR'] as Rarity[]).map((r) => {
                  const cfg = RARITY_CONFIG[r];
                  return (
                    <div
                      key={r}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-bold"
                      style={{
                        borderColor: cfg.border + '99',
                        backgroundColor: cfg.bg,
                        color: cfg.color,
                      }}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cfg.color }} />
                      <span>{cfg.label}</span>
                    </div>
                  );
                })}
              </div>

              {/* Spinning Reel Machine Frame */}
              <div className="relative w-full max-w-xl p-5 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 border-2 border-cyan-500/40 rounded-2xl shadow-[0_0_35px_rgba(6,182,212,0.15)] overflow-hidden">
                <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800 text-xs font-mono text-cyan-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                    QUANTUM REEL MATRIX
                  </span>
                  <span>SSR 保底推進: {inventory.pityCounter % 10}/10</span>
                </div>

                {/* Cosmic Star-Plucking Summon Theater (星穹摘星動畫・最後一顆必為本次最稀有!) */}
                <div
                  className="relative h-64 w-full bg-slate-950 rounded-xl border flex flex-col items-center justify-center overflow-hidden transition-all duration-300"
                  style={{
                    borderColor: wheelColor,
                    boxShadow: wheelBurst ? `inset 0 0 46px ${wheelColor}55, 0 0 32px ${wheelColor}66` : `inset 0 0 22px ${wheelColor}22`,
                  }}
                >
                  <canvas
                    ref={starCanvasRef}
                    width={540}
                    height={256}
                    className="w-full h-full block"
                  />

                  {/* Center Finale Reveal Pill (shown right after the final rarest star lands) */}
                  {wheelHighlightItem && !isRolling && (
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 animate-in zoom-in duration-300"
                    >
                      <div
                        className="px-5 py-3 rounded-2xl bg-slate-950/88 backdrop-blur-md border-2 flex flex-col items-center text-center shadow-2xl"
                        style={{
                          borderColor: RARITY_CONFIG[wheelHighlightItem.rarity].border,
                          boxShadow: `0 0 28px ${RARITY_CONFIG[wheelHighlightItem.rarity].glow}`,
                        }}
                      >
                        <span className="text-[10px] font-black tracking-widest text-amber-300 mb-1">
                          👑 最後一顆 · 本次最稀有星辰
                        </span>
                        <span
                          className="text-xs font-black px-2.5 py-0.5 rounded font-mono text-slate-950 mb-1"
                          style={{ backgroundColor: RARITY_CONFIG[wheelHighlightItem.rarity].color }}
                        >
                          {wheelHighlightItem.rarity}
                        </span>
                        <span className="text-base font-black text-white">{wheelHighlightItem.name}</span>
                      </div>
                    </div>
                  )}

                  {/* Live Phase Status Banner */}
                  <div
                    className="absolute bottom-2 px-3 py-0.5 rounded-full bg-slate-950/90 border text-[11px] font-bold z-20"
                    style={{ borderColor: `${wheelColor}88`, color: wheelColor }}
                  >
                    {wheelPhaseText}
                  </div>
                </div>

                {/* Roll Action Buttons */}
                <div className="flex items-center justify-center gap-4 mt-5">
                  <button
                    disabled={isRolling}
                    onClick={() => handleRoll(1)}
                    className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 font-bold text-sm text-slate-200 flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-[1.02] cursor-pointer disabled:opacity-50"
                  >
                    <span>單次召喚</span>
                    <span className="text-[10px] text-amber-400 font-mono">消耗 {PULL_COST_1X} 零件</span>
                  </button>

                  <button
                    disabled={isRolling}
                    onClick={() => handleRoll(10)}
                    className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 font-bold text-sm text-slate-950 flex flex-col items-center justify-center gap-0.5 transition-all hover:scale-[1.02] shadow-lg shadow-cyan-500/25 cursor-pointer disabled:opacity-50"
                  >
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 fill-slate-950" />
                      十連召喚 (必得SR以上)
                    </span>
                    <span className="text-[10px] text-slate-900 font-mono font-extrabold">
                      消耗 {PULL_COST_10X} 零件
                    </span>
                  </button>
                </div>
              </div>

              {/* Display Pull Results */}
              {pullResults.length > 0 && (
                <div className="w-full mt-6 p-4 rounded-xl bg-slate-950/70 border border-slate-800 animate-in fade-in duration-300">
                  <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center justify-between">
                    <span>本次召喚收穫：</span>
                    <span className="text-xs text-cyan-400 font-mono">重複護符已自動升星突破！</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {pullResults.map((res, idx) => {
                      const cfg = RARITY_CONFIG[res.item.rarity];
                      const isAvatar = 'skinStyle' in res.item;
                      const isRarestFinale = idx === pullResults.length - 1;

                      return (
                        <div
                          key={idx}
                          className={`p-3 rounded-xl border-2 flex flex-col items-center text-center relative transition-all hover:scale-105 ${
                            isRarestFinale ? 'ring-2 ring-amber-300/80' : ''
                          }`}
                          style={{
                            borderColor: cfg.border,
                            backgroundColor: cfg.bg,
                            boxShadow: isRarestFinale ? `0 0 22px ${cfg.glow}` : `0 0 12px ${cfg.glow}`,
                          }}
                        >
                          {isRarestFinale && (
                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black whitespace-nowrap shadow">
                              👑 壓軸最稀有
                            </span>
                          )}
                          <div className="flex items-center justify-between w-full mb-1">
                            <span
                              className="text-[9px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                              style={{ backgroundColor: cfg.color }}
                            >
                              {res.item.rarity}
                            </span>
                            {!isAvatar && renderStarBadges(res.level)}
                          </div>
                          <span className="text-xs font-bold text-slate-100 line-clamp-1">{res.item.name}</span>
                          <span className="text-[10px] text-slate-400 mt-1 font-mono">CP +{res.item.combatPower}</span>
                          <span className="text-[9px] mt-0.5 font-bold" style={{ color: cfg.color }}>
                            {isAvatar ? '巨蛇機型' : res.isNew ? '✨ 新護符' : '⭐ 升星強化'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'ARMORY' && (
            <div className="space-y-6">
              {/* Active Loadout Banner */}
              <div
                className="p-4 rounded-2xl border-2 flex flex-col sm:flex-row items-center justify-between gap-4 transition-all"
                style={{
                  borderColor: avatarRarityConfig.border,
                  backgroundColor: avatarRarityConfig.bg,
                  boxShadow: `0 0 25px ${avatarRarityConfig.glow}`,
                }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center border-2 shadow-lg"
                    style={{
                      borderColor: currentAvatar.color,
                      backgroundColor: currentAvatar.color + '25',
                    }}
                  >
                    <Hexagon className="w-8 h-8" style={{ color: currentAvatar.color }} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="text-xs font-black px-2 py-0.5 rounded text-slate-950 font-mono"
                        style={{ backgroundColor: avatarRarityConfig.color }}
                      >
                        {currentAvatar.rarity}
                      </span>
                      <h3 className="text-base font-black text-slate-100">{currentAvatar.name}</h3>
                      <span className="text-xs text-slate-300 font-mono">({currentAvatar.title})</span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1 max-w-md">{currentAvatar.description}</p>
                    <p className="text-xs font-semibold mt-1" style={{ color: currentAvatar.color }}>
                      戰場蛇身造型：
                      {
                        {
                          striker: '青藍先鋒滑軌',
                          titan: '黃金泰坦重甲',
                          void: '紫晶虛空折疊',
                          fission: '緋紅星蝕巨神',
                          jade_dragon: '翡翠蒼龍星鱗',
                          frost_wyrm: '極地霜穹冰棘',
                          solar_phoenix: '熾陽鳳凰光翼',
                          cyber_samurai: '朧月銀櫻機武',
                          prism_overlord: '動態虹彩星神',
                        }[currentAvatar.skinStyle] || '青藍先鋒滑軌'
                      }
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center sm:items-end px-5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-700">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
                    TOTAL COMBAT POWER
                  </span>
                  <span className="text-3xl font-black font-mono tracking-tight" style={{ color: avatarRarityConfig.color }}>
                    {totalCP}
                  </span>
                  <div className="text-[10px] text-slate-300 mt-0.5 flex gap-2 font-mono">
                    <span>血量 +{combinedStats.hpBonus}</span>
                    <span>火力 x{combinedStats.damageMult.toFixed(2)}</span>
                    <span>暴擊 +{Math.round(combinedStats.critBonus * 100)}%</span>
                  </div>
                </div>
              </div>

              {/* 0.5 Six-Axis Hexagon Radar + Synergy Combos + Affixes Panel */}
              {(() => {
                const hex = getCombinedHexStats(inventory);
                const axes = [
                  { key: 'atk', label: '攻擊', val: hex.atk },
                  { key: 'def', label: '防禦', val: hex.def },
                  { key: 'spd', label: '機動', val: hex.spd },
                  { key: 'crit', label: '暴擊', val: hex.crit },
                  { key: 'overdrive', label: '過載', val: hex.overdrive },
                  { key: 'regen', label: '回復', val: hex.regen },
                ];
                const cx = 90;
                const cy = 90;
                const maxR = 62;
                const pt = (i: number, r: number) => {
                  const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
                  return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
                };
                const dataPoints = axes.map((ax, i) => pt(i, (ax.val / 100) * maxR)).join(' ');
                const equippedAffixes = inventory.equippedTalismans.flatMap((tid) => {
                  const p = getTalismanProfile(tid);
                  return p.affixes.map((af) => ({ tag: p.tag, text: af }));
                });

                return (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                    {/* Left: 6-Axis Hexagon Radar Chart */}
                    <div className="flex flex-col items-center justify-center bg-slate-950/70 rounded-xl p-3 border border-slate-800/80">
                      <span className="text-xs font-bold text-cyan-400 mb-1">六邊形屬性雷達圖</span>
                      <svg width="180" height="180" viewBox="0 0 180 180">
                        {[0.33, 0.66, 1].map((lv) => (
                          <polygon
                            key={lv}
                            points={axes.map((_, i) => pt(i, maxR * lv)).join(' ')}
                            fill="none"
                            stroke="#334155"
                            strokeWidth="1"
                          />
                        ))}
                        {axes.map((_, i) => {
                          const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
                          return (
                            <line
                              key={i}
                              x1={cx}
                              y1={cy}
                              x2={cx + Math.cos(a) * maxR}
                              y2={cy + Math.sin(a) * maxR}
                              stroke="#1e293b"
                              strokeWidth="1"
                            />
                          );
                        })}
                        <polygon
                          points={dataPoints}
                          fill="rgba(56, 189, 248, 0.28)"
                          stroke="#38bdf8"
                          strokeWidth="2"
                        />
                        {axes.map((ax, i) => {
                          const a = -Math.PI / 2 + (i * Math.PI * 2) / 6;
                          const lx = cx + Math.cos(a) * (maxR + 18);
                          const ly = cy + Math.sin(a) * (maxR + 14) + 3;
                          return (
                            <text
                              key={ax.key}
                              x={lx}
                              y={ly}
                              textAnchor="middle"
                              fill="#cbd5e1"
                              fontSize="10"
                              fontWeight="bold"
                            >
                              {ax.label} {ax.val}
                            </text>
                          );
                        })}
                      </svg>
                    </div>

                    {/* Middle: Active Synergy Combos */}
                    <div className="flex flex-col gap-2 bg-slate-950/70 rounded-xl p-3 border border-slate-800/80">
                      <span className="text-xs font-bold text-amber-400">🔥 護符組合技（Synergy Combos）</span>
                      {combinedStats.activeCombos.length > 0 ? (
                        combinedStats.activeCombos.map((c) => (
                          <div
                            key={c.id}
                            className="p-2 rounded-lg border bg-slate-900/90 text-left"
                            style={{ borderColor: c.color + '80' }}
                          >
                            <div className="text-xs font-black" style={{ color: c.color }}>
                              {c.name}
                            </div>
                            <div className="text-[10px] text-slate-400">{c.requirement}</div>
                            <div className="text-[11px] text-emerald-300 font-semibold mt-0.5">{c.effect}</div>
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-slate-500 my-auto text-center py-4">
                          裝備 2 個以上同流派護符（虛空／星蝕／疾風／鐵壁）或 3 個以上護符即可啟動強力組合技！
                        </div>
                      )}
                    </div>

                    {/* Right: Equipped Affixes */}
                    <div className="flex flex-col gap-2 bg-slate-950/70 rounded-xl p-3 border border-slate-800/80">
                      <span className="text-xs font-bold text-purple-400">✨ 已生效護符詞條（Affixes）</span>
                      <div className="flex flex-wrap gap-1.5 content-start max-h-36 overflow-y-auto">
                        {equippedAffixes.length > 0 ? (
                          equippedAffixes.map((item, idx) => (
                            <span
                              key={idx}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-200"
                            >
                              <span className="text-cyan-400 mr-1">[{item.tag}]</span>
                              {item.text}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-500">尚未裝備護符，裝備後將顯示專屬詞條。</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 1. 6 Talisman Equipment Slots (增加欄位至6格) */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-cyan-400" />
                    <span>遠古幾何護符槽位 (共 6 大裝備欄 · 支援重複配戴與星級倍率)</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleAutoEquipBest}
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-[0_0_14px_rgba(16,185,129,0.4)] transition-all cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>🤖 自動配裝最強組合</span>
                    </button>
                    <span className="text-xs text-cyan-400 font-mono">
                      已配戴: {inventory.equippedTalismans.length}/6
                    </span>
                  </div>
                </div>
                {autoEquipMsg && (
                  <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-950/60 border border-emerald-400/50 text-emerald-200 text-xs font-bold">
                    {autoEquipMsg}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {Array.from({ length: MAX_TALISMAN_SLOTS }).map((_, slotIdx) => {
                    const tid = inventory.equippedTalismans[slotIdx];
                    const talisman = tid ? TALISMANS[tid] : null;
                    const level = tid ? inventory.talismanLevels[tid] || 1 : 0;
                    const cfg = talisman ? RARITY_CONFIG[talisman.rarity] : null;

                    return (
                      <div
                        key={slotIdx}
                        className={`p-3 rounded-xl border flex flex-col items-center justify-between min-h-[140px] text-center transition-all ${
                          talisman && cfg
                            ? 'border-2 shadow-md relative'
                            : 'bg-slate-950/50 border-dashed border-slate-800'
                        }`}
                        style={
                          talisman && cfg
                            ? {
                                borderColor: cfg.border,
                                backgroundColor: cfg.bg,
                                boxShadow: `0 0 12px ${cfg.glow}`,
                              }
                            : {}
                        }
                      >
                        {talisman && cfg ? (
                          <>
                            <div className="w-full flex items-center justify-between">
                              <span
                                className="text-[9px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                                style={{ backgroundColor: cfg.color }}
                              >
                                {talisman.rarity}
                              </span>
                              {renderStarBadges(level)}
                            </div>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950/70 border border-slate-700 text-cyan-300 font-bold">
                              {getTalismanProfile(talisman.id).tag}系
                            </span>
                            <span className="text-xs font-bold text-slate-100 my-1 line-clamp-2">
                              {talisman.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-300">
                              CP +{Math.round(talisman.combatPower * (1 + (level - 1) * 0.3))}
                            </span>
                            <button
                              onClick={() => handleRemoveTalismanAt(slotIdx)}
                              className="mt-2 text-[10px] text-red-300 hover:text-red-100 px-2 py-0.5 bg-red-500/20 rounded cursor-pointer transition-colors"
                            >
                              卸除
                            </button>
                          </>
                        ) : (
                          <div className="flex flex-col items-center justify-center h-full text-slate-600 gap-1">
                            <Plus className="w-5 h-5" />
                            <span className="text-[10px] font-mono">槽位 {slotIdx + 1} (空)</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. Character Model / Avatar Selection (切換造型) */}
              <div>
                <h3 className="text-sm font-bold text-slate-200 mb-3 flex items-center gap-2">
                  <Award className="w-4 h-4 text-cyan-400" />
                  <span>巨蛇機型原型 (切換出擊機體與戰場蛇身造型)</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.values(SERPENT_AVATARS).map((avatar) => {
                    const isOwned =
                      inventory.ownedAvatars.includes(avatar.id) ||
                      avatar.id === 'vanguard_striker' ||
                      avatar.id === 'jade_dragon' ||
                      avatar.id === 'cyber_samurai';
                    const isEquipped = inventory.equippedAvatar === avatar.id;
                    const cfg = RARITY_CONFIG[avatar.rarity];

                    return (
                      <div
                        key={avatar.id}
                        className={`p-3.5 rounded-xl border-2 transition-all ${
                          isEquipped
                            ? 'shadow-lg'
                            : isOwned
                            ? 'hover:border-slate-500'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        style={{
                          borderColor: isEquipped ? cfg.border : '#334155',
                          backgroundColor: isEquipped ? cfg.bg : 'rgba(15, 23, 42, 0.6)',
                          boxShadow: isEquipped ? `0 0 16px ${cfg.glow}` : 'none',
                        }}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                              style={{
                                background:
                                  avatar.skinStyle === 'prism_overlord'
                                    ? 'linear-gradient(135deg, #f43f5e, #facc15, #22d3ee, #a855f7)'
                                    : `linear-gradient(135deg, ${avatar.color}, ${avatar.accentColor})`,
                                boxShadow: `0 0 8px ${avatar.glowColor}`,
                              }}
                            />
                            <span
                              className="text-[10px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                              style={{ backgroundColor: cfg.color }}
                            >
                              {avatar.rarity}
                            </span>
                            <span className="font-bold text-sm text-slate-100">{avatar.name}</span>
                          </div>
                          <span className="text-xs font-mono font-bold" style={{ color: cfg.color }}>
                            CP {avatar.combatPower}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{avatar.description}</p>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-amber-300 font-mono">
                            血量 +{avatar.stats.hpBonus} · 速度 +{avatar.stats.speedBonus} · 火力 x{avatar.stats.damageMult}
                          </span>
                          {isEquipped ? (
                            <span className="text-xs font-bold flex items-center gap-1 font-mono shrink-0" style={{ color: cfg.color }}>
                              <CheckCircle className="w-3.5 h-3.5" /> 已裝備出擊
                            </span>
                          ) : isOwned ? (
                            <button
                              onClick={() => handleEquipAvatar(avatar.id)}
                              className="px-3 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0"
                            >
                              更換機型造型
                            </button>
                          ) : (
                            <button
                              onClick={() => handleEquipAvatar(avatar.id)}
                              className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/40 border border-amber-400/60 text-amber-200 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0"
                            >
                              ✨ 試駕造型
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. All Owned Talismans (更多護符與星級顯示) */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <Hexagon className="w-4 h-4 text-purple-400" />
                    <span>全部遠古幾何護符庫 ({Object.keys(TALISMANS).length} 款護符 · 點擊直接裝備至空槽)</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Object.values(TALISMANS).map((talisman) => {
                    const isOwned = inventory.ownedTalismans.includes(talisman.id);
                    const level = inventory.talismanLevels[talisman.id] || 0;
                    const equippedCount = inventory.equippedTalismans.filter((id) => id === talisman.id).length;
                    const cfg = RARITY_CONFIG[talisman.rarity];

                    return (
                      <div
                        key={talisman.id}
                        className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                          isOwned
                            ? 'border-2 hover:scale-[1.01]'
                            : 'bg-slate-950/40 border-slate-800/60 opacity-40'
                        }`}
                        style={
                          isOwned
                            ? {
                                borderColor: cfg.border + (equippedCount > 0 ? 'ff' : '77'),
                                backgroundColor: cfg.bg,
                              }
                            : {}
                        }
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-[9px] font-black px-1.5 py-0.5 rounded font-mono text-slate-950"
                                style={{ backgroundColor: cfg.color }}
                              >
                                {talisman.rarity}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-950/80 border border-slate-700 text-cyan-300 font-bold">
                                {getTalismanProfile(talisman.id).tag}系
                              </span>
                            </div>
                            {isOwned && renderStarBadges(level)}
                          </div>
                          <h4 className="text-xs font-bold text-slate-100 flex items-center justify-between">
                            <span>{talisman.name}</span>
                            <span className="text-[10px] font-mono" style={{ color: cfg.color }}>
                              CP +{Math.round(talisman.combatPower * (1 + (Math.max(1, level) - 1) * 0.3))}
                            </span>
                          </h4>
                          <p className="text-[11px] text-slate-300 mt-1 leading-snug line-clamp-2">
                            {talisman.description}
                          </p>
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                          <span className="text-[10px] font-mono text-cyan-300">
                            已配戴 {equippedCount} 件
                          </span>
                          {isOwned ? (
                            <button
                              onClick={() => handleToggleTalisman(talisman.id)}
                              className="py-1 px-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 rounded text-xs font-bold transition-all cursor-pointer"
                            >
                              {equippedCount > 0 ? '額外配戴' : '配戴入槽'}
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-mono">未獲得</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
