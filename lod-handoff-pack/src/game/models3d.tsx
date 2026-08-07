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

/** Awesome Headband — signature King Doinks drip */
export function AwesomeHeadband({ y = 0.92 }: { y?: number }) {
  return (
    <group position={[0, y, 0]}>
      <mesh castShadow rotation={[0.05, 0, 0]}>
        <torusGeometry args={[0.34, 0.055, 8, 24]} />
        <meshStandardMaterial
          color="#e8c547"
          metalness={0.35}
          roughness={0.4}
          emissive="#e8c547"
          emissiveIntensity={0.15}
        />
      </mesh>
      <mesh castShadow position={[0, 0.02, 0.34]}>
        <sphereGeometry args={[0.08, 10, 10]} />
        <meshStandardMaterial color="#ff66aa" emissive="#ff3388" emissiveIntensity={0.45} metalness={0.4} />
      </mesh>
      <mesh castShadow position={[0.32, -0.12, 0]} rotation={[0, 0, 0.5]}>
        <boxGeometry args={[0.08, 0.28, 0.04]} />
        <meshStandardMaterial color="#e8c547" />
      </mesh>
      <mesh castShadow position={[-0.32, -0.12, 0]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.08, 0.28, 0.04]} />
        <meshStandardMaterial color="#e8c547" />
      </mesh>
      {[-0.15, 0.15].map((x, i) => (
        <mesh key={i} position={[x, 0.08, 0.28]}>
          <coneGeometry args={[0.035, 0.1, 4]} />
          <meshStandardMaterial color="#fff0a0" metalness={0.5} emissive="#e8c547" emissiveIntensity={0.2} />
        </mesh>
      ))}
    </group>
  );
}

