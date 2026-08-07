export type GamePhase =
  | "title"
  | "playing"
  | "dialogue"
  | "victory"
  | "dead"
  | "interior";

export type WorldId = "rtardia" | "plaza" | "crypt" | "cloud";

export type Vec2 = { x: number; y: number };

export type EntityKind =
  | "player"
  | "mudling"
  | "npc"
  | "companion"
  | "plank"
  | "item"
  | "vehicle"
  | "familiar"
  | "party"
  | "seriousness";

export type CompanionId =
  | "goddard"
  | "plank"
  | "sir_grip"
  | "bog_ranger"
  | "arch_stink"
  | "trashcoon"
  | "hopbun";

export type EnemyArchetype =
  | "mudling"
  | "mud_tourist"
  | "grave_mud"
  | "mud_knight"
  | "mud_mage"
  | "mud_kinglet"
  | "onion_mud"
  | "bald_mud"
  | "clerk"
  | "auditor"
  | "npc_drone"
  | "growth_pain"
  | "seriousness_knight"
  | "crown_boss"
  | "slate_specter"
  | "alien_ping"
  | "stink_cloud_wraith";

export type SkillPillar = "stink" | "grip" | "headband";
export type TierLetter = "D" | "C" | "B" | "A" | "S" | "SS";
export type ClassId = "knight" | "tongue" | "mystic" | "moms_favorite";

export type PlayerSkills = {
  stink: number;
  grip: number;
  headband: number;
  classId: ClassId;
  skillPoints: number;
  loyalty: Record<string, number>;
};

export type PartyState = {
  active: CompanionId[];
  reserve: CompanionId[];
};

export type StatusState = {
  bald: number;
  onion: number;
  serious: number;
  telepathy: number;
};

export type NpcId =
  | "marshal"
  | "betty"
  | "croak"
  | "drool"
  | "ferry"
  | "keeper"
  | "simona"
  | "hop"
  | "sir_grip"
  | "bog_ranger"
  | "arch_stink";

export type VehicleKind = "mudkart" | "lilybarge" | "stinkbike";

export type VehicleModId =
  | "turbo_wheels"
  | "spike_bumper"
  | "stink_turret"
  | "crown_plating"
  | "grip_tires"
  | "laugh_exhaust";

export type Entity = {
  id: string;
  kind: EntityKind;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  facing: number;
  attackCd: number;
  flash: number;
  dead: boolean;
  npcId?: NpcId;
  color: string;
  speed: number;
  damage: number;
  knock: number;
  vehicleKind?: VehicleKind;
  yaw?: number;
  driveSpeed?: number;
  mods?: VehicleModId[];
  launched?: boolean;
  launchTimer?: number;
  launchHeight?: number;
  stunTimer?: number;
  solid?: boolean;
  jumpZ?: number;
  jumpVz?: number;
  onGround?: boolean;
  archetype?: EnemyArchetype;
  companionId?: CompanionId;
  bossPhase?: number;
  tier?: TierLetter;
};

export type Projectile = {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  damage: number;
  radius: number;
  fromPlayer: boolean;
  kind: "stink_bolt" | "tongue" | "mud_spit" | "lecture" | "paper";
};

export type Explosion = {
  id: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
  color: string;
};

export type Building = {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  interior: WorldId | "shop" | "dungeon_room";
  color: string;
  roof: string;
};

export type Portal = {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  targetWorld: WorldId;
  targetX: number;
  targetY: number;
};

export type PropSpec = {
  kind:
    | "tree"
    | "reed"
    | "lantern"
    | "rock"
    | "fence"
    | "crate"
    | "sign"
    | "lily"
    | "torch"
    | "mushroom"
    | "pillar"
    | "stall";
  x: number;
  y: number;
  s?: number;
  rot?: number;
  solid?: boolean;
};

export type FloatingText = {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
};

export type QuestState = {
  mudlingsKilled: number;
  mudlingsRequired: number;
  turnedIn: boolean;
  goddardUnlocked: boolean;
  plankConsulted: boolean;
  worldsVisited: WorldId[];
  seriousnessKilled: number;
  sirGripJoined: boolean;
  crownDefeated: boolean;
  rtardiaKnights: boolean;
};

export type DialogueLine = {
  speaker: string;
  text: string;
};

export type ControlSettings = {
  /** flip left/right move (on foot + stick X) */
  invertMoveX: boolean;
  /** flip forward/back */
  invertMoveY: boolean;
  /** flip vehicle A/D steer */
  invertSteer: boolean;
  /** flip camera orbit Q/E and drag X */
  invertCamX: boolean;
  /** flip camera pitch drag */
  invertCamY: boolean;
  /** stick deadzone 0.05–0.35 */
  stickDeadzone: number;
  /** move sensitivity 0.5–1.5 */
  moveSense: number;
  /** cam orbit sensitivity 0.5–2 */
  camSense: number;
};

export const DEFAULT_CONTROLS: ControlSettings = {
  invertMoveX: false,
  invertMoveY: false,
  invertSteer: false,
  invertCamX: false,
  invertCamY: false,
  stickDeadzone: 0.12,
  moveSense: 1,
  camSense: 1,
};

