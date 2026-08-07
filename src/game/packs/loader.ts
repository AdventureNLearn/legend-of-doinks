import type { Building, Entity, Portal, PropSpec, WorldId } from "../types";
import type {
  ContentPack,
  MergedWorldContent,
  PackEntitySpawn,
} from "./types";
import { validatePack } from "./validate";
import { ENABLED_PACK_IDS } from "./registry";

/** Static imports of known packs. Add new packs here when they land. */
import exampleStinkOutpost from "../../../packs/example-stink-outpost/content";

const KNOWN_PACKS: Record<string, ContentPack> = {
  "example-stink-outpost": exampleStinkOutpost,
};

function spawnToEntity(packId: string, s: PackEntitySpawn): Entity {
  const hp = s.hp ?? s.maxHp ?? 40;
  return {
    id: `pack:${packId}:${s.id}`,
    kind: s.kind,
    name: s.name,
    x: s.x,
    y: s.y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: s.maxHp ?? hp,
    radius: s.radius ?? 11,
    facing: 0,
    attackCd: 0,
    flash: 0,
    dead: false,
    color: s.color ?? "#6b4a2a",
    speed: s.speed ?? 70,
    damage: s.damage ?? 8,
    knock: 0,
    solid: s.kind === "mudling" || s.kind === "seriousness",
    archetype: s.archetype as Entity["archetype"],
    npcId: s.npcId as Entity["npcId"],
    companionId: s.companionId as Entity["companionId"],
  };
}

/** Load and validate every pack listed in ENABLED_PACK_IDS. Failures are logged and skipped. */
export function loadEnabledPacks(): ContentPack[] {
  const out: ContentPack[] = [];
  for (const id of ENABLED_PACK_IDS) {
    const pack = KNOWN_PACKS[id];
    if (!pack) {
      console.warn(`[Rtardia Expansions] pack "${id}" not found in KNOWN_PACKS`);
      continue;
    }
    const result = validatePack(pack);
    if (!result.ok) {
      console.warn(`[Rtardia Expansions] pack "${id}" failed validation:`, result.errors);
      continue;
    }
    out.push(pack);
  }
  return out;
}

export type BaseWorldContent = {
  entities: Entity[];
  buildings: Building[];
  props: PropSpec[];
  portals: Portal[];
};

/**
 * Merge enabled packs into base world content (additive only).
 * Safe to call when ENABLED_PACK_IDS is empty — returns base unchanged.
 */
export function mergePackContent(
  base: BaseWorldContent,
  worldId: WorldId,
  packs?: ContentPack[],
): MergedWorldContent {
  const active = packs ?? loadEnabledPacks();
  const entities = [...base.entities];
  const buildings = [...base.buildings];
  const props = [...base.props];
  const portals = [...base.portals];
  const packDialogue: Record<string, { speaker: string; text: string }[]> = {};

  for (const pack of active) {
    const delta = pack.worlds?.[worldId];
    if (!delta) continue;

    for (const s of delta.entities ?? []) {
      entities.push(spawnToEntity(pack.manifest.id, s));
    }
    for (const b of delta.buildings ?? []) {
      buildings.push({
        ...b,
        id: `pack:${pack.manifest.id}:${b.id}`,
      });
    }
    for (const p of delta.props ?? []) {
      props.push(p);
    }
    for (const p of delta.portals ?? []) {
      portals.push({
        ...p,
        id: `pack:${pack.manifest.id}:${p.id}`,
      });
    }
    if (delta.dialogue) {
      for (const [npcId, lines] of Object.entries(delta.dialogue)) {
        packDialogue[npcId] = [...(packDialogue[npcId] ?? []), ...lines];
      }
    }
  }

  return { entities, buildings, props, portals, packDialogue };
}
