import * as THREE from "three";
import { WORLD_SIZE } from "./worlds";

/** Must match Terrain3D.SCALE */
const SCALE = 28;

/**
 * Filled interior architecture so players never walk into an empty box.
 * South wall always has a glowing EXIT door + floor path + light spill.
 * Themes: shrine / shop / crypt / hut (default).
 */
export function InteriorRoom({ label }: { label: string }) {
  const cx = WORLD_SIZE / SCALE / 2;
  const cz = WORLD_SIZE / SCALE / 2;
  const lower = label.toLowerCase();
  const isShrine = lower.includes("shrine");
  const isShop =
    lower.includes("shop") || lower.includes("stall") || lower.includes("market") || lower.includes("garage");
  const isCrypt =
    lower.includes("crypt") || lower.includes("tomb") || lower.includes("grave") || lower.includes("dungeon");
  const isHut = lower.includes("hut") || lower.includes("cabin") || lower.includes("home") || lower.includes("house");

  const floor = isCrypt
    ? "#1a1620"
    : isShrine
      ? "#2a3428"
      : isShop
        ? "#3a2e22"
        : "#3a2a20";
  const wall = isCrypt
    ? "#12101a"
    : isShrine
      ? "#1e2a1c"
      : isShop
        ? "#2a1e16"
        : "#241810";
  const accent = isShrine ? "#7dffb0" : isCrypt ? "#8a7ab0" : "#e8c547";
  const rug = isShrine ? "#1a4030" : isCrypt ? "#2a2040" : "#5a3020";

  void isHut;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[28, 24]} />
        <meshStandardMaterial color={floor} roughness={0.92} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.02, cz + 4]} receiveShadow>
        <planeGeometry args={[3.2, 10]} />
        <meshStandardMaterial color={isShrine ? "#3a5a40" : "#4a3828"} roughness={0.85} />
      </mesh>

      <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, 4.2, cz]}>
        <planeGeometry args={[28, 24]} />
        <meshStandardMaterial color="#0e0a08" roughness={1} side={THREE.DoubleSide} />
      </mesh>

      <mesh position={[cx, 2.1, cz - 11.5]} castShadow receiveShadow>
        <boxGeometry args={[28, 4.2, 0.5]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh position={[cx - 6.5, 2.1, cz + 11.5]} castShadow receiveShadow>
        <boxGeometry args={[13, 4.2, 0.5]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh position={[cx + 6.5, 2.1, cz + 11.5]} castShadow receiveShadow>
        <boxGeometry args={[13, 4.2, 0.5]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh position={[cx, 3.55, cz + 11.5]} castShadow>
        <boxGeometry args={[4.2, 1.3, 0.55]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh position={[cx - 13.5, 2.1, cz]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 4.2, 24]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh position={[cx + 13.5, 2.1, cz]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 4.2, 24]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>

      <mesh position={[cx, 1.45, cz + 11.35]}>
        <boxGeometry args={[3.6, 2.9, 0.2]} />
        <meshStandardMaterial color="#1a1008" emissive={accent} emissiveIntensity={0.35} roughness={0.6} />
      </mesh>
      <mesh position={[cx, 1.35, cz + 11.7]}>
        <boxGeometry args={[2.8, 2.7, 0.15]} />
        <meshStandardMaterial color="#05080a" />
      </mesh>
      <mesh position={[cx, 3.15, cz + 11.15]}>
        <boxGeometry args={[2.4, 0.5, 0.14]} />
        <meshStandardMaterial color="#0a1810" emissive="#7dffb0" emissiveIntensity={1.1} />
      </mesh>
      {[6, 7.5, 9].map((zOff, i) => (
        <mesh key={i} position={[cx, 0.06, cz + zOff]} rotation={[-Math.PI / 2, 0, Math.PI]}>
          <coneGeometry args={[0.4, 0.85, 3]} />
          <meshStandardMaterial
            color="#7dffb0"
            emissive="#40ffaa"
            emissiveIntensity={0.75 - i * 0.12}
          />
        </mesh>
      ))}
      <pointLight position={[cx, 2.2, cz + 10.5]} intensity={2.6} distance={14} color="#a0ffd0" />
      <pointLight position={[cx, 1.0, cz + 11.2]} intensity={2.0} distance={9} color="#7dffb0" />

      {isShrine ? (
        <>
          <mesh castShadow position={[cx, 0.55, cz - 4]}>
            <boxGeometry args={[5, 1.1, 2]} />
            <meshStandardMaterial color="#4a6a48" />
          </mesh>
          <mesh position={[cx, 1.25, cz - 4]}>
            <boxGeometry args={[3.2, 0.2, 1.2]} />
            <meshStandardMaterial color="#c9a227" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh castShadow position={[cx, 0.9, cz - 1.5]}>
            <cylinderGeometry args={[0.45, 0.55, 1.8, 8]} />
            <meshStandardMaterial color="#e8c547" metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[cx, 2.0, cz - 1.5]}>
            <torusGeometry args={[0.35, 0.08, 8, 16]} />
            <meshStandardMaterial color="#7dffb0" emissive="#40ffaa" emissiveIntensity={0.8} />
          </mesh>
          {[-5, 5].map((ox) => (
            <mesh key={ox} castShadow position={[cx + ox, 1.5, cz - 6]}>
              <cylinderGeometry args={[0.35, 0.4, 3, 8]} />
              <meshStandardMaterial color="#c9a227" metalness={0.3} roughness={0.45} />
            </mesh>
          ))}
          {[-7, 7].map((ox) => (
            <group key={`t${ox}`} position={[cx + ox, 0, cz - 3]}>
              <mesh castShadow position={[0, 1.1, 0]}>
                <cylinderGeometry args={[0.06, 0.08, 2.2, 6]} />
                <meshStandardMaterial color="#3a2a18" />
              </mesh>
              <mesh position={[0, 2.3, 0]}>
                <sphereGeometry args={[0.18, 8, 8]} />
                <meshStandardMaterial color="#ff8844" emissive="#ff5500" emissiveIntensity={1.2} />
              </mesh>
              <pointLight position={[0, 2.3, 0]} intensity={1.2} distance={10} color="#ffaa66" />
            </group>
          ))}
          {[-3, 0, 3].map((ox, i) => (
            <mesh key={i} position={[cx + ox, 0.04, cz + 1]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.9, 16]} />
              <meshStandardMaterial
                color={i === 0 ? "#3a6a40" : i === 1 ? "#4a4a6a" : "#6a5a30"}
                emissive={i === 0 ? "#1a3a20" : i === 1 ? "#2a2a40" : "#3a2a10"}
                emissiveIntensity={0.4}
              />
            </mesh>
          ))}
        </>
      ) : isShop ? (
        <>
          <mesh castShadow position={[cx, 0.7, cz - 3.5]}>
            <boxGeometry args={[8, 1.4, 1.6]} />
            <meshStandardMaterial color="#6a4a28" />
          </mesh>
          {[-1.2, 0.2, 1.6].map((yOff, i) => (
            <mesh key={i} castShadow position={[cx, 1.2 + yOff, cz - 10.8]}>
              <boxGeometry args={[10, 0.12, 0.5]} />
              <meshStandardMaterial color="#5a3a20" />
            </mesh>
          ))}
          {[-4, -1.5, 1.5, 4].map((ox, i) => (
            <mesh key={i} castShadow position={[cx + ox, 0.35, cz - 6.5]}>
              <boxGeometry args={[1.1, 0.7, 0.9]} />
              <meshStandardMaterial color={i % 2 ? "#8a6a3a" : "#6a5030"} />
            </mesh>
          ))}
          {[-5, 5].map((ox) => (
            <group key={ox} position={[cx + ox, 3.2, cz]}>
              <mesh>
                <sphereGeometry args={[0.25, 10, 10]} />
                <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.9} />
              </mesh>
              <pointLight intensity={1.1} distance={9} color="#ffd090" />
            </group>
          ))}
          <mesh castShadow position={[cx + 6, 0.55, cz + 2]}>
            <cylinderGeometry args={[0.55, 0.6, 1.1, 10]} />
            <meshStandardMaterial color="#5a3a20" />
          </mesh>
        </>
      ) : isCrypt ? (
        <>
          <mesh castShadow position={[cx, 0.55, cz - 3]}>
            <boxGeometry args={[2.4, 1.1, 5]} />
            <meshStandardMaterial color="#3a3550" />
          </mesh>
          <mesh position={[cx, 1.15, cz - 3]}>
            <boxGeometry args={[2.6, 0.2, 5.2]} />
            <meshStandardMaterial color="#c9a227" metalness={0.4} roughness={0.4} />
          </mesh>
          {[-6, 6].map((ox) =>
            [-4, 2].map((oz) => (
              <mesh key={`${ox}-${oz}`} castShadow position={[cx + ox, 1.8, cz + oz]}>
                <cylinderGeometry args={[0.4, 0.48, 3.6, 8]} />
                <meshStandardMaterial color="#2a2538" />
              </mesh>
            )),
          )}
          {[-8, 8].map((ox) => (
            <group key={ox} position={[cx + ox, 0, cz - 2]}>
              <mesh castShadow position={[0, 1.2, 0]}>
                <cylinderGeometry args={[0.07, 0.09, 2.4, 6]} />
                <meshStandardMaterial color="#2a2030" />
              </mesh>
              <mesh position={[0, 2.5, 0]}>
                <sphereGeometry args={[0.2, 8, 8]} />
                <meshStandardMaterial color="#8866ff" emissive="#6644cc" emissiveIntensity={1.1} />
              </mesh>
              <pointLight position={[0, 2.5, 0]} intensity={1.3} distance={11} color="#aa88ff" />
            </group>
          ))}
        </>
      ) : (
        <>
          <mesh castShadow position={[cx, 0.55, cz - 2.5]}>
            <boxGeometry args={[4.5, 1.1, 2]} />
            <meshStandardMaterial color="#6a4a28" />
          </mesh>
          {[-1.8, 1.8].map((ox) => (
            <mesh key={ox} castShadow position={[cx + ox, 0.4, cz - 0.8]}>
              <boxGeometry args={[0.7, 0.8, 0.7]} />
              <meshStandardMaterial color="#5a3a20" />
            </mesh>
          ))}
          <mesh castShadow position={[cx, 0.9, cz - 10.8]}>
            <boxGeometry args={[3.2, 1.8, 0.8]} />
            <meshStandardMaterial color="#3a2a22" />
          </mesh>
          <mesh position={[cx, 0.7, cz - 10.3]}>
            <boxGeometry args={[1.6, 1.2, 0.3]} />
            <meshStandardMaterial color="#ff6622" emissive="#ff4400" emissiveIntensity={0.85} />
          </mesh>
          <pointLight position={[cx, 1.2, cz - 9.5]} intensity={1.6} distance={12} color="#ff8844" />
          <mesh castShadow position={[cx - 7, 0.35, cz + 2]}>
            <boxGeometry args={[2.2, 0.7, 3.5]} />
            <meshStandardMaterial color="#4a3a50" />
          </mesh>
          {[-6, -3.5].map((ox, i) => (
            <mesh key={i} castShadow position={[cx + ox, 0.4, cz - 6]}>
              <boxGeometry args={[1.2, 0.8, 0.9]} />
              <meshStandardMaterial color="#8a6a3a" />
            </mesh>
          ))}
          <mesh position={[cx, 3.5, cz]}>
            <sphereGeometry args={[0.28, 10, 10]} />
            <meshStandardMaterial color="#e8c547" emissive="#e8c547" emissiveIntensity={0.95} />
          </mesh>
          <pointLight position={[cx, 3.4, cz]} intensity={1.4} distance={16} color="#ffd090" />
        </>
      )}

      {[-8, 8].map((ox) => (
        <group key={`win${ox}`}>
          <mesh position={[cx + (ox > 0 ? 13.2 : -13.2), 2.2, cz]}>
            <boxGeometry args={[0.15, 1.4, 2.2]} />
            <meshStandardMaterial
              color="#88aacc"
              emissive="#406080"
              emissiveIntensity={0.5}
              transparent
              opacity={0.7}
            />
          </mesh>
          <pointLight
            position={[cx + (ox > 0 ? 11 : -11), 2.2, cz]}
            intensity={0.75}
            distance={9}
            color="#a0c0e0"
          />
        </group>
      ))}

      <mesh position={[cx, 0.04, cz + 7.5]}>
        <boxGeometry args={[2.8, 0.08, 5]} />
        <meshStandardMaterial color={rug} emissive="#1a3020" emissiveIntensity={0.3} />
      </mesh>
      <mesh position={[cx, 0.06, cz + 10.8]}>
        <boxGeometry args={[3.2, 0.12, 1.2]} />
        <meshStandardMaterial
          color="#c9a227"
          metalness={0.35}
          roughness={0.4}
          emissive="#806010"
          emissiveIntensity={0.35}
        />
      </mesh>

      <pointLight position={[cx, 3.0, cz - 2]} intensity={1.2} distance={20} color="#ffd090" />
      <ambientLight intensity={0.4} />
    </group>
  );
}
