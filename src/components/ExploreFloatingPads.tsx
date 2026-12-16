import {
  ChevronDown,
  ChevronUp,
  Compass,
  GripHorizontal,
  Move,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Map3DCameraStats, Map3DMotionVector, Map3DNavCommand } from './GoogleMap3DSurroundings';

interface Pos {
  x: number;
  y: number;
}

interface ExploreFloatingPadsProps {
  camStats: Map3DCameraStats;
  orbitActive: boolean;
  lookOpen: boolean;
  moveOpen: boolean;
  motionVectorRef: React.MutableRefObject<Map3DMotionVector>;
  onLookOpenChange: (open: boolean) => void;
  onMoveOpenChange: (open: boolean) => void;
  onToggleOrbit: () => void;
  onDispatchNav: (
    cmd:
      | { type: 'rotate'; delta: number }
      | { type: 'tilt'; delta: number }
      | { type: 'zoom'; factor: number }
      | { type: 'pan'; forward: number; right: number }
      | { type: 'birdseye' }
      | { type: 'orbit'; active: boolean }
      | { type: 'reset' }
  ) => void;
  onResetToBarclay: () => void;
  onMotionActiveChange: (active: boolean) => void;
}

function clampPos(pos: Pos, el: HTMLElement | null, container: HTMLElement | null): Pos {
  if (!el || !container) return pos;
  const cw = container.clientWidth;
  const ch = container.clientHeight;
  const ew = el.offsetWidth;
  const eh = el.offsetHeight;
  const maxX = Math.max(8, cw - ew - 8);
  const maxY = Math.max(8, ch - eh - 40);
  return {
    x: Math.round(Math.max(8, Math.min(maxX, pos.x))),
    y: Math.round(Math.max(8, Math.min(maxY, pos.y))),
  };
}

function useDraggablePad(
  elRef: React.RefObject<HTMLDivElement | null>,
  containerRef: React.RefObject<HTMLDivElement | null>,
  pos: Pos | null,
  setPos: React.Dispatch<React.SetStateAction<Pos | null>>,
  onTap?: () => void
) {
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button[data-no-drag="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    const current = pos ?? {
      x: elRef.current?.offsetLeft ?? 12,
      y: elRef.current?.offsetTop ?? 12,
    };
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: current.x,
      origY: current.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) d.moved = true;
    if (!d.moved) return;
    const next = clampPos(
      { x: d.origX + dx, y: d.origY + dy },
      elRef.current,
      containerRef.current
    );
    setPos(next);
  };

  const onPointerUpOrCancel = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const wasTap = !d.moved;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (wasTap && onTap) onTap();
  };

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerUpOrCancel,
    onPointerCancel: onPointerUpOrCancel,
  };
}

