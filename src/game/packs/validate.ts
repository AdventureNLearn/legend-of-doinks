/**
 * Pack validation — rejects anything that breaks non-negotiables
 * or could harm the core game.
 * Do it Stink? | Do it Grip?
 */

import type { PackContent, PackManifest } from "./types";
import { WORLD_SIZE } from "../worlds";
import type { WorldId } from "../types";

const REQUIRED_SIGN_OFF = "Do it Stink? | Do it Grip?";

/** Simple denylist — expand carefully. Blocks real municipalities / governments. */
const PLACE_DENYLIST = [
  "san jose",
  "san francisco",
  "los angeles",
  "new york",
  "washington dc",
  "washington d.c.",
  "chicago",
  "houston",
  "phoenix",
  "philadelphia",
  "san antonio",
  "san diego",
  "dallas",
  "austin",
  "jacksonville",
  "fort worth",
  "columbus",
  "charlotte",
  "indianapolis",
  "seattle",
  "denver",
  "boston",
  "nashville",
  "detroit",
  "portland",
  "las vegas",
  "miami",
  "atlanta",
  "minneapolis",
  "sacramento",
  "oakland",
  "berkeley",
  "palo alto",
  "cupertino",
  "mountain view",
  "united states",
  "u.s.a",
  "usa ",
  "canada",
  "mexico city",
  "london",
  "paris",
  "berlin",
  "tokyo",
  "beijing",
  "moscow",
];

const VALID_WORLD_IDS: WorldId[] = ["rtardia", "plaza", "crypt", "cloud"];

export type ValidationIssue = {
  level: "error" | "warn";
  message: string;
};

export type ValidationResult = {
  ok: boolean;
  issues: ValidationIssue[];
};

function containsDeniedPlace(text: string): string | null {
  const lower = text.toLowerCase();
  for (const place of PLACE_DENYLIST) {
    if (lower.includes(place)) return place;
  }
  return null;
}

function inBounds(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x <= WORLD_SIZE && y <= WORLD_SIZE;
}

export function validateManifest(m: PackManifest): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!m.id || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.id)) {
    issues.push({ level: "error", message: "manifest.id must be kebab-case" });
  }
  if (!m.name?.trim()) {
    issues.push({ level: "error", message: "manifest.name is required" });
  }
  if (!m.version?.trim()) {
    issues.push({ level: "error", message: "manifest.version is required" });
  }
  if (!m.author?.trim()) {
    issues.push({ level: "error", message: "manifest.author is required" });
  }
  if (m.signOff !== REQUIRED_SIGN_OFF) {
    issues.push({
      level: "error",
      message: `manifest.signOff must be exactly "${REQUIRED_SIGN_OFF}"`,
    });
  }

  const denied = containsDeniedPlace(
    `${m.name} ${m.description} ${m.author}`,
  );
  if (denied) {
    issues.push({
      level: "error",
      message: `manifest contains denied place name: "${denied}"`,
    });
  }

  return { ok: issues.every((i) => i.level !== "error"), issues };
}

export function validateContent(
  content: PackContent,
  packId: string,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  const checkText = (label: string, text: string) => {
    const denied = containsDeniedPlace(text);
    if (denied) {
      issues.push({
        level: "error",
        message: `${packId}: ${label} contains denied place "${denied}"`,
      });
    }
  };

  for (const e of content.enemies ?? []) {
    if (!e.id) issues.push({ level: "error", message: `${packId}: enemy missing id` });
    if (!e.name) issues.push({ level: "error", message: `${packId}: enemy ${e.id} missing name` });
    if (!VALID_WORLD_IDS.includes(e.worldId)) {
      issues.push({
        level: "error",
        message: `${packId}: enemy ${e.id} has invalid worldId "${e.worldId}"`,
      });
    }
    if (!inBounds(e.x, e.y)) {
      issues.push({
        level: "error",
        message: `${packId}: enemy ${e.id} coordinates out of bounds`,
      });
    }
    checkText(`enemy ${e.id}`, e.name);
  }

  for (const b of content.buildings ?? []) {
    if (!b.id) issues.push({ level: "error", message: `${packId}: building missing id` });
    if (!VALID_WORLD_IDS.includes(b.worldId)) {
      issues.push({
        level: "error",
        message: `${packId}: building ${b.id} has invalid worldId`,
      });
    }
    if (!inBounds(b.x, b.y)) {
      issues.push({
        level: "error",
        message: `${packId}: building ${b.id} coordinates out of bounds`,
      });
    }
    checkText(`building ${b.id}`, `${b.name}`);
  }

  for (const p of content.props ?? []) {
    if (!VALID_WORLD_IDS.includes(p.worldId)) {
      issues.push({
        level: "error",
        message: `${packId}: prop has invalid worldId`,
      });
    }
    if (!inBounds(p.x, p.y)) {
      issues.push({
        level: "error",
        message: `${packId}: prop coordinates out of bounds`,
      });
    }
  }

  for (const portal of content.portals ?? []) {
    if (!VALID_WORLD_IDS.includes(portal.worldId)) {
      issues.push({
        level: "error",
        message: `${packId}: portal ${portal.id} invalid worldId`,
      });
    }
    if (!VALID_WORLD_IDS.includes(portal.targetWorld)) {
      issues.push({
        level: "error",
        message: `${packId}: portal ${portal.id} invalid targetWorld`,
      });
    }
    if (!inBounds(portal.x, portal.y)) {
      issues.push({
        level: "error",
        message: `${packId}: portal ${portal.id} coordinates out of bounds`,
      });
    }
    checkText(`portal ${portal.id}`, portal.label);
  }

  if (content.dialogue) {
    for (const [key, lines] of Object.entries(content.dialogue)) {
      for (const line of lines) {
        checkText(`dialogue ${key}`, `${line.speaker} ${line.text}`);
      }
    }
  }

  return { ok: issues.every((i) => i.level !== "error"), issues };
}

export function validatePack(
  manifest: PackManifest,
  content: PackContent,
): ValidationResult {
  const m = validateManifest(manifest);
  const c = validateContent(content, manifest.id);
  const issues = [...m.issues, ...c.issues];
  return { ok: issues.every((i) => i.level !== "error"), issues };
}
