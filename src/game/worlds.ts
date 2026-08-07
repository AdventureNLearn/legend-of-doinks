import { DEFAULT_CONTROLS } from "./types";
import type {
  Building,
  CompanionId,
  EnemyArchetype,
  Entity,
  GameState,
  Portal,
  PropSpec,
  VehicleKind,
  VehicleModId,
  WorldId,
} from "./types"
// control defaults imported below;
import { defaultSkills } from "./types"
// control defaults imported below;

/**
 * Play surface = 80×80 cells.
 * CELL matches Terrain3D SCALE so the 3D field is exactly 80×80 units.
 */
export const PLAY_CELLS = 80;
export const CELL = 28;
export const WORLD_SIZE = PLAY_CELLS * CELL; // 2240

function hash(x: number, y: number) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function sampleHeight(worldId: WorldId, x: number, y: number): number {
  const nx = x / WORLD_SIZE;
  const ny = y / WORLD_SIZE;
  const n =
    Math.sin(nx * 6.2) * Math.cos(ny * 5.1) * 0.35 +
    Math.sin(nx * 14 + 1.2) * 0.12 +
    Math.cos(ny * 11.5) * 0.1 +
    hash(Math.floor(x / 40), Math.floor(y / 40)) * 0.08;

  if (worldId === "rtardia") {
    const road = roadMask(x, y);
    const water = waterMask(x, y);
    let h = 0.28 + n * 0.35;
    if (road > 0.5) h = 0.22 + n * 0.04;
    if (water > 0.5) h = 0.02 + n * 0.03;
    const sx = x - WORLD_SIZE * 0.48;
    const sy = y - WORLD_SIZE * 0.28;
    const d = Math.hypot(sx, sy);
    if (d < 90) h += (1 - d / 90) * 0.22;
    return Math.max(0, Math.min(1, h));
  }
  if (worldId === "plaza") {
    const road = plazaRoad(x, y);
    let h = 0.32 + n * 0.08;
    if (road) h = 0.3;
    return h;
  }
  if (worldId === "crypt") {
    return 0.15 + Math.abs(n) * 0.1;
  }
  return 0.4 + n * 0.25;
}

export function sampleWater(worldId: WorldId, x: number, y: number): boolean {
  if (worldId === "rtardia") return waterMask(x, y) > 0.55;
  return false;
}

export function isWalkableWorld(worldId: WorldId, x: number, y: number, r = 14): boolean {
  if (x < 24 || y < 24 || x > WORLD_SIZE - 24 || y > WORLD_SIZE - 24) return false;
  const samples = [
    [x, y],
    [x - r, y],
    [x + r, y],
    [x, y - r],
    [x, y + r],
  ];
  for (const [sx, sy] of samples) {
    if (sampleWater(worldId, sx!, sy!)) return false;
  }
  return true;
}

function roadMask(x: number, y: number): number {
  const cx = WORLD_SIZE * 0.5;
  const cy = WORLD_SIZE * 0.55;
  const onH = Math.abs(y - cy) < 36 && x > 80 && x < WORLD_SIZE - 80;
  const onV = Math.abs(x - cx) < 34 && y > 120 && y < WORLD_SIZE - 100;
  const toShrine = Math.abs(x - WORLD_SIZE * 0.48) < 28 && y > WORLD_SIZE * 0.28 && y < cy;
  const spurR = Math.abs(y - WORLD_SIZE * 0.38) < 26 && x > cx && x < WORLD_SIZE * 0.78;
  const spurL = Math.abs(y - WORLD_SIZE * 0.68) < 26 && x < cx && x > WORLD_SIZE * 0.22;
  return onH || onV || toShrine || spurR || spurL ? 1 : 0;
}

function plazaRoad(x: number, y: number): boolean {
  const cx = WORLD_SIZE * 0.5;
  const cy = WORLD_SIZE * 0.5;
  return Math.abs(x - cx) < 48 || Math.abs(y - cy) < 48;
}

function waterMask(x: number, y: number): number {
  if (x < 55 || y < 50 || x > WORLD_SIZE - 55 || y > WORLD_SIZE - 50) {
    if (roadMask(x, y) > 0.5) return 0;
    return 0.9;
  }
  const p1 = Math.hypot(x - WORLD_SIZE * 0.17, y - WORLD_SIZE * 0.44);
  const p2 = Math.hypot(x - WORLD_SIZE * 0.79, y - WORLD_SIZE * 0.73);
  if (p1 < 90 || p2 < 100) return 0.95;
  return 0;
}

export function isOnRoad(worldId: WorldId, x: number, y: number): boolean {
  if (worldId === "rtardia") return roadMask(x, y) > 0.5;
  if (worldId === "plaza") return plazaRoad(x, y);
  return false;
}

