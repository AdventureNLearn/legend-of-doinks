/**
 * Registry of packs that the game will attempt to load.
 * Only packs listed here are considered.
 * Example pack is OFF by default so the core 0.3.0 experience is unchanged.
 * Do it Stink? | Do it Grip?
 */

export const REGISTERED_PACK_IDS = [
  // Uncomment to enable the example pack during development:
  // "example-stink-outpost",
] as const;

export type RegisteredPackId = (typeof REGISTERED_PACK_IDS)[number];
