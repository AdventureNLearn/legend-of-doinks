import { WORLD_SIZE } from "../worlds";
import type { ContentPack, PackManifest } from "./types";
import type { WorldId } from "../types";

const SIGN_OFF = "Do it Stink? | Do it Grip?";

/** Simple denylist — expand as needed. Blocks real municipality / government names. */
const PLACE_DENYLIST: RegExp[] = [
  /\bsan jose\b/i,
  /\bcalifornia\b/i,
  /\bunited states\b/i,
  /\busa\b/i,
  /\bnew york\b/i,
  /\blos angeles\b/i,
  /\bchicago\b/i,
  /\bhouston\b/i,
  /\bwashington\s*d\.?c\.?\b/i,
  /\bwhite house\b/i,
  /\bcongress\b/i,
  /\bparliament\b/i,
];

const VALID_WORLDS: WorldId[] = ["rtardia", "plaza", "crypt", "cloud"];

export type ValidationResult = {
  ok: boolean;
  errors: string[];
};

function textHitsDenylist(text: string): string | null {
  for (const re of PLACE_DENYLIST) {
    if (re.test(text)) return re.source;
  }
  return null;
}

function scanString(value: string, path: string, errors: string[]) {
  const hit = textHitsDenylist(value);
  if (hit) errors.push(`${path}: blocked place-name pattern (${hit})`);
}

function inBounds(x: number, y: number): boolean {
  return x > 0 && y > 0 && x < WORLD_SIZE && y < WORLD_SIZE;
}

export function validateManifest(m: PackManifest): ValidationResult {
  const errors: string[] = [];
  if (!m.id || typeof m.id !== "string") errors.push("manifest.id required");
  if (!m.name) errors.push("manifest.name required");
  if (m.signOff !== SIGN_OFF) {
    errors.push(`manifest.signOff must be exactly "${SIGN_OFF}"`);
  }
  scanString(m.name, "manifest.name", errors);
  scanString(m.description || "", "manifest.description", errors);
  scanString(m.author || "", "manifest.author", errors);
  return { ok: errors.length === 0, errors };
}

export function validatePack(pack: ContentPack): ValidationResult {
  const errors: string[] = [];
  const man = validateManifest(pack.manifest);
  errors.push(...man.errors);

  if (!pack.worlds) return { ok: errors.length === 0, errors };

  for (const [worldId, delta] of Object.entries(pack.worlds)) {
    if (!VALID_WORLDS.includes(worldId as WorldId)) {
      errors.push(`unknown worldId: ${worldId}`);
      continue;
    }
    if (!delta) continue;

    for (const e of delta.entities || []) {
      if (!inBounds(e.x, e.y)) {
        errors.push(`entity ${e.id}: coordinates out of bounds (${e.x}, ${e.y})`);
      }
      scanString(e.name || "", `entity.${e.id}.name`, errors);
    }
    for (const b of delta.buildings || []) {
      if (!inBounds(b.x, b.y)) {
        errors.push(`building ${b.id}: coordinates out of bounds`);
      }
      scanString(b.name || "", `building.${b.id}.name`, errors);
    }
    for (const p of delta.props || []) {
      if (!inBounds(p.x, p.y)) {
        errors.push(`prop at (${p.x}, ${p.y}): coordinates out of bounds`);
      }
    }
    for (const p of delta.portals || []) {
      if (!inBounds(p.x, p.y)) {
        errors.push(`portal ${p.id}: coordinates out of bounds`);
      }
      scanString(p.label || "", `portal.${p.id}.label`, errors);
    }
    if (delta.dialogue) {
      for (const [npcId, lines] of Object.entries(delta.dialogue)) {
        for (const line of lines) {
          scanString(line.speaker || "", `dialogue.${npcId}.speaker`, errors);
          scanString(line.text || "", `dialogue.${npcId}.text`, errors);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