function makeEntity(
  partial: Omit<Entity, "vx" | "vy" | "attackCd" | "flash" | "dead" | "facing" | "knock"> &
    Partial<
      Pick<
        Entity,
        | "facing"
        | "knock"
        | "yaw"
        | "driveSpeed"
        | "vehicleKind"
        | "mods"
        | "launched"
        | "launchTimer"
        | "launchHeight"
        | "stunTimer"
        | "solid"
        | "jumpZ"
        | "jumpVz"
        | "onGround"
        | "archetype"
        | "companionId"
        | "bossPhase"
        | "tier"
      >
    >,
): Entity {
  return {
    vx: 0,
    vy: 0,
    attackCd: 0,
    flash: 0,
    dead: false,
    facing: 0,
    knock: 0,
    yaw: 0,
    driveSpeed: 0,
    mods: [],
    launched: false,
    launchTimer: 0,
    launchHeight: 0,
    stunTimer: 0,
    jumpZ: 0,
    jumpVz: 0,
    onGround: true,
    solid: partial.kind === "mudling" || partial.kind === "vehicle" || partial.kind === "seriousness",
    ...partial,
  };
}

type EnemySpec = {
  id: string;
  archetype: EnemyArchetype;
  x: number;
  y: number;
};

const ARCH: Record<
  EnemyArchetype,
  { name: string; kind: Entity["kind"]; hp: number; color: string; speed: number; damage: number; tier: Entity["tier"] }
> = {
  mudling: { name: "Mudling", kind: "mudling", hp: 40, color: "#6b4a2a", speed: 70, damage: 8, tier: "D" },
  mud_tourist: { name: "Mudling Tourist", kind: "mudling", hp: 34, color: "#7a5a3a", speed: 80, damage: 7, tier: "D" },
  grave_mud: { name: "Grave Mudling", kind: "mudling", hp: 52, color: "#4a3a50", speed: 85, damage: 10, tier: "C" },
  mud_knight: { name: "Mudling Knight", kind: "mudling", hp: 70, color: "#5a4a3a", speed: 55, damage: 12, tier: "B" },
  mud_mage: { name: "Mudling Mystic", kind: "mudling", hp: 42, color: "#6a3a70", speed: 60, damage: 9, tier: "B" },
  mud_kinglet: { name: "Mudling Kinglet", kind: "mudling", hp: 90, color: "#8a5030", speed: 50, damage: 14, tier: "A" },
  onion_mud: { name: "Funyun Mudling", kind: "mudling", hp: 48, color: "#a07030", speed: 75, damage: 9, tier: "B" },
  bald_mud: { name: "Bald Mudling", kind: "mudling", hp: 58, color: "#4a3a50", speed: 70, damage: 11, tier: "A" },
  clerk: { name: "Serious Clerk", kind: "seriousness", hp: 45, color: "#6a6a72", speed: 40, damage: 9, tier: "C" },
  auditor: { name: "Bald Auditor", kind: "seriousness", hp: 55, color: "#5a5a68", speed: 48, damage: 10, tier: "B" },
  npc_drone: { name: "NPC Drone", kind: "seriousness", hp: 38, color: "#7a7a80", speed: 90, damage: 8, tier: "B" },
  growth_pain: { name: "Growth Pain", kind: "seriousness", hp: 65, color: "#8844aa", speed: 55, damage: 12, tier: "A" },
  seriousness_knight: {
    name: "Knight of Seriousness",
    kind: "seriousness",
    hp: 95,
    color: "#4a5060",
    speed: 48,
    damage: 14,
    tier: "A",
  },
  crown_boss: {
    name: "Crown of Seriousness",
    kind: "seriousness",
    hp: 280,
    color: "#2a2a30",
    speed: 42,
    damage: 16,
    tier: "S",
  },
  slate_specter: { name: "Slate Specter", kind: "seriousness", hp: 50, color: "#9aa0b0", speed: 70, damage: 10, tier: "B" },
  alien_ping: { name: "Alien Ping", kind: "seriousness", hp: 60, color: "#60e0a0", speed: 65, damage: 11, tier: "A" },
  stink_cloud_wraith: {
    name: "Stink Cloud Wraith",
    kind: "mudling",
    hp: 55,
    color: "#5a8aaa",
    speed: 95,
    damage: 10,
    tier: "A",
  },
};

function spawnEnemy(spec: EnemySpec): Entity {
  const a = ARCH[spec.archetype];
  return makeEntity({
    id: spec.id,
    kind: a.kind,
    name: a.name,
    x: spec.x,
    y: spec.y,
    hp: a.hp,
    maxHp: a.hp,
    radius: spec.archetype === "crown_boss" ? 22 : 11,
    color: a.color,
    speed: a.speed,
    damage: a.damage,
    solid: true,
    archetype: spec.archetype,
    tier: a.tier,
    bossPhase: spec.archetype === "crown_boss" ? 1 : undefined,
  });
}

export function createPlayer(): Entity {
  return makeEntity({
    id: "player",
    kind: "player",
    name: "King Doinks",
    x: WORLD_SIZE * 0.5,
    y: WORLD_SIZE * 0.55,
    hp: 100,
    maxHp: 100,
    radius: 12,
    color: "#4ecf6a",
    speed: 195,
    damage: 24,
    solid: false,
  });
}

