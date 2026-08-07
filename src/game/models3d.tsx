import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Entity, GameState, WorldId } from "./types";
import { heightAt, SCALE } from "./Terrain3D";

function walkPhase(time: number, moving: boolean, speed = 1) {
  if (!moving) return { legL: 0, legR: 0, armL: 0, armR: 0, bob: Math.sin(time * 2) * 0.03 };
  const p = time * 11 * speed;
  return {
    legL: Math.sin(p) * 0.7,
    legR: Math.sin(p + Math.PI) * 0.7,
    armL: Math.sin(p + Math.PI) * 0.55,
    armR: Math.sin(p) * 0.55,
    bob: Math.abs(Math.sin(p)) * 0.09,
  };
}

/** Awesome Headband — real RTARD fabric band (NOT a gold halo) */
export function AwesomeHeadband({ y = 0.92 }: { y?: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh castShadow rotation={[0.12, 0, 0]}>
        <torusGeometry args={[0.3, 0.048, 8, 28]} />
        <meshStandardMaterial color="#f2f0ea" roughness={0.92} metalness={0} />
      </mesh>
      <mesh castShadow position={[0, 0.01, 0.3]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.42, 0.095, 0.035]} />
        <meshStandardMaterial color="#f5f3ed" roughness={0.9} metalness={0} />
      </mesh>
      {[
        [-0.15, 0.028],
        [-0.075, 0.032],
        [0, 0.028],
        [0.075, 0.032],
        [0.15, 0.028],
      ].map(([x, h], i) => (
        <mesh key={i} position={[x as number, 0.02, 0.32]}>
          <boxGeometry args={[0.055, h as number, 0.02]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.85} />
        </mesh>
      ))}
      <mesh castShadow position={[0.3, -0.08, -0.02]} rotation={[0.2, 0.15, 0.55]}>
        <boxGeometry args={[0.055, 0.32, 0.028]} />
        <meshStandardMaterial color="#c42828" roughness={0.75} />
      </mesh>
      <mesh castShadow position={[-0.3, -0.08, -0.02]} rotation={[0.2, -0.15, -0.55]}>
        <boxGeometry args={[0.055, 0.32, 0.028]} />
        <meshStandardMaterial color="#c42828" roughness={0.75} />
      </mesh>
      <mesh position={[0.34, -0.22, -0.04]}>
        <boxGeometry args={[0.05, 0.06, 0.025]} />
        <meshStandardMaterial color="#a02020" roughness={0.8} />
      </mesh>
      <mesh position={[-0.34, -0.22, -0.04]}>
        <boxGeometry args={[0.05, 0.06, 0.025]} />
        <meshStandardMaterial color="#a02020" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function PilotHead({
  y = 0.62,
  z = -0.05,
  scale = 0.48,
}: {
  y?: number;
  z?: number;
  scale?: number;
}) {
  return (
    <group position={[0, y, z]} scale={scale}>
      <mesh castShadow>
        <sphereGeometry args={[0.32, 16, 14]} />
        <meshStandardMaterial color="#4ecf6a" roughness={0.42} />
      </mesh>
      <mesh position={[-0.12, 0.08, 0.24]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.12, 0.08, 0.24]}>
        <sphereGeometry args={[0.11, 10, 10]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[-0.12, 0.08, 0.33]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[0.12, 0.08, 0.33]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[0, -0.05, 0.3]} rotation={[0.35, 0, 0]}>
        <torusGeometry args={[0.1, 0.02, 6, 12, Math.PI]} />
        <meshStandardMaterial color="#2a6a3a" />
      </mesh>
      <AwesomeHeadband y={0.28} />
    </group>
  );
}

