/**
 * Pack loader — additive, pure-data, fail-safe.
 * Failed packs are skipped; core game always continues.
 * Do it Stink? | Do it Grip?
 */

import type {
  LoadedPack,
  MergedWorldExtras,
  PackContent,
  PackManifest,
} from "./types";
import { validatePack } from "./validate";
import { REGISTERED_PACK_IDS } from "./registry";
import type { WorldId } from "../types";

/**
 * Static import map.
 * Because Vite/ bundlers need static analysis, every pack that can ever be
 * enabled must be listed here. The registry controls which ones are actually
 * loaded at runtime.
 */
const PACK_MODULES: Record<
  string,
  () => Promise<{ manifest: PackManifest; content: PackContent }>
> = {
  // Example — enable by adding the id to REGISTERED_PACK_IDS
  "example-stink-outpost": () =>
    import("../../../packs/example-stink-outpost/content").then((m) => ({
      manifest: m.manifest,
      content: m.default,
    })),
};

let cachedPacks: LoadedPack[] | null = null;

/**
 * Load and validate every pack listed in the registry.
 * Safe to call multiple times; results are cached.
 */
export async function loadRegisteredPacks(): Promise<LoadedPack[]> {
  if (cachedPacks) return cachedPacks;

  const loaded: LoadedPack[] = [];

  for (const id of REGISTERED_PACK_IDS) {
    const factory = PACK_MODULES[id];
    if (!factory) {
      console.warn(`[packs] No module registered for pack id "${id}" — skipped`);
      continue;
    }

    try {
      const { manifest, content } = await factory();
      if (manifest.id !== id) {
        console.warn(
          `[packs] Pack folder id "${id}" does not match manifest.id "${manifest.id}" — skipped`,
        );
        continue;
      }

      const result = validatePack(manifest, content);
      if (!result.ok) {
        console.warn(`[packs] Pack "${id}" failed validation:`);
        for (const issue of result.issues) {
          console.warn(`  [${issue.level}] ${issue.message}`);
        }
        continue;
      }

      for (const issue of result.issues) {
        if (issue.level === "warn") {
          console.warn(`[packs] ${id}: ${issue.message}`);
        }
      }

      loaded.push({ manifest, content });
      console.info(`[packs] Loaded "${manifest.name}" (${manifest.id}) v${manifest.version}`);
    } catch (err) {
      console.warn(`[packs] Failed to load pack "${id}":`, err);
    }
  }

  cachedPacks = loaded;
  return loaded;
}

/**
 * Merge all loaded packs into a per-world extras bag.
 * Call this from worlds.ts after the base worldContent() is built.
 */
export function mergePackContentForWorld(
  packs: LoadedPack[],
  worldId: WorldId,
): MergedWorldExtras {
  const extras: MergedWorldExtras = {
    enemies: [],
    buildings: [],
    props: [],
    portals: [],
    dialogue: {},
    interiorThemes: {},
  };

  for (const pack of packs) {
    const c = pack.content;

    for (const e of c.enemies ?? []) {
      if (e.worldId === worldId) extras.enemies.push(e);
    }
    for (const b of c.buildings ?? []) {
      if (b.worldId === worldId) extras.buildings.push(b);
    }
    for (const p of c.props ?? []) {
      if (p.worldId === worldId) extras.props.push(p);
    }
    for (const portal of c.portals ?? []) {
      if (portal.worldId === worldId) extras.portals.push(portal);
    }
    if (c.dialogue) {
      Object.assign(extras.dialogue, c.dialogue);
    }
    if (c.interiorThemes) {
      Object.assign(extras.interiorThemes, c.interiorThemes);
    }
  }

  return extras;
}

/** Clear cache (useful for tests / hot reload) */
export function clearPackCache() {
  cachedPacks = null;
}