export function createGoddard(x: number, y: number): Entity {
  return makeEntity({
    id: "goddard",
    kind: "companion",
    name: "Goddard",
    x,
    y,
    hp: 80,
    maxHp: 80,
    radius: 11,
    color: "#8aa0b8",
    speed: 175,
    damage: 12,
    solid: false,
    companionId: "goddard",
  });
}

export function createPartyMember(id: CompanionId, x: number, y: number): Entity {
  const specs: Record<
    CompanionId,
    { name: string; color: string; kind: Entity["kind"]; damage: number; speed: number }
  > = {
    goddard: { name: "Goddard", color: "#8aa0b8", kind: "companion", damage: 12, speed: 175 },
    plank: { name: "Plank", color: "#d4b06a", kind: "plank", damage: 0, speed: 0 },
    sir_grip: { name: "Sir Grip", color: "#c0c8d8", kind: "party", damage: 16, speed: 140 },
    bog_ranger: { name: "Bog Ranger", color: "#6a5030", kind: "party", damage: 14, speed: 155 },
    arch_stink: { name: "Arch-Stink", color: "#4a8a50", kind: "party", damage: 13, speed: 130 },
    trashcoon: { name: "Trashcoon", color: "#8a7a6a", kind: "familiar", damage: 6, speed: 180 },
    hopbun: { name: "Hopbun", color: "#e8d0c0", kind: "familiar", damage: 4, speed: 190 },
  };
  const s = specs[id];
  return makeEntity({
    id: `party-${id}`,
    kind: s.kind,
    name: s.name,
    x,
    y,
    hp: 90,
    maxHp: 90,
    radius: id === "trashcoon" || id === "hopbun" ? 9 : 12,
    color: s.color,
    speed: s.speed,
    damage: s.damage,
    solid: false,
    companionId: id,
  });
}

function vehicle(
  id: string,
  kind: VehicleKind,
  name: string,
  x: number,
  y: number,
  color: string,
  mods: VehicleModId[] = [],
): Entity {
  return makeEntity({
    id,
    kind: "vehicle",
    name,
    x,
    y,
    hp: 100,
    maxHp: 100,
    radius: kind === "lilybarge" ? 28 : 20,
    color,
    speed: kind === "stinkbike" ? 270 : kind === "mudkart" ? 230 : 145,
    damage: 0,
    vehicleKind: kind,
    yaw: Math.PI,
    driveSpeed: 0,
    mods,
    solid: true,
  });
}

