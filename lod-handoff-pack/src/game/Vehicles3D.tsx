import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Entity, VehicleModId, WorldId } from "./types";
import { heightAt, SCALE } from "./Terrain3D";
import { PilotHead } from "./models3d";

function has(mods: VehicleModId[] | undefined, m: VehicleModId) {
  return (mods || []).includes(m);
}

export function VehicleMesh({
  entity,
  worldId,
  occupied,
  timeRef,
}: {
  entity: Entity;
  worldId: WorldId;
  occupied: boolean;
  timeRef: React.MutableRefObject<number>;
}) {
  const group = useRef<THREE.Group>(null);
  const wheelRefs = useRef<(THREE.Mesh | null)[]>([]);
  const turretRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!group.current) return;
    const y = heightAt(worldId, entity.x, entity.y);
    group.current.position.set(entity.x / SCALE, y + 0.15, entity.y / SCALE);
    const yaw = entity.yaw ?? 0;
    group.current.rotation.y = yaw;
    const spin = (entity.driveSpeed ?? 0) * 0.02;
    for (const w of wheelRefs.current) {
      if (w) w.rotation.x += spin;
    }
    group.current.rotation.z = THREE.MathUtils.clamp(
      -(entity.driveSpeed ?? 0) * 0.00012,
      -0.12,
      0.12,
    );
    if (turretRef.current) {
      // subtle idle aim bob
      turretRef.current.rotation.y = Math.sin(timeRef.current * 2) * 0.08;
    }
  });

  const kind = entity.vehicleKind || "mudkart";
  const mods = entity.mods || [];
  const turbo = has(mods, "turbo_wheels");
  const spike = has(mods, "spike_bumper");
  const turret = has(mods, "stink_turret");
  const plating = has(mods, "crown_plating");
  const grip = has(mods, "grip_tires");
  const exhaust = has(mods, "laugh_exhaust");

  const pilotY =
    kind === "lilybarge" ? 0.95 : kind === "stinkbike" ? 0.85 : 0.95;
  const pilotZ = kind === "stinkbike" ? -0.05 : kind === "lilybarge" ? -0.15 : -0.1;

  const wheelsColor = grip ? "#2a2a2a" : "#1a1a1a";
  const wheelScale = turbo ? 1.15 : 1;

  if (kind === "lilybarge") {
    return (
      <group ref={group}>
        <mesh castShadow position={[0, 0.25, 0]}>
          <boxGeometry args={[1.6, 0.35, 2.4]} />
          <meshStandardMaterial color={entity.color} roughness={0.7} />
        </mesh>
        <mesh castShadow position={[0, 0.55, -0.3]}>
          <boxGeometry args={[1.2, 0.4, 1.0]} />
          <meshStandardMaterial color="#d4b06a" />
        </mesh>
        {plating && (
          <mesh castShadow position={[0, 0.55, 0.5]}>
            <boxGeometry args={[1.5, 0.12, 0.8]} />
            <meshStandardMaterial color="#e8c547" metalness={0.5} roughness={0.35} />
          </mesh>
        )}
        {spike && (
          <group position={[0, 0.3, 1.15]}>
            {[-0.4, 0, 0.4].map((x, i) => (
              <mesh key={i} castShadow position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.08, 0.28, 5]} />
                <meshStandardMaterial color="#ccc" metalness={0.6} />
              </mesh>
            ))}
          </group>
        )}
        {turret && (
          <group ref={turretRef} position={[0, 0.95, 0.2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.18, 0.22, 0.25, 8]} />
              <meshStandardMaterial color="#4a5a48" metalness={0.4} />
            </mesh>
            <mesh castShadow position={[0, 0.1, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 0.55, 8]} />
              <meshStandardMaterial color="#2a3a28" metalness={0.5} />
            </mesh>
          </group>
        )}
        {exhaust && (
          <mesh position={[0.5, 0.35, -1.1]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshStandardMaterial color="#7dffb0" emissive="#40ff90" emissiveIntensity={0.5} />
          </mesh>
        )}
        {occupied && <PilotHead y={pilotY} z={pilotZ} />}
      </group>
    );
  }

  if (kind === "stinkbike") {
    return (
      <group ref={group}>
        <mesh castShadow position={[0, 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.12, 0.9, 4, 8]} />
          <meshStandardMaterial
            color={entity.color}
            metalness={plating ? 0.55 : 0.4}
            roughness={0.35}
          />
        </mesh>
        {plating && (
          <mesh castShadow position={[0, 0.5, 0]}>
            <boxGeometry args={[0.25, 0.12, 0.7]} />
            <meshStandardMaterial color="#e8c547" metalness={0.55} />
          </mesh>
        )}
        <mesh
          ref={(el) => {
            wheelRefs.current[0] = el;
          }}
          castShadow
          position={[0, 0.22, 0.55]}
          rotation={[0, 0, Math.PI / 2]}
          scale={wheelScale}
        >
          <torusGeometry args={[0.28, 0.08, 8, 16]} />
          <meshStandardMaterial color={wheelsColor} />
        </mesh>
        <mesh
          ref={(el) => {
            wheelRefs.current[1] = el;
          }}
          castShadow
          position={[0, 0.22, -0.55]}
          rotation={[0, 0, Math.PI / 2]}
          scale={wheelScale}
        >
          <torusGeometry args={[0.28, 0.08, 8, 16]} />
          <meshStandardMaterial color={wheelsColor} />
        </mesh>
        {turbo && (
          <>
            <mesh position={[0.2, 0.35, -0.7]}>
              <cylinderGeometry args={[0.06, 0.08, 0.2, 6]} />
              <meshStandardMaterial color="#ff6622" emissive="#ff4400" emissiveIntensity={0.6} />
            </mesh>
            <mesh position={[-0.2, 0.35, -0.7]}>
              <cylinderGeometry args={[0.06, 0.08, 0.2, 6]} />
              <meshStandardMaterial color="#ff6622" emissive="#ff4400" emissiveIntensity={0.6} />
            </mesh>
          </>
        )}
        {spike && (
          <mesh castShadow position={[0, 0.35, 0.85]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.1, 0.3, 5]} />
            <meshStandardMaterial color="#ddd" metalness={0.6} />
          </mesh>
        )}
        {turret && (
          <group ref={turretRef} position={[0, 0.75, 0.15]}>
            <mesh castShadow>
              <boxGeometry args={[0.25, 0.18, 0.25]} />
              <meshStandardMaterial color="#3a4a40" metalness={0.45} />
            </mesh>
            <mesh castShadow position={[0, 0.05, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.045, 0.055, 0.4, 8]} />
              <meshStandardMaterial color="#1a2a20" />
            </mesh>
          </group>
        )}
        {exhaust && (
          <mesh position={[0, 0.4, -0.85]}>
            <sphereGeometry args={[0.1, 8, 8]} />
            <meshStandardMaterial color="#7dffb0" emissive="#40ff90" emissiveIntensity={0.55} />
          </mesh>
        )}
        <mesh castShadow position={[0, 0.7, 0.2]}>
          <boxGeometry args={[0.5, 0.15, 0.35]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
        {occupied && <PilotHead y={pilotY} z={pilotZ} scale={0.95} />}
      </group>
    );
  }

  // mudkart
  return (
    <group ref={group}>
      <mesh castShadow position={[0, 0.4, 0]}>
        <boxGeometry args={[1.3, 0.45, 1.9]} />
        <meshStandardMaterial
          color={entity.color}
          roughness={0.55}
          metalness={plating ? 0.35 : 0.15}
        />
      </mesh>
      <mesh castShadow position={[0, 0.75, -0.15]}>
        <boxGeometry args={[1.1, 0.4, 1.0]} />
        <meshStandardMaterial color="#2a2018" />
      </mesh>
      {plating && (
        <mesh castShadow position={[0, 0.55, 0.2]}>
          <boxGeometry args={[1.35, 0.12, 1.6]} />
          <meshStandardMaterial color="#e8c547" metalness={0.5} roughness={0.35} />
        </mesh>
      )}
      <mesh position={[0, 0.95, 0.35]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[1.0, 0.35, 0.05]} />
        <meshStandardMaterial color="#7ec8ff" transparent opacity={0.45} />
      </mesh>
      {spike && (
        <group position={[0, 0.35, 1.05]}>
          {[-0.45, -0.15, 0.15, 0.45].map((x, i) => (
            <mesh key={i} castShadow position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.07, 0.26, 5]} />
              <meshStandardMaterial color="#ccc" metalness={0.65} />
            </mesh>
          ))}
        </group>
      )}
      {turret && (
        <group ref={turretRef} position={[0, 1.05, -0.15]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.2, 0.24, 0.28, 8]} />
            <meshStandardMaterial color="#3a4a40" metalness={0.45} />
          </mesh>
          <mesh castShadow position={[0, 0.08, 0.4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.65, 8]} />
            <meshStandardMaterial color="#1a2a20" metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshStandardMaterial color="#7dffb0" emissive="#40ff90" emissiveIntensity={0.5} />
          </mesh>
        </group>
      )}
      {turbo && (
        <group position={[0, 0.45, -1.0]}>
          <mesh position={[-0.35, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 0.22, 6]} />
            <meshStandardMaterial color="#ff6622" emissive="#ff4400" emissiveIntensity={0.65} />
          </mesh>
          <mesh position={[0.35, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 0.22, 6]} />
            <meshStandardMaterial color="#ff6622" emissive="#ff4400" emissiveIntensity={0.65} />
          </mesh>
        </group>
      )}
      {exhaust && (
        <mesh position={[0.55, 0.4, -0.9]}>
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshStandardMaterial color="#7dffb0" emissive="#40ff90" emissiveIntensity={0.55} />
        </mesh>
      )}
      {[
        [-0.55, 0.55],
        [0.55, 0.55],
        [-0.55, -0.55],
        [0.55, -0.55],
      ].map(([wx, wz], i) => (
        <mesh
          key={i}
          ref={(el) => {
            wheelRefs.current[i] = el;
          }}
          castShadow
          position={[wx!, 0.22, wz!]}
          rotation={[0, 0, Math.PI / 2]}
          scale={wheelScale}
        >
          <cylinderGeometry args={[0.28, 0.28, 0.22, 12]} />
          <meshStandardMaterial color={wheelsColor} />
        </mesh>
      ))}
      {occupied && <PilotHead y={pilotY} z={pilotZ} />}
    </group>
  );
}
