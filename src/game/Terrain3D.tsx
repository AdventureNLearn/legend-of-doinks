import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sampleHeight, sampleWater, isOnRoad, WORLD_SIZE } from "./worlds";
import type { Building, PropSpec, WorldId } from "./types";
import { WORLD_META } from "./types";

export const SCALE = 28;

const RES = 72;

export function heightAt(worldId: WorldId, logicX: number, logicY: number): number {
  return sampleHeight(worldId, logicX, logicY) * 4.5;
}

export function TerrainMesh({ worldId }: { worldId: WorldId }) {
  const meta = WORLD_META[worldId];

  const { geometry, waterPatches } = useMemo(() => {
    const size = WORLD_SIZE / SCALE;
    const geo = new THREE.PlaneGeometry(size, size, RES, RES);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position!;
    const colors: number[] = [];
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) * SCALE + WORLD_SIZE / 2;
      const wz = pos.getZ(i) * SCALE + WORLD_SIZE / 2;
      let h = heightAt(worldId, wx, wz);
      const water = sampleWater(worldId, wx, wz);
      const road = isOnRoad(worldId, wx, wz);

      if (water) {
        h = Math.min(h, 0.22);
        c.set("#1a5a6c");
      } else if (road) {
        h = Math.min(h, 0.55);
        c.set(worldId === "plaza" ? "#4a4568" : "#7a5c3c");
      } else if (worldId === "plaza") {
        c.setHSL(0.72, 0.22, 0.3 + h * 0.04);
      } else if (worldId === "crypt") {
        c.setHSL(0.78, 0.12, 0.14 + h * 0.06);
      } else if (worldId === "cloud") {
        c.setHSL(0.55, 0.3, 0.5 + h * 0.08);
      } else {
        // layered swamp palette
        if (h < 0.7) c.set("#4a6a38");
        else if (h < 1.4) c.set("#2f6b42");
        else if (h < 2.2) c.set("#3d7a4a");
        else if (h < 3.0) c.set("#4a8a52");
        else c.set("#6a9a58");
        c.offsetHSL(
          (Math.sin(wx * 0.03) + Math.cos(wz * 0.04)) * 0.01,
          0,
          (Math.sin(wx * 0.08 + wz * 0.05)) * 0.03,
        );
      }
      pos.setY(i, h);
      colors.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // discrete water patches (not a full-map plane)
    const patches: { x: number; z: number; r: number }[] = [];
    if (worldId === "rtardia") {
      patches.push(
        { x: 160, z: 420, r: 72 },
        { x: 760, z: 700, r: 82 },
      );
      // border pools as segments
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * Math.PI * 2;
        patches.push({
          x: WORLD_SIZE / 2 + Math.cos(t) * (WORLD_SIZE * 0.46),
          z: WORLD_SIZE / 2 + Math.sin(t) * (WORLD_SIZE * 0.46),
          r: 55,
        });
      }
    }

    return { geometry: geo, waterPatches: patches };
  }, [worldId]);

  const waterMats = useRef<THREE.MeshStandardMaterial[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (const m of waterMats.current) {
      if (!m) continue;
      m.opacity = 0.72 + Math.sin(t * 1.5) * 0.06;
      m.emissiveIntensity = 0.15 + Math.sin(t * 2) * 0.05;
    }
  });

  return (
    <group position={[WORLD_SIZE / SCALE / 2, 0, WORLD_SIZE / SCALE / 2]}>
      <mesh geometry={geometry} receiveShadow castShadow>
        <meshStandardMaterial vertexColors roughness={0.9} metalness={0.03} />
      </mesh>

      {waterPatches.map((p, i) => (
        <mesh
          key={i}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[
            (p.x - WORLD_SIZE / 2) / SCALE,
            0.28,
            (p.z - WORLD_SIZE / 2) / SCALE,
          ]}
          receiveShadow
        >
          <circleGeometry args={[p.r / SCALE, 28]} />
          <meshStandardMaterial
            ref={(el) => {
              if (el && !waterMats.current.includes(el)) waterMats.current.push(el);
            }}
            color="#1e7a90"
            transparent
            opacity={0.75}
            roughness={0.18}
            metalness={0.45}
            emissive="#0a3848"
            emissiveIntensity={0.15}
          />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.8, 0]} receiveShadow>
        <planeGeometry args={[(WORLD_SIZE / SCALE) * 1.5, (WORLD_SIZE / SCALE) * 1.5]} />
        <meshStandardMaterial color={meta.sky} />
      </mesh>
    </group>
  );
}

