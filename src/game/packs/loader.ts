import type { Entity, WorldId } from "../types";
import type {
  ContentPack,
  PackEntitySpawn,
  WorldContentBundle,
} from "./types";
import { validatePack } from "./validate";
import { ENABLED_PACK_IDS } from "./registry";

/**
 * Built-in pack modules.
 * Add new packs here when they ship in-repo.
 */
const BUILTIN_LOADERS: Record<string, () => Promise<ContentPack>> = {
  "example-stink-outpost": () =>
    import("../../../packs/example-stink-outpost/content").then((m) => m.default),
};

function spawnToEntity(spawn: PackEntitySpawn, packId: string): Entity {
  const hp = spawn.hp ?? spawn.maxHp ?? 40;
  return {
    id: `pack:${packId}:${spawn.id}`,
    kind: spawn.kind,
    name: spawn.name,
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: spawn.maxHp ?? hp,
    radius: spawn.radius ?? 11,
    facing: 0,
    attackCd: 0,
    flash: 0,
    dead: false,
    color: spawn.color ?? "#6b4a2a",
    speed: spawn.speed ?? 70,
    damage: spawn.damage ?? 8,
    knock: 0,
    solid: spawn.kind === "mudling" || spawn.kind === "seriousness",
    archetype: typeof spawn.archetype === "string" ? (spawn.archetype as Entity["archetype"]) : undefined,
    npcId: spawn.npcId as Entity["npcId"],
    companionId: spawn.companionId as Entity["companionId"],
  };
}

let cache: ContentPack[] | null = null;

/** Load and validate every enabled pack. Failures are logged and skipped. */
export async function loadEnabledPacks(): Promise<ContentPack[]> {
  if (cache) return cache;
  const packs: ContentPack[] = [];

  for (const id of ENABLED_PACK_IDS) {
    const loader = BUILTIN_LOADERS[id];
    if (!loader) {
      console.warn(`[Rtardia Expansions] unknown pack id: ${id}`);
      continue;
    }
    try {
      const pack = await loader();
      const result = validatePack(pack);
      if (!result.ok) {
        console.warn(`[Rtardia Expansions] pack "${id}" rejected:`, result.errors);
        continue;
      }
      packs.push(pack);
    } catch (err) {
      console.warn(`[Rtardia Expansions] failed to load pack "${id}":`, err);
    }
  }

  cache = packs;
  return packs;
}

/** Synchronous merge for packs already loaded (or empty). */
export function mergePackContent(
  base: WorldContentBundle,
  worldId: WorldId,
  packs: ContentPack[] = [],
): WorldContentBundle {
  if (!packs.length) return base;

  const entities = [...base.entities];
  const buildings = [...base.buildings];
  const props = [...base.props];
  const portals = [...base.portals];

  for (const pack of packs) {
    const delta = pack.worlds?.[worldId];
    if (!delta) continue;
    for (const spawn of delta.entities || []) {
      entities.push(spawnToEntity(spawn, pack.manifest.id));
    }
    if (delta.buildings) buildings.push(...delta.buildings);
    if (delta.props) props.push(...delta.props);
    if (delta.portals) portals.push(...delta.portals);
  }

  return {
    entities,
    vehicles: base.vehicles,
    buildings,
    portals,
    props,
  };
}

/** Clear loader cache (tests / hot reload). */
export function clearPackCache() {
  cache = null;
}
