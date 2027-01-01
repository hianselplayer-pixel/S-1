/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { Zap, Crosshair, Flame, Map } from 'lucide-react';

interface VirtualControlsProps {
  onSteer: (dx: number, dy: number) => void;
  onDash: () => void;
  onStartAim: () => void;
  onAimAngle: (angle: number) => void;
  onReleaseAim: () => void;
  onOverdrive: () => void;
  onToggleMap: () => void;
  dashReady: boolean;
  dashCooldown: number;
  overdriveReady: boolean;
  hasArmedCard: boolean;
}

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  onSteer,
  onDash,
  onStartAim,
  onAimAngle,
  onReleaseAim,
  onOverdrive,
  onToggleMap,
  dashReady,
  dashCooldown,
  overdriveReady,
  hasArmedCard,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);

  // Left Move Joystick State
  const moveStickRef = useRef<HTMLDivElement>(null);
  const [moveKnob, setMoveKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isMovingStick, setIsMovingStick] = useState(false);
  const movePtrRef = useRef<number | null>(null);

  // Right Aim-and-Fire Joystick State (Brawl Stars hold-to-aim + release-to-fire!)
  const aimStickRef = useRef<HTMLDivElement>(null);
  const [aimKnob, setAimKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isAimingStick, setIsAimingStick] = useState(false);
  const aimPtrRef = useRef<number | null>(null);

  useEffect(() => {
    const detect = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchDevice(Boolean(coarse || hasTouch || window.innerWidth < 1024));
    };
    detect();
    window.addEventListener('resize', detect);
    return () => window.removeEventListener('resize', detect);
  }, []);

  if (!isTouchDevice) return null;

  const maxRadius = 42;

  const updateMoveStick = (clientX: number, clientY: number) => {
    if (!moveStickRef.current) return;
    const rect = moveStickRef.current.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist <= maxRadius) {
      setMoveKnob({ x: dx, y: dy });
      onSteer(dx / maxRadius, dy / maxRadius);
    } else {
      const a = Math.atan2(dy, dx);
      setMoveKnob({ x: Math.cos(a) * maxRadius, y: Math.sin(a) * maxRadius });
      onSteer(Math.cos(a), Math.sin(a));
    }
  };

  const updateAimStick = (clientX: number, clientY: number) => {
    if (!aimStickRef.current) return;
    const rect = aimStickRef.current.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      onAimAngle(Math.atan2(dy, dx));
    }
    if (dist <= maxRadius) {
      setAimKnob({ x: dx, y: dy });
    } else {
      const a = Math.atan2(dy, dx);
      setAimKnob({ x: Math.cos(a) * maxRadius, y: Math.sin(a) * maxRadius });
    }
  };

  return (
    <div className="fixed inset-x-0 bottom-32 pointer-events-none flex items-end justify-between px-4 sm:px-7 z-30 select-none touch-none">
      {/* Left: Move Joystick */}
      <div
        ref={moveStickRef}
        onPointerDown={(e) => {
          if (movePtrRef.current !== null) return;
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          movePtrRef.current = e.pointerId;
          setIsMovingStick(true);
          updateMoveStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (movePtrRef.current !== e.pointerId) return;
          e.preventDefault();
          updateMoveStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (movePtrRef.current !== e.pointerId) return;
          movePtrRef.current = null;
          setIsMovingStick(false);
          setMoveKnob({ x: 0, y: 0 });
          onSteer(0, 0);
        }}
        onPointerCancel={(e) => {
          if (movePtrRef.current !== e.pointerId) return;
          movePtrRef.current = null;
          setIsMovingStick(false);
          setMoveKnob({ x: 0, y: 0 });
          onSteer(0, 0);
        }}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/65 backdrop-blur-sm border-2 border-cyan-400/50 flex items-center justify-center touch-none shadow-2xl"
      >
        <span className="absolute -top-5 text-[10px] font-bold text-cyan-300/80">移動</span>
        <div
          className={`w-12 h-12 rounded-full border-2 transition-transform duration-75 ${
            isMovingStick ? 'bg-cyan-400/85 border-white scale-105' : 'bg-cyan-950/80 border-cyan-400/70'
          }`}
          style={{ transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)` }}
        />
      </div>

      {/* Right: Brawl-Stars Aim & Fire Stick + Dash / Overdrive / Map Buttons */}
      <div className="flex items-end gap-3 pointer-events-none">
        <div className="flex flex-col gap-2.5 items-center pointer-events-auto">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              onToggleMap();
            }}
            className="w-12 h-12 rounded-full bg-slate-950/80 border border-cyan-400/60 text-cyan-200 flex flex-col items-center justify-center active:scale-95 shadow-lg"
          >
            <Map className="w-4 h-4" />
            <span className="text-[9px] font-bold">地圖</span>
          </button>

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              if (overdriveReady) onOverdrive();
            }}
            disabled={!overdriveReady}
            className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center active:scale-95 shadow-lg ${
              overdriveReady
                ? 'bg-amber-400/90 border-yellow-200 text-slate-950 font-black animate-pulse shadow-amber-400/50'
                : 'bg-slate-950/65 border-slate-700 text-slate-500'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span className="text-[9px] font-bold">過載</span>
          </button>

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              if (dashReady) onDash();
            }}
            disabled={!dashReady}
            className={`w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center active:scale-95 shadow-lg ${
              dashReady
                ? 'bg-cyan-400/90 border-white text-slate-950 font-black shadow-cyan-400/40'
                : 'bg-slate-950/65 border-slate-800 text-slate-500'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span className="text-[9px] font-mono font-bold">
              {dashReady ? '衝刺' : `${dashCooldown.toFixed(1)}s`}
            </span>
          </button>
        </div>

        {/* Hold-to-Aim + Release-to-Fire Stick */}
        <div
          ref={aimStickRef}
          onPointerDown={(e) => {
            if (aimPtrRef.current !== null) return;
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            aimPtrRef.current = e.pointerId;
            setIsAimingStick(true);
            onStartAim();
            updateAimStick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (aimPtrRef.current !== e.pointerId) return;
            e.preventDefault();
            updateAimStick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (aimPtrRef.current !== e.pointerId) return;
            aimPtrRef.current = null;
            setIsAimingStick(false);
            setAimKnob({ x: 0, y: 0 });
            onReleaseAim();
          }}
          onPointerCancel={(e) => {
            if (aimPtrRef.current !== e.pointerId) return;
            aimPtrRef.current = null;
            setIsAimingStick(false);
            setAimKnob({ x: 0, y: 0 });
            onReleaseAim();
          }}
          className={`pointer-events-auto relative w-28 h-28 rounded-full backdrop-blur-sm border-2 flex items-center justify-center touch-none shadow-2xl ${
            hasArmedCard
              ? 'bg-amber-950/75 border-amber-400 shadow-amber-400/35'
              : 'bg-rose-950/65 border-rose-400/70 shadow-rose-500/25'
          }`}
        >
          <span className="absolute -top-5 text-[10px] font-bold text-amber-200 whitespace-nowrap">
            {hasArmedCard ? '拖曳發射卡牌' : '長按瞄準／射擊'}
          </span>
          <div
            className={`w-13 h-13 rounded-full border-2 flex items-center justify-center transition-transform duration-75 ${
              isAimingStick
                ? hasArmedCard
                  ? 'bg-amber-400 border-white text-slate-950 scale-110'
                  : 'bg-rose-500 border-white text-white scale-110'
                : hasArmedCard
                ? 'bg-amber-500/80 border-amber-200 text-slate-950'
                : 'bg-rose-500/80 border-rose-200 text-white'
            }`}
            style={{ transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)` }}
          >
            <Crosshair className="w-6 h-6" />
          </div>
        </div>
      </div>
    </div>
  );
};
