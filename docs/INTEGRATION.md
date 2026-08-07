# Pack system integration notes (for maintainers)

## Safe one-line hook in `worlds.ts`

After the base `worldContent(worldId)` call inside `loadWorld` (or wherever content is assembled), add:

```ts
// --- Content packs (additive, opt-in) ---
// See docs/PACKS.md and src/game/packs/
// import { loadRegisteredPacks, mergePackContentForWorld } from "./packs";
//
// Later (async startup or cached):
// const packs = await loadRegisteredPacks();
// const extras = mergePackContentForWorld(packs, worldId);
// content.entities.push(...extras.enemies mapped to full Entity);
// content.buildings.push(...extras.buildings);
// content.props.push(...extras.props);
// content.portals.push(...extras.portals);
// // dialogue merge is handled by dialogueFor() looking at extras.dialogue
```

**Recommended first push:** ship all pack files + docs with an **empty** `REGISTERED_PACK_IDS` array and **no** active call in `worlds.ts`. That gives authors a complete, documented surface while the live 0.3.0 game remains bit-identical.

A follow-up commit can enable the merge once one pack has been smoke-tested.

## ID collision strategy

When converting `PackEnemySpawn` → `Entity`, prefix the id:

```ts
id: `pack:${packId}:${spawn.id}`
```

This prevents accidental overwrite of core entities (marshal, crown_boss, etc.).

## Dialogue

`dialogueFor()` can be extended to check pack dialogue maps after the core switch. Until then, pack dialogue is available for future NPCs or Creator Mode.

## Interior themes

`InteriorDecor` currently keys off the building `name` / label. Pack `interiorThemes` are stored for a future visual pass; they do not break existing rooms.
