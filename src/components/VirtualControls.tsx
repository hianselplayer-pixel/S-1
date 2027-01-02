/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import { Zap, Crosshair, Flame, Map, X } from 'lucide-react';

interface VirtualControlsProps {
  onSteer: (dx: number, dy: number) => void;
  onDash: () => void;
  onStartAim: () => void;
  onAimAngle: (angle: number) => void;
  onAimCancelChange: (cancelled: boolean) => void;
  onReleaseAim: (cancelled: boolean) => void;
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
  onAimCancelChange,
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

  // Right Aim-and-Fire Joystick State (Brawl Stars hold-to-aim + drag-to-center to cancel + release-to-fire!)
  const aimStickRef = useRef<HTMLDivElement>(null);
  const [aimKnob, setAimKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isAimingStick, setIsAimingStick] = useState(false);
  const [isAimCancelling, setIsAimCancelling] = useState(false);
  const [hasDraggedAim, setHasDraggedAim] = useState(false);
  const aimPtrRef = useRef<number | null>(null);
  const aimHasDraggedOutRef = useRef<boolean>(false);
  const aimCancelRef = useRef<boolean>(false);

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
  const cancelRadius = 15;
  const dragOutThreshold = 18;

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

    if (dist >= dragOutThreshold && !aimHasDraggedOutRef.current) {
      aimHasDraggedOutRef.current = true;
      setHasDraggedAim(true);
    }

    const cancelling = aimHasDraggedOutRef.current && dist < cancelRadius;
    if (cancelling !== aimCancelRef.current) {
      aimCancelRef.current = cancelling;
      setIsAimCancelling(cancelling);
      onAimCancelChange(cancelling);
    }

    if (dist > 8 && !cancelling) {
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
    <div className="fixed inset-x-0 bottom-2 sm:bottom-4 pointer-events-none flex items-end justify-between px-3 sm:px-6 z-30 select-none touch-none">
      {/* Left: Move Joystick tucked cleanly in bottom-left corner */}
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
        className="pointer-events-auto relative w-24 h-24 rounded-full bg-slate-950/60 backdrop-blur-sm border-2 border-cyan-400/50 flex items-center justify-center touch-none shadow-2xl"
      >
        <div
          className={`w-10 h-10 rounded-full border-2 transition-transform duration-75 ${
            isMovingStick ? 'bg-cyan-400/85 border-white scale-105' : 'bg-cyan-950/80 border-cyan-400/70'
          }`}
          style={{ transform: `translate(${moveKnob.x}px, ${moveKnob.y}px)` }}
        />
      </div>

      {/* Right: Compact Bottom-Right Brawl-Stars Cluster (ZERO overlap with HUD or CardDock!) */}
      <div className="flex items-end gap-2 pointer-events-none">
        <div className="flex flex-col gap-1.5 items-center pointer-events-auto">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              onToggleMap();
            }}
            className="w-10 h-10 rounded-full bg-slate-950/80 border border-cyan-400/60 text-cyan-200 flex items-center justify-center active:scale-95 shadow-lg"
            title="地圖"
          >
            <Map className="w-4 h-4" />
          </button>

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              if (overdriveReady) onOverdrive();
            }}
            disabled={!overdriveReady}
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center active:scale-95 shadow-lg ${
              overdriveReady
                ? 'bg-amber-400/90 border-yellow-200 text-slate-950 font-black animate-pulse'
                : 'bg-slate-950/65 border-slate-700 text-slate-500'
            }`}
            title="過載"
          >
            <Flame className="w-4 h-4" />
          </button>

          <button
            onPointerDown={(e) => {
              e.preventDefault();
              if (dashReady) onDash();
            }}
            disabled={!dashReady}
            className={`w-11 h-11 rounded-full border-2 flex flex-col items-center justify-center active:scale-95 shadow-lg ${
              dashReady
                ? 'bg-cyan-400/90 border-white text-slate-950 font-black'
                : 'bg-slate-950/65 border-slate-800 text-slate-500'
            }`}
            title="衝刺"
          >
            <Zap className="w-3.5 h-3.5" />
            {!dashReady && <span className="text-[8px] font-mono">{dashCooldown.toFixed(0)}s</span>}
          </button>
        </div>

        {/* Hold-to-Aim + Drag-to-Center Cancel + Release-to-Fire Stick */}
        <div
          ref={aimStickRef}
          onPointerDown={(e) => {
            if (aimPtrRef.current !== null) return;
            e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            aimPtrRef.current = e.pointerId;
            aimHasDraggedOutRef.current = false;
            aimCancelRef.current = false;
            setHasDraggedAim(false);
            setIsAimCancelling(false);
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
            const cancelled = aimCancelRef.current;
            aimPtrRef.current = null;
            aimHasDraggedOutRef.current = false;
            aimCancelRef.current = false;
            setHasDraggedAim(false);
            setIsAimCancelling(false);
            setIsAimingStick(false);
            setAimKnob({ x: 0, y: 0 });
            onReleaseAim(cancelled);
          }}
          onPointerCancel={(e) => {
            if (aimPtrRef.current !== e.pointerId) return;
            aimPtrRef.current = null;
            aimHasDraggedOutRef.current = false;
            aimCancelRef.current = false;
            setHasDraggedAim(false);
            setIsAimCancelling(false);
            setIsAimingStick(false);
            setAimKnob({ x: 0, y: 0 });
            onReleaseAim(true);
          }}
          className={`pointer-events-auto relative w-24 h-24 rounded-full backdrop-blur-sm border-2 flex items-center justify-center touch-none shadow-2xl transition-colors ${
            isAimCancelling
              ? 'bg-red-950/90 border-red-500 shadow-red-500/50'
              : hasArmedCard
              ? 'bg-amber-950/75 border-amber-400 shadow-amber-400/35'
              : 'bg-rose-950/65 border-rose-400/70 shadow-rose-500/25'
          }`}
        >
          {/* Center cancel zone indicator when actively aiming */}
          {isAimingStick && hasDraggedAim && (
            <div
              className={`pointer-events-none absolute w-8 h-8 rounded-full border border-dashed flex items-center justify-center ${
                isAimCancelling
                  ? 'border-red-300 bg-red-500/35 text-red-100'
                  : 'border-slate-300/60 bg-slate-950/50 text-slate-300/70'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </div>
          )}

          {/* Cancel status badge above stick */}
          {isAimCancelling && (
            <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full bg-red-600/95 border border-red-300 text-[10px] font-black text-white shadow-lg">
              ✕ 放開取消開火
            </div>
          )}

          <div
            className={`w-11 h-11 rounded-full border-2 flex items-center justify-center transition-transform duration-75 ${
              isAimCancelling
                ? 'bg-red-600 border-red-200 text-white scale-95'
                : isAimingStick
                ? hasArmedCard
                  ? 'bg-amber-400 border-white text-slate-950 scale-110'
                  : 'bg-rose-500 border-white text-white scale-110'
                : hasArmedCard
                ? 'bg-amber-500/80 border-amber-200 text-slate-950'
                : 'bg-rose-500/80 border-rose-200 text-white'
            }`}
            style={{ transform: `translate(${aimKnob.x}px, ${aimKnob.y}px)` }}
          >
            {isAimCancelling ? <X className="w-5 h-5" /> : <Crosshair className="w-5 h-5" />}
          </div>
        </div>
      </div>
    </div>
  );
};