function worldContent(worldId: WorldId): {
  entities: Entity[];
  vehicles: Entity[];
  buildings: Building[];
  portals: Portal[];
  props: PropSpec[];
} {
  const props: PropSpec[] = [];
  const entities: Entity[] = [];
  const vehicles: Entity[] = [];
  const buildings: Building[] = [];
  const portals: Portal[] = [];

  if (worldId === "rtardia") {
    entities.push(
      makeEntity({
        id: "marshal",
        kind: "npc",
        name: "Marshal Ribbit",
        x: WORLD_SIZE * 0.48,
        y: WORLD_SIZE * 0.3,
        hp: 50,
        maxHp: 50,
        radius: 12,
        color: "#3a9e5c",
        speed: 0,
        damage: 0,
        npcId: "marshal",
        solid: false,
      }),
      makeEntity({
        id: "betty",
        kind: "npc",
        name: "Betty Croak",
        x: WORLD_SIZE * 0.72,
        y: WORLD_SIZE * 0.38,
        hp: 40,
        maxHp: 40,
        radius: 12,
        color: "#6bcf8e",
        speed: 0,
        damage: 0,
        npcId: "betty",
        solid: false,
      }),
      makeEntity({
        id: "croak",
        kind: "npc",
        name: "Old Croak",
        x: WORLD_SIZE * 0.28,
        y: WORLD_SIZE * 0.68,
        hp: 40,
        maxHp: 40,
        radius: 12,
        color: "#2d8a4e",
        speed: 0,
        damage: 0,
        npcId: "croak",
        solid: false,
      }),
      makeEntity({
        id: "plank",
        kind: "plank",
        name: "Plank",
        x: WORLD_SIZE * 0.58,
        y: WORLD_SIZE * 0.48,
        hp: 999,
        maxHp: 999,
        radius: 10,
        color: "#d4b06a",
        speed: 0,
        damage: 0,
        solid: false,
      }),
      makeEntity({
        id: "ferry",
        kind: "npc",
        name: "Ferrymud",
        x: WORLD_SIZE * 0.18,
        y: WORLD_SIZE * 0.52,
        hp: 40,
        maxHp: 40,
        radius: 12,
        color: "#5a8aaa",
        speed: 0,
        damage: 0,
        npcId: "ferry",
        solid: false,
      }),
      // Sir Grip waits near shrine for FOR RTARDIA recruit
      makeEntity({
        id: "sir_grip_npc",
        kind: "npc",
        name: "Sir Grip",
        x: WORLD_SIZE * 0.52,
        y: WORLD_SIZE * 0.26,
        hp: 80,
        maxHp: 80,
        radius: 13,
        color: "#c0c8d8",
        speed: 0,
        damage: 0,
        npcId: "sir_grip",
        companionId: "sir_grip",
        solid: false,
      }),
      // Bog Ranger at west-north forest gate
      makeEntity({
        id: "bog_ranger_npc",
        kind: "npc",
        name: "Bog Ranger",
        x: WORLD_SIZE * 0.16,
        y: WORLD_SIZE * 0.22,
        hp: 60,
        maxHp: 60,
        radius: 12,
        color: "#6a5030",
        speed: 0,
        damage: 0,
        npcId: "bog_ranger",
        companionId: "bog_ranger",
        solid: false,
      }),
    );

    // Spawn table: mudlings + onion + knight + clerks
    for (let i = 0; i < 18; i++) {
      const x = WORLD_SIZE * (0.12 + hash(i, 30) * 0.76);
      const y = WORLD_SIZE * (0.14 + hash(i, 31) * 0.72);
      if (Math.hypot(x - WORLD_SIZE * 0.5, y - WORLD_SIZE * 0.55) < WORLD_SIZE * 0.08) continue;
      const roll = hash(i, 32);
      let arch: EnemyArchetype = "mudling";
      if (roll < 0.1) arch = "onion_mud";
      else if (roll < 0.15) arch = "mud_knight";
      else if (roll < 0.2) arch = "clerk";
      else if (roll < 0.4) arch = "mudling";
      entities.push(spawnEnemy({ id: `mud-${i}`, archetype: arch, x, y }));
    }

    vehicles.push(
      vehicle("kart1", "mudkart", "King's Mud Kart", WORLD_SIZE * 0.505, WORLD_SIZE * 0.56, "#c45c2a", [
        "grip_tires",
        "spike_bumper",
      ]),
      vehicle("barge1", "lilybarge", "Lily Barge", WORLD_SIZE * 0.2, WORLD_SIZE * 0.5, "#5a9e6a", [
        "laugh_exhaust",
      ]),
      vehicle("bike1", "stinkbike", "Stink Bike", WORLD_SIZE * 0.62, WORLD_SIZE * 0.52, "#e8c547", [
        "turbo_wheels",
        "stink_turret",
      ]),
    );

    buildings.push(
      {
        id: "tavern",
        name: "Croak & Barrel",
        x: WORLD_SIZE * 0.7,
        y: WORLD_SIZE * 0.42,
        w: 70,
        h: 55,
        interior: "shop",
        color: "#5a3a28",
        roof: "#8a2a2a",
      },
      {
        id: "shrine_hall",
        name: "Shrine of Stink",
        x: WORLD_SIZE * 0.48,
        y: WORLD_SIZE * 0.24,
        w: 80,
        h: 60,
        interior: "dungeon_room",
        color: "#3a4a38",
        roof: "#c9a227",
      },
      {
        id: "hut",
        name: "Betty's Hut",
        x: WORLD_SIZE * 0.76,
        y: WORLD_SIZE * 0.36,
        w: 55,
        h: 48,
        interior: "shop",
        color: "#4a6038",
        roof: "#6a3a28",
      },
    );

    portals.push(
      {
        id: "to_plaza",
        x: WORLD_SIZE * 0.88,
        y: WORLD_SIZE * 0.55,
        radius: 36,
        label: "Gate → Plaza",
        targetWorld: "plaza",
        targetX: WORLD_SIZE * 0.2,
        targetY: WORLD_SIZE * 0.5,
      },
      {
        id: "to_crypt",
        x: WORLD_SIZE * 0.48,
        y: WORLD_SIZE * 0.18,
        radius: 34,
        label: "Crypt Stairs",
        targetWorld: "crypt",
        targetX: WORLD_SIZE * 0.5,
        targetY: WORLD_SIZE * 0.8,
      },
      {
        id: "to_cloud",
        x: WORLD_SIZE * 0.12,
        y: WORLD_SIZE * 0.2,
        radius: 34,
        label: "Sky Spore",
        targetWorld: "cloud",
        targetX: WORLD_SIZE * 0.5,
        targetY: WORLD_SIZE * 0.5,
      },
    );

    props.push(
      { kind: "crate", x: WORLD_SIZE * 0.5 + 90, y: WORLD_SIZE * 0.55 - 60, s: 0.85, solid: true },
      { kind: "crate", x: WORLD_SIZE * 0.5 + 110, y: WORLD_SIZE * 0.55 - 40, s: 1.0, solid: true },
      { kind: "crate", x: WORLD_SIZE * 0.5 + 100, y: WORLD_SIZE * 0.55 + 55, s: 0.75, solid: true },
      { kind: "fence", x: WORLD_SIZE * 0.5 - 80, y: WORLD_SIZE * 0.55 + 70, s: 1, solid: true },
    );
    for (let i = 0; i < 220; i++) {
      const x = 80 + hash(i, 1) * (WORLD_SIZE - 160);
      const y = 80 + hash(i, 2) * (WORLD_SIZE - 160);
      if (Math.hypot(x - WORLD_SIZE * 0.5, y - WORLD_SIZE * 0.55) < 120) continue;
      if (waterMask(x, y) > 0.5) {
        if (i % 4 === 0) props.push({ kind: "lily", x, y, s: 0.8 + hash(i, 3) * 0.5, solid: false });
        continue;
      }
      if (roadMask(x, y) > 0.5) {
        if (i % 5 === 0) props.push({ kind: "lantern", x: x + 18, y, s: 1, solid: false });
        if (i % 7 === 0) props.push({ kind: "sign", x, y: y - 20, s: 1, solid: false });
        continue;
      }
      const roll = hash(i, 4);
      if (roll < 0.35) props.push({ kind: "tree", x, y, s: 0.9 + hash(i, 5) * 0.8, solid: true });
      else if (roll < 0.55) props.push({ kind: "reed", x, y, s: 0.8 + hash(i, 5) * 0.6, solid: false });
      else if (roll < 0.7) props.push({ kind: "rock", x, y, s: 0.6 + hash(i, 5) * 0.5, solid: true });
      else if (roll < 0.82) props.push({ kind: "mushroom", x, y, s: 0.8, solid: false });
      else if (roll < 0.92) props.push({ kind: "crate", x, y, s: 0.9, solid: true });
      else props.push({ kind: "fence", x, y, s: 1, rot: hash(i, 6) * Math.PI, solid: true });
    }
    props.push(
      { kind: "stall", x: WORLD_SIZE * 0.55, y: WORLD_SIZE * 0.52, s: 1.1, solid: true },
      { kind: "stall", x: WORLD_SIZE * 0.42, y: WORLD_SIZE * 0.5, s: 1, solid: true },
      { kind: "pillar", x: WORLD_SIZE * 0.45, y: WORLD_SIZE * 0.26, s: 1.2, solid: true },
      { kind: "pillar", x: WORLD_SIZE * 0.51, y: WORLD_SIZE * 0.26, s: 1.2, solid: true },
    );
  }

  if (worldId === "plaza") {
    entities.push(
      makeEntity({
        id: "drool",
        kind: "npc",
        name: "DJ Drool",
        x: WORLD_SIZE * 0.5,
        y: WORLD_SIZE * 0.5,
        hp: 40,
        maxHp: 40,
        radius: 12,
        color: "#b86bff",
        speed: 0,
        damage: 0,
        npcId: "drool",
        solid: false,
      }),
      makeEntity({
        id: "simona",
        kind: "npc",
        name: "Simona Chill",
        x: WORLD_SIZE * 0.58,
        y: WORLD_SIZE * 0.48,
        hp: 40,
        maxHp: 40,
        radius: 12,
        color: "#e8a0c0",
        speed: 0,
        damage: 0,
        npcId: "simona",
        solid: false,
      }),
      makeEntity({
        id: "hop",
        kind: "npc",
        name: "Old Man Hop",
        x: WORLD_SIZE * 0.38,
        y: WORLD_SIZE * 0.55,
        hp: 40,
        maxHp: 40,
        radius: 12,
        color: "#c8b080",
        speed: 0,
        damage: 0,
        npcId: "hop",
        solid: false,
      }),
      makeEntity({
        id: "plank_p",
        kind: "plank",
        name: "Plank",
        x: WORLD_SIZE * 0.45,
        y: WORLD_SIZE * 0.55,
        hp: 999,
        maxHp: 999,
        radius: 10,
        color: "#d4b06a",
        speed: 0,
        damage: 0,
        solid: false,
      }),
    );
    for (let i = 0; i < 10; i++) {
      const roll = hash(i, 40);
      let arch: EnemyArchetype = "mud_tourist";
      if (roll < 0.25) arch = "npc_drone";
      else if (roll < 0.45) arch = "mud_mage";
      else if (roll < 0.55) arch = "auditor";
      else if (roll < 0.6) arch = "growth_pain";
      entities.push(
        spawnEnemy({
          id: `plaza-mud-${i}`,
          archetype: arch,
          x: WORLD_SIZE * (0.2 + (i % 4) * 0.18),
          y: WORLD_SIZE * (0.3 + Math.floor(i / 4) * 0.22),
        }),
      );
    }
    vehicles.push(
      vehicle("bike_p", "stinkbike", "Plaza Bike", WORLD_SIZE * 0.4, WORLD_SIZE * 0.45, "#ff66aa", [
        "stink_turret",
        "turbo_wheels",
        "crown_plating",
      ]),
    );
    buildings.push(
      {
        id: "club",
        name: "Rare Pepe Club",
        x: WORLD_SIZE * 0.55,
        y: WORLD_SIZE * 0.4,
        w: 90,
        h: 70,
        interior: "shop",
        color: "#2a1a40",
        roof: "#e05cff",
      },
      {
        id: "shop",
        name: "Grip Goods",
        x: WORLD_SIZE * 0.35,
        y: WORLD_SIZE * 0.6,
        w: 60,
        h: 50,
        interior: "shop",
        color: "#3a3050",
        roof: "#e8c547",
      },
    );
    portals.push({
      id: "back_swamp",
      x: WORLD_SIZE * 0.12,
      y: WORLD_SIZE * 0.5,
      radius: 36,
      label: "Gate → Rtardia",
      targetWorld: "rtardia",
      targetX: WORLD_SIZE * 0.82,
      targetY: WORLD_SIZE * 0.55,
    });
    for (let i = 0; i < 80; i++) {
      const x = 100 + hash(i, 9) * (WORLD_SIZE - 200);
      const y = 100 + hash(i, 10) * (WORLD_SIZE - 200);
      props.push({
        kind: i % 3 === 0 ? "lantern" : i % 3 === 1 ? "crate" : "sign",
        x,
        y,
        s: 1,
        solid: i % 3 === 1,
      });
    }
  }

  if (worldId === "crypt") {
    entities.push(
      makeEntity({
        id: "keeper",
        kind: "npc",
        name: "Bone Keeper",
        x: WORLD_SIZE * 0.5,
        y: WORLD_SIZE * 0.35,
        hp: 50,
        maxHp: 50,
        radius: 12,
        color: "#c8c0d0",
        speed: 0,
        damage: 0,
        npcId: "keeper",
        solid: false,
      }),
      // Crown of Seriousness — throne room north
      spawnEnemy({
        id: "crown_boss",
        archetype: "crown_boss",
        x: WORLD_SIZE * 0.5,
        y: WORLD_SIZE * 0.22,
      }),
    );
    for (let i = 0; i < 12; i++) {
      const roll = hash(i, 50);
      let arch: EnemyArchetype = "grave_mud";
      if (roll < 0.25) arch = "bald_mud";
      else if (roll < 0.45) arch = "seriousness_knight";
      else if (roll < 0.55) arch = "slate_specter";
      entities.push(
        spawnEnemy({
          id: `crypt-mud-${i}`,
          archetype: arch,
          x: WORLD_SIZE * (0.2 + (i % 4) * 0.18),
          y: WORLD_SIZE * (0.32 + Math.floor(i / 4) * 0.16),
        }),
      );
    }
    portals.push({
      id: "crypt_exit",
      x: WORLD_SIZE * 0.5,
      y: WORLD_SIZE * 0.88,
      radius: 36,
      label: "Exit Crypt",
      targetWorld: "rtardia",
      targetX: WORLD_SIZE * 0.48,
      targetY: WORLD_SIZE * 0.22,
    });
    for (let i = 0; i < 60; i++) {
      props.push({
        kind: i % 2 === 0 ? "torch" : "pillar",
        x: 120 + hash(i, 11) * (WORLD_SIZE - 240),
        y: 120 + hash(i, 12) * (WORLD_SIZE - 240),
        s: 1 + hash(i, 13) * 0.4,
        solid: i % 2 === 1,
      });
    }
  }

  if (worldId === "cloud") {
    entities.push(
      makeEntity({
        id: "cloud_plank",
        kind: "plank",
        name: "Sky Plank",
        x: WORLD_SIZE * 0.5,
        y: WORLD_SIZE * 0.45,
        hp: 999,
        maxHp: 999,
        radius: 10,
        color: "#e8d090",
        speed: 0,
        damage: 0,
        solid: false,
      }),
      makeEntity({
        id: "arch_stink_npc",
        kind: "npc",
        name: "Arch-Stink",
        x: WORLD_SIZE * 0.48,
        y: WORLD_SIZE * 0.38,
        hp: 60,
        maxHp: 60,
        radius: 12,
        color: "#4a8a50",
        speed: 0,
        damage: 0,
        npcId: "arch_stink",
        companionId: "arch_stink",
        solid: false,
      }),
    );
    for (let i = 0; i < 8; i++) {
      const roll = hash(i, 60);
      let arch: EnemyArchetype = "stink_cloud_wraith";
      if (roll < 0.3) arch = "alien_ping";
      else if (roll < 0.5) arch = "onion_mud";
      entities.push(
        spawnEnemy({
          id: `cloud-e-${i}`,
          archetype: arch,
          x: WORLD_SIZE * (0.25 + (i % 4) * 0.15),
          y: WORLD_SIZE * (0.3 + Math.floor(i / 4) * 0.2),
        }),
      );
    }
    vehicles.push(
      vehicle(
        "cloud_bike",
        "stinkbike",
        "Cloud Bike",
        WORLD_SIZE * 0.55,
        WORLD_SIZE * 0.55,
        "#a0e0ff",
        ["turbo_wheels", "stink_turret", "laugh_exhaust"],
      ),
    );
    portals.push({
      id: "cloud_exit",
      x: WORLD_SIZE * 0.5,
      y: WORLD_SIZE * 0.75,
      radius: 40,
      label: "Spore Down",
      targetWorld: "rtardia",
      targetX: WORLD_SIZE * 0.14,
      targetY: WORLD_SIZE * 0.24,
    });
    for (let i = 0; i < 90; i++) {
      props.push({
        kind: "mushroom",
        x: 80 + hash(i, 20) * (WORLD_SIZE - 160),
        y: 80 + hash(i, 21) * (WORLD_SIZE - 160),
        s: 1.2 + hash(i, 22),
        solid: false,
      });
    }
  }

  return { entities, vehicles, buildings, portals, props };
}

