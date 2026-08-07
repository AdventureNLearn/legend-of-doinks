/**
 * Legend of Doinks — Content Pack types
 * Additive only. Pure data. No code execution.
 * Do it Stink? | Do it Grip?
 */

import type {
  Building,
  DialogueLine,
  EnemyArchetype,
  Portal,
  PropSpec,
  TierLetter,
  WorldId,
} from "../types";

/** Required manifest (pack.json) */
export type PackManifest = {
  /** kebab-case, unique, must match folder name */
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  /** Must be exactly "Do it Stink? | Do it Grip?" */
  signOff: string;
  /** Optional semver gate */
  minGameVersion?: string;
  /** Almost always false so core stays pure */
  enabledByDefault?: boolean;
};

/** Optional overrides when spawning an enemy from a pack */
export type PackEnemySpawn = {
  id: string;
  archetype: EnemyArchetype | string; // string allows future registered archetypes
  name: string;
  x: number;
  y: number;
  worldId: WorldId;
  hp?: number;
  maxHp?: number;
  color?: string;
  speed?: number;
  damage?: number;
  radius?: number;
  tier?: TierLetter;
};

/** Building contributed by a pack */
export type PackBuilding = Building & {
  worldId: WorldId;
};

/** Prop contributed by a pack */
export type PackProp = PropSpec & {
  worldId: WorldId;
};

/** Portal contributed by a pack (targets existing worlds only) */
export type PackPortal = Portal & {
  worldId: WorldId; // which world the portal appears in
};

/** Dialogue keyed by npc id or arbitrary key */
export type PackDialogue = Record<string, DialogueLine[]>;

/** Optional interior theme labels that InteriorDecor can style later */
export type PackInteriorThemes = Record<
  string,
  {
    label: string;
    floor?: string;
    wall?: string;
    accent?: string;
  }
>;

/** Everything a pack may contribute. All fields optional. */
export type PackContent = {
  enemies?: PackEnemySpawn[];
  buildings?: PackBuilding[];
  props?: PackProp[];
  portals?: PackPortal[];
  dialogue?: PackDialogue;
  interiorThemes?: PackInteriorThemes;
};

/** Fully loaded & validated pack */
export type LoadedPack = {
  manifest: PackManifest;
  content: PackContent;
};

/** Result of merging packs into a world */
export type MergedWorldExtras = {
  enemies: PackEnemySpawn[];
  buildings: PackBuilding[];
  props: PackProp[];
  portals: PackPortal[];
  dialogue: PackDialogue;
  interiorThemes: PackInteriorThemes;
};
