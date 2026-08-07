# Rtardia Expansions — Pack Author Guide

**Do it Stink? | Do it Grip?**

This guide explains how to create a **content pack** for *Legend of Doinks*.

Packs live under `packs/` and are **additive**. They never replace the core Rtardia / Plaza / Crypt / Cloud worlds.

---

## Quick start

1. Copy the example:
   ```bash
   cp -r packs/example-stink-outpost packs/my-cool-pack
   ```
2. Edit `pack.json` (id, name, author, description).
3. Edit `content.ts` — add entities, buildings, props, dialogue.
4. Add your pack id to `src/game/packs/registry.ts` → `ENABLED_PACK_IDS`.
5. Run `npm run typecheck` and test in-game.
6. Open a PR.

---

## pack.json

```json
{
  "id": "my-cool-pack",
  "name": "My Cool Pack",
  "version": "1.0.0",
  "author": "YourName",
  "description": "Short description of the expansion",
  "signOff": "Do it Stink? | Do it Grip?",
  "enabledByDefault": false
}
```

**Required**
- `id` — unique kebab-case string
- `signOff` — must be exactly `"Do it Stink? | Do it Grip?"`

---

## content.ts shape

```ts
import type { ContentPack } from "../../src/game/packs/types";

const pack: ContentPack = {
  manifest: { /* same as pack.json */ },
  worlds: {
    rtardia: {
      entities: [ /* PackEntitySpawn[] */ ],
      buildings: [ /* Building[] */ ],
      props: [ /* PropSpec[] */ ],
      portals: [ /* Portal[] */ ],
      dialogue: {
        betty: [
          { speaker: "Betty Croak", text: "Festival energy, Your Majesty." }
        ]
      }
    }
    // plaza | crypt | cloud also allowed
  }
};

export default pack;
```

### Coordinates

- World is `WORLD_SIZE = 2240` (0 … 2240)
- Keep spawns away from water and the very center spawn zone when possible
- Example: `x: 2240 * 0.62`, `y: 2240 * 0.48`

### Entity kinds you can use

Prefer existing archetypes from the game (`mudling`, `onion_mud`, `clerk`, etc.).  
Custom display names are fine; combat stats fall back to sensible defaults.

### Buildings / interiors

`interior` can be `"shop"` | `"dungeon_room"` (maps to existing InteriorDecor themes).

---

## Validation gates (automatic)

Your pack is rejected at load time if:
- `signOff` is missing or wrong
- Any string matches the real-municipality denylist
- Coordinates are outside the world
- You try to use an unknown `WorldId`

---

## Enabling a pack

In `src/game/packs/registry.ts`:

```ts
export const ENABLED_PACK_IDS: string[] = [
  // "example-stink-outpost",
  "my-cool-pack",
];
```

Leave the array empty (default) → core game is unchanged.

---

## Non-negotiables reminder

- White RTARD headband + red ties only (no gold halo)
- Sign-off: **Do it Stink? | Do it Grip?**
- No real place / government names
- Pure data only — no network, no eval, no secrets

---

## Need help?

Open an issue or PR. We read Creator Mode notes too.

**Do it Stink? | Do it Grip?**