export function loadWorld(state: GameState, worldId: WorldId, px?: number, py?: number) {
  const content = worldContent(worldId);
  state.worldId = worldId;
  state.entities = content.entities;
  state.vehicles = content.vehicles;
  state.buildings = content.buildings;
  state.portals = content.portals;
  state.props = content.props;
  state.projectiles = [];
  state.explosions = [];
  state.mapW = WORLD_SIZE;
  state.mapH = WORLD_SIZE;
  state.interiorId = null;
  state.interiorLabel = "";
  if (px != null && py != null) {
    state.player.x = px;
    state.player.y = py;
  }
  state.player.jumpZ = 0;
  state.player.jumpVz = 0;
  state.player.onGround = true;
  state.camOrbit = 0;
  state.camYaw = state.player.facing - Math.PI / 2;
  state.camManual = 0;

  // Hide recruit NPCs already in party; re-seed active party members as followers
  state.entities = state.entities.filter((e) => {
    if (e.kind === "npc" && e.companionId && state.party.active.includes(e.companionId)) {
      return false;
    }
    return true;
  });
  for (const cid of state.party.active) {
    if (cid === "goddard") continue;
    const already = state.entities.some((e) => e.companionId === cid && e.kind !== "npc");
    if (!already) {
      state.entities.push(
        createPartyMember(cid, state.player.x + 30 + Math.random() * 20, state.player.y + 20),
      );
    }
  }

  if (!state.quest.worldsVisited.includes(worldId)) {
    state.quest.worldsVisited.push(worldId);
  }
  if (state.quest.goddardUnlocked && state.goddard) {
    state.goddard.x = state.player.x - 30;
    state.goddard.y = state.player.y;
  } else if (!state.quest.goddardUnlocked) {
    state.goddard = null;
  }
  if (state.vehicleGarage.length) {
    for (const v of state.vehicles) {
      v.mods = Array.from(new Set([...(v.mods || []), ...state.vehicleGarage]));
    }
  }
  state.inVehicleId = null;
  const names = {
    rtardia: "Rtardia Swamp — Kingdom of the Headband King",
    plaza: "Meme Plaza",
    crypt: "Deep Doink Crypt",
    cloud: "Stink Cloud Realm",
  };
  state.message = `Entered ${names[worldId]}`;
  state.messageTimer = 2.5;
}

