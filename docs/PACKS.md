# Rtardia Expansions — Community Contributions

**Do it Stink? | Do it Grip?**

**Rtardia Expansions** is the official community content-pack system for Legend of Doinks.
Packs let anyone add custom swamp content without touching core engine code.

## Quick start

1. Copy `packs/example-stink-outpost/` to a new folder under `packs/`.
2. Edit `pack.json` and `content.ts`.
3. Register the pack id in `src/game/packs/registry.ts`.
4. Run `npm run typecheck` and play.

Packs are **additive**. They never replace the base Rtardia / Plaza / Crypt / Cloud content unless you intentionally spawn on top of existing coordinates.

## Folder layout

```
packs/
  my-cool-pack/
    pack.json       # required manifest
    content.ts      # required typed content
```

## pack.json schema

```json
{
  "id": "my-cool-pack",
  "name": "My Cool Pack",
  "version": "1.0.0",
  "author": "YourName",
  "description": "Short description",
  "signOff": "Do it Stink? | Do it Grip?",
  "minGameVersion": "0.3.0",
  "enabledByDefault": false
}
```

Rules:
- `id` must be kebab-case, unique, and match the folder name.
- `signOff` **must** be exactly `"Do it Stink? | Do it Grip?"` or the pack is rejected.
- `enabledByDefault` should almost always be `false` so core stays clean.

## content.ts shape

Export a single object that satisfies `PackContent` (see `src/game/packs/types.ts`).

```ts
import type { PackContent } from "../../src/game/packs/types";

const content: PackContent = {
  // All fields optional — only include what you need
  enemies: [ ... ],
  buildings: [ ... ],
  props: [ ... ],
  portals: [ ... ],
  dialogue: { ... },
  interiorThemes: { ... },
};

export default content;
```

### Enemies

```ts
{
  id: "pack-mud-scout",          // unique string
  archetype: "mudling",          // must be a known EnemyArchetype or a new one you register
  name: "Mud Scout",
  x: 400, y: 600,                // world coordinates (WORLD_SIZE = 2240)
  worldId: "rtardia",            // must be an existing WorldId
  // optional overrides
  hp?: number,
  color?: string,
  speed?: number,
  damage?: number,
  tier?: "D" | "C" | "B" | "A" | "S",
}
```

### Buildings

```ts
{
  id: "pack-hut-1",
  name: "Stink Outpost",
  x: 900, y: 1100,
  w: 60, h: 50,
  worldId: "rtardia",
  interior: "shop",              // or "dungeon_room" or a custom theme key
  color: "#4a3a28",
  roof: "#8a2a2a",
}
```

### Props

Same shape as core `PropSpec` plus required `worldId`.

### Portals

May only target existing `WorldId`s. Cannot invent new worlds in v1.

### Dialogue

```ts
dialogue: {
  "npc_id_or_key": [
    { speaker: "Name", text: "Line one." },
    { speaker: "Name", text: "Line two." },
  ],
}
```

### Interior themes

Optional string keys that `InteriorDecor` can later style. For v1 the loader stores them; full visual themes require a small core PR.

## Validation (automatic)

On load the pack system runs `validatePack()`:

- Manifest must have correct sign-off
- No real municipality names (simple denylist)
- Coordinates must be inside WORLD_SIZE
- No unknown WorldIds
- No empty required strings
- No network / eval / dynamic import tricks (content is static data only)

Failed packs are skipped with a console warning; the core game continues.

## Enabling a pack

In `src/game/packs/registry.ts`:

```ts
export const REGISTERED_PACK_IDS = [
  // "example-stink-outpost",   // uncomment to enable
] as const;
```

Only packs listed here are considered. This keeps the default experience pure.

## What packs cannot do (v1)

- Add brand-new worlds
- Override the player headband or pilot rules
- Change core combat math or camera
- Execute arbitrary JavaScript
- Talk to the network
- Write to localStorage under other keys

## Versioning

Bump `version` in `pack.json` when you change content.  
`minGameVersion` lets the loader skip packs that need a newer engine.

## Audit & safety

Every pack is pure data. The loader never calls `eval`, never does dynamic `import()` of user code beyond the static `content.ts` we control at build time, and never grants network access.

If you want runtime user-uploaded packs later, that is a separate, much stricter design.

---

**Do it Stink? | Do it Grip?**
