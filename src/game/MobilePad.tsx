import { useCallback, useRef, useState } from "react";
import type { GameState } from "./types";
import { interact } from "./engine";

/**
 * Large virtual stick + action cluster.
 * Writes analog stick (screen space) into state.stick — engine turns that
 * into camera-relative move / vehicle throttle+steer.
 */
export function MobilePad({
  stateRef,
  onHud,
  inVehicle,
  visible,
}: {
  stateRef: React.MutableRefObject<GameState>;
  onHud: () => void;
  inVehicle: boolean;
  visible: boolean;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const ptrId = useRef<number | null>(null);

  const clear = useCallback(() => {
    const s = stateRef.current;
    s.stick.x = 0;
    s.stick.y = 0;
    s.stick.active = false;
    setKnob({ x: 0, y: 0 });
    active.current = false;
    ptrId.current = null;
  }, [stateRef]);

  const apply = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = clientX - r.left - r.width / 2;
      const dy = clientY - r.top - r.height / 2;
      const max = Math.min(r.width, r.height) * 0.42;
      const len = Math.hypot(dx, dy);
      const c = Math.min(len, max);
      const nx = len > 0.001 ? (dx / len) * c : 0;
      const ny = len > 0.001 ? (dy / len) * c : 0;
      setKnob({ x: nx, y: ny });

      // deadzone ~12% of radius — then full analog
      const dead = max * 0.12;
      const s = stateRef.current;
      if (c < dead) {
        s.stick.x = 0;
        s.stick.y = 0;
        s.stick.active = true;
        return;
      }
      const mag = Math.min(1, (c - dead) / (max - dead));
      s.stick.x = (dx / len) * mag;
      s.stick.y = (dy / len) * mag;
      s.stick.active = true;
    },
    [stateRef],
  );

  if (!visible) return null;

  const btn =
    "flex h-16 w-16 items-center justify-center rounded-full border-2 bg-ui-panel/95 text-sm font-black shadow-xl active:scale-95 sm:h-14 sm:w-14 sm:text-xs";

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-10 z-30 flex items-end justify-between px-3 sm:bottom-8 sm:px-4">
      {/* Stick */}
      <div
        ref={baseRef}
        className="pointer-events-auto relative h-[9.5rem] w-[9.5rem] touch-none select-none rounded-full border-[3px] border-accent/40 bg-ui-bg/70 shadow-2xl sm:h-[8rem] sm:w-[8rem]"
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          active.current = true;
          ptrId.current = e.pointerId;
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          apply(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!active.current || (ptrId.current != null && e.pointerId !== ptrId.current)) return;
          e.preventDefault();
          e.stopPropagation();
          apply(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          e.stopPropagation();
          clear();
        }}
        onPointerCancel={() => clear()}
        onLostPointerCapture={() => clear()}
      >
        <div className="pointer-events-none absolute inset-3 rounded-full border border-ui-border/50" />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent bg-moss/90 shadow-lg sm:h-14 sm:w-14"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
        <span className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-bold text-ui-muted">
          MOVE
        </span>
      </div>

      {/* Actions */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex gap-2">
          <button
            type="button"
            className={`${btn} border-gold/50 text-gold`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              stateRef.current.zoom = Math.min(4.5, stateRef.current.zoom + 0.45);
              onHud();
            }}
          >
            −
          </button>
          <button
            type="button"
            className={`${btn} border-gold/50 text-gold`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              stateRef.current.zoom = Math.max(0.4, stateRef.current.zoom - 0.45);
              onHud();
            }}
          >
            +
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={`${btn} border-ui-border text-ui-text`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const s = stateRef.current;
              const d = 0.35 * (s.controls.invertCamX ? -1 : 1) * (s.controls.camSense || 1);
              if (s.inVehicleId) s.camOrbit += d;
              else s.camYaw += d;
              s.camManual = 8;
              onHud();
            }}
            onPointerUp={() => stateRef.current.keys.delete("KeyQ")}
            onPointerCancel={() => stateRef.current.keys.delete("KeyQ")}
            onPointerLeave={() => stateRef.current.keys.delete("KeyQ")}
          >
            ↺
          </button>
          <button
            type="button"
            className={`${btn} border-ui-border text-ui-text`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const s = stateRef.current;
              const d = 0.35 * (s.controls.invertCamX ? -1 : 1) * (s.controls.camSense || 1);
              if (s.inVehicleId) s.camOrbit -= d;
              else s.camYaw -= d;
              s.camManual = 8;
              onHud();
            }}
            onPointerUp={() => stateRef.current.keys.delete("KeyE")}
            onPointerCancel={() => stateRef.current.keys.delete("KeyE")}
            onPointerLeave={() => stateRef.current.keys.delete("KeyE")}
          >
            ↻
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={`${btn} border-accent/60 text-accent`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (inVehicle) stateRef.current.keys.add("Space");
              else stateRef.current.keys.add("KeyR");
            }}
            onPointerUp={() => {
              stateRef.current.keys.delete("Space");
              stateRef.current.keys.delete("KeyR");
            }}
            onPointerCancel={() => {
              stateRef.current.keys.delete("Space");
              stateRef.current.keys.delete("KeyR");
            }}
            onPointerLeave={() => {
              stateRef.current.keys.delete("Space");
              stateRef.current.keys.delete("KeyR");
            }}
          >
            {inVehicle ? "FIRE" : "ATK"}
          </button>
          <button
            type="button"
            className={`${btn} border-gold/70 text-gold`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!inVehicle) stateRef.current.keys.add("Space");
            }}
            onPointerUp={() => {
              if (!inVehicle) stateRef.current.keys.delete("Space");
            }}
            onPointerCancel={() => {
              if (!inVehicle) stateRef.current.keys.delete("Space");
            }}
            onPointerLeave={() => {
              if (!inVehicle) stateRef.current.keys.delete("Space");
            }}
          >
            {inVehicle ? "—" : "JMP"}
          </button>
          <button
            type="button"
            className={`${btn} flex-col border-moss text-moss-bright`}
            style={{ touchAction: "none" }}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              interact(stateRef.current);
              onHud();
            }}
          >
            USE
          </button>
        </div>
      </div>
    </div>
  );
}
