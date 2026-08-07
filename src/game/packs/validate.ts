import { WORLD_SIZE } from "../worlds";
import type { ContentPack, PackManifest } from "./types";
import type { WorldId } from "../types";

const REQUIRED_SIGNOFF = "Do it Stink? | Do it Grip?";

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
  /\bparis\b/i,
  /\blondon\b/i,
  /\btokyo\b/i,
];

const VALID_WORLDS: WorldId[] = ["rtardia", "plaza", "crypt", "cloud"];

function textBlob(pack: ContentPack): string {
  const parts: string[] = [
    pack.manifest.name,
    pack.manifest.description,
    pack.manifest.author,
  ];
  for (const delta of Object.values(pack.worlds ?? {})) {
    if (!delta) continue;
    for (const e of delta.entities ?? []) parts.push(e.name, e.id);
    for (const b of delta.buildings ?? []) parts.push(b.name, b.id);
    for (const lines of Object.values(delta.dialogue ?? {})) {
      for (const l of lines) parts.push(l.speaker, l.text);
    }
  }
  return parts.join(" ");
}

export type ValidateResult = { ok: true } | { ok: false; errors: string[] };

export function validateManifest(m: PackManifest): string[] {
  const errors: string[] = [];
  if (!m.id || !/^[a-z0-9-]+$/.test(m.id)) {
    errors.push(`manifest.id must be kebab-case (got "${m.id}")`);
  }
  if (m.signOff !== REQUIRED_SIGNOFF) {
    errors.push(`manifest.signOff must be exactly "${REQUIRED_SIGNOFF}"`);
  }
  if (!m.name?.trim()) errors.push("manifest.name is required");
  if (!m.version?.trim()) errors.push("manifest.version is required");
  if (!m.author?.trim()) errors.push("manifest.author is required");
  return errors;
}

export function validatePack(pack: ContentPack): ValidateResult {
  const errors: string[] = [...validateManifest(pack.manifest)];

  const blob = textBlob(pack);
  for (const re of PLACE_DENYLIST) {
    if (re.test(blob)) {
      errors.push(`content matches place-name denylist (${re})`);
      break;
    }
  }

  for (const [worldId, delta] of Object.entries(pack.worlds ?? {})) {
    if (!VALID_WORLDS.includes(worldId as WorldId)) {
      errors.push(`unknown worldId "${worldId}"`);
      continue;
    }
    if (!delta) continue;

    for (const e of delta.entities ?? []) {
      if (e.x < 0 || e.x > WORLD_SIZE || e.y < 0 || e.y > WORLD_SIZE) {
        errors.push(`entity ${e.id} out of bounds (${e.x}, ${e.y})`);
      }
    }
    for (const b of delta.buildings ?? []) {
      if (b.x < 0 || b.x > WORLD_SIZE || b.y < 0 || b.y > WORLD_SIZE) {
        errors.push(`building ${b.id} out of bounds (${b.x}, ${b.y})`);
      }
    }
    for (const p of delta.props ?? []) {
      if (p.x < 0 || p.x > WORLD_SIZE || p.y < 0 || p.y > WORLD_SIZE) {
        errors.push(`prop at (${p.x}, ${p.y}) out of bounds`);
      }
    }
    for (const p of delta.portals ?? []) {
      if (p.x < 0 || p.x > WORLD_SIZE || p.y < 0 || p.y > WORLD_SIZE) {
        errors.push(`portal ${p.id} out of bounds (${p.x}, ${p.y})`);
      }
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true };
}
