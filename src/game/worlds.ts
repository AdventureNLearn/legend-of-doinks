import type {
  Building,
  Entity,
  GameState,
  Portal,
  PropSpec,
  VehicleKind,
  VehicleModId,
  WorldId,
} from "./types";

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
    solid: partial.kind === "mudling" || partial.kind === "vehicle",
    ...partial,
  };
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
    speed: 165,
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
    );

    // denser mudlings across 80×80 — keep spawn pocket clear
    for (let i = 0; i < 18; i++) {
      const x = WORLD_SIZE * (0.12 + hash(i, 30) * 0.76);
      const y = WORLD_SIZE * (0.14 + hash(i, 31) * 0.72);
      // skip near player spawn so kart entry isn't a brawl
      if (Math.hypot(x - WORLD_SIZE * 0.5, y - WORLD_SIZE * 0.55) < WORLD_SIZE * 0.08) continue;
      entities.push(
        makeEntity({
          id: `mud-${i}`,
          kind: "mudling",
          name: i % 5 === 0 ? "Funyun Mudling" : "Mudling",
          x,
          y,
          hp: i % 4 === 0 ? 52 : 40,
          maxHp: i % 4 === 0 ? 52 : 40,
          radius: 11,
          color: i % 5 === 0 ? "#a07030" : "#6b4a2a",
          speed: 65 + (i % 4) * 12,
          damage: 8,
          solid: true,
        }),
      );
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
        label: "Gate → Meme Plaza",
        targetWorld: "plaza",
        targetX: WORLD_SIZE * 0.2,
        targetY: WORLD_SIZE * 0.5,
      },
      {
        id: "to_crypt",
        x: WORLD_SIZE * 0.48,
        y: WORLD_SIZE * 0.18,
        radius: 32,
        label: "Crypt Mouth",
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

    for (let i = 0; i < 200; i++) {
      const x = 80 + hash(i, 1) * (WORLD_SIZE - 160);
      const y = 80 + hash(i, 2) * (WORLD_SIZE - 160);
      if (waterMask(x, y) > 0.5) {
        props.push({ kind: "lily", x, y, s: 0.7 + hash(i, 3) * 0.5, solid: false });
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
    for (let i = 0; i < 8; i++) {
      entities.push(
        makeEntity({
          id: `plaza-mud-${i}`,
          kind: "mudling",
          name: "Mudling Tourist",
          x: WORLD_SIZE * (0.2 + (i % 4) * 0.18),
          y: WORLD_SIZE * (0.3 + Math.floor(i / 4) * 0.25),
          hp: 34,
          maxHp: 34,
          radius: 11,
          color: "#7a5a3a",
          speed: 80,
          damage: 7,
          solid: true,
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
    );
    for (let i = 0; i < 12; i++) {
      entities.push(
        makeEntity({
          id: `crypt-mud-${i}`,
          kind: "mudling",
          name: "Grave Mudling",
          x: WORLD_SIZE * (0.2 + (i % 4) * 0.18),
          y: WORLD_SIZE * (0.28 + Math.floor(i / 4) * 0.18),
          hp: 48,
          maxHp: 48,
          radius: 11,
          color: "#4a3a50",
          speed: 85,
          damage: 10,
          solid: true,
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
    );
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
  state.camManual = 0;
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
    },
    keys: new Set(),
    pointer: { x: 0, y: 0, down: false, worldX: 0, worldY: 0 },
    camera: { x: player.x, y: player.y },
    zoom: 1,
    camOrbit: 0,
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
  };
  loadWorld(base, "rtardia", player.x, player.y);
  return base;
}

export function dialogueFor(
  npcId: string,
  quest: GameState["quest"],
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
        text: "Seriousness is buried here, Majesty. Launch Grave Mudlings — impact tax on landing. Exit south.",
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
        text: "Vehicles are modular. Mods are freedom. Do it Stink? Do it Grip?",
      },
    ];
  }
  return [{ speaker: "???", text: "..." }];
}