/** Only the King's head peeks over the vehicle when piloting */
export function PilotHead({
  y = 0.95,
  z = -0.1,
  scale = 1,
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
        <meshStandardMaterial color="#1a2a1a" />
      </mesh>
      <mesh position={[0.12, 0.08, 0.33]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#1a2a1a" />
      </mesh>
      <mesh position={[0, -0.05, 0.3]} rotation={[0.35, 0, 0]}>
        <torusGeometry args={[0.1, 0.02, 6, 12, Math.PI]} />
        <meshStandardMaterial color="#2a6a3a" />
      </mesh>
      <AwesomeHeadband y={0.28} />
    </group>
  );
}

/** Meme-frog King: big eyes, Awesome Headband, hop animation */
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
  const dark = useMemo(() => new THREE.Color(color).multiplyScalar(0.62).getStyle(), [color]);
  const lip = useMemo(
    () => new THREE.Color(color).multiplyScalar(0.45).offsetHSL(0.02, 0.1, -0.05).getStyle(),
    [color],
  );

  useFrame(() => {
    if (!group.current) return;
    if (hidden) {
      group.current.visible = false;
      return;
    }
    if (isPlayer && stateRef?.current.inVehicleId) {
      group.current.visible = false;
      return;
    }
    group.current.visible = !(entity.dead && entity.kind === "mudling");

    const time = timeRef.current;
    let moving = false;
    let attacking = false;
    const jumping = isPlayer && (entity.jumpZ ?? 0) > 2;

    if (isPlayer && stateRef) {
      const k = stateRef.current.keys;
      moving =
        !jumping &&
        (k.has("KeyW") ||
          k.has("KeyA") ||
          k.has("KeyS") ||
          k.has("KeyD") ||
          k.has("ArrowUp") ||
          k.has("ArrowDown") ||
          k.has("ArrowLeft") ||
          k.has("ArrowRight") ||
          stateRef.current.pointer.down);
      attacking = entity.attackCd > 0.15;
      if (stateRef.current.phase === "title" || stateRef.current.phase === "dialogue") moving = false;
    } else if (entity.kind === "mudling" && stateRef) {
      const p = stateRef.current.player;
      moving =
        !entity.dead &&
        !entity.launched &&
        !(entity.stunTimer && entity.stunTimer > 0) &&
        Math.hypot(entity.x - p.x, entity.y - p.y) < 280;
      attacking = entity.attackCd > 0.55;
    }

    const a = walkPhase(
      time + entity.x * 0.01,
      moving && !entity.launched && !jumping,
      entity.kind === "mudling" ? 0.95 : 1.1,
    );
    if (leftLeg.current) leftLeg.current.rotation.x = jumping ? -0.9 : a.legL;
    if (rightLeg.current) rightLeg.current.rotation.x = jumping ? -0.9 : a.legR;
    if (leftArm.current) leftArm.current.rotation.x = jumping ? -0.5 : a.armL + (attacking ? -1.2 : 0);
    if (rightArm.current) {
      rightArm.current.rotation.x = jumping ? -0.5 : a.armR + (attacking ? -1.85 : 0);
      rightArm.current.rotation.z = attacking && !jumping ? 0.65 : 0;
    }
    if (body.current) {
      body.current.position.y = 0.48 + (jumping ? 0.05 : a.bob) + (entity.flash > 0 ? 0.05 : 0);
      if (entity.launched) {
        body.current.rotation.x = time * 8;
        body.current.rotation.z = time * 6;
      } else if (jumping) {
        body.current.rotation.x = -0.15;
        body.current.rotation.z = 0;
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

  const scale = isPlayer ? 2.5 : entity.kind === "mudling" ? 1.75 : entity.kind === "npc" ? 2.2 : 2.0;
  let mi = 0;
  const bindMat = (el: THREE.MeshStandardMaterial | null) => {
    if (el) mats.current[mi++] = el;
  };

  return (
    <group ref={group} scale={scale}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.55, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.4} />
      </mesh>

      <group ref={body}>
        <mesh castShadow position={[0, 0.22, 0]}>
          <sphereGeometry args={[0.48, 20, 16]} />
          <meshStandardMaterial ref={bindMat} color={color} roughness={0.48} metalness={0.04} />
        </mesh>
        <mesh position={[0, 0.12, 0.26]}>
          <sphereGeometry args={[0.3, 14, 12]} />
          <meshStandardMaterial color={isPlayer ? "#c8f5d0" : "#b8d0a8"} roughness={0.7} />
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
          <meshStandardMaterial color="#1a2a1a" />
        </mesh>
        <mesh position={[0.16, 0.72, 0.4]}>
          <sphereGeometry args={[0.065, 10, 10]} />
          <meshStandardMaterial color="#1a2a1a" />
        </mesh>
        <mesh position={[0, 0.48, 0.38]} rotation={[0.4, 0, 0]}>
          <torusGeometry args={[0.12, 0.025, 6, 12, Math.PI]} />
          <meshStandardMaterial color={lip} />
        </mesh>

        {isPlayer && <AwesomeHeadband y={0.92} />}

        {entity.npcId === "marshal" && (
          <mesh position={[0, 0.28, 0.48]} rotation={[0.3, 0, 0]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.4} />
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
      group.current.scale.setScalar(1.5);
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
        <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.55} />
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
      group.current.scale.setScalar(1.4);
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
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
        <ringGeometry args={[0.45, 0.6, 24]} />
        <meshBasicMaterial color="#e8c547" transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

export function NameLabel({
  text,
  entity,
  y = 2.0,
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
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = "rgba(10,20,16,0.88)";
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(8, 12, 240, 40, 8);
      ctx.fill();
    } else ctx.fillRect(8, 12, 240, 40);
    ctx.fillStyle = "#e8f0ea";
    ctx.font = "bold 20px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }, [text]);

  useFrame(() => {
    if (sprite.current) {
      const gy = interior ? 0 : heightAt(worldId, entity.x, entity.y);
      const lift =
        (entity.launched ? (entity.launchHeight ?? 0) : 0) / SCALE + (entity.jumpZ ?? 0) / SCALE;
      sprite.current.position.set(entity.x / SCALE, gy + y + lift, entity.y / SCALE);
      sprite.current.visible = !entity.dead;
    }
  });

  return (
    <sprite ref={sprite} scale={[2.2, 0.55, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
}

export { SCALE };
