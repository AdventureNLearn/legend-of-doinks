import type {
  Building,
  Entity,
  Portal,
  PropSpec,
  WorldId,
  EnemyArchetype,
} from "../types";

/** Manifest required by every Rtardia Expansion pack */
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

/** Lightweight spawn descriptor — converted to Entity at merge time */
export type PackEntitySpawn = {
  id: string;
  kind: Entity["kind"];
  name: string;
  x: number;
  y: number;
  /** Prefer existing archetypes; custom names allowed for display only */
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

/** Additive delta applied to a single world */
export type PackWorldDelta = {
  entities?: PackEntitySpawn[];
  buildings?: Building[];
  props?: PropSpec[];
  portals?: Portal[];
  /** Extra dialogue lines keyed by npcId */
  dialogue?: Record<string, { speaker: string; text: string }[]>;
};

/** Full content pack shape */
export type ContentPack = {
  manifest: PackManifest;
  /** Additive deltas per world. Only listed worlds are touched. */
  worlds?: Partial<Record<WorldId, PackWorldDelta>>;
};

/** Result of merging packs into base world content */
export type MergedWorldContent = {
  entities: Entity[];
  buildings: Building[];
  props: PropSpec[];
  portals: Portal[];
  /** Merged extra dialogue (npcId → lines) */
  packDialogue: Record<string, { speaker: string; text: string }[]>;
};
