import type {
  Building,
  Entity,
  Portal,
  PropSpec,
  WorldId,
  EnemyArchetype,
} from "../types";

/** Manifest required by every content pack */
export type PackManifest = {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  /** Must be exactly the project sign-off */
  signOff: "Do it Stink? | Do it Grip?";
  enabledByDefault?: boolean;
};

/** Lightweight spawn description used by packs */
export type PackEntitySpawn = {
  id: string;
  kind: Entity["kind"];
  name: string;
  x: number;
  y: number;
  /** Prefer existing archetypes; custom display names are fine */
  archetype?: EnemyArchetype | string;
  color?: string;
  hp?: number;
  maxHp?: number;
  speed?: number;
  damage?: number;
  radius?: number;
  npcId?: string;
  companionId?: string;
};

/** Additive delta applied to one world */
export type PackWorldDelta = {
  entities?: PackEntitySpawn[];
  buildings?: Building[];
  props?: PropSpec[];
  portals?: Portal[];
  /** Extra dialogue keyed by npcId (merged later) */
  dialogue?: Record<string, { speaker: string; text: string }[]>;
};

/** Full content pack */
export type ContentPack = {
  manifest: PackManifest;
  /** Only listed worlds receive content */
  worlds?: Partial<Record<WorldId, PackWorldDelta>>;
};

/** Shape returned by worldContent / merge */
export type WorldContentBundle = {
  entities: Entity[];
  vehicles: Entity[];
  buildings: Building[];
  portals: Portal[];
  props: PropSpec[];
};
