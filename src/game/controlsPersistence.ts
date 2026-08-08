/** Standard controls persistence — community fix for inverted-axis complaints */
import { DEFAULT_CONTROLS, type ControlSettings } from "./types";

/** Bump key so old invert-heavy saves never apply */
const CONTROLS_KEY = "lod-controls-v2-standard";
const LEGACY_KEYS = ["lod-controls-v1", "the-chief-controls-v1", "the-chief-controls-v2"];

/** Always-standard baseline (no invert axes) */
export function forceStandardControls(): ControlSettings {
  return {
    ...DEFAULT_CONTROLS,
    invertMoveX: false,
    invertMoveY: false,
    invertSteer: false,
    invertCamX: false,
    invertCamY: false,
  };
}

export function loadControlSettings(): ControlSettings {
  try {
    if (typeof localStorage === "undefined") return forceStandardControls();
    for (const k of LEGACY_KEYS) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* ignore */
      }
    }
    const raw = localStorage.getItem(CONTROLS_KEY);
    if (!raw) return forceStandardControls();
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    // Standard is law: never restore invert flags from storage
    return {
      ...DEFAULT_CONTROLS,
      ...parsed,
      invertMoveX: false,
      invertMoveY: false,
      invertSteer: false,
      invertCamX: false,
      invertCamY: false,
    };
  } catch {
    return forceStandardControls();
  }
}

export function saveControlSettings(c: ControlSettings) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      CONTROLS_KEY,
      JSON.stringify({
        ...c,
        invertMoveX: false,
        invertMoveY: false,
        invertSteer: false,
        invertCamX: false,
        invertCamY: false,
      }),
    );
  } catch {
    /* ignore */
  }
}

export function applyControlSettings(
  state: { controls: ControlSettings },
  partial: Partial<ControlSettings>,
) {
  state.controls = {
    ...state.controls,
    ...partial,
    // Keep invert off unless user explicitly enables in this session
    invertMoveX: partial.invertMoveX ?? false,
    invertMoveY: partial.invertMoveY ?? false,
    invertSteer: partial.invertSteer ?? false,
    invertCamX: partial.invertCamX ?? false,
    invertCamY: partial.invertCamY ?? false,
  };
  saveControlSettings(state.controls);
}
