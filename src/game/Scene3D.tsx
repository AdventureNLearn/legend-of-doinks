import { useRef, useEffect, useMemo, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { GameState } from "./types";
import { WORLD_META, forwardFromYaw } from "./types";
import { step, interact, startGame, restartGame } from "./engine";
import {
  TerrainMesh,
  PropMesh,
  BuildingMesh,
  PortalMesh,
  InteriorRoom,
  heightAt,
  SCALE,
} from "./Terrain3D";
import { VehicleMesh } from "./Vehicles3D";
import { FrogCharacter, GoddardModel, PlankModel, NameLabel } from "./models3d";

type Props = {
  stateRef: React.MutableRefObject<GameState>;
  onHud: () => void;
};

function GtaCamera({ stateRef }: { stateRef: React.MutableRefObject<GameState> }) {
  const { camera } = useThree();
  const smooth = useRef(new THREE.Vector3(20, 10, 28));
  const ready = useRef(false);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const game = stateRef.current;
    const cam = camera as THREE.PerspectiveCamera;

    if (game.phase === "title") {
      ready.current = false;
      const t = game.time;
      const cx = game.mapW / SCALE / 2;
      const cz = game.mapH / SCALE / 2;
      cam.position.set(
        cx + Math.sin(t * 0.18) * 12,
        8 + Math.sin(t * 0.3) * 1.2,
        cz + Math.cos(t * 0.18) * 12,
      );
      cam.lookAt(cx, 0.5, cz);
      if (cam.isPerspectiveCamera) {
        cam.fov = 42;
        cam.updateProjectionMatrix();
      }
      return;
    }

    const p = game.player;
    const px = p.x / SCALE;
    const pz = p.y / SCALE;
    const groundY = game.interiorId ? 0 : heightAt(game.worldId, p.x, p.y);
    const jumpLift = (p.jumpZ ?? 0) / SCALE;
    const z = game.zoom;
    // wider pullback so zoom-out actually opens the field
    const dist = (game.inVehicleId ? 5.6 : 4.4) * z;
    const height = (2.5 + game.camPitch * 2.6) * z + 0.45;

    // STABLE camera heading — camYaw on foot (not player facing)
    let heading = game.camYaw;
    if (game.inVehicleId) {
      const v = game.vehicles.find((x) => x.id === game.inVehicleId);
      heading = (v?.yaw ?? 0) + game.camOrbit;
    }

    const camAng = heading + Math.PI;
    const ox = Math.sin(camAng) * dist;
    const oz = Math.cos(camAng) * dist;

    const desired = new THREE.Vector3(
      px + ox,
      groundY + height + jumpLift * 0.35,
      pz + oz,
    );

    if (!ready.current) {
      smooth.current.copy(desired);
      ready.current = true;
    } else {
      const lerpRate = game.inVehicleId ? 7.5 : 5.5;
      smooth.current.lerp(desired, 1 - Math.exp(-lerpRate * d));
    }

    if (game.shake > 0) {
      smooth.current.x += (Math.random() - 0.5) * game.shake * 0.03;
      smooth.current.y += (Math.random() - 0.5) * game.shake * 0.02;
    }

    cam.position.copy(smooth.current);
    cam.up.set(0, 1, 0);
    // look along camera heading a bit ahead of king
    const lookAhead = game.inVehicleId ? 1.6 : 1.1;
    const lookX = px + Math.sin(heading) * lookAhead;
    const lookZ = pz + Math.cos(heading) * lookAhead;
    cam.lookAt(lookX, groundY + 1.15 + jumpLift, lookZ);

    if (cam.isPerspectiveCamera) {
      cam.fov = z > 2.2 ? 46 : z > 1.4 ? 50 : 54;
      cam.near = 0.1;
      cam.far = 500;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld(true);

    if (typeof window !== "undefined") {
      (window as unknown as { __lodCam?: unknown }).__lodCam = {
        cam: cam.position.toArray(),
        player: [px, pz],
        zoom: z,
        jump: p.jumpZ ?? 0,
        orbit: game.camOrbit,
        camYaw: game.camYaw,
        heading,
        world: game.worldId,
        vehicle: game.inVehicleId,
      };
    }
  });

  return null;
}