export function ExploreFloatingPads({
  camStats,
  orbitActive,
  lookOpen,
  moveOpen,
  motionVectorRef,
  onLookOpenChange,
  onMoveOpenChange,
  onToggleOrbit,
  onDispatchNav,
  onResetToBarclay,
  onMotionActiveChange,
}: ExploreFloatingPadsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lookElRef = useRef<HTMLDivElement>(null);
  const moveElRef = useRef<HTMLDivElement>(null);

  const [lookPos, setLookPos] = useState<Pos | null>(null);
  const [movePos, setMovePos] = useState<Pos | null>(null);

  // Touchpad / Joystick visual puck offsets (-1..1)
  const [lookPuck, setLookPuck] = useState<Pos>({ x: 0, y: 0 });
  const [movePuck, setMovePuck] = useState<Pos>({ x: 0, y: 0 });

  const lookPadRef = useRef<HTMLDivElement>(null);
  const movePadRef = useRef<HTMLDivElement>(null);

  // Initialize default corners and keep both pads clamped inside viewport on toggle/resize
  useLayoutEffect(() => {
    const syncLayout = () => {
      const c = containerRef.current;
      if (!c) return;
      const cw = c.clientWidth;
      const ch = c.clientHeight;
      const isCompact = cw < 768;

      if (lookElRef.current) {
        setLookPos((prev) => {
          const w = lookElRef.current!.offsetWidth;
          const seed = prev ?? { x: cw - w - 12, y: 12 };
          return clampPos(seed, lookElRef.current, c);
        });
      }
      if (moveElRef.current) {
        setMovePos((prev) => {
          const w = moveElRef.current!.offsetWidth;
          const h = moveElRef.current!.offsetHeight;
          const seed =
            prev ??
            (isCompact
              ? { x: 12, y: Math.max(12, ch - h - 44) }
              : { x: cw - w - 12, y: Math.max(12, ch - h - 108) });
          return clampPos(seed, moveElRef.current, c);
        });
      }
    };

    syncLayout();
    window.addEventListener('resize', syncLayout);
    return () => window.removeEventListener('resize', syncLayout);
  }, [lookOpen, moveOpen]);

  const lookHeaderDrag = useDraggablePad(lookElRef, containerRef, lookPos, setLookPos, () =>
    onLookOpenChange(!lookOpen)
  );
  const moveHeaderDrag = useDraggablePad(moveElRef, containerRef, movePos, setMovePos, () =>
    onMoveOpenChange(!moveOpen)
  );

  // Stop active motion safely on unmount or retract
  const stopMotion = useCallback(() => {
    motionVectorRef.current = {
      panForward: 0,
      panRight: 0,
      dHeading: 0,
      dTilt: 0,
      zoomRate: 0,
    };
    onMotionActiveChange(false);
    setLookPuck({ x: 0, y: 0 });
    setMovePuck({ x: 0, y: 0 });
  }, [motionVectorRef, onMotionActiveChange]);

  useEffect(() => {
    if (!lookOpen && !moveOpen) stopMotion();
  }, [lookOpen, moveOpen, stopMotion]);

  useEffect(() => {
    window.addEventListener('blur', stopMotion);
    return () => window.removeEventListener('blur', stopMotion);
  }, [stopMotion]);

  // 1-Finger Look / Tilt Touchpad handlers
  const lookStickIdRef = useRef<number | null>(null);
  const updateLookStick = (clientX: number, clientY: number) => {
    const pad = lookPadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((clientY - rect.top) / rect.height) * 2 - 1));
    setLookPuck({ x: nx, y: ny });
    motionVectorRef.current.dHeading = nx * 95;
    motionVectorRef.current.dTilt = -ny * 46;
    onMotionActiveChange(true);
  };

  // 1-Finger Move Joystick handlers
  const moveStickIdRef = useRef<number | null>(null);
  const updateMoveStick = (clientX: number, clientY: number) => {
    const pad = movePadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const rawX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const rawY = ((clientY - rect.top) / rect.height) * 2 - 1;
    const mag = Math.hypot(rawX, rawY);
    const nx = mag > 1 ? rawX / mag : rawX;
    const ny = mag > 1 ? rawY / mag : rawY;
    setMovePuck({ x: nx, y: ny });
    motionVectorRef.current.panRight = nx;
    motionVectorRef.current.panForward = -ny;
    onMotionActiveChange(true);
  };

  // Continuous hold zoom helper
  const startZoomHold = (rate: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    motionVectorRef.current.zoomRate = rate;
    onMotionActiveChange(true);
  };
  const endZoomHold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    motionVectorRef.current.zoomRate = 0;
    const v = motionVectorRef.current;
    if (v.panForward === 0 && v.panRight === 0 && v.dHeading === 0 && v.dTilt === 0) {
      onMotionActiveChange(false);
    }
  };

  // Unused Map3DNavCommand type reference guard is clean
  const _fireBirdseye = () => {
    const cmd: Extract<Map3DNavCommand, { type: 'birdseye' }> = { type: 'birdseye', nonce: 0 };
    onDispatchNav({ type: cmd.type });
  };

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      {/* 1. Retractable & Movable LOOK Tab (main > div:nth-of-type(2) > div:nth-of-type(1)) */}
      <div
        ref={lookElRef}
        style={
          lookPos
            ? { left: lookPos.x, top: lookPos.y }
            : { right: 12, top: 12 }
        }
        className="pointer-events-auto absolute border border-zinc-800 bg-zinc-950/92 shadow-xl"
      >
        {!lookOpen ? (
          <div
            {...lookHeaderDrag}
            role="button"
            tabIndex={0}
            aria-label="Expand Look controls (drag to move)"
            title="Tap to expand Look pad or drag anywhere on screen"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onLookOpenChange(true);
            }}
            className="flex cursor-grab touch-none items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-zinc-200 select-none hover:bg-zinc-900 active:cursor-grabbing"
          >
            <GripHorizontal className="h-3 w-3 text-zinc-500" />
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            <span>Look</span>
            <span className="font-mono text-[10px] text-zinc-400 tabular-nums">
              {camStats.heading}°
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          </div>
        ) : (
          <div className="flex w-[156px] flex-col gap-1.5 p-2">
            {/* Draggable Header */}
            <div
              {...lookHeaderDrag}
              className="flex cursor-grab touch-none items-center justify-between gap-1 border-b border-zinc-800/80 pb-1 text-[10px] font-semibold tracking-wide text-zinc-200 uppercase select-none active:cursor-grabbing"
            >
              <span className="flex items-center gap-1">
                <GripHorizontal className="h-3 w-3 text-zinc-500" />
                <Compass className="h-3 w-3 text-amber-400" />
                Look
              </span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-zinc-400 tabular-nums">{camStats.heading}°</span>
                <button
                  type="button"
                  data-no-drag="true"
                  onClick={() => onLookOpenChange(false)}
                  aria-label="Retract Look controls"
                  className="flex h-5 w-5 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 1-Finger Orbit & Tilt Touchpad */}
            <div
              ref={lookPadRef}
              aria-label="One-finger look and tilt pad"
              onPointerDown={(e) => {
                e.preventDefault();
                lookStickIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateLookStick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (lookStickIdRef.current === e.pointerId) {
                  updateLookStick(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (lookStickIdRef.current === e.pointerId) {
                  lookStickIdRef.current = null;
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  motionVectorRef.current.dHeading = 0;
                  motionVectorRef.current.dTilt = 0;
                  setLookPuck({ x: 0, y: 0 });
                  const v = motionVectorRef.current;
                  if (v.panForward === 0 && v.panRight === 0 && v.zoomRate === 0) {
                    onMotionActiveChange(false);
                  }
                }
              }}
              onPointerCancel={() => {
                lookStickIdRef.current = null;
                motionVectorRef.current.dHeading = 0;
                motionVectorRef.current.dTilt = 0;
                setLookPuck({ x: 0, y: 0 });
                const v = motionVectorRef.current;
                if (v.panForward === 0 && v.panRight === 0 && v.zoomRate === 0) {
                  onMotionActiveChange(false);
                }
              }}
              className="relative h-[86px] w-full touch-none overflow-hidden border border-zinc-700/80 bg-zinc-900/90 select-none"
            >
              {/* Crosshair */}
              <div className="pointer-events-none absolute top-1/2 right-0 left-0 h-px bg-zinc-800" />
              <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-zinc-800" />
              <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[9px] text-zinc-500">
                Tilt ↑
              </span>
              <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] text-zinc-500">
                Tilt ↓
              </span>
              <span className="pointer-events-none absolute top-1/2 left-1.5 -translate-y-1/2 text-[9px] text-zinc-500">
                ↺
              </span>
              <span className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-[9px] text-zinc-500">
                ↻
              </span>

              {/* Thumb Puck */}
              <div
                style={{
                  transform: `translate(${lookPuck.x * 48}px, ${lookPuck.y * 26}px)`,
                }}
                className="pointer-events-none absolute top-1/2 left-1/2 -mt-3 -ml-3 flex h-6 w-6 items-center justify-center border border-amber-400 bg-amber-500/30 shadow"
              >
                <div className="h-1.5 w-1.5 bg-amber-300" />
              </div>
            </div>

            {/* Hold-to-Zoom +/- */}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onPointerDown={startZoomHold(-1.15)}
                onPointerUp={endZoomHold}
                onPointerCancel={endZoomHold}
                title="Hold to zoom in"
                aria-label="Zoom in"
                className="flex h-8 touch-none items-center justify-center gap-1 border border-zinc-800 bg-zinc-900 text-[11px] font-medium text-zinc-200 select-none hover:border-amber-400/60 hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span>In</span>
              </button>
              <button
                type="button"
                onPointerDown={startZoomHold(1.15)}
                onPointerUp={endZoomHold}
                onPointerCancel={endZoomHold}
                title="Hold to zoom out"
                aria-label="Zoom out"
                className="flex h-8 touch-none items-center justify-center gap-1 border border-zinc-800 bg-zinc-900 text-[11px] font-medium text-zinc-200 select-none hover:border-amber-400/60 hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
                <span>Out</span>
              </button>
            </div>

            {/* Quick 360° Orbit & District Overview */}
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={onToggleOrbit}
                className={`border py-1.5 text-[10px] font-medium transition ${
                  orbitActive
                    ? 'border-amber-400 bg-amber-500 text-zinc-950'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700 hover:text-white'
                }`}
              >
                {orbitActive ? 'Stop' : '360°'}
              </button>
              <button
                type="button"
                onClick={_fireBirdseye}
                className="border border-zinc-800 bg-zinc-900 py-1.5 text-[10px] font-medium text-zinc-200 transition hover:border-amber-400/60 hover:text-white"
              >
                Overview
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. Retractable & Movable MOVE Tab (main > div:nth-of-type(2) > div:nth-of-type(2)) */}
      <div
        ref={moveElRef}
        style={
          movePos
            ? { left: movePos.x, top: movePos.y }
            : { left: 12, bottom: 48 }
        }
        className="pointer-events-auto absolute border border-zinc-800 bg-zinc-950/92 shadow-xl"
      >
        {!moveOpen ? (
          <div
            {...moveHeaderDrag}
            role="button"
            tabIndex={0}
            aria-label="Expand Move joystick (drag to move)"
            title="Tap to expand Move joystick or drag anywhere on screen"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onMoveOpenChange(true);
            }}
            className="flex cursor-grab touch-none items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium text-zinc-200 select-none hover:bg-zinc-900 active:cursor-grabbing"
          >
            <GripHorizontal className="h-3 w-3 text-zinc-500" />
            <Move className="h-3.5 w-3.5 text-cyan-400" />
            <span>Move</span>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
          </div>
        ) : (
          <div className="flex w-[142px] flex-col gap-1.5 p-2">
            {/* Draggable Header */}
            <div
              {...moveHeaderDrag}
              className="flex cursor-grab touch-none items-center justify-between gap-1 border-b border-zinc-800/80 pb-1 text-[10px] font-semibold tracking-wide text-zinc-200 uppercase select-none active:cursor-grabbing"
            >
              <span className="flex items-center gap-1">
                <GripHorizontal className="h-3 w-3 text-zinc-500" />
                <Move className="h-3 w-3 text-cyan-400" />
                Move
              </span>
              <button
                type="button"
                data-no-drag="true"
                onClick={() => onMoveOpenChange(false)}
                aria-label="Retract Move controls"
                className="flex h-5 w-5 items-center justify-center border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 1-Finger Virtual Move Joystick */}
            <div className="flex justify-center py-0.5">
              <div
                ref={movePadRef}
                aria-label="One-finger map move joystick"
                onPointerDown={(e) => {
                  e.preventDefault();
                  moveStickIdRef.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateMoveStick(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (moveStickIdRef.current === e.pointerId) {
                    updateMoveStick(e.clientX, e.clientY);
                  }
                }}
                onPointerUp={(e) => {
                  if (moveStickIdRef.current === e.pointerId) {
                    moveStickIdRef.current = null;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    motionVectorRef.current.panForward = 0;
                    motionVectorRef.current.panRight = 0;
                    setMovePuck({ x: 0, y: 0 });
                    const v = motionVectorRef.current;
                    if (v.dHeading === 0 && v.dTilt === 0 && v.zoomRate === 0) {
                      onMotionActiveChange(false);
                    }
                  }
                }}
                onPointerCancel={() => {
                  moveStickIdRef.current = null;
                  motionVectorRef.current.panForward = 0;
                  motionVectorRef.current.panRight = 0;
                  setMovePuck({ x: 0, y: 0 });
                  const v = motionVectorRef.current;
                  if (v.dHeading === 0 && v.dTilt === 0 && v.zoomRate === 0) {
                    onMotionActiveChange(false);
                  }
                }}
                className="relative h-[100px] w-[100px] touch-none rounded-full border border-zinc-700 bg-zinc-900/95 select-none"
              >
                <div className="pointer-events-none absolute top-1/2 right-2 left-2 h-px bg-zinc-800" />
                <div className="pointer-events-none absolute top-2 bottom-2 left-1/2 w-px bg-zinc-800" />
                <span className="pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 text-[9px] text-zinc-500">
                  ▲
                </span>
                <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] text-zinc-500">
                  ▼
                </span>
                <span className="pointer-events-none absolute top-1/2 left-1.5 -translate-y-1/2 text-[9px] text-zinc-500">
                  ◀
                </span>
                <span className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-[9px] text-zinc-500">
                  ▶
                </span>

                {/* Joystick Puck */}
                <div
                  style={{
                    transform: `translate(${movePuck.x * 32}px, ${movePuck.y * 32}px)`,
                  }}
                  className="pointer-events-none absolute top-1/2 left-1/2 -mt-4 -ml-4 flex h-8 w-8 items-center justify-center rounded-full border border-cyan-400 bg-cyan-500/30 shadow"
                >
                  <div className="h-2 w-2 rounded-full bg-cyan-300" />
                </div>
              </div>
            </div>

            {/* Reset Home */}
            <button
              type="button"
              onClick={onResetToBarclay}
              className="flex items-center justify-center gap-1 border border-zinc-800 bg-zinc-900 py-1.5 text-[10px] font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Barclay Home</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