export function FrogCharacter({
  entity,
  timeRef,
  stateRef,
  isPlayer,
  worldId,
  hidden,
}: {
  entity: Entity;
  timeRef: React.MutableRefObject<number>;
  stateRef?: React.MutableRefObject<GameState>;
  isPlayer?: boolean;
  worldId: WorldId;
  hidden?: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const leftLeg = useRef<THREE.Group>(null);
  const rightLeg = useRef<THREE.Group>(null);
  const leftArm = useRef<THREE.Group>(null);
  const rightArm = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const mats = useRef<THREE.MeshStandardMaterial[]>([]);

  const color = entity.color;
  const dark =
    isPlayer
      ? "#2a8a4a"
      : entity.kind === "mudling" || entity.kind === "seriousness"
        ? "#4a3020"
        : "#1a5a30";
  const lip = isPlayer ? "#2a6a3a" : "#3a4a2a";

  useFrame(() => {
    if (!group.current) return;
    const piloting =
      !!isPlayer && !!stateRef?.current.inVehicleId && stateRef.current.inVehicleId.length > 0;
    if (hidden || piloting || entity.dead) {
      group.current.visible = false;
      return;
    }
    group.current.visible = true;

    const time = timeRef.current;
    const moving = Math.hypot(entity.vx, entity.vy) > 8;
    const attacking = entity.attackCd > 0.12;
    const a = walkPhase(time, moving && !attacking, isPlayer ? 1.15 : 1);

    if (leftLeg.current) leftLeg.current.rotation.x = a.legL;
    if (rightLeg.current) rightLeg.current.rotation.x = a.legR;
    if (leftArm.current) leftArm.current.rotation.x = a.armL;
    if (rightArm.current) {
      rightArm.current.rotation.x = attacking ? -1.4 : a.armR;
      rightArm.current.rotation.z = attacking ? 0.4 : 0;
    }
    if (body.current) {
      body.current.position.y = a.bob;
      if (attacking) {
        body.current.rotation.x = -0.25;
        body.current.rotation.z = Math.sin(time * 40) * 0.08;
      } else {
        body.current.rotation.x = 0;
        body.current.rotation.z = 0;
      }
    }

    const groundY = stateRef?.current.interiorId ? 0 : heightAt(worldId, entity.x, entity.y);
    const lift =
      (entity.launched ? (entity.launchHeight ?? 0) : 0) / SCALE + (entity.jumpZ ?? 0) / SCALE;
    group.current.position.set(entity.x / SCALE, groundY + lift, entity.y / SCALE);
    group.current.rotation.y = -entity.facing + Math.PI / 2;

    for (const m of mats.current) {
      if (!m) continue;
      m.emissive.set(entity.flash > 0 ? "#ffffff" : "#000000");
      m.emissiveIntensity = entity.flash > 0 ? 0.55 : 0;
    }
  });

  const scale = (() => {
    if (isPlayer) return 0.65;
    if (entity.archetype === "crown_boss") return 1.15;
    if (entity.kind === "mudling" || entity.kind === "seriousness") return 0.55;
    if (entity.kind === "npc") return 0.62;
    if (entity.kind === "companion" || entity.kind === "party") return 0.58;
    if (entity.kind === "familiar") return 0.4;
    return 0.58;
  })();
  let mi = 0;
  const bindMat = (el: THREE.MeshStandardMaterial | null) => {
    if (el) mats.current[mi++] = el;
  };

  const isSerious = entity.kind === "seriousness";
  const showBand =
    isPlayer ||
    entity.companionId === "sir_grip" ||
    entity.npcId === "sir_grip" ||
    entity.npcId === "bog_ranger" ||
    entity.npcId === "arch_stink" ||
    entity.kind === "party";

  return (
    <group ref={group} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.32, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.4} />
      </mesh>

      <group ref={body}>
        <mesh castShadow position={[0, 0.22, 0]}>
          <sphereGeometry args={[0.48, 20, 16]} />
          <meshStandardMaterial
            ref={bindMat}
            color={color}
            roughness={isSerious ? 0.65 : 0.48}
            metalness={isSerious ? 0.25 : 0.04}
          />
        </mesh>
        <mesh position={[0, 0.12, 0.26]}>
          <sphereGeometry args={[0.3, 14, 12]} />
          <meshStandardMaterial
            color={isPlayer ? "#c8f5d0" : isSerious ? "#a0a0a8" : "#b8d0a8"}
            roughness={0.7}
          />
        </mesh>
        <mesh castShadow position={[0, 0.55, 0.08]}>
          <sphereGeometry args={[0.36, 18, 14]} />
          <meshStandardMaterial ref={bindMat} color={color} roughness={0.42} />
        </mesh>
        <mesh position={[-0.16, 0.72, 0.28]}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.16, 0.72, 0.28]}>
          <sphereGeometry args={[0.14, 12, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[-0.16, 0.72, 0.4]}>
          <sphereGeometry args={[0.065, 10, 10]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        <mesh position={[0.16, 0.72, 0.4]}>
          <sphereGeometry args={[0.065, 10, 10]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        <mesh position={[0, 0.48, 0.38]} rotation={[0.4, 0, 0]}>
          <torusGeometry args={[0.12, 0.025, 6, 12, Math.PI]} />
          <meshStandardMaterial color={lip} />
        </mesh>

        {showBand && <AwesomeHeadband y={0.92} />}

        {/* Sir Grip armor cape + sword */}
        {(entity.companionId === "sir_grip" || entity.npcId === "sir_grip") && (
          <>
            <mesh castShadow position={[0, 0.25, -0.35]} rotation={[0.2, 0, 0]}>
              <boxGeometry args={[0.55, 0.7, 0.08]} />
              <meshStandardMaterial color="#c42828" roughness={0.7} />
            </mesh>
            <mesh castShadow position={[0.55, 0.45, 0.1]} rotation={[0, 0, -0.4]}>
              <boxGeometry args={[0.08, 0.7, 0.12]} />
              <meshStandardMaterial color="#c0c8d0" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0.55, 0.85, 0.1]}>
              <boxGeometry args={[0.14, 0.08, 0.18]} />
              <meshStandardMaterial color="#e8c547" metalness={0.5} />
            </mesh>
          </>
        )}

        {/* Bog Ranger cloak */}
        {(entity.companionId === "bog_ranger" || entity.npcId === "bog_ranger") && (
          <mesh castShadow position={[0, 0.2, -0.3]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.7, 0.75, 0.1]} />
            <meshStandardMaterial color="#4a3020" roughness={0.9} />
          </mesh>
        )}

        {/* Arch-Stink hat */}
        {(entity.companionId === "arch_stink" || entity.npcId === "arch_stink") && (
          <mesh castShadow position={[0, 1.15, 0]}>
            <coneGeometry args={[0.22, 0.55, 8]} />
            <meshStandardMaterial color="#2a6a3a" roughness={0.7} />
          </mesh>
        )}

        {/* Crown boss dark crown */}
        {entity.archetype === "crown_boss" && (
          <group position={[0, 1.05, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.28, 0.32, 0.18, 8]} />
              <meshStandardMaterial color="#1a1a20" metalness={0.4} roughness={0.4} />
            </mesh>
            {[-0.18, 0, 0.18].map((x, i) => (
              <mesh key={i} position={[x, 0.18, 0]}>
                <boxGeometry args={[0.08, 0.22, 0.08]} />
                <meshStandardMaterial color="#2a2a30" metalness={0.5} />
              </mesh>
            ))}
            <mesh position={[0, 0.32, 0]}>
              <octahedronGeometry args={[0.08, 0]} />
              <meshStandardMaterial color="#666" metalness={0.7} emissive="#222" emissiveIntensity={0.3} />
            </mesh>
          </group>
        )}

        {entity.npcId === "marshal" && (
          <mesh position={[0, 0.28, 0.48]} rotation={[0.3, 0, 0]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color="#c42828" roughness={0.5} />
          </mesh>
        )}

        <group ref={leftArm} position={[-0.48, 0.28, 0]}>
          <mesh castShadow position={[0, -0.22, 0]}>
            <capsuleGeometry args={[0.09, 0.3, 4, 8]} />
            <meshStandardMaterial color={dark} />
          </mesh>
        </group>
        <group ref={rightArm} position={[0.48, 0.28, 0]}>
          <mesh castShadow position={[0, -0.22, 0]}>
            <capsuleGeometry args={[0.09, 0.3, 4, 8]} />
            <meshStandardMaterial color={dark} />
          </mesh>
          {isPlayer && (
            <mesh castShadow position={[0.07, -0.42, 0.06]} rotation={[0.45, 0, 0.3]}>
              <boxGeometry args={[0.09, 0.36, 0.14]} />
              <meshStandardMaterial color="#9aa" metalness={0.55} roughness={0.35} />
            </mesh>
          )}
        </group>
      </group>

      <group ref={leftLeg} position={[-0.2, 0.26, 0]}>
        <mesh castShadow position={[0, -0.26, 0]}>
          <capsuleGeometry args={[0.12, 0.28, 4, 8]} />
          <meshStandardMaterial color={dark} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.2, 0.26, 0]}>
        <mesh castShadow position={[0, -0.26, 0]}>
          <capsuleGeometry args={[0.12, 0.28, 4, 8]} />
          <meshStandardMaterial color={dark} />
        </mesh>
      </group>
    </group>
  );
}

