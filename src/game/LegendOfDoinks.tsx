import { useEffect, useRef, useState, useCallback, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { createInitialState } from "./worlds";
import { interact, restartGame, startGame, spendSkillPoint } from "./engine";
import { loadControlSettings, forceStandardControls } from "./controlsPersistence";
import { Scene3D } from "./Scene3D";
import { MobilePad } from "./MobilePad";
import { ControlPanel } from "./ControlPanel";
import {
  CLASS_LABELS,
  COMPANION_LABELS,
  MOD_LABELS,
  SIGN_OFF,
  WORLD_META,
  type ClassId,
  type GameState,
  type SkillPillar,
} from "./types";

const CLASS_OPTS: ClassId[] = ["knight", "tongue", "mystic", "moms_favorite"];

export function LegendOfDoinks() {
  const stateRef = useRef<GameState>(null!);
  if (!stateRef.current) {
    const s = createInitialState();
    // Community fix: always start with standard (non-inverted) controls
    s.controls = forceStandardControls();
    // Also clear any legacy inverted storage on first paint
    loadControlSettings();
    stateRef.current = s;
  }
  const [hudTick, setHudTick] = useState(0);
  const [showCreator, setShowCreator] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [creatorNote, setCreatorNote] = useState("");

  const onHud = useCallback(() => setHudTick((t) => t + 1), []);

  const doStart = useCallback(() => {
    const state = stateRef.current;
    // Force standard controls every time the player hits TAP START / ENTER
    state.controls = forceStandardControls();
    if (state.phase === "title") {
      startGame(state);
      onHud();
    } else if (state.phase === "dead") {
      restartGame(state);
      state.controls = forceStandardControls();
      startGame(state);
      onHud();
    } else if (state.phase === "victory") {
      state.phase = "playing";
      onHud();
    } else if (state.phase === "dialogue") {
      interact(state);
      onHud();
    }
  }, [onHud]);

  useEffect(() => {
    const state = stateRef.current;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && e.code !== "Space" && e.code !== "KeyR" && e.code !== "KeyQ" && e.code !== "KeyE")
        return;
      state.keys.add(e.code);

      if (e.code === "Enter") {
        doStart();
        e.preventDefault();
      }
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
      if (e.code === "Space" && state.phase === "dialogue") {
        interact(state);
        e.preventDefault();
        onHud();
      }
      if (e.code === "Space" && (state.phase === "playing" || state.phase === "interior")) {
        e.preventDefault();
      }
      // quick skill spend 1/2/3 when points available
      if (state.phase === "playing" || state.phase === "interior") {
        if (e.code === "Digit1") {
          spendSkillPoint(state, "stink");
          onHud();
        }
        if (e.code === "Digit2") {
          spendSkillPoint(state, "grip");
          onHud();
        }
        if (e.code === "Digit3") {
          spendSkillPoint(state, "headband");
          onHud();
        }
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
  }, [onHud, doStart]);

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
      getCamYaw: () => stateRef.current.camYaw,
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
  const crown = state.entities.find((e) => e.archetype === "crown_boss" && !e.dead);
  const showPad = phase === "playing" || phase === "interior";

  const spend = (pillar: SkillPillar) => {
    spendSkillPoint(stateRef.current, pillar);
    onHud();
  };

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
              const s = stateRef.current;
              const d = 0.4 * (s.controls.invertCamX ? -1 : 1) * (s.controls.camSense || 1);
              if (s.inVehicleId) s.camOrbit += d;
              else s.camYaw += d;
              s.camManual = 8;
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2 py-1.5 text-xs font-medium hover:border-moss"
            title="Orbit cam left"
          >
            ↺
          </button>
          <button
            type="button"
            onClick={() => {
              const s = stateRef.current;
              const d = 0.4 * (s.controls.invertCamX ? -1 : 1) * (s.controls.camSense || 1);
              if (s.inVehicleId) s.camOrbit -= d;
              else s.camYaw -= d;
              s.camManual = 8;
              onHud();
            }}
            className="rounded-lg border border-ui-border bg-swamp-mid px-2 py-1.5 text-xs font-medium hover:border-moss"
            title="Orbit cam right"
          >
            ↻
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.zoom = Math.min(4.5, stateRef.current.zoom + 0.4);
              onHud();
            }}
            className="rounded-lg border border-gold/40 bg-swamp-mid px-2.5 py-1.5 text-xs font-bold text-gold hover:border-gold"
            title="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => {
              stateRef.current.zoom = Math.max(0.4, stateRef.current.zoom - 0.4);
              onHud();
            }}
            className="rounded-lg border border-gold/40 bg-swamp-mid px-2.5 py-1.5 text-xs font-bold text-gold hover:border-gold"
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setShowControls(true)}
            className="rounded-lg border border-gold/50 bg-swamp-mid px-2.5 py-1.5 text-xs font-bold text-gold hover:border-gold"
          >
            Controls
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
              stateRef.current.controls = forceStandardControls();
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
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-gradient-to-b from-black/60 via-transparent to-black/75 px-4 text-center">
            <h2 className="pointer-events-none text-3xl font-bold tracking-tight text-accent drop-shadow sm:text-5xl">
              Legend of Doinks
            </h2>
            <p className="pointer-events-none mt-3 max-w-lg text-sm font-semibold text-gold sm:text-base">
              King of RTARDIA — @DoinksTheFrog
            </p>
            <p className="pointer-events-none mt-1 text-xs font-bold text-accent sm:text-sm">
              Awesome Headband · Party · Crown boss · Skills
            </p>
            <p className="pointer-events-none mt-2 max-w-md text-xs text-ui-muted sm:text-sm">
              Pick a class · then TAP START or press ENTER
            </p>

            <div className="mt-5 flex max-w-md flex-wrap justify-center gap-2">
              {CLASS_OPTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    stateRef.current.pendingClass = c;
                    onHud();
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold shadow-lg transition active:scale-95 sm:text-sm ${
                    state.pendingClass === c
                      ? "border-gold bg-gold/20 text-gold"
                      : "border-ui-border bg-ui-panel/90 text-ui-text hover:border-moss"
                  }`}
                >
                  {CLASS_LABELS[c]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                doStart();
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
              }}
              className="mt-8 animate-pulse rounded-2xl border-2 border-accent bg-moss px-10 py-4 text-base font-black tracking-wide text-swamp-deep shadow-2xl active:scale-95 sm:text-xl"
            >
              TAP START
            </button>
            <p className="pointer-events-none mt-4 text-xs text-ui-muted">or press ENTER</p>
            <button
              type="button"
              className="pointer-events-auto mt-3 text-xs font-bold text-gold underline-offset-2 hover:underline"
              onClick={() => setShowControls(true)}
            >
              Controls & invert axes
            </button>
            <p className="pointer-events-none mt-6 text-sm font-semibold tracking-wide text-gold">
              {SIGN_OFF}
            </p>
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
              <p className="mt-1 text-[10px] text-gold">
                Headband: Awesome · {CLASS_LABELS[state.skills.classId]}
              </p>
              <div className="mt-1 space-y-0.5 text-[10px]">
                <p>
                  Stink <span className="text-accent">{state.skills.stink}</span> · Grip{" "}
                  <span className="text-accent">{state.skills.grip}</span> · Band{" "}
                  <span className="text-accent">{state.skills.headband}</span>
                  {state.skills.skillPoints > 0 && (
                    <span className="ml-1 text-gold">· +{state.skills.skillPoints} pts</span>
                  )}
                </p>
              </div>
              {(state.statuses.bald > 0 ||
                state.statuses.onion > 0 ||
                state.statuses.serious > 0 ||
                state.statuses.telepathy > 0) && (
                <p className="mt-0.5 text-[9px] text-ui-muted">
                  {state.statuses.bald > 0 && "Bald · "}
                  {state.statuses.onion > 0 && "Onion · "}
                  {state.statuses.serious > 0 && "Serious · "}
                  {state.statuses.telepathy > 0 && "Telepathy"}
                </p>
              )}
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
              <p className="text-[10px] text-ui-muted">
                Seriousness {quest.seriousnessKilled}
                {quest.sirGripJoined ? " · Sir Grip ONLINE" : quest.rtardiaKnights ? " · FOR RTARDIA ready" : ""}
              </p>
              {quest.goddardUnlocked && (
                <p className="text-[11px] text-[#8aa0b8]">Goddard ONLINE</p>
              )}
              {quest.crownDefeated && (
                <p className="text-[11px] text-gold">Crown cracked · Grip Core</p>
              )}
              {state.party.active.length > 0 && (
                <p className="mt-1 text-[10px] text-accent">
                  Party:{" "}
                  {state.party.active
                    .map((c) => COMPANION_LABELS[c] ?? c)
                    .join(" · ")}
                </p>
              )}
              <p className="mt-1 text-[10px] text-ui-muted">
                Zoom {state.zoom.toFixed(1)}× · Worlds {quest.worldsVisited.length}/4
              </p>
              {state.interiorLabel && (
                <p className="text-[11px] font-semibold text-gold">Inside: {state.interiorLabel}</p>
              )}
            </div>

            {/* skill spend chips when points available */}
            {state.skills.skillPoints > 0 && (
              <div className="pointer-events-auto absolute left-3 top-36 z-20 flex flex-col gap-1 sm:top-40">
                <p className="rounded bg-ui-bg/80 px-1.5 py-0.5 text-[9px] text-gold">
                  Spend pts (1/2/3)
                </p>
                {(
                  [
                    ["stink", "Stink"],
                    ["grip", "Grip"],
                    ["headband", "Band"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => spend(id)}
                    className="rounded-md border border-gold/50 bg-ui-panel/95 px-2 py-1 text-[10px] font-bold text-gold active:scale-95"
                  >
                    +{label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {crown && phase !== "title" && (
          <div className="pointer-events-none absolute left-1/2 top-14 z-20 w-[min(90%,20rem)] -translate-x-1/2 rounded-lg border border-gold/60 bg-black/70 px-3 py-2 backdrop-blur">
            <p className="text-center text-[11px] font-bold text-gold">
              Crown of Seriousness · Phase {crown.bossPhase ?? 1}
            </p>
            <div className="mt-1 h-2 overflow-hidden rounded bg-swamp-mid">
              <div
                className="h-full rounded bg-blood transition-all"
                style={{ width: `${Math.max(0, (crown.hp / crown.maxHp) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {phase === "dialogue" && dialogue && (
          <div className="absolute bottom-28 left-1/2 z-20 w-[min(92%,36rem)] -translate-x-1/2 rounded-xl border border-ui-border bg-ui-panel/95 p-4 shadow-2xl backdrop-blur sm:bottom-20">
            <p className="text-sm font-bold text-accent">{dialogue.speaker}</p>
            <p className="mt-2 text-sm leading-relaxed text-ui-text">{dialogue.text}</p>
            <button
              type="button"
              className="mt-3 w-full rounded-lg border border-accent/40 bg-swamp-mid py-2 text-xs font-bold text-accent active:scale-[0.98]"
              onClick={() => {
                interact(stateRef.current);
                onHud();
              }}
            >
              TAP — continue
            </button>
          </div>
        )}

        {phase === "dead" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/65 px-4 text-center">
            <p className="text-3xl font-bold text-blood">King down</p>
            <p className="mt-2 text-sm text-ui-text">Seriousness laughs. Rise again.</p>
            <button
              type="button"
              onClick={doStart}
              className="mt-6 rounded-2xl border-2 border-accent bg-moss px-8 py-3 text-base font-black text-swamp-deep active:scale-95"
            >
              TAP TO RISE
            </button>
            <p className="mt-4 font-semibold text-gold">{SIGN_OFF}</p>
          </div>
        )}
        {phase === "victory" && (
          <div className="pointer-events-none absolute left-1/2 top-24 z-20 w-[min(92%,22rem)] -translate-x-1/2 rounded-xl border border-gold bg-ui-panel/90 p-4 text-center backdrop-blur">
            <p className="text-xl font-bold text-gold">King's Protocol Online</p>
            <p className="mt-1 text-sm text-accent">Goddard + modular garage unlocked</p>
            <p className="mt-2 text-xs font-semibold text-gold">{SIGN_OFF}</p>
            <button
              type="button"
              className="pointer-events-auto mt-3 rounded-lg border border-gold/50 bg-swamp-mid px-4 py-2 text-xs font-bold text-gold"
              onClick={doStart}
            >
              TAP — continue
            </button>
          </div>
        )}

        {state.messageTimer > 0 && state.message && phase !== "title" && (
          <div className="pointer-events-none absolute bottom-36 left-1/2 z-10 max-w-[90%] -translate-x-1/2 rounded-lg border border-ui-border bg-ui-bg/90 px-3 py-1.5 text-center text-xs font-semibold text-gold backdrop-blur sm:bottom-28">
            {state.message}
          </div>
        )}

        {/* MobilePad for play; desktop also keeps d-pad fallbacks hidden when pad is enough */}
        <MobilePad
          stateRef={stateRef}
          onHud={onHud}
          inVehicle={!!vehicle}
          visible={showPad}
        />

        {/* Title/dead already have TAP; keep cam hint on play */}
        {showPad && (
          <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 bg-ui-bg/75 px-2 py-1.5 text-center text-[10px] text-ui-muted backdrop-blur sm:text-[11px]">
            Stick move · <span className="text-gold">−/+ zoom</span> · ATK/JMP/USE · cam ·{" "}
            <span className="text-accent">1/2/3 skills</span> ·{" "}
            <span className="text-gold">{SIGN_OFF}</span>
          </div>
        )}
      </div>

      <ControlPanel
        stateRef={stateRef}
        open={showControls}
        onClose={() => setShowControls(false)}
        onHud={onHud}
      />

      {showCreator && (
        <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/50 p-4 sm:items-center">
          <div className="max-h-[80dvh] w-full max-w-md overflow-auto rounded-xl border border-ui-border bg-ui-panel p-4 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-accent">Creator Mode</h2>
                <p className="text-xs text-ui-muted">Mods, worlds, enemy names — notes for Doinks.</p>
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
              placeholder="New enemy name, dungeon trap, headband variant…"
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
      getCamYaw?: () => number;
      setKeys?: (codes: string[]) => void;
    };
  }
}
