import type { ControlSettings, GameState } from "./types";
import { DEFAULT_CONTROLS } from "./types";
import { applyControlSettings, forceStandardControls } from "./controlsPersistence";

type Props = {
  stateRef: React.MutableRefObject<GameState>;
  open: boolean;
  onClose: () => void;
  onHud: () => void;
};

function Toggle({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
        value
          ? "border-accent/60 bg-accent/15 text-accent"
          : "border-ui-border bg-ui-bg/60 text-ui-text hover:border-moss"
      }`}
    >
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint ? <span className="block text-[10px] text-ui-muted">{hint}</span> : null}
      </span>
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
          value ? "bg-accent text-ui-bg" : "bg-ui-panel text-ui-muted"
        }`}
      >
        {value ? "On" : "Off"}
      </span>
    </button>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block rounded-lg border border-ui-border bg-ui-bg/60 px-3 py-2.5">
      <span className="mb-1.5 flex items-center justify-between text-sm font-semibold">
        {label}
        <span className="text-xs text-gold">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-accent,#7dffb0)]"
      />
    </label>
  );
}

export function ControlPanel({ stateRef, open, onClose, onHud }: Props) {
  if (!open) return null;
  const c = stateRef.current.controls;

  const set = (partial: Partial<ControlSettings>) => {
    applyControlSettings(stateRef.current, partial);
    onHud();
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-end justify-center bg-black/55 p-3 sm:items-center">
      <div className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl border border-gold/40 bg-ui-panel/95 p-4 shadow-2xl backdrop-blur">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-black tracking-tight text-gold">Controls</h2>
            <p className="text-xs text-ui-muted">
              Standard on every boot · invert is session-only accessibility
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-ui-border px-3 py-1.5 text-xs font-bold hover:border-accent"
          >
            Done
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-ui-muted">Invert</p>
          <Toggle
            label="Invert left / right"
            hint="A-D, stick X, strafe"
            value={c.invertMoveX}
            onChange={(v) => set({ invertMoveX: v })}
          />
          <Toggle
            label="Invert forward / back"
            hint="W-S and stick Y"
            value={c.invertMoveY}
            onChange={(v) => set({ invertMoveY: v })}
          />
          <Toggle
            label="Invert vehicle steer"
            hint="A-D / stick while driving"
            value={c.invertSteer}
            onChange={(v) => set({ invertSteer: v })}
          />
          <Toggle
            label="Invert camera orbit"
            hint="Q-E and drag left-right"
            value={c.invertCamX}
            onChange={(v) => set({ invertCamX: v })}
          />
          <Toggle
            label="Invert camera pitch"
            hint="Drag up-down"
            value={c.invertCamY}
            onChange={(v) => set({ invertCamY: v })}
          />

          <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-ui-muted">Feel</p>
          <Slider
            label="Move speed"
            value={c.moveSense}
            min={0.6}
            max={1.5}
            step={0.05}
            display={`${c.moveSense.toFixed(2)}×`}
            onChange={(v) => set({ moveSense: v })}
          />
          <Slider
            label="Camera speed"
            value={c.camSense}
            min={0.5}
            max={2}
            step={0.05}
            display={`${c.camSense.toFixed(2)}×`}
            onChange={(v) => set({ camSense: v })}
          />
          <Slider
            label="Stick deadzone"
            value={c.stickDeadzone}
            min={0.05}
            max={0.3}
            step={0.01}
            display={c.stickDeadzone.toFixed(2)}
            onChange={(v) => set({ stickDeadzone: v })}
          />
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              stateRef.current.controls = forceStandardControls();
              applyControlSettings(stateRef.current, forceStandardControls());
              onHud();
            }}
            className="flex-1 rounded-lg border border-ui-border bg-ui-bg px-3 py-2.5 text-xs font-bold hover:border-moss"
          >
            Reset to standard
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-accent/50 bg-accent/20 px-3 py-2.5 text-xs font-black text-accent"
          >
            Play
          </button>
        </div>

        <p className="mt-3 text-center text-[10px] text-ui-muted">
          Desktop: WASD · Q/E cam · −/+ zoom · Space jump · R attack · F use
          <br />
          Phone: stick · −/+ · ↺↻ · ATK / JMP / USE
          <br />
          <span className="text-gold">Standard WASD forced on every startup</span>
        </p>
      </div>
    </div>
  );
}
