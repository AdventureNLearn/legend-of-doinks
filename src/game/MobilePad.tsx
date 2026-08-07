import { useCallback, useRef, useState } from "react";
import type { GameState } from "./types";
import { interact } from "./engine";

const MOVE = ["KeyW", "KeyA", "KeyS", "KeyD"] as const;

/** Virtual stick + ATK/JMP/USE/Cam for phones. Maps into the same keys Set as WASD. */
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

  const clear = useCallback(() => {
    for (const c of MOVE) stateRef.current.keys.delete(c);
    setKnob({ x: 0, y: 0 });
    active.current = false;
  }, [stateRef]);

  const apply = useCallback(
    (dx: number, dy: number) => {
      const max = 42;
      const len = Math.hypot(dx, dy);
      const nx = len > 0 ? dx / len : 0;
      const ny = len > 0 ? dy / len : 0;
      const c = Math.min(len, max);
      setKnob({ x: nx * c, y: ny * c });
      for (const k of MOVE) stateRef.current.keys.delete(k);
      if (c < 10) return;
      if (ny < -0.35) stateRef.current.keys.add("KeyW");
      if (ny > 0.35) stateRef.current.keys.add("KeyS");
      if (nx < -0.35) stateRef.current.keys.add("KeyA");
      if (nx > 0.35) stateRef.current.keys.add("KeyD");
    },
    [stateRef],
  );

  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-8 z-30 flex items-end justify-between px-3">
      <div
        ref={baseRef}
        className="pointer-events-auto relative h-[7.5rem] w-[7.5rem] touch-none rounded-full border-2 border-ui-border/80 bg-ui-bg/55 shadow-lg"
        style={{ touchAction: "none" }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          active.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          const r = baseRef.current!.getBoundingClientRect();
          apply(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
        }}
        onPointerMove={(e) => {
          if (!active.current) return;
          e.preventDefault();
          const r = baseRef.current!.getBoundingClientRect();
          apply(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
        }}
        onPointerUp={() => clear()}
        onPointerCancel={() => clear()}
      >
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/50 bg-swamp-mid/90"
          style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }}
        />
      </div>
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ui-border bg-ui-panel/90 text-xs font-bold"
            onPointerDown={(e) => {
              e.preventDefault();
              stateRef.current.keys.add("KeyQ");
            }}
            onPointerUp={() => stateRef.current.keys.delete("KeyQ")}
            onPointerLeave={() => stateRef.current.keys.delete("KeyQ")}
          >
            CamL
          </button>
          <button
            type="button"
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ui-border bg-ui-panel/90 text-xs font-bold"
            onPointerDown={(e) => {
              e.preventDefault();
              stateRef.current.keys.add("KeyE");
            }}
            onPointerUp={() => stateRef.current.keys.delete("KeyE")}
            onPointerLeave={() => stateRef.current.keys.delete("KeyE")}
          >
            CamR
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-accent/50 bg-ui-panel/90 text-xs font-bold text-accent"
            onPointerDown={(e) => {
              e.preventDefault();
              if (inVehicle) stateRef.current.keys.add("Space");
              else stateRef.current.keys.add("KeyR");
            }}
            onPointerUp={() => {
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
            className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold/60 bg-ui-panel/90 text-xs font-bold text-gold"
            onPointerDown={(e) => {
              e.preventDefault();
              if (!inVehicle) stateRef.current.keys.add("Space");
            }}
            onPointerUp={() => {
              if (!inVehicle) stateRef.current.keys.delete("Space");
            }}
            onPointerLeave={() => {
              if (!inVehicle) stateRef.current.keys.delete("Space");
            }}
          >
            {inVehicle ? "-" : "JMP"}
          </button>
          <button
            type="button"
            className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-moss bg-ui-panel/90 text-xs font-bold text-moss-bright"
            onPointerDown={(e) => {
              e.preventDefault();
              interact(stateRef.current);
              onHud();
            }}
          >
            USE
            <span className="text-[9px] opacity-70">F</span>
          </button>
        </div>
      </div>
    </div>
  );
}
