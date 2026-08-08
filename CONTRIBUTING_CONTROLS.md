# Community contribution: Standard controls on startup

**Target:** [legodoinks.grok.me](https://legodoinks.grok.me) / `AdventureNLearn/legend-of-doinks`

## Problem
Players reported inverted movement / vehicle steer on load. Old `localStorage` keys (`lod-controls-v1`) could restore invert flags from a previous session, so the game felt “backwards” even though defaults were standard.

## Fix
1. New module `src/game/controlsPersistence.ts`
2. Storage key bumped to `lod-controls-v2-standard`
3. Legacy keys cleared on load
4. **Invert axes always forced OFF** on load and save
5. App shell (`LegendOfDoinks.tsx`) applies `forceStandardControls()` on:
   - first boot
   - TAP START / ENTER (`doStart`)

## Standard mapping (player-visible)
| Input | Action |
|-------|--------|
| W / ↑ | Forward |
| S / ↓ | Back |
| A / ← | Strafe left / steer left (nose left) |
| D / → | Strafe right / steer right |
| R | Attack |
| Space | Jump |
| F | Interact |
| Q / E | Camera orbit |

Invert toggles remain in the Controls panel for accessibility, but **startup is always standard**.

## Sign-off
Do it Stink? | Do it Grip?
