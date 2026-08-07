import { useEffect, useRef, useState, useCallback, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { createInitialState } from "./worlds";
import { interact, restartGame, startGame } from "./engine";
import { Scene3D } from "./Scene3D";
import { MOD_LABELS, SIGN_OFF, WORLD_META } from "./types";
import type { GameState } from "./types";

export function LegendOfDoinks() {
  const stateRef = useRef<GameState>(createInitialState());
  const [hudTick, setHudTick] = useState(0);
  const [showCreator, setShowCreator] = useState(false);
  const [creatorNote, setCreatorNote] = useState("");

  const onHud = useCallback(() => setHudTick((t) => t + 1), []);

  useEffect(() => {
    const state = stateRef.current;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && e.code !== "Space" && e.code !== "KeyR" && e.code !== "KeyQ" && e.code !== "KeyE")
        return;
      state.keys.add(e.code);

      if (e.code === "Enter") {
        if (state.phase === "title") startGame(state);
        else if (state.phase === "dead") {
          restartGame(state);
          startGame(state);
        } else if (state.phase === "victory") state.phase = "playing";
        else if (state.phase === "dialogue") interact(state);
        e.preventDefault();
        onHud();
      }
      if (e.code === "KeyE" || e.code === "KeyF") {
        // E is also cam orbit — only interact when F
        if (e.code === "KeyF") {
          if (
            state.phase === "dialogue" ||
            state.phase === "playing" ||
            state.phase === "interior"
          ) {
            interact(state);
            e.preventDefault();
            onHud();
          }
        }
      }
      if (e.code === "Space" && state.phase === "dialogue") {
        interact(state);
        e.preventDefault();
        onHud();
      }
      if (e.code === "Space" && (state.phase === "playing" || state.phase === "interior")) {
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      state.keys.delete(e.code);
    };
    const onBlur = () => state.keys.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [onHud]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__controlsTest = {
      getYaw: () => {
        const s = stateRef.current;
        if (s.inVehicleId) {
          const v = s.vehicles.find((x) => x.id === s.inVehicleId);
          return v?.yaw ?? 0;
        }
        return s.player.facing;
      },
      getSpeed: () => {
        const s = stateRef.current;
        if (s.inVehicleId) {
          const v = s.vehicles.find((x) => x.id === s.inVehicleId);
          return Math.abs(v?.driveSpeed ?? 0);
        }
        return Math.hypot(s.player.vx, s.player.vy);
      },
      getJump: () => stateRef.current.player.jumpZ ?? 0,
      getOrbit: () => stateRef.current.camOrbit,
      setKeys: (codes: string[]) => {
        stateRef.current.keys = new Set(codes);
      },
    };
    return () => {
      delete window.__controlsTest;
    };
  }, []);

  const state = stateRef.current;
  void hudTick;
  const phase = state.phase;
  const quest = state.quest;
  const dialogue = state.dialogue[state.dialogueIndex];
  const hpPct = Math.max(0, state.player.hp / state.player.maxHp);
  const meta = WORLD_META[state.worldId];
  const vehicle = state.vehicles.find((v) => v.id === state.inVehicleId);
  const mods = vehicle?.mods || [];

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-swamp-deep text-ui-text">
      <header className="z-20 flex shrink-0 items-center justify-between gap-3 border-b border-ui-border bg-ui-bg/90 px-3 py-2 backdrop-blur sm:px-4">
        <div className="min-w-0">
          <h1 className="truncate font-display text-sm font-bold tracking-tight text-accent sm:text-base">
            Legend of Doinks
          </h1>
          <p className="truncate text-[11px] text-ui-muted sm:text-xs">
            King @DoinksTheFrog · {meta.name} · {SIGN_OFF}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stateRef.current.camOrbit += 0.45;
              stateRef.current.camManual = 3;
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2 py-1.5 text-xs font-medium hover:border-moss"
            title="Orbit cam left"
          >
            ↺ Cam
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.camOrbit -= 0.45;
              stateRef.current.camManual = 3;
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2 py-1.5 text-xs font-medium hover:border-moss"
            title="Orbit cam right"
          >
            ↻ Cam
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.zoom = Math.min(2.8, stateRef.current.zoom + 0.35);
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2 py-1.5 text-xs font-medium hover:border-moss"
          >
            − Field
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.zoom = Math.max(0.5, stateRef.current.zoom - 0.35);
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2 py-1.5 text-xs font-medium hover:border-moss"
          >
            + Close
          </button>
          <button
            type="button"
            onClick={() => setShowCreator((v) => !v)}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2.5 py-1.5 text-xs font-medium hover:border-moss hover:text-accent"
          >
            Creator
          </button>
          <button
            type="button"
            onClick={() => {
              restartGame(stateRef.current);
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2.5 py-1.5 text-xs font-medium hover:border-moss"
          >
            Title
          </button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1 touch-none">
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: [24, 8, 32], fov: 50, near: 0.1, far: 250 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            preserveDrawingBuffer: true,
          }}
          className="h-full w-full touch-none"
          style={{ touchAction: "none" }}
          onCreated={({ gl, camera }) => {
            gl.setClearColor("#0a1410");
            camera.position.set(24, 8, 32);
          }}
        >
          <Suspense fallback={null}>
            <Scene3D stateRef={stateRef} onHud={onHud} />
          </Suspense>
        </Canvas>

        {phase === "title" && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-b from-black/60 via-transparent to-black/75 px-4 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-accent drop-shadow sm:text-5xl">
              Legend of Doinks
            </h2>
            <p className="mt-3 max-w-lg text-sm font-semibold text-gold sm:text-base">
              King of RTARDIA — @DoinksTheFrog
            </p>
            <p className="mt-1 text-xs font-bold text-accent sm:text-sm">
              Awesome Headband · Nose-first drives · Orbit cam
            </p>
            <p className="mt-2 max-w-md text-xs text-ui-muted sm:text-sm">
              W = forward · Q/E or right-drag = rotate camera
            </p>
            <p className="mt-8 animate-pulse text-sm font-bold text-accent sm:text-lg">
              Press ENTER or TAP — the King enters
            </p>
            <p className="mt-6 text-sm font-semibold tracking-wide text-gold">{SIGN_OFF}</p>
          </div>
        )}

        {phase !== "title" && (
          <>
            <div className="pointer-events-none absolute left-3 top-3 z-10 w-48 rounded-lg border border-ui-border bg-ui-bg/85 p-2 backdrop-blur">
              <div className="mb-1 flex justify-between text-[11px] font-semibold">
                <span>King Doinks</span>
                <span>
                  {Math.ceil(state.player.hp)}/{state.player.maxHp}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-swamp-mid">
                <div
                  className="h-full rounded bg-moss-bright transition-all"
                  style={{ width: `${hpPct * 100}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-gold">Headband: Awesome</p>
              {(state.player.jumpZ ?? 0) > 2 && (
                <p className="text-[10px] text-accent">Hopping…</p>
              )}
              {vehicle && (
                <div className="mt-1 border-t border-ui-border/60 pt-1">
                  <p className="text-[10px] font-semibold text-accent">
                    {vehicle.name} · {Math.round(Math.abs(vehicle.driveSpeed ?? 0))}
                  </p>
                  {mods.length > 0 && (
                    <p className="text-[9px] leading-tight text-ui-muted">
                      {mods.map((m) => MOD_LABELS[m]).join(" · ")}
                    </p>
                  )}
                  <p className="text-[9px] text-ui-muted">
                    Cam orbit {(state.camOrbit * (180 / Math.PI)).toFixed(0)}° · Q/E free look
                  </p>
                </div>
              )}
            </div>
            <div className="pointer-events-none absolute right-3 top-3 z-10 w-52 rounded-lg border border-ui-border bg-ui-bg/85 p-2 backdrop-blur">
              <p className="text-[11px] font-semibold text-accent">{meta.name}</p>
              <p className="text-[10px] text-ui-muted">{meta.tagline}</p>
              <p className="mt-1 text-xs text-ui-text">
                {quest.turnedIn
                  ? "Quest complete — roam as King"
                  : `Mudlings ${quest.mudlingsKilled}/${quest.mudlingsRequired}`}
              </p>
              {quest.goddardUnlocked && (
                <p className="text-[11px] text-[#8aa0b8]">Goddard ONLINE</p>
              )}
              <p className="mt-1 text-[10px] text-ui-muted">
                Zoom {state.zoom.toFixed(1)}× · Worlds {quest.worldsVisited.length}/4
              </p>
              {state.vehicleGarage.length > 0 && (
                <p className="text-[10px] text-gold">Garage: {state.vehicleGarage.length} mods</p>
              )}
              {state.interiorLabel && (
                <p className="text-[11px] font-semibold text-gold">Inside: {state.interiorLabel}</p>
              )}
            </div>
          </>
        )}

        {phase === "dialogue" && dialogue && (
          <div className="absolute bottom-16 left-1/2 z-20 w-[min(92%,36rem)] -translate-x-1/2 rounded-xl border border-ui-border bg-ui-panel/95 p-4 shadow-2xl backdrop-blur">
            <p className="text-sm font-bold text-accent">{dialogue.speaker}</p>
            <p className="mt-2 text-sm leading-relaxed text-ui-text">{dialogue.text}</p>
            <p className="mt-3 text-right text-[11px] text-ui-muted">F / Space / Tap — continue</p>
          </div>
        )}

        {phase === "dead" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/65 px-4 text-center">
            <p className="text-3xl font-bold text-blood">King down</p>
            <p className="mt-2 text-sm text-ui-text">Press ENTER / TAP to rise again</p>
            <p className="mt-4 font-semibold text-gold">{SIGN_OFF}</p>
          </div>
        )}
        {phase === "victory" && (
          <div className="pointer-events-none absolute left-1/2 top-24 z-20 w-[min(92%,22rem)] -translate-x-1/2 rounded-xl border border-gold bg-ui-panel/90 p-4 text-center backdrop-blur">
            <p className="text-xl font-bold text-gold">King's Protocol Online</p>
            <p className="mt-1 text-sm text-accent">Goddard + modular garage unlocked</p>
            <p className="mt-2 text-xs font-semibold text-gold">{SIGN_OFF}</p>
          </div>
        )}

        {state.messageTimer > 0 && state.message && phase !== "title" && (
          <div className="pointer-events-none absolute bottom-28 left-1/2 z-10 max-w-[90%] -translate-x-1/2 rounded-lg border border-ui-border bg-ui-bg/90 px-3 py-1.5 text-center text-xs font-semibold text-gold backdrop-blur">
            {state.message}
          </div>
        )}

        <div className="pointer-events-none absolute bottom-10 right-3 z-20 flex flex-col gap-2 sm:bottom-12">
          <button
            type="button"
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-ui-border bg-ui-panel/90 text-xs font-bold text-accent shadow-lg active:scale-95"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (vehicle) stateRef.current.keys.add("Space");
              else stateRef.current.keys.add("KeyR");
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              stateRef.current.keys.delete("Space");
              stateRef.current.keys.delete("KeyR");
            }}
            onPointerLeave={() => {
              stateRef.current.keys.delete("Space");
              stateRef.current.keys.delete("KeyR");
            }}
          >
            {vehicle ? "FIRE" : "ATK"}
          </button>
          <button
            type="button"
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-accent/50 bg-ui-panel/90 text-xs font-bold text-gold shadow-lg active:scale-95"
            onPointerDown={(e) => {
              e.stopPropagation();
              stateRef.current.keys.add("Space");
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (!vehicle) stateRef.current.keys.delete("Space");
            }}
            onPointerLeave={() => {
              if (!vehicle) stateRef.current.keys.delete("Space");
            }}
          >
            {vehicle ? "SP" : "JMP"}
          </button>
          <button
            type="button"
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full border border-ui-border bg-ui-panel/90 text-xs font-bold text-gold shadow-lg active:scale-95"
            onPointerDown={(e) => {
              e.stopPropagation();
              interact(stateRef.current);
              onHud();
            }}
          >
            F
          </button>
        </div>

        {/* Cam orbit touch pads */}
        <div className="pointer-events-none absolute bottom-36 right-3 z-20 flex gap-1 sm:bottom-40">
          <button
            type="button"
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border border-ui-border bg-ui-panel/90 text-xs font-bold shadow active:scale-95"
            onPointerDown={(e) => {
              e.stopPropagation();
              stateRef.current.keys.add("KeyQ");
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              stateRef.current.keys.delete("KeyQ");
            }}
            onPointerLeave={() => stateRef.current.keys.delete("KeyQ")}
          >
            Q
          </button>
          <button
            type="button"
            className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-lg border border-ui-border bg-ui-panel/90 text-xs font-bold shadow active:scale-95"
            onPointerDown={(e) => {
              e.stopPropagation();
              stateRef.current.keys.add("KeyE");
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              stateRef.current.keys.delete("KeyE");
            }}
            onPointerLeave={() => stateRef.current.keys.delete("KeyE")}
          >
            E
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-10 left-3 z-20 grid grid-cols-3 gap-1 sm:bottom-12">
          {(
            [
              [null, "KeyW", null],
              ["KeyA", "KeyS", "KeyD"],
            ] as const
          ).map((row, ri) =>
            row.map((code, ci) =>
              code ? (
                <button
                  key={code}
                  type="button"
                  className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-lg border border-ui-border bg-ui-panel/90 text-xs font-bold shadow active:bg-swamp-fog"
                  style={ri === 0 ? { gridColumn: 2 } : undefined}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    stateRef.current.keys.add(code);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    stateRef.current.keys.delete(code);
                  }}
                  onPointerLeave={() => stateRef.current.keys.delete(code)}
                >
                  {code === "KeyW" ? "↑" : code === "KeyS" ? "↓" : code === "KeyA" ? "←" : "→"}
                </button>
              ) : (
                <span key={`s-${ri}-${ci}`} />
              ),
            ),
          )}
        </div>

        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 bg-ui-bg/75 px-2 py-1.5 text-center text-[10px] text-ui-muted backdrop-blur sm:text-[11px]">
          W forward · A/D steer ·{" "}
          <span className="text-accent">Q/E or right-drag cam</span> · Space jump · R bash · F ·{" "}
          <span className="text-gold">{SIGN_OFF}</span>
        </div>
      </div>

      {showCreator && (
        <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="max-h-[80dvh] w-full max-w-md overflow-auto rounded-xl border border-ui-border bg-ui-panel p-4 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-accent">Creator Mode</h2>
                <p className="text-xs text-ui-muted">Mods, worlds, King lore — notes for Doinks.</p>
              </div>
              <button
                type="button"
                className="rounded-md border border-ui-border px-2 py-1 text-xs hover:border-moss"
                onClick={() => setShowCreator(false)}
              >
                Close
              </button>
            </div>
            <textarea
              value={creatorNote}
              onChange={(e) => setCreatorNote(e.target.value)}
              placeholder="New turret, dungeon trap, headband variant…"
              className="mb-3 h-28 w-full resize-none rounded-lg border border-ui-border bg-swamp-deep p-2 text-sm outline-none focus:border-moss"
            />
            <button
              type="button"
              className="w-full rounded-lg bg-moss px-3 py-2 text-sm font-semibold text-swamp-deep hover:bg-moss-bright"
              onClick={() => {
                if (!creatorNote.trim()) return;
                try {
                  const key = "lod-creator-notes";
                  const prev = JSON.parse(localStorage.getItem(key) || "[]") as string[];
                  prev.unshift(creatorNote.trim());
                  localStorage.setItem(key, JSON.stringify(prev.slice(0, 40)));
                  stateRef.current.message = "Creator note saved for the King";
                  stateRef.current.messageTimer = 2;
                  setCreatorNote("");
                  setShowCreator(false);
                  onHud();
                } catch {
                  /* ignore */
                }
              }}
            >
              Save note
            </button>
            <p className="mt-3 text-center text-xs text-gold">{SIGN_OFF}</p>
          </div>
        </div>
      )}
    </div>
  );
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getJump?: () => number;
      getOrbit?: () => number;
      setKeys?: (codes: string[]) => void;
    };
  }
}