export function GoddardModel({
  entity,
  timeRef,
  stateRef,
  worldId,
}: {
  entity: Entity;
  timeRef: React.MutableRefObject<number>;
  stateRef: React.MutableRefObject<GameState>;
  worldId: WorldId;
}) {
  const group = useRef<THREE.Group>(null);
  const legRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame(() => {
    const time = timeRef.current;
    const p = stateRef.current.player;
    const moving = Math.hypot(entity.x - p.x, entity.y - p.y) > 28;
    const a = walkPhase(time, moving, 1.4);
    legRefs.current.forEach((leg, i) => {
      if (!leg) return;
      leg.rotation.x = i % 2 === 0 ? a.legL : a.legR;
    });
    if (group.current) {
      const gy = stateRef.current.interiorId ? 0 : heightAt(worldId, entity.x, entity.y);
      group.current.position.set(
        entity.x / SCALE,
        gy + (moving ? Math.abs(Math.sin(time * 12)) * 0.05 : 0),
        entity.y / SCALE,
      );
      group.current.rotation.y = -entity.facing + Math.PI / 2;
      group.current.scale.setScalar(0.55);
    }
  });

  return (
    <group ref={group}>
      <mesh castShadow position={[0, 0.35, 0]}>
        <boxGeometry args={[0.7, 0.35, 0.45]} />
        <meshStandardMaterial color="#8aa0b8" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh castShadow position={[0, 0.45, 0.35]}>
        <boxGeometry args={[0.35, 0.28, 0.35]} />
        <meshStandardMaterial color="#8aa0b8" metalness={0.55} roughness={0.35} />
      </mesh>
      <mesh position={[0.1, 0.48, 0.55]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color="#5ecfff" emissive="#5ecfff" emissiveIntensity={0.75} />
      </mesh>
      <mesh position={[0, 0.7, 0.35]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#c42828" roughness={0.5} />
      </mesh>
      {[
        [-0.22, 0.15],
        [0.22, 0.15],
        [-0.22, -0.15],
        [0.22, -0.15],
      ].map(([lx, lz], i) => (
        <group
          key={i}
          ref={(el) => {
            legRefs.current[i] = el;
          }}
          position={[lx!, 0.22, lz!]}
        >
          <mesh castShadow position={[0, -0.15, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 0.28, 6]} />
            <meshStandardMaterial color="#6a7a8a" metalness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function PlankModel({
  entity,
  timeRef,
  worldId,
  interior,
}: {
  entity: Entity;
  timeRef: React.MutableRefObject<number>;
  worldId: WorldId;
  interior?: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const time = timeRef.current;
    if (group.current) {
      const gy = interior ? 0 : heightAt(worldId, entity.x, entity.y);
      group.current.position.set(
        entity.x / SCALE,
        gy + 0.1 + Math.sin(time * 2) * 0.05,
        entity.y / SCALE,
      );
      group.current.rotation.y = time * 0.3;
      group.current.scale.setScalar(0.5);
    }
  });
  return (
    <group ref={group}>
      <mesh castShadow>
        <boxGeometry args={[0.25, 0.95, 0.1]} />
        <meshStandardMaterial color="#d4b06a" roughness={0.85} />
      </mesh>
      <mesh position={[-0.06, 0.2, 0.06]}>
        <sphereGeometry args={[0.035, 6, 6]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh position={[0.06, 0.2, 0.06]}>
        <sphereGeometry args={[0.035, 6, 6]} />
        <meshStandardMaterial color="#222" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.48, 0]}>
        <circleGeometry args={[0.22, 12]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.3} />
      </mesh>
    </group>
  );
}

export function NameLabel({
  text,
  entity,
  y = 0.95,
  worldId,
  interior,
}: {
  text: string;
  entity: Entity;
  y?: number;
  worldId: WorldId;
  interior?: boolean;
}) {
  const sprite = useRef<THREE.Sprite>(null);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = "rgba(10,20,16,0.75)";
    ctx.roundRect(8, 12, 240, 40, 8);
    ctx.fill();
    ctx.fillStyle = "#7dffb0";
    ctx.font = "bold 22px system-ui,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(text, 128, 40);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }, [text]);

  useFrame(() => {
    if (!sprite.current || entity.dead) {
      if (sprite.current) sprite.current.visible = false;
      return;
    }
    sprite.current.visible = true;
    const gy = interior ? 0 : heightAt(worldId, entity.x, entity.y);
    const lift = entity.launched ? (entity.launchHeight ?? 0) / SCALE : 0;
    sprite.current.position.set(entity.x / SCALE, gy + y + lift, entity.y / SCALE);
  });

  return (
    <sprite ref={sprite} scale={[2.2, 0.55, 1]}>
      <spriteMaterial map={tex} transparent depthTest={false} />
    </sprite>
  );
}

export { SCALE };