export function createInitialState(): GameState {
  const player = createPlayer();
  const base: GameState = {
    phase: "title",
    worldId: "rtardia",
    player,
    entities: [],
    vehicles: [],
    buildings: [],
    portals: [],
    props: [],
    projectiles: [],
    explosions: [],
    goddard: null,
    quest: {
      mudlingsKilled: 0,
      mudlingsRequired: 5,
      turnedIn: false,
      goddardUnlocked: false,
      plankConsulted: false,
      worldsVisited: ["rtardia"],
      seriousnessKilled: 0,
      sirGripJoined: false,
      crownDefeated: false,
      rtardiaKnights: false,
    },
    skills: defaultSkills("knight"),
    party: { active: [], reserve: [] },
    statuses: { bald: 0, onion: 0, serious: 0, telepathy: 0 },
    keys: new Set(),
    stick: { x: 0, y: 0, active: false },
    controls: { ...DEFAULT_CONTROLS },
    pointer: { x: 0, y: 0, down: false, worldX: 0, worldY: 0 },
    camera: { x: player.x, y: player.y },
    zoom: 1,
    camOrbit: 0,
    camYaw: 0,
    camPitch: 0.05,
    camManual: 0,
    camDragging: false,
    shake: 0,
    time: 0,
    mapW: WORLD_SIZE,
    mapH: WORLD_SIZE,
    dialogue: [],
    dialogueIndex: 0,
    floating: [],
    message: "",
    messageTimer: 0,
    inventory: ["Awesome Headband", "Grip Mitt", "Crown of Chill"],
    vehicleGarage: [],
    hpFlash: 0,
    inVehicleId: null,
    interiorId: null,
    interiorLabel: "",
    nextId: 1,
    pendingClass: "knight",
  };
  loadWorld(base, "rtardia", player.x, player.y);
  return base;
}

