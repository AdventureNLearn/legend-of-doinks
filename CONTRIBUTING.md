# Rtardia Expansions — Community Contributions

**Do it Stink? | Do it Grip?**

Welcome to the community expansion layer for *Legend of Doinks*.

This is where you add custom packs: new mudlings, buildings, stalls, dialogue, props, and festival energy for the Kingdom of RTARDIA.

The core game stays stable. Your packs are **additive only**.

## Non-negotiables (do not break these)

1. Sign-off remains **Do it Stink? | Do it Grip?**
2. Headband is white fabric RTARD band + red ties — **no gold halo**, no emissive gold
3. No real-world municipality or government names in any content
4. No secrets, API keys, or `.env` values in git (use `.env.example` only)
5. Keep the tone: swampy, silly, wholesome-crude, S-Tier forever

## Ways to contribute

### A. Bug fixes & core improvements
- Fork → branch → PR against `main`
- Run `npm run typecheck` and `npm run build` before opening the PR
- Keep changes focused; explain the "why" in the PR body

### B. Content packs (preferred for new enemies, buildings, dialogue, props)

See **[docs/PACKS.md](docs/PACKS.md)** for the full schema.

Quick start:
1. Copy `packs/example-stink-outpost/`
2. Edit `pack.json` + `content.ts`
3. Register the pack id in `src/game/packs/registry.ts`
4. Test that the core game still loads with your pack enabled and disabled
5. Open a PR

Packs are **additive only**. They cannot replace core worlds or the headband.

### C. Design / balance ideas
Open an issue or use Creator Mode notes in-game. We read them.

## Local development

```bash
npm install
npm run dev
npm run typecheck
npm run build
```

## Code style
- TypeScript strict
- Match existing naming and file layout in `src/game/`
- Prefer pure data for content; keep logic in engine

## License
By contributing you agree your work is licensed under the MIT License (see LICENSE).

**Do it Stink? | Do it Grip?**