export function PropMesh({ prop, worldId }: { prop: PropSpec; worldId: WorldId }) {
  const s = prop.s ?? 1;
  const x = prop.x / SCALE;
  const z = prop.y / SCALE;
  const y = heightAt(worldId, prop.x, prop.y);
  const rot = prop.rot ?? 0;

  if (prop.kind === "tree") {
    return (
      <group position={[x, y, z]} scale={s} rotation={[0, rot, 0]}>
        <mesh castShadow position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.13, 0.2, 1.5, 6]} />
          <meshStandardMaterial color="#4a3020" />
        </mesh>
        <mesh castShadow position={[0, 1.85, 0]}>
          <sphereGeometry args={[0.85, 8, 8]} />
          <meshStandardMaterial color="#1f4a30" />
        </mesh>
        <mesh castShadow position={[0.4, 1.6, 0.25]}>
          <sphereGeometry args={[0.5, 6, 6]} />
          <meshStandardMaterial color="#2a5a38" />
        </mesh>
        <mesh castShadow position={[-0.3, 1.75, -0.15]}>
          <sphereGeometry args={[0.4, 6, 6]} />
          <meshStandardMaterial color="#256040" />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "reed") {
    return (
      <group position={[x, y, z]} scale={s}>
        {[0, 0.14, -0.12].map((ox, i) => (
          <mesh key={i} castShadow position={[ox, 0.5, i * 0.06]}>
            <cylinderGeometry args={[0.025, 0.035, 1.0, 4]} />
            <meshStandardMaterial color="#5a8a3a" />
          </mesh>
        ))}
      </group>
    );
  }
  if (prop.kind === "lantern") {
    return (
      <group position={[x, y, z]} scale={s}>
        <mesh castShadow position={[0, 0.75, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 1.5, 6]} />
          <meshStandardMaterial color="#3a2a18" />
        </mesh>
        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[0.3, 0.3, 0.3]} />
          <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.85} />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "rock") {
    return (
      <mesh castShadow position={[x, y + 0.22 * s, z]} scale={s} rotation={[0.2, rot, 0.1]}>
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#5a5a50" roughness={0.95} />
      </mesh>
    );
  }
  if (prop.kind === "fence") {
    return (
      <group position={[x, y, z]} rotation={[0, rot, 0]} scale={s}>
        <mesh castShadow position={[-0.45, 0.38, 0]}>
          <boxGeometry args={[0.09, 0.75, 0.09]} />
          <meshStandardMaterial color="#6a4a28" />
        </mesh>
        <mesh castShadow position={[0.45, 0.38, 0]}>
          <boxGeometry args={[0.09, 0.75, 0.09]} />
          <meshStandardMaterial color="#6a4a28" />
        </mesh>
        <mesh castShadow position={[0, 0.5, 0]}>
          <boxGeometry args={[1.0, 0.09, 0.07]} />
          <meshStandardMaterial color="#7a5a30" />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "crate") {
    return (
      <mesh castShadow position={[x, y + 0.28 * s, z]} scale={s} rotation={[0, rot, 0]}>
        <boxGeometry args={[0.55, 0.55, 0.55]} />
        <meshStandardMaterial color="#8a6a3a" roughness={0.9} />
      </mesh>
    );
  }
  if (prop.kind === "sign") {
    return (
      <group position={[x, y, z]} scale={s}>
        <mesh castShadow position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 1.1, 6]} />
          <meshStandardMaterial color="#5a3a20" />
        </mesh>
        <mesh castShadow position={[0, 1.15, 0.06]}>
          <boxGeometry args={[0.75, 0.42, 0.07]} />
          <meshStandardMaterial color="#d4b06a" />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "lily") {
    return (
      <group position={[x, 0.32, z]} scale={s}>
        <mesh rotation={[-Math.PI / 2, 0, rot]}>
          <circleGeometry args={[0.5, 8]} />
          <meshStandardMaterial color="#3a7a48" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.18, 0.1, 0]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshStandardMaterial color="#e8a0c0" />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "torch") {
    return (
      <group position={[x, y, z]} scale={s}>
        <mesh castShadow position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.055, 0.075, 1.3, 6]} />
          <meshStandardMaterial color="#3a2a20" />
        </mesh>
        <mesh position={[0, 1.35, 0]}>
          <sphereGeometry args={[0.15, 8, 8]} />
          <meshStandardMaterial color="#ff6622" emissive="#ff4400" emissiveIntensity={1.2} />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "mushroom") {
    return (
      <group position={[x, y, z]} scale={s}>
        <mesh castShadow position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 0.45, 6]} />
          <meshStandardMaterial color="#e8e0d0" />
        </mesh>
        <mesh castShadow position={[0, 0.5, 0]}>
          <sphereGeometry args={[0.36, 10, 8]} />
          <meshStandardMaterial color="#e05cff" emissive="#a030c0" emissiveIntensity={0.28} />
        </mesh>
      </group>
    );
  }
  if (prop.kind === "pillar") {
    return (
      <mesh castShadow position={[x, y + 1.2 * s, z]} scale={s}>
        <cylinderGeometry args={[0.3, 0.38, 2.4, 8]} />
        <meshStandardMaterial color="#c9a227" metalness={0.35} roughness={0.4} />
      </mesh>
    );
  }
  if (prop.kind === "stall") {
    return (
      <group position={[x, y, z]} scale={s}>
        <mesh castShadow position={[0, 0.4, 0]}>
          <boxGeometry args={[1.5, 0.8, 1.0]} />
          <meshStandardMaterial color="#6a4a28" />
        </mesh>
        <mesh castShadow position={[0, 1.1, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[1.1, 0.55, 4]} />
          <meshStandardMaterial color="#c45c2a" />
        </mesh>
      </group>
    );
  }
  return null;
}