export function dialogueFor(
  npcId: string,
  quest: GameState["quest"],
  skills?: GameState["skills"],
): { speaker: string; text: string }[] {
  if (npcId === "marshal") {
    if (quest.turnedIn) {
      return [
        {
          speaker: "Marshal Ribbit",
          text: "Your Majesty — Goddard is online, garage is hot. Worlds await the Headband King. Do it Grip?",
        },
      ];
    }
    if (quest.mudlingsKilled >= quest.mudlingsRequired) {
      return [
        {
          speaker: "Marshal Ribbit",
          text: "That's the laugh quota, King Doinks. Goddard Protocol + modular garage unlocked.",
        },
        {
          speaker: "Marshal Ribbit",
          text: "Turrets. Spikes. Turbo. Pilot from the seat — only the headband shows. Forever S-Tier.",
        },
      ];
    }
    return [
      {
        speaker: "Marshal Ribbit",
        text: `Humble King of RTARDIA — bash ${quest.mudlingsRequired} Mudlings. Ram 'em, hop crates. (${quest.mudlingsKilled}/${quest.mudlingsRequired})`,
      },
      {
        speaker: "Marshal Ribbit",
        text: "W drives nose-first. Q/E swing the cam. Space hops. R bashes. Real RTARD headband — white band, red ties. No gold halo nonsense.",
      },
    ];
  }
  if (npcId === "betty") {
    return [
      {
        speaker: "Betty Croak",
        text: "Cute headband energy, Your Majesty. Hut's open — rare snacks for the King mom loves.",
      },
    ];
  }
  if (npcId === "croak") {
    return [
      {
        speaker: "Old Croak",
        text: "If the kart feels backwards, hit Q/E and look down the nose. Then grip.",
      },
    ];
  }
  if (npcId === "ferry") {
    return [
      {
        speaker: "Ferrymud",
        text: "Lily Barge — F hop in. W is the bow. Right-drag orbits the camera.",
      },
    ];
  }
  if (npcId === "drool") {
    return [
      {
        speaker: "DJ Drool",
        text: "King Doinks in the Plaza. Rare vibes only. That headband is a whole personality.",
      },
    ];
  }
  if (npcId === "keeper") {
    return [
      {
        speaker: "Bone Keeper",
        text: "Seriousness is buried here, Majesty. The Crown of Seriousness waits north. Launch them — impact tax on landing.",
      },
      {
        speaker: "Bone Keeper",
        text: quest.crownDefeated
          ? "Crown cracked. Grip Core is yours. Seriousness can cry about it."
          : "Phase one lectures. Phase two drones. Phase three slam. Hop the paper.",
      },
    ];
  }
  if (npcId === "plank") {
    return [
      {
        speaker: "Plank",
        text: "I am Plank. White band. Red ties. No gold halo. S-Tier forever.",
      },
      {
        speaker: "Plank",
        text: skills
          ? `Stink ${skills.stink} · Grip ${skills.grip} · Headband ${skills.headband}. Vehicles are modular. Do it Stink? Do it Grip?`
          : "Vehicles are modular. Mods are freedom. Do it Stink? Do it Grip?",
      },
    ];
  }
  if (npcId === "sir_grip") {
    if (quest.sirGripJoined) {
      return [
        {
          speaker: "Sir Grip",
          text: "FOR RTARDIA — I'm already in your party, King. Comment nothing. Just grip.",
        },
      ];
    }
    if (quest.seriousnessKilled >= 3 || quest.rtardiaKnights) {
      return [
        {
          speaker: "Sir Grip",
          text: "You crushed three agents of seriousness. Comment FOR RTARDIA — I join the adventure.",
        },
        {
          speaker: "Sir Grip",
          text: "Plate on. Cape red. Sword up. Your tank is online.",
        },
      ];
    }
    return [
      {
        speaker: "Sir Grip",
        text: `Defeat 3 Seriousness units (clerks, knights, drones). Progress: ${quest.seriousnessKilled}/3. Then FOR RTARDIA.`,
      },
    ];
  }
  if (npcId === "bog_ranger") {
    return [
      {
        speaker: "Bog Ranger",
        text: "You will never find this stink twice. Scout marks on. Adventure accept — later, King.",
      },
    ];
  }
  if (npcId === "arch_stink") {
    return [
      {
        speaker: "Arch-Stink",
        text: "The aliens gave me telepathy. Stink Bolt. Funyun Cloud. Pointed hat stays on.",
      },
    ];
  }
  if (npcId === "simona") {
    return [
      {
        speaker: "Simona Chill",
        text: "Movie-and-chill energy, Majesty. Two chairs. Swamp projector. No seriousness allowed.",
      },
      {
        speaker: "Simona Chill",
        text: "Take a Telepathy skill point vibe — and a Funyun. Soft. Stupid. Wholesome-crude.",
      },
    ];
  }
  if (npcId === "hop") {
    return [
      {
        speaker: "Old Man Hop",
        text: "Slate Coaster merch energy only. Limited drop. Do it Grip?",
      },
    ];
  }
  return [{ speaker: "???", text: "..." }];
}
