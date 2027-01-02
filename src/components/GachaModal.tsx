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
  const [showCinema, setShowCinema] = useState<boolean>(false);
  const [cinemaDone, setCinemaDone] = useState<boolean>(false);
  const [wheelPhaseText, setWheelPhaseText] = useState<string>('✨ 星穹已就緒 · 點擊召喚開啟全螢幕摘星 CG');
  const [wheelColor, setWheelColor] = useState<string>('#38bdf8');
  const [wheelBurst, setWheelBurst] = useState<boolean>(false);
  const [wheelHighlightItem, setWheelHighlightItem] = useState<{ name: string; rarity: Rarity; isAvatar: boolean } | null>(null);
  const [autoEquipMsg, setAutoEquipMsg] = useState<string | null>(null);
  const [pullResults, setPullResults] = useState<Array<{ item: SerpentAvatar | Talisman; isNew: boolean; level: number }>>([]);

  const rollTimerRef = useRef<number | null>(null);
  const starCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cinemaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const skipCinemaRef = useRef<(() => void) | null>(null);

  // Space skips or closes the Fullscreen CG Cinema cleanly
  useEffect(() => {
    if (!showCinema) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.key === 'Escape') {
        e.preventDefault();
        if (cinemaDone) {
          setShowCinema(false);
        } else if (skipCinemaRef.current) {
          skipCinemaRef.current();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showCinema, cinemaDone]);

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
    setShowCinema(true);
    setCinemaDone(false);
    setPullResults([]);
    setWheelBurst(false);
    setWheelHighlightItem(null);
    setWheelColor('#38bdf8');
    setWheelPhaseText('🌠 星門開啟 · 躍遷深空迎接星辰之力...');
    sound.playLevelUp();

    const startTime = performance.now();
    const duration =
      count === 1
        ? bestRarity === 'UR'
          ? 6400
          : bestRarity === 'SSR'
          ? 5600
          : 4600
        : bestRarity === 'UR'
        ? 7400
        : bestRarity === 'SSR'
        ? 6600
        : 5600;

    // 3D Starfield Warp Stars (220 stars rushing past camera!)
    const warpStars = Array.from({ length: 220 }, (_, i) => ({
      angle: ((i * 137.5) % 360) * (Math.PI / 180),
      z: Math.random(),
      speed: 0.45 + Math.random() * 1.15,
      size: 1 + Math.random() * 2.2,
    }));

    const sparks: Array<{ x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number }> = [];
    const shards: Array<{ x: number; y: number; vx: number; vy: number; rot: number; vrot: number; life: number; maxLife: number; color: string; size: number }> = [];
    const shockwaves: Array<{ x: number; y: number; r: number; maxR: number; life: number; maxLife: number; color: string; width: number }> = [];
    const lightningBolts: Array<{ pts: Array<{ x: number; y: number }>; life: number; maxLife: number; color: string; width: number }> = [];
    const pluckedStars = new Set<number>();
    let shakePower = 5;
    let whiteFlash = 0;
    let colorFlash = 0;
    let colorFlashHex = '#38bdf8';
    let lastHeartbeatBeat = -1;
    let finalized = false;

    const spawnLightning = (x1: number, y1: number, x2: number, y2: number, color: string, width: number = 3.2) => {
      const segs = 7;
      const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
      for (let s = 1; s < segs; s++) {
        const frac = s / segs;
        const jitter = (1 - Math.abs(frac - 0.5) * 2) * 58;
        pts.push({
          x: x1 + (x2 - x1) * frac + (Math.random() - 0.5) * jitter * 2,
          y: y1 + (y2 - y1) * frac + (Math.random() - 0.5) * jitter * 2,
        });
      }
      pts.push({ x: x2, y: y2 });
      lightningBolts.push({ pts, life: 0.22, maxLife: 0.22, color, width });
    };

    const finalizeDrops = () => {
      if (finalized) return;
      finalized = true;
      if (rollTimerRef.current) cancelAnimationFrame(rollTimerRef.current);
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
      setCinemaDone(true);
      setWheelHighlightItem({ name: rarestDrop.name, rarity: rarestDrop.rarity, isAvatar: 'skinStyle' in rarestDrop });
      setWheelColor(RARITY_CONFIG[bestRarity].color);
      setWheelPhaseText(`👑 壓軸最稀有星辰：【${bestRarity}】${rarestDrop.name}`);
      setPullResults(results);
      sound.playBossDeath();
    };

    skipCinemaRef.current = () => {
      finalizeDrops();
    };

    const spawnBurst = (x: number, y: number, color: string, countSparks: number, maxR: number, shake: number, spawnShardsCount: number = 0) => {
      shakePower = Math.max(shakePower, shake);
      shockwaves.push({ x, y, r: 10, maxR, life: 0.62, maxLife: 0.62, color, width: 7 });
      shockwaves.push({ x, y, r: 4, maxR: maxR * 0.72, life: 0.44, maxLife: 0.44, color: '#ffffff', width: 3.5 });
      shockwaves.push({ x, y, r: 2, maxR: maxR * 1.18, life: 0.78, maxLife: 0.78, color, width: 2.5 });
      for (let k = 0; k < countSparks; k++) {
        const a = (k / countSparks) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 150 + Math.random() * 680;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.55 + Math.random() * 0.75,
          maxLife: 1.3,
          color: k % 4 === 0 ? '#ffffff' : color,
          size: 2.4 + Math.random() * 5.2,
        });
      }
      for (let s = 0; s < spawnShardsCount; s++) {
        const a = (s / spawnShardsCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const spd = 240 + Math.random() * 640;
        shards.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 18,
          life: 0.7 + Math.random() * 0.6,
          maxLife: 1.3,
          color: s % 3 === 0 ? '#ffffff' : color,
          size: 7 + Math.random() * 14,
        });
      }
    };

    const drawFourPointStar = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, glow: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = glow;
      ctx.shadowBlur = r * 1.6;
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.26;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    let lastNow = startTime;
    const animateStarPluck = (now: number) => {
      if (finalized) return;
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = now - startTime;
      const p = Math.min(1, elapsed / duration);

      const canvas = cinemaCanvasRef.current;
      if (canvas) {
        if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const cx = w / 2;
          const cy = h * 0.46;
          const t = elapsed * 0.001;

          // Decay screen shake smoothly
          shakePower = Math.max(0, shakePower - dt * 26);
          const sxOff = (Math.random() - 0.5) * shakePower * 2;
          const syOff = (Math.random() - 0.5) * shakePower * 2;

          ctx.save();
          ctx.translate(sxOff, syOff);

          // 1. Deep Cosmic Nebula Backdrop — NEVER spoil final rarity color at the start!
          const hue = (elapsed * 0.55) % 360;
          const isUR = bestRarity === 'UR';
          const isSSR = bestRarity === 'SSR';
          const isSR = bestRarity === 'SR';
          const finaleStartP = count === 1 ? 0.05 : 0.36;
          const inFinale = p >= finaleStartP;
          const fp = inFinale ? Math.min(1, (p - finaleStartP) / (1 - finaleStartP)) : 0;

          // Progressive Ascension Stages during slow descent (藍 -> 紫 -> 金 -> 虹彩 UR!)
          const ascendedToSR = inFinale && (isSR || isSSR || isUR) && fp >= 0.22;
          const ascendedToSSR = inFinale && (isSSR || isUR) && fp >= 0.38;
          const ascendedToUR = inFinale && isUR && fp >= 0.50;
          const detonated = inFinale && fp >= 0.58;

          const currentVisualRarity: Rarity = ascendedToUR
            ? 'UR'
            : ascendedToSSR
            ? 'SSR'
            : ascendedToSR
            ? 'SR'
            : 'R';

          const themeCol = ascendedToUR
            ? `hsl(${hue}, 95%, 64%)`
            : ascendedToSSR
            ? '#facc15'
            : ascendedToSR
            ? '#a855f7'
            : '#38bdf8';

          const themeHex = ascendedToUR
            ? '#ec4899'
            : ascendedToSSR
            ? '#facc15'
            : ascendedToSR
            ? '#a855f7'
            : '#38bdf8';

          const themeColMid = ascendedToUR
            ? `hsla(${hue}, 95%, 64%, 0.35)`
            : `${themeHex}55`;

          const themeColRing = ascendedToUR
            ? `hsla(${hue}, 95%, 64%, 0.55)`
            : `${themeHex}88`;

          const bgGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.78);
          bgGrad.addColorStop(
            0,
            ascendedToUR
              ? `hsla(${hue}, 80%, 24%, 0.96)`
              : ascendedToSSR
              ? 'rgba(66, 32, 6, 0.96)'
              : ascendedToSR
              ? 'rgba(46, 16, 78, 0.96)'
              : 'rgba(12, 24, 54, 0.96)'
          );
          bgGrad.addColorStop(0.5, 'rgba(5, 10, 26, 0.97)');
          bgGrad.addColorStop(1, '#02040a');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(-40, -40, w + 80, h + 80);

          // 2. 3D Starfield Hyper-Warp
          const warpSpeedMult = inFinale && fp > 0.44 && fp < 0.58 ? 0.22 : detonated ? 2.8 : 0.85 + p * 1.4;
          ctx.lineCap = 'round';
          for (const ws of warpStars) {
            ws.z += dt * ws.speed * warpSpeedMult * 0.65;
            if (ws.z > 1) ws.z -= 1;
            const r1 = Math.pow(ws.z, 2.2) * Math.max(w, h) * 0.68;
            const r2 = r1 + (18 + ws.z * 75) * warpSpeedMult * 0.45;
            const x1 = cx + Math.cos(ws.angle) * r1;
            const y1 = cy + Math.sin(ws.angle) * r1;
            const x2 = cx + Math.cos(ws.angle) * r2;
            const y2 = cy + Math.sin(ws.angle) * r2;
            ctx.strokeStyle = ascendedToUR
              ? `hsla(${(hue + ws.angle * 40) % 360}, 95%, 72%, ${ws.z * 0.85})`
              : `rgba(186, 230, 253, ${ws.z * 0.78})`;
            ctx.lineWidth = ws.size * ws.z;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }

          // 3. Rising Astral Conduit Beam from bottom (迎接星辰之力!)
          const beamAlpha = Math.min(1, p * 4) * (detonated ? 0.95 : 0.42);
          const beamW = detonated ? 150 + Math.sin(t * 28) * 32 : 50 + p * 30;
          const beamGrad = ctx.createLinearGradient(cx, h, cx, cy - 120);
          beamGrad.addColorStop(0, themeCol);
          beamGrad.addColorStop(0.65, themeColMid);
          beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save();
          ctx.globalAlpha = beamAlpha * 0.45;
          ctx.fillStyle = beamGrad;
          ctx.fillRect(cx - beamW / 2, cy - 120, beamW, h - (cy - 120) + 40);
          ctx.restore();

          // Rotating Celestial Magic Ring at Center
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * (inFinale ? 1.8 : 0.7));
          ctx.strokeStyle = themeColRing;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, Math.min(w, h) * 0.22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.rotate(-t * 3.2);
          ctx.strokeStyle = '#ffffff66';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 12]);
          ctx.beginPath();
          ctx.arc(0, 0, Math.min(w, h) * 0.16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          // 4. Act 2: Pluck 9 Leading Stars — fall as Sky Blue, then flash-upgrade on landing!
          const leadCount = orderedDrops.length - 1;
          const leadEndP = count === 1 ? 0.0 : 0.35;
          for (let i = 0; i < leadCount; i++) {
            const item = orderedDrops[i];
            const itemCol = RARITY_CONFIG[item.rarity].color;
            const starStartP = 0.04 + (i / leadCount) * (leadEndP - 0.12);
            const starLandP = starStartP + 0.11;
            const arcT = (i / Math.max(1, leadCount - 1)) - 0.5;
            const slotX = cx + arcT * Math.min(w * 0.72, 760);
            const slotY = h * 0.78 - Math.cos(arcT * Math.PI) * 34;

            if (p >= starStartP && p < starLandP) {
              const sp = (p - starStartP) / (starLandP - starStartP);
              const startX = i % 2 === 0 ? -40 : w + 40;
              const startY = -50;
              const sx = startX + (slotX - startX) * sp;
              const sy = startY + (slotY - startY) * (sp * sp);
              // Always Sky Blue while descending — no early color spoiler!
              const tailGrad = ctx.createLinearGradient(sx, sy, startX, startY);
              tailGrad.addColorStop(0, '#38bdf8');
              tailGrad.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.strokeStyle = tailGrad;
              ctx.lineWidth = 4.5;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(sx + (startX - sx) * 0.25, sy + (startY - sy) * 0.25);
              ctx.stroke();
              drawFourPointStar(ctx, sx, sy, 15, '#38bdf8', '#38bdf8');
            } else if (p >= starLandP) {
              if (!pluckedStars.has(i)) {
                pluckedStars.add(i);
                const upgraded = item.rarity !== 'R';
                spawnBurst(slotX, slotY, itemCol, upgraded ? 22 : 12, upgraded ? 92 : 64, upgraded ? 7 : 4);
                sound.playPickup();
              }
              drawFourPointStar(ctx, slotX, slotY, 13 + Math.sin(t * 7 + i) * 2, itemCol, itemCol);
            }
          }

          // 5. Act 3 & 4: SLOW DESCENT + DRAMATIC ASCENSION UPGRADES + FULL EXPLOSION BEFORE REVEAL!
          if (inFinale) {
            // Slow, graceful descent from top sky into center (fp 0 -> 0.48)
            const moveP = Math.min(1, fp / 0.48);
            const easeSlow = 0.5 - 0.5 * Math.cos(moveP * Math.PI);
            const sx = cx + Math.sin(moveP * Math.PI) * 34;
            const sy = -70 + (cy + 70) * easeSlow;

            // Ascension Event 1: Blue -> Purple (SR+)
            if (ascendedToSR && !pluckedStars.has(901)) {
              pluckedStars.add(901);
              colorFlash = 0.65;
              colorFlashHex = '#a855f7';
              whiteFlash = 0.45;
              spawnBurst(sx, sy, '#a855f7', 42, Math.max(w, h) * 0.38, 16, 14);
              for (let b = 0; b < 6; b++) {
                const ba = (b / 6) * Math.PI * 2 + Math.random() * 0.3;
                spawnLightning(sx, sy, sx + Math.cos(ba) * 260, sy + Math.sin(ba) * 260, '#a855f7', 3.4);
              }
              sound.playDash();
            }

            // Ascension Event 2: Purple -> Gold (SSR+)
            if (ascendedToSSR && !pluckedStars.has(902)) {
              pluckedStars.add(902);
              colorFlash = 0.82;
              colorFlashHex = '#facc15';
              whiteFlash = 0.7;
              spawnBurst(sx, sy, '#facc15', 68, Math.max(w, h) * 0.5, 24, 24);
              for (let b = 0; b < 10; b++) {
                const ba = (b / 10) * Math.PI * 2 + Math.random() * 0.25;
                spawnLightning(sx, sy, sx + Math.cos(ba) * 360, sy + Math.sin(ba) * 360, '#facc15', 4.2);
              }
              sound.playLevelUp();
            }

            // Ascension Event 3: Gold -> Rainbow Prismatic (UR!)
            if (ascendedToUR && !pluckedStars.has(903)) {
              pluckedStars.add(903);
              colorFlash = 0.95;
              colorFlashHex = '#ec4899';
              whiteFlash = 0.88;
              spawnBurst(sx, sy, '#ec4899', 95, Math.max(w, h) * 0.62, 34, 34);
              for (let b = 0; b < 14; b++) {
                const ba = (b / 14) * Math.PI * 2 + Math.random() * 0.2;
                spawnLightning(sx, sy, sx + Math.cos(ba) * 460, sy + Math.sin(ba) * 460, `hsl(${(hue + b * 26) % 360}, 95%, 68%)`, 4.8);
              }
              sound.playLoopResonance();
            }

            // Luminous slow-falling comet tail while descending
            if (moveP < 0.99) {
              const tailGrad = ctx.createLinearGradient(sx, sy, sx, sy - 240);
              tailGrad.addColorStop(0, '#ffffff');
              tailGrad.addColorStop(0.28, themeCol);
              tailGrad.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.strokeStyle = tailGrad;
              ctx.lineWidth = ascendedToUR ? 22 : ascendedToSSR ? 16 : ascendedToSR ? 12 : 9;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(sx, sy - 240);
              ctx.stroke();
            }

            // Intense Accelerating Heartbeat Strobe + Crackling Lightning right before Finale Detonation (0.45 -> 0.58)
            if (fp > 0.45 && fp < 0.58) {
              const buildP = (fp - 0.45) / 0.13;
              shakePower = Math.max(shakePower, (ascendedToUR ? 18 : ascendedToSSR ? 12 : 7) + buildP * (ascendedToUR ? 42 : ascendedToSSR ? 28 : 16));
              const beatIdx = Math.floor(buildP * buildP * 10);
              if (beatIdx !== lastHeartbeatBeat) {
                lastHeartbeatBeat = beatIdx;
                colorFlash = (ascendedToUR ? 0.62 : ascendedToSSR ? 0.48 : 0.3) * (0.5 + buildP * 0.6);
                colorFlashHex = ascendedToUR && beatIdx % 2 === 1 ? `hsl(${(hue + beatIdx * 55) % 360}, 95%, 65%)` : themeCol;
                whiteFlash = Math.max(whiteFlash, buildP * (ascendedToUR ? 0.52 : 0.32));
                const arcCount = ascendedToUR ? 5 : ascendedToSSR ? 3 : 2;
                for (let b = 0; b < arcCount; b++) {
                  const ba = Math.random() * Math.PI * 2;
                  const bDist = 170 + buildP * Math.max(w, h) * 0.45;
                  spawnLightning(sx, sy, sx + Math.cos(ba) * bDist, sy + Math.sin(ba) * bDist, colorFlashHex, ascendedToUR ? 4.4 : 3.0);
                }
                sound.playDash();
              }
            }

            // Supernova Impact Detonation at fp = 0.58! (Full ~42% of finale reserved for explosion to finish cleanly!)
            if (detonated && !pluckedStars.has(999)) {
              pluckedStars.add(999);
              whiteFlash = 1.0;
              colorFlash = isUR ? 0.95 : isSSR ? 0.82 : isSR ? 0.65 : 0.5;
              colorFlashHex = themeCol;
              spawnBurst(
                cx,
                cy,
                themeCol,
                isUR ? 150 : isSSR ? 105 : 64,
                Math.max(w, h) * 0.78,
                isUR ? 44 : isSSR ? 30 : 18,
                isUR ? 60 : isSSR ? 40 : 24
              );
              const boltCount = isUR ? 18 : isSSR ? 13 : 8;
              for (let b = 0; b < boltCount; b++) {
                const ba = (b / boltCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
                const reach = Math.max(w, h) * (0.58 + Math.random() * 0.3);
                spawnLightning(
                  cx,
                  cy,
                  cx + Math.cos(ba) * reach,
                  cy + Math.sin(ba) * reach,
                  b % 2 === 0 ? '#ffffff' : themeCol,
                  isUR ? 5.4 : 3.8
                );
              }
              setWheelBurst(true);
              sound.playLoopResonance();
            }

            // Secondary Aftershock Strobe Pulses after Detonation (fp 0.64 -> 0.90)
            if (fp >= 0.64 && fp <= 0.90 && Math.random() < (isUR ? 0.34 : isSSR ? 0.24 : 0.14)) {
              const ba = Math.random() * Math.PI * 2;
              const reach = Math.max(w, h) * 0.54;
              spawnLightning(cx, cy, cx + Math.cos(ba) * reach, cy + Math.sin(ba) * reach, isUR ? `hsl(${(hue + 90) % 360}, 95%, 70%)` : themeCol, 3.2);
              colorFlash = Math.max(colorFlash, isUR ? 0.38 : 0.26);
              shakePower = Math.max(shakePower, isUR ? 14 : 9);
            }

            // Anime Impact Frame (0.58 ~ 0.635): High-contrast blinding speed-lines burst!
            if (fp >= 0.58 && fp < 0.635) {
              ctx.save();
              ctx.fillStyle = Math.floor(elapsed / 28) % 2 === 0 ? '#02040a' : '#ffffff';
              ctx.globalAlpha = 0.85;
              ctx.fillRect(-40, -40, w + 80, h + 80);
              ctx.translate(cx, cy);
              ctx.strokeStyle = Math.floor(elapsed / 28) % 2 === 0 ? '#ffffff' : themeCol;
              ctx.lineWidth = isUR ? 5.5 : 3.8;
              const rays = 36;
              for (let r = 0; r < rays; r++) {
                const ra = (r / rays) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(Math.cos(ra) * 45, Math.sin(ra) * 45);
                ctx.lineTo(Math.cos(ra) * Math.max(w, h) * 0.9, Math.sin(ra) * Math.max(w, h) * 0.9);
                ctx.stroke();
              }
              ctx.restore();
            }

            // Spinning Radiant God-Ray Fan + Fullscreen Lens Flare Cross (fades smoothly out by fp = 1.0!)
            if (detonated) {
              const burstAge = (fp - 0.58) / 0.42; // 0 -> 1
              const flareIn = Math.min(1, burstAge / 0.25);
              const flareOut = burstAge > 0.72 ? Math.max(0, 1 - (burstAge - 0.72) / 0.28) : 1;
              const flareP = flareIn * flareOut;
              const strobe = 0.72 + 0.28 * Math.sin(t * 54);
              ctx.save();
              ctx.translate(cx, cy);

              // Rotating God-Ray Light Cones
              ctx.save();
              ctx.rotate(t * (isUR ? 1.5 : 0.9));
              const rayCount = isUR ? 14 : 10;
              for (let r = 0; r < rayCount; r++) {
                const ra = (r / rayCount) * Math.PI * 2;
                ctx.fillStyle = isUR ? `hsla(${(hue + r * 28) % 360}, 95%, 68%, ${0.24 * flareP * strobe})` : `${themeCol}38`;
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.arc(0, 0, Math.max(w, h) * 0.88 * flareIn, ra - 0.06, ra + 0.06);
                ctx.closePath();
                ctx.fill();
              }
              ctx.restore();

              ctx.strokeStyle = themeCol;
              ctx.globalAlpha = 0.94 * flareP * strobe;
              ctx.lineWidth = isUR ? 15 : isSSR ? 10 : 6;
              ctx.beginPath();
              ctx.moveTo(-w * 0.82 * flareIn, 0);
              ctx.lineTo(w * 0.82 * flareIn, 0);
              ctx.moveTo(0, -h * 0.82 * flareIn);
              ctx.lineTo(0, h * 0.82 * flareIn);
              ctx.stroke();

              // Diagonal starlight rays
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = isUR ? 5.5 : 3.2;
              const diag = Math.min(w, h) * 0.55 * flareIn;
              ctx.beginPath();
              ctx.moveTo(-diag, -diag);
              ctx.lineTo(diag, diag);
              ctx.moveTo(diag, -diag);
              ctx.lineTo(-diag, diag);
              ctx.stroke();
              ctx.restore();
            }

            const starSize = !detonated
              ? 24 + fp * 44
              : Math.max(12, (58 + Math.sin(t * 22) * 8) * (1 - Math.max(0, (fp - 0.82) / 0.18) * 0.5));
            drawFourPointStar(ctx, sx, sy, starSize, themeCol, themeCol);

            setWheelColor(themeHex);
            if (detonated) {
              if (currentVisualRarity === 'UR') {
                setWheelPhaseText('🌈 虹彩超新星爆裂！！創世星辰降臨！！');
              } else if (currentVisualRarity === 'SSR') {
                setWheelPhaseText('⭐ 黃金超新星綻放！！傳奇星辰降臨！！');
              } else if (currentVisualRarity === 'SR') {
                setWheelPhaseText('💜 紫晶星核爆裂！！精銳星辰降臨！！');
              } else {
                setWheelPhaseText('💠 星辰之力已釋放！！');
              }
            } else if (ascendedToUR) {
              setWheelPhaseText('🌈 破界昇格！！【金 ➔ 虹彩 UR】星核即將爆裂！！');
            } else if (ascendedToSSR) {
              setWheelPhaseText('✨ 奇蹟升星！！【紫 ➔ 金】強烈星能聚集...');
            } else if (ascendedToSR) {
              setWheelPhaseText('⚡ 星核共鳴升星！！【藍 ➔ 紫】持續墜落...');
            } else {
              setWheelPhaseText('🌠 星辰正緩慢墜落... 感應星核共鳴中...');
            }
          }

          // 6. Lightning Bolts, Shattering Crystal Shards, Shockwaves & Sparks
          for (let i = lightningBolts.length - 1; i >= 0; i--) {
            const lb = lightningBolts[i];
            lb.life -= dt;
            if (lb.life <= 0) {
              lightningBolts.splice(i, 1);
              continue;
            }
            const alpha = lb.life / lb.maxLife;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = lb.color;
            ctx.shadowColor = lb.color;
            ctx.shadowBlur = 16;
            ctx.lineWidth = lb.width;
            ctx.beginPath();
            lb.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1, lb.width * 0.42);
            ctx.stroke();
            ctx.restore();
          }

          for (let i = shards.length - 1; i >= 0; i--) {
            const sh = shards[i];
            sh.life -= dt;
            if (sh.life <= 0) {
              shards.splice(i, 1);
              continue;
            }
            sh.x += sh.vx * dt;
            sh.y += sh.vy * dt;
            sh.vx *= 0.95;
            sh.vy *= 0.95;
            sh.rot += sh.vrot * dt;
            ctx.save();
            ctx.translate(sh.x, sh.y);
            ctx.rotate(sh.rot);
            ctx.globalAlpha = Math.max(0, sh.life / sh.maxLife);
            ctx.fillStyle = sh.color;
            ctx.beginPath();
            ctx.moveTo(0, -sh.size);
            ctx.lineTo(sh.size * 0.52, 0);
            ctx.lineTo(0, sh.size);
            ctx.lineTo(-sh.size * 0.42, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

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
            ctx.lineWidth = sw.width * (1 - sp) + 1;
            ctx.beginPath();
            ctx.arc(sw.x, sw.y, sw.r + (sw.maxR - sw.r) * sp, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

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

          // 7. Intense Chromatic Strobe & Blinding Supernova White Flash
          if (colorFlash > 0) {
            colorFlash = Math.max(0, colorFlash - dt * 3.4);
            ctx.save();
            ctx.globalAlpha = colorFlash * 0.65;
            ctx.fillStyle = colorFlashHex;
            ctx.fillRect(-40, -40, w + 80, h + 80);
            ctx.restore();
          }

          if (whiteFlash > 0) {
            whiteFlash = Math.max(0, whiteFlash - dt * 2.4);
            ctx.fillStyle = `rgba(255, 255, 255, ${whiteFlash})`;
            ctx.fillRect(-40, -40, w + 80, h + 80);
          }

          ctx.restore();
        }
      }

      if (p < 1) {
        rollTimerRef.current = requestAnimationFrame(animateStarPluck);
      } else {
        finalizeDrops();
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
      <div className="relative w-full max-w-4xl max-h-[94dvh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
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

      {/* FULLSCREEN CG-GRADE STAR-PLUCKING CINEMA OVERLAY */}
      {showCinema && (
        <div className="fixed inset-0 z-[80] bg-[#02040a] flex items-center justify-center overflow-hidden select-none animate-in fade-in duration-200">
          <canvas ref={cinemaCanvasRef} className="w-full h-full block" />

          {/* Top-right Skip button while CG plays */}
          {!cinemaDone && (
            <button
              onClick={() => skipCinemaRef.current?.()}
              className="absolute top-6 right-6 z-20 px-4 py-2 rounded-full bg-slate-950/75 hover:bg-slate-900 border border-slate-600/70 text-slate-200 text-xs font-bold backdrop-blur-md cursor-pointer transition-all"
            >
              跳過演出 [Space] ⏭
            </button>
          )}

          {/* Bottom Cinematic Subtitle */}
          <div
            className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 px-5 py-2 rounded-full bg-slate-950/85 border backdrop-blur-md text-sm sm:text-base font-black tracking-wide shadow-2xl"
            style={{ borderColor: `${wheelColor}99`, color: wheelColor, boxShadow: `0 0 24px ${wheelColor}55` }}
          >
            {wheelPhaseText}
          </div>

          {/* Finale Reveal Card + Continue Button */}
          {cinemaDone && wheelHighlightItem && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-4 animate-in fade-in zoom-in-95 duration-500">
              <div
                className="px-8 py-6 rounded-3xl bg-slate-950/92 border-2 flex flex-col items-center text-center shadow-2xl max-w-md w-full"
                style={{
                  borderColor: RARITY_CONFIG[wheelHighlightItem.rarity].border,
                  boxShadow: `0 0 60px ${RARITY_CONFIG[wheelHighlightItem.rarity].glow}`,
                }}
              >
                <span className="text-xs font-black tracking-[0.2em] text-amber-300 mb-2">
                  👑 最後一顆 · 本次最稀有星辰降臨
                </span>
                <span
                  className="text-sm font-black px-3.5 py-1 rounded-full font-mono text-slate-950 mb-3"
                  style={{ backgroundColor: RARITY_CONFIG[wheelHighlightItem.rarity].color }}
                >
                  {RARITY_CONFIG[wheelHighlightItem.rarity].label}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white mb-2">
                  {wheelHighlightItem.name}
                </h3>
                <p className="text-xs text-slate-300 mb-6">
                  {wheelHighlightItem.isAvatar ? '作戰巨蛇專屬機型造型已收入機庫' : '遠古幾何符文已收入並自動突破升星'}
                </p>
                <button
                  onClick={() => setShowCinema(false)}
                  className="w-full py-3 px-6 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-400 hover:brightness-110 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-xl cursor-pointer transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>收下星辰之力並查看全部收穫</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-950/25 text-[10px] font-mono">[Space]</kbd>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