/** Analog stick: x right, y down (screen), -1..1 */
export type StickState = {
  x: number;
  y: number;
  active: boolean;
};

export type GameState = {
  phase: GamePhase;
  worldId: WorldId;
  player: Entity;
  entities: Entity[];
  vehicles: Entity[];
  buildings: Building[];
  portals: Portal[];
  props: PropSpec[];
  projectiles: Projectile[];
  explosions: Explosion[];
  goddard: Entity | null;
  quest: QuestState;
  skills: PlayerSkills;
  party: PartyState;
  statuses: StatusState;
  keys: Set<string>;
  /** virtual stick / gamepad axes (screen space) */
  stick: StickState;
  controls: ControlSettings;
  pointer: { x: number; y: number; down: boolean; worldX: number; worldY: number };
  camera: Vec2;
  zoom: number;
  camOrbit: number;
  camYaw: number;
  camPitch: number;
  camManual: number;
  camDragging: boolean;
  shake: number;
  time: number;
  mapW: number;
  mapH: number;
  dialogue: DialogueLine[];
  dialogueIndex: number;
  floating: FloatingText[];
  message: string;
  messageTimer: number;
  inventory: string[];
  vehicleGarage: VehicleModId[];
  hpFlash: number;
  inVehicleId: string | null;
  interiorId: string | null;
  interiorLabel: string;
  nextId: number;
  pendingClass: ClassId;
};

export const SIGN_OFF = "Do it Stink? | Do it Grip?";
export const DEDICATION_LINES = [
  "Legend of Doinks",
  "For the Humble King of RTARDIA — @DoinksTheFrog",
  "Headband on. Crown optional. Forever S-Tier.",
];

export const CLASS_LABELS: Record<ClassId, string> = {
  knight: "Headband Knight",
  tongue: "Bog Tongue",
  mystic: "Chill Mystic",
  moms_favorite: "Mom's Favorite",
};

export const COMPANION_LABELS: Record<CompanionId, string> = {
  goddard: "Goddard",
  plank: "Plank",
  sir_grip: "Sir Grip",
  bog_ranger: "Bog Ranger",
  arch_stink: "Arch-Stink",
  trashcoon: "Trashcoon",
  hopbun: "Hopbun",
};

export const MOD_LABELS: Record<VehicleModId, string> = {
  turbo_wheels: "Turbo Wheels",
  spike_bumper: "Spike Bumper",
  stink_turret: "Stink Turret",
  crown_plating: "Crown Plating",
  grip_tires: "Grip Tires",
  laugh_exhaust: "Laugh Exhaust",
};

export const WORLD_META: Record<
  WorldId,
  { name: string; tagline: string; fog: string; sky: string; ground: string }
> = {
  rtardia: {
    name: "Rtardia Swamp",
    tagline: "Kingdom of the Headband King",
    fog: "#0c1a14",
    sky: "#0a1410",
    ground: "#2a5a38",
  },
  plaza: {
    name: "Meme Plaza",
    tagline: "Rare vibes only",
    fog: "#1a1428",
    sky: "#120e1c",
    ground: "#3a3550",
  },
  crypt: {
    name: "Deep Doink Crypt",
    tagline: "Where seriousness goes to die",
    fog: "#0a0812",
    sky: "#05040a",
    ground: "#2a2030",
  },
  cloud: {
    name: "Stink Cloud Realm",
    tagline: "Do it Stink altitude",
    fog: "#1a2838",
    sky: "#0e1824",
    ground: "#4a6a88",
  },
};

export function propIsSolid(p: PropSpec): boolean {
  if (p.solid != null) return p.solid;
  return (
    p.kind === "tree" ||
    p.kind === "rock" ||
    p.kind === "crate" ||
    p.kind === "pillar" ||
    p.kind === "stall" ||
    p.kind === "fence"
  );
}

export function propObstacleHeight(p: PropSpec): number {
  const s = p.s ?? 1;
  switch (p.kind) {
    case "crate":
      return 22 * s;
    case "fence":
      return 26 * s;
    case "rock":
      return 28 * s;
    case "mushroom":
      return 18 * s;
    case "lantern":
      return 16 * s;
    case "sign":
      return 20 * s;
    case "stall":
      return 55 * s;
    case "pillar":
      return 70 * s;
    case "tree":
      return 90 * s;
    default:
      return 20 * s;
  }
}

export function forwardFromYaw(yaw: number): { x: number; y: number } {
  return { x: Math.sin(yaw), y: Math.cos(yaw) };
}

export function isHostile(e: Entity): boolean {
  if (e.dead) return false;
  return e.kind === "mudling" || e.kind === "seriousness";
}

export function defaultSkills(classId: ClassId = "knight"): PlayerSkills {
  const base: PlayerSkills = {
    stink: 1,
    grip: 1,
    headband: 1,
    classId,
    skillPoints: 0,
    loyalty: {},
  };
  if (classId === "knight") base.grip = 2;
  if (classId === "tongue") base.stink = 2;
  if (classId === "mystic") {
    base.stink = 1;
    base.grip = 1;
    base.headband = 2;
  }
  if (classId === "moms_favorite") base.headband = 2;
  return base;
}
