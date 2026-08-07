# Rtardia Expansions — Community Contributions

This is the community contribution layer for **Legend of Doinks**.

Thank you for wanting to contribute. This is a public tribute build dedicated to
Doinks / Grippy Stink and @DoinksTheFrog. Contributions are welcome when they
respect the project’s identity and keep the game fun, playable, and safe.

## Non-negotiables

These rules are enforced both socially and by the pack loader:

1. **Sign-off** — Keep “Do it Stink? | Do it Grip?” intact.
2. **Headband** — White RTARD fabric band + red ties. **No gold halo.** Ever.
3. **No real-world municipality names** in content (use fictional swamp / meme places).
4. **No secrets** — never commit API keys, tokens, or private credentials.
5. **Tribute tone** — wholesome-crude, friendship, mud, Grip. Not mean-spirited.

## Ways to contribute

### 1. Content packs (preferred for most people)

Drop-in additive content. See **[docs/PACKS.md](docs/PACKS.md)** for the full
author guide and schema.

A pack can add:
- Enemy archetypes / spawns
- Buildings + interior themes
- Props
- NPCs + dialogue
- Portals (to existing worlds only)
- Small world decorations

Packs **cannot**:
- Override core WorldIds or the headband
- Run arbitrary code
- Reach the network
- Break existing save/play loops

### 2. Core code / engine

For changes to movement, camera, combat, UI, or the pack loader itself:

1. Open an issue first describing the problem or idea.
2. Keep changes small and typed (`npm run typecheck` must pass).
3. Do not regress the locked items listed in `HANDOFF.md` and `AGENTS.md`
   (WORLD_SIZE, pilot head-only, nose-forward vehicles, YEET, jump, cam orbit, etc.).
4. Submit a PR with a clear description and test notes.

### 3. Art, audio, documentation

Sprites, screenshots, design notes, and documentation improvements are always
welcome. Keep the headband rule.

## Development setup

```bash
npm install
npm run dev          # local server
npm run typecheck    # required before PR
npm run build        # production check
```

## Pull request checklist

- [ ] `npm run typecheck` passes
- [ ] No new real municipality names
- [ ] Headband still white fabric + red ties (no gold halo)
- [ ] Sign-off still present where appropriate
- [ ] For packs: `validatePack()` reports no errors
- [ ] Existing game still starts and plays with packs disabled

## License

All contributions are accepted under the MIT License (see `LICENSE`).

By submitting a contribution you agree that it may be released under MIT and
that it respects the non-negotiables above.

---

**Do it Stink? | Do it Grip?**