export function BuildingMesh({ b, worldId }: { b: Building; worldId: WorldId }) {
  const x = b.x / SCALE;
  const z = b.y / SCALE;
  const y = heightAt(worldId, b.x, b.y);
  const w = b.w / SCALE;
  const d = b.h / SCALE;
  const wallH = 2.0;

  return (
    <group position={[x, y, z]}>
      <mesh castShadow receiveShadow position={[0, wallH / 2, 0]}>
        <boxGeometry args={[w, wallH, d]} />
        <meshStandardMaterial color={b.color} roughness={0.85} />
      </mesh>
      <mesh castShadow position={[0, wallH + 0.4, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[Math.max(w, d) * 0.78, 1.0, 4]} />
        <meshStandardMaterial color={b.roof} metalness={0.15} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.6, d / 2 + 0.03]}>
        <boxGeometry args={[w * 0.3, 1.2, 0.1]} />
        <meshStandardMaterial color="#1a120c" />
      </mesh>
      <mesh position={[w * 0.3, 1.15, d / 2 + 0.04]}>
        <boxGeometry args={[0.28, 0.28, 0.06]} />
        <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.55} />
      </mesh>
      {/* porch step */}
      <mesh position={[0, 0.08, d / 2 + 0.2]}>
        <boxGeometry args={[w * 0.4, 0.16, 0.35]} />
        <meshStandardMaterial color="#4a3a28" />
      </mesh>
    </group>
  );
}

export function PortalMesh({
  x,
  y,
  worldId,
  time,
}: {
  x: number;
  y: number;
  label: string;
  worldId: WorldId;
  time: number;
}) {
  const h = heightAt(worldId, x, y);
  const bob = Math.sin(time * 2.5) * 0.12;
  return (
    <group position={[x / SCALE, h + 0.25 + bob, y / SCALE]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.75, 1.2, 32]} />
        <meshBasicMaterial color="#7dffb0" transparent opacity={0.5} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.95, 0.09, 8, 28]} />
        <meshStandardMaterial
          color="#e8c547"
          emissive="#e8c547"
          emissiveIntensity={0.5 + Math.sin(time * 3) * 0.2}
        />
      </mesh>
      <mesh position={[0, 1.35, 0]}>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color="#a0ffd0" emissive="#40ffaa" emissiveIntensity={0.85} />
      </mesh>
      {/* gate pillars */}
      <mesh castShadow position={[-1.1, 0.9, 0]}>
        <boxGeometry args={[0.25, 1.8, 0.25]} />
        <meshStandardMaterial color="#c9a227" metalness={0.3} />
      </mesh>
      <mesh castShadow position={[1.1, 0.9, 0]}>
        <boxGeometry args={[0.25, 1.8, 0.25]} />
        <meshStandardMaterial color="#c9a227" metalness={0.3} />
      </mesh>
    </group>
  );
}

export function InteriorRoom({ label }: { label: string }) {
  void label;
  const cx = WORLD_SIZE / SCALE / 2;
  const cz = WORLD_SIZE / SCALE / 2;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[24, 20]} />
        <meshStandardMaterial color="#3a2a20" />
      </mesh>
      <mesh position={[cx, 2, cz - 9.5]} castShadow>
        <boxGeometry args={[24, 4, 0.45]} />
        <meshStandardMaterial color="#2a1a14" />
      </mesh>
      <mesh position={[cx, 2, cz + 9.5]} castShadow>
        <boxGeometry args={[24, 4, 0.45]} />
        <meshStandardMaterial color="#2a1a14" />
      </mesh>
      <mesh position={[cx - 11.5, 2, cz]} castShadow>
        <boxGeometry args={[0.45, 4, 20]} />
        <meshStandardMaterial color="#2a1a14" />
      </mesh>
      <mesh position={[cx + 11.5, 2, cz]} castShadow>
        <boxGeometry args={[0.45, 4, 20]} />
        <meshStandardMaterial color="#2a1a14" />
      </mesh>
      <mesh castShadow position={[cx, 0.65, cz - 2.5]}>
        <boxGeometry args={[4.5, 1.3, 1.4]} />
        <meshStandardMaterial color="#6a4a28" />
      </mesh>
      <mesh position={[cx - 3, 1.2, cz - 2.5]}>
        <sphereGeometry args={[0.2, 8, 8]} />
        <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.6} />
      </mesh>
      <pointLight position={[cx, 3.2, cz]} intensity={1.5} distance={22} color="#ffd090" />
      {/* exit rug */}
      <mesh position={[cx, 0.04, cz + 6.5]}>
        <boxGeometry args={[2.4, 0.08, 1.4]} />
        <meshStandardMaterial color="#1a1008" />
      </mesh>
    </group>
  );
}
