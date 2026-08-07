# Build Inject Map — downstream builders

Assumes current Legend of Doinks engine from handoff zip:

```
src/game/
  types.ts, worlds.ts, engine.ts
  Terrain3D.tsx, Vehicles3D.tsx, models3d.tsx
  Scene3D.tsx, LegendOfDoinks.tsx
```


---

## 1. Types expansion (`types.ts`)

Add entity kinds / tags:

```ts
export type EntityKind =
  | "player" | "mudling" | "npc" | "companion" | "plank"
  | "item" | "vehicle"
  | "familiar"      // Trashcoon, Hopbun
  | "party"         // Sir Grip, Bog Ranger, Arch-Stink
  | "seriousness";  // seriousness faction enemies

export type CompanionId =
  | "goddard" | "plank"
  | "sir_grip" | "bog_ranger" | "arch_stink"
  | "trashcoon" | "hopbun";

export type EnemyArchetype =
  | "mudling" | "mud_tourist" | "grave_mud" | "mud_knight" | "mud_mage"
  | "mud_kinglet" | "onion_mud" | "bald_mud"
  | "clerk" | "auditor" | "npc_drone" | "growth_pain"
  | "seriousness_knight" | "crown_boss"
  | "slate_specter" | "alien_ping" | "stink_cloud_wraith";

export type SkillPillar = "stink" | "grip" | "headband";
export type TierLetter = "D" | "C" | "B" | "A" | "S" | "SS";

export type PlayerSkills = {
  stink: number;  // 0–5 ranks
  grip: number;
  headband: number;
  classId: "knight" | "tongue" | "mystic" | "moms_favorite";
  loyalty: Record<string, number>;
};
```

Add to `GameState`:

```ts
skills: PlayerSkills;
party: { active: CompanionId[]; reserve: CompanionId[] };
statuses: { bald: number; onion: number; serious: number; telepathy: number };
```

---

## 2. World / spawn (`worlds.ts`)

- Seed Sir Grip near shrine after quest flag `rtardia_knights`  
- Seed Bog Ranger at forest gate (west-north)  
- Seed Arch-Stink near Sky Spore portal  
- Add Simona Chill + Old Man Hop to Plaza buildings/NPCs  
- Expand mudling spots with archetype field  
- Crypt: seriousness_knight patrols + crown_boss room trigger  

---

## 3. Engine (`engine.ts`)

| System | Inject |
|--------|--------|
| Damage | YEET threshold respects `skills.stink >= 4` → 0.7 |
| Jump | `skills.grip >= 2` → higher clear height |
| Status | Bald / Onion / Serious / Telepathy timers |
| Party | stepCompanions() — follow + assist attack |
| Boss | crown_boss phase machine |
| Skills | spend points on shrine interact |

Keep: smart collision, vehicle nose-forward, cam orbit Q/E, pilot head-only.

---

## 4. Models (`models3d.tsx` / new `Party3D.tsx`)

Priority render order:
1. King + Awesome Headband (exists)  
2. Goddard + Plank (exists)  
3. Sir Grip (armor blocks + cape + sword)  
4. Bog Ranger (cloak)  
5. Arch-Stink (hat)  
6. Trashcoon / Hopbun (simple silhouettes)  
7. Crown boss (dark crown, gray body)  

Procedural primitives OK for v1; art pass later.

---

## 5. HUD (`LegendOfDoinks.tsx`)

- Skill pane: Stink / Grip / Headband ranks  
- Party portraits (max 2 + familiar)  
- Status chips: Bald · Onion · Serious  
- Boss HP bar for Crown  
- Keep sign-off footer only: **Do it Stink? | Do it Grip?**

---

## 6. Implementation slices (order)

| # | Slice | Done when |
|---|-------|-----------|
| 1 | Types + skill state + class pick title screen | State persists in session |
| 2 | Enemy archetypes + spawn tables | 4+ enemy kinds visible |
| 3 | Party recruit (Sir Grip) | Joins after FOR RTARDIA beat |
| 4 | Status effects | Bald debuff applies |
| 5 | Crown boss room | Phase 1–3 + Grip Core drop |
| 6 | Cinematic hooks | YEET cam + party approach |
| 7 | Creator Mode | Notes can tag new enemy names |

---

## 7. Verify gates

- [ ] No console errors  
- [ ] Nose-first vehicle still works  
- [ ] Jump still clears crates  
- [ ] No copyrighted texture imports  
- [ ] No PII / no local paths / no public ship claim  
- [ ] `npm run typecheck` + `npm run build`  
- [ ] Pattern-lab class only  