function GameSim({
  stateRef,
  onHud,
  timeRef,
}: Props & { timeRef: React.MutableRefObject<number> }) {
  const hudAcc = useRef(0);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const state = stateRef.current;
    if (state.phase === "title") {
      state.time += d;
      timeRef.current = state.time;
      return;
    }
    step(state, d);
    timeRef.current = state.time;
    hudAcc.current += d;
    if (hudAcc.current > 0.12) {
      hudAcc.current = 0;
      onHud();
    }
  });
  return null;
}

function FXLayer({
  stateRef,
  worldId,
}: {
  stateRef: React.MutableRefObject<GameState>;
  worldId: GameState["worldId"];
}) {
  const [, setTick] = useState(0);
  useFrame(() => {
    const s = stateRef.current;
    if (s.projectiles.length || s.explosions.length) setTick((t) => t + 1);
  });

  const s = stateRef.current;
  return (
    <group>
      {s.projectiles.map((pr) => {
        const gy = s.interiorId ? 0.6 : heightAt(worldId, pr.x, pr.y) + 0.7;
        const col =
          pr.kind === "stink_bolt"
            ? "#a0ff60"
            : pr.kind === "tongue"
              ? "#ff88aa"
              : pr.kind === "lecture" || pr.kind === "paper"
                ? "#c8c8d0"
                : "#8a6a3a";
        return (
          <mesh key={pr.id} position={[pr.x / SCALE, gy, pr.y / SCALE]}>
            <sphereGeometry args={[pr.kind === "stink_bolt" ? 0.18 : 0.12, 8, 8]} />
            <meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.7} />
          </mesh>
        );
      })}
      {s.explosions.map((ex) => {
        const t = 1 - ex.life / ex.maxLife;
        const gy = s.interiorId ? 0.4 : heightAt(worldId, ex.x, ex.y) + 0.4;
        const r = (ex.radius / SCALE) * (0.4 + t * 1.4);
        return (
          <mesh key={ex.id} position={[ex.x / SCALE, gy + t * 0.5, ex.y / SCALE]}>
            <sphereGeometry args={[r, 12, 12]} />
            <meshBasicMaterial
              color={ex.color}
              transparent
              opacity={Math.max(0, 0.75 * (1 - t))}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function WorldScene({
  stateRef,
  timeRef,
}: {
  stateRef: React.MutableRefObject<GameState>;
  timeRef: React.MutableRefObject<number>;
}) {
  const [, setTick] = useState(0);
  const lastSig = useRef("");

  useFrame(() => {
    const s = stateRef.current;
    const party = s.entities.filter((e) => e.kind === "party" || e.kind === "familiar").length;
    const hostiles = s.entities.filter((e) => !e.dead && (e.kind === "mudling" || e.kind === "seriousness")).length;
    const sig = `${s.worldId}:${s.interiorId}:${s.entities.length}:${hostiles}:${party}:${s.goddard ? 1 : 0}:${s.inVehicleId}:${s.quest.mudlingsKilled}:${s.quest.seriousnessKilled}:${s.projectiles.length}:${s.explosions.length}`;
    if (sig !== lastSig.current) {
      lastSig.current = sig;
      setTick((t) => t + 1);
    }
  });

  const state = stateRef.current;
  const worldId = state.worldId;
  const meta = WORLD_META[worldId];
  const interior = !!state.interiorId;

  if (interior) {
    return (
      <>
        <color attach="background" args={["#120c08"]} />
        <ambientLight intensity={0.4} />
        <InteriorRoom label={state.interiorLabel} />
        <FrogCharacter
          entity={state.player}
          timeRef={timeRef}
          stateRef={stateRef}
          isPlayer
          worldId={worldId}
        />
        <FXLayer stateRef={stateRef} worldId={worldId} />
      </>
    );
  }

  return (
    <>
      <color attach="background" args={[meta.sky]} />
      <fog attach="fog" args={[meta.fog, 18 + state.zoom * 14, 55 + state.zoom * 70]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        castShadow
        position={[25, 40, 15]}
        intensity={1.4}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-far={100}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
      />
      <hemisphereLight args={["#a8d4ff", meta.ground, 0.45]} />

      <TerrainMesh worldId={worldId} />

      {state.props.map((p, i) => (
        <PropMesh key={`${worldId}-p-${i}`} prop={p} worldId={worldId} />
      ))}

      {state.buildings.map((b) => (
        <BuildingMesh key={b.id} b={b} worldId={worldId} />
      ))}

      {state.portals.map((p) => (
        <PortalMesh
          key={p.id}
          x={p.x}
          y={p.y}
          label={p.label}
          worldId={worldId}
          time={state.time}
        />
      ))}

      {state.vehicles.map((v) => (
        <VehicleMesh
          key={v.id}
          entity={v}
          worldId={worldId}
          occupied={state.inVehicleId === v.id}
          timeRef={timeRef}
        />
      ))}

      <FrogCharacter
        entity={state.player}
        timeRef={timeRef}
        stateRef={stateRef}
        isPlayer
        worldId={worldId}
      />

      {state.entities.map((e) => {
        if (e.dead) return null;
        if (e.kind === "plank") {
          return (
            <group key={e.id}>
              <PlankModel entity={e} timeRef={timeRef} worldId={worldId} />
              <NameLabel text={e.name} entity={e} worldId={worldId} y={2.1} />
            </group>
          );
        }
        if (
          e.kind === "mudling" ||
          e.kind === "npc" ||
          e.kind === "seriousness" ||
          e.kind === "party" ||
          e.kind === "familiar"
        ) {
          return (
            <group key={e.id}>
              <FrogCharacter entity={e} timeRef={timeRef} stateRef={stateRef} worldId={worldId} />
              {(e.kind === "npc" ||
                e.kind === "party" ||
                e.archetype === "crown_boss") && (
                <NameLabel
                  text={e.name}
                  entity={e}
                  worldId={worldId}
                  y={e.archetype === "crown_boss" ? 3.2 : 2.3}
                />
              )}
            </group>
          );
        }
        return null;
      })}

      {state.goddard && !state.goddard.dead && (
        <group>
          <GoddardModel
            entity={state.goddard}
            timeRef={timeRef}
            stateRef={stateRef}
            worldId={worldId}
          />
          <NameLabel text="Goddard" entity={state.goddard} worldId={worldId} y={1.9} />
        </group>
      )}

      <AttackFX entity={state.player} stateRef={stateRef} worldId={worldId} />
      <FXLayer stateRef={stateRef} worldId={worldId} />
      <PlayerLight stateRef={stateRef} worldId={worldId} />
    </>
  );
}

function AttackFX({
  entity,
  stateRef,
  worldId,
}: {
  entity: GameState["player"];
  stateRef: React.MutableRefObject<GameState>;
  worldId: GameState["worldId"];
}) {
  const mesh = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!mesh.current) return;
    const s = stateRef.current;
    const active = entity.attackCd > 0.15 && s.phase !== "title" && !s.inVehicleId;
    mesh.current.visible = active;
    if (!active) return;
    const gy = s.interiorId ? 0 : heightAt(worldId, entity.x, entity.y);
    const lift = (entity.jumpZ ?? 0) / SCALE;
    mesh.current.position.set(
      entity.x / SCALE + Math.cos(entity.facing) * 1.2,
      gy + 1.1 + lift,
      entity.y / SCALE + Math.sin(entity.facing) * 1.2,
    );
    mesh.current.rotation.y = -entity.facing;
  });
  return (
    <mesh ref={mesh} visible={false}>
      <torusGeometry args={[1.15, 0.09, 6, 16, Math.PI * 0.95]} />
      <meshBasicMaterial color="#7dffb0" transparent opacity={0.65} />
    </mesh>
  );
}

function PlayerLight({
  stateRef,
  worldId,
}: {
  stateRef: React.MutableRefObject<GameState>;
  worldId: GameState["worldId"];
}) {
  const light = useRef<THREE.PointLight>(null);
  useFrame(() => {
    const p = stateRef.current.player;
    const gy = stateRef.current.interiorId ? 0 : heightAt(worldId, p.x, p.y);
    const lift = (p.jumpZ ?? 0) / SCALE;
    if (light.current) light.current.position.set(p.x / SCALE, gy + 4 + lift, p.y / SCALE);
  });
  return <pointLight ref={light} intensity={1.3} distance={22} color="#d8ffe8" />;
}

export function Scene3D({ stateRef, onHud }: Props) {
  const timeRef = useRef(0);
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ground = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const lastPtr = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const el = gl.domElement;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const s = stateRef.current;
      if (e.shiftKey) {
        s.camPitch = Math.max(-0.15, Math.min(1.2, s.camPitch + e.deltaY * 0.0015));
        s.camManual = 2.5;
      } else {
        s.zoom = Math.max(0.4, Math.min(4.5, s.zoom + e.deltaY * 0.0028));
      }
      onHud();
    };

    const setWorldFromEvent = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
      const gy = stateRef.current.interiorId
        ? 0
        : heightAt(stateRef.current.worldId, stateRef.current.player.x, stateRef.current.player.y);
      ground.constant = -gy;
      if (raycaster.ray.intersectPlane(ground, hit)) {
        stateRef.current.pointer.worldX = hit.x * SCALE;
        stateRef.current.pointer.worldY = hit.z * SCALE;
      }
    };

    const onDown = (e: PointerEvent) => {
      const state = stateRef.current;
      // Title / dead / dialogue handled by overlay TAP buttons (pointer-events on UI)
      // Still support canvas tap as backup when overlay doesn't capture
      if (state.phase === "title") {
        startGame(state);
        onHud();
        return;
      }
      if (state.phase === "dead") {
        restartGame(state);
        startGame(state);
        onHud();
        return;
      }
      if (state.phase === "dialogue") {
        interact(state);
        onHud();
        return;
      }
      if (state.phase === "victory") {
        state.phase = "playing";
        onHud();
      }

      lastPtr.current = { x: e.clientX, y: e.clientY };

      const orbit =
        e.button === 2 || e.button === 1 || e.altKey || e.ctrlKey || e.metaKey;
      if (orbit) {
        state.camDragging = true;
        state.camManual = 6;
        e.preventDefault();
        return;
      }

      // touch uses MobilePad; only mouse click-to-walk / drag
      if (e.pointerType === "touch") {
        return;
      }
      state.pointer.down = true;
      setWorldFromEvent(e.clientX, e.clientY);
    };

    const onMove = (e: PointerEvent) => {
      const state = stateRef.current;
      if (state.camDragging) {
        const dx = e.clientX - lastPtr.current.x;
        const dy = e.clientY - lastPtr.current.y;
        lastPtr.current = { x: e.clientX, y: e.clientY };
        const invX = state.controls.invertCamX ? -1 : 1;
        const invY = state.controls.invertCamY ? -1 : 1;
        const sense = state.controls.camSense || 1;
        if (state.inVehicleId) {
          state.camOrbit -= dx * 0.01 * invX * sense;
        } else {
          state.camYaw -= dx * 0.01 * invX * sense;
        }
        state.camPitch = Math.max(
          -0.2,
          Math.min(1.35, state.camPitch + dy * 0.004 * invY * sense),
        );
        state.camManual = 8;
        onHud();
        return;
      }
      if (!state.pointer.down) return;
      setWorldFromEvent(e.clientX, e.clientY);
    };

    const onUp = () => {
      stateRef.current.pointer.down = false;
      stateRef.current.camDragging = false;
    };

    const onContext = (e: Event) => e.preventDefault();

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("contextmenu", onContext);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("contextmenu", onContext);
    };
  }, [camera, gl, ground, hit, onHud, raycaster, stateRef]);

  return (
    <>
      <WorldScene stateRef={stateRef} timeRef={timeRef} />
      <GameSim stateRef={stateRef} onHud={onHud} timeRef={timeRef} />
      <GtaCamera stateRef={stateRef} />
    </>
  );
}
