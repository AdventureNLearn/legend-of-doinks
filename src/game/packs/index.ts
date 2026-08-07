/**
 * Rtardia Expansions — Community Contributions
 *
 * Public surface for the content-pack system.
 * See docs/PACKS.md for the author guide.
 */

export type {
  PackManifest,
  PackEntitySpawn,
  PackWorldDelta,
  ContentPack,
  WorldContentBundle,
} from "./types";

export { validateManifest, validatePack } from "./validate";
export type { ValidationResult } from "./validate";

export { loadEnabledPacks, mergePackContent, clearPackCache } from "./loader";
export { ENABLED_PACK_IDS } from "./registry";
