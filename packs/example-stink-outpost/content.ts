import type { ContentPack } from "../../src/game/packs/types";

/**
 * Example Rtardia Expansion pack.
 * Off by default — add "example-stink-outpost" to ENABLED_PACK_IDS to activate.
 */
const pack: ContentPack = {
  manifest: {
    id: "example-stink-outpost",
    name: "Stink Outpost",
    version: "1.0.0",
    author: "AdventureNLearn",
    description:
      "Example Rtardia Expansion — festival mudlings, a stink stall, and a short Betty line.",
    signOff: "Do it Stink? | Do it Grip?",
    enabledByDefault: false,
  },
  worlds: {
    rtardia: {
      entities: [
        {
          id: "fest-mud-1",
          kind: "mudling",
          name: "Festival Mudling",
          x: 2240 * 0.62,
          y: 2240 * 0.48,
          archetype: "mud_tourist",
          color: "#8a6a3a",
          hp: 36,
          speed: 80,
          damage: 7,
        },
        {
          id: "fest-mud-2",
          kind: "mudling",
          name: "Funyun Guard",
          x: 2240 * 0.64,
          y: 2240 * 0.5,
          archetype: "onion_mud",
          color: "#a07030",
          hp: 48,
          speed: 75,
          damage: 9,
        },
      ],
      buildings: [
        {
          id: "stink-stall",
          name: "Stink Outpost Stall",
          x: 2240 * 0.6,
          y: 2240 * 0.46,
          w: 50,
          h: 40,
          interior: "shop",
          color: "#5a3a28",
          roof: "#c45c2a",
        },
      ],
      props: [
        { kind: "stall", x: 2240 * 0.605, y: 2240 * 0.49, s: 1.15, solid: true },
        { kind: "lantern", x: 2240 * 0.59, y: 2240 * 0.47, s: 1, solid: false },
        { kind: "crate", x: 2240 * 0.61, y: 2240 * 0.51, s: 0.9, solid: true },
        { kind: "mushroom", x: 2240 * 0.63, y: 2240 * 0.47, s: 1.1, solid: false },
      ],
      dialogue: {
        betty: [
          {
            speaker: "Betty Croak",
            text: "Festival stalls are up, Your Majesty. Funyuns for the King mom loves. Do it Stink?",
          },
        ],
      },
    },
  },
};

export default pack;
