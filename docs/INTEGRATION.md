# Rtardia Expansions — Integration Notes (maintainers)

**Do it Stink? | Do it Grip?**

## Current status (safe default)

- Pack loader, types, and validation exist under `src/game/packs/`.
- `ENABLED_PACK_IDS` in `registry.ts` is **empty**.
- `worlds.ts` does **not** yet call the merge helper.

Result: the live 0.3.0 game is bit-identical to before the scaffolding was added.

## Enabling packs later

1. In `src/game/packs/registry.ts` add pack ids to `ENABLED_PACK_IDS`.
2. In `worlds.ts` inside `loadWorld` / `worldContent`, after the base content is built:

```ts
import { mergePackContent } from "./packs";

// ...
const content = worldContent(worldId);
const merged = mergePackContent(content, worldId);
state.entities = merged.entities;
// ... same for buildings, props, portals
```

3. (Optional) Wire pack dialogue into `dialogueFor` by consulting a merged dialogue map.

## Safety guarantees

- Packs are additive only.
- Entity ids are prefixed `pack:{packId}:…` to avoid collisions with core ids (marshal, crown_boss, …).
- Validation rejects bad sign-off, real place names, and out-of-bounds coordinates.
- No user code is executed; packs are pure data.

## Testing checklist before enabling a pack

- [ ] `npm run typecheck`
- [ ] `npm run build`
- [ ] Title → TAP START still works
- [ ] Enter a building → exit still works
- [ ] Vehicles still nose-forward
- [ ] Headband still white + red ties (no gold)

**Do it Stink? | Do it Grip?**
