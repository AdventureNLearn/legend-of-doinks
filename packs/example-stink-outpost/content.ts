/**
 * Example pack — Stink Outpost
 * Demonstrates enemies, buildings, props, dialogue.
 * OFF by default (see registry.ts).
 * Do it Stink? | Do it Grip?
 */

import type { PackContent, PackManifest } from "../../src/game/packs/types";

export const manifest: PackManifest = {
  id: "example-stink-outpost",
  name: "Stink Outpost",
  version: "1.0.0",
  author: "AdventureNLearn",
  description:
    "Example content pack — a small outpost near the swamp road with festival mudlings, a stall, and short dialogue.",
  signOff: "Do it Stink? | Do it Grip?",
  minGameVersion: "0.3.0",
  enabledByDefault: false,
};

const content: PackContent = {
  enemies: [
    {
      id: "pack-festival-mud-1",
      archetype: "mudling",
      name: "Festival Mudling",
      x: 1680,
      y: 980,
      worldId: "rtardia",
      color: "#7a5a30",
      hp: 36,
      tier: "D",
    },
    {
      id: "pack-festival-mud-2",
      archetype: "onion_mud",
      name: "Funyun Guard",
      x: 1720,
      y: 1020,
      worldId: "rtardia",
      color: "#a07030",
      hp: 48,
      tier: "C",
    },
  ],

  buildings: [
    {
      id: "pack-stink-outpost",
      name: "Stink Outpost",
      x: 1700,
      y: 1000,
      w: 58,
      h: 48,
      worldId: "rtardia",
      interior: "shop",
      color: "#4a3a28",
      roof: "#c45c2a",
    },
  ],

  props: [
    {
      kind: "stall",
      x: 1640,
      y: 1040,
      s: 1.1,
      solid: true,
      worldId: "rtardia",
    },
    {
      kind: "lantern",
      x: 1660,
      y: 960,
      s: 1,
      solid: false,
      worldId: "rtardia",
    },
    {
      kind: "crate",
      x: 1740,
      y: 1060,
      s: 0.9,
      solid: true,
      worldId: "rtardia",
    },
    {
      kind: "mushroom",
      x: 1780,
      y: 990,
      s: 1.2,
      solid: false,
      worldId: "rtardia",
    },
  ],

  dialogue: {
    "pack-outpost-keeper": [
      {
        speaker: "Outpost Keeper",
        text: "Welcome to the Stink Outpost, Your Majesty. Festival mudlings only — mostly.",
      },
      {
        speaker: "Outpost Keeper",
        text: "Do it Stink? | Do it Grip? The Funyun Guard is a little too enthusiastic.",
      },
    ],
  },

  interiorThemes: {
    "stink-outpost": {
      label: "Stink Outpost",
      floor: "#3a2e22",
      wall: "#2a1e16",
      accent: "#e8c547",
    },
  },
};

export default content;
