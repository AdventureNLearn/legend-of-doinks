import {
  createGoddard,
  createInitialState,
  createPartyMember,
  dialogueFor,
  isOnRoad,
  isWalkableWorld,
  loadWorld,
  sampleHeight,
  sampleWater,
  WORLD_SIZE,
} from "./worlds";
import type {
  Building,
  CompanionId,
  DialogueLine,
  Entity,
  Explosion,
  GameState,
  PropSpec,
  SkillPillar,
  VehicleModId,
  WorldId,
} from "./types";
import {
  DEFAULT_CONTROLS,
  forwardFromYaw,
  isHostile,
  propIsSolid,
  propObstacleHeight,
} from "./types";
import type { ControlSettings } from "./types";

export { WORLD_SIZE, sampleHeight, sampleWater, isOnRoad };

const JUMP_VELOCITY = 210;
const JUMP_GRAVITY = 520;
const JUMP_FOOT = 8;

function dist(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function normalize(x: number, y: number) {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

function pushFloat(state: GameState, x: number, y: number, text: string, color: string) {
  state.floating.push({ x, y, text, life: 0.95, color });
  if (state.floating.length > 32) state.floating.shift();
}

function uid(state: GameState, prefix: string) {
  state.nextId += 1;
  return `${prefix}-${state.nextId}`;
}

function yeetThreshold(state: GameState) {
  // Stink rank 4+ → YEET at 70% HP removed
  return state.skills.stink >= 4 ? 0.7 : 0.8;
}

function playerDamageMul(state: GameState) {
  // Tongue Slap rank 1+: +15% per rank beyond 0, capped
  return 1 + Math.min(0.6, state.skills.stink * 0.12);
}

function damageTakenMul(state: GameState) {
  // Headband Guard: -10% at grip 1, more at higher
  let m = 1 - Math.min(0.35, state.skills.grip * 0.08);
  if (state.statuses.serious > 0) m *= 1.05;
  return m;
}

function jumpVelocity(state: GameState) {
  // Hop Master at grip 2+
  return JUMP_VELOCITY * (state.skills.grip >= 2 ? 1.18 : 1) * (state.statuses.onion > 0 ? 0.9 : 1);
}

function propRadius(p: PropSpec): number {
  const s = p.s ?? 1;
  switch (p.kind) {
    case "tree":
      return 18 * s;
    case "rock":
      return 14 * s;
    case "crate":
      return 12 * s;
    case "pillar":
      return 14 * s;
    case "stall":
      return 22 * s;
    case "fence":
      return 10 * s;
    default:
      return 8 * s;
  }
}

function buildingBlocks(b: Building, x: number, y: number, r: number): boolean {
  const left = b.x - b.w / 2;
  const right = b.x + b.w / 2;
  const top = b.y - b.h / 2;
  const bot = b.y + b.h / 2;
  if (x + r < left || x - r > right || y + r < top || y - r > bot) return false;
  const door = Math.abs(x - b.x) < b.w * 0.18 && y > b.y;
  if (door) return false;
  const inset = 10;
  const inside =
    x > left + inset && x < right - inset && y > top + inset && y < bot - inset;
  if (inside) return false;
  return true;
}

function canStand(
  state: GameState,
  x: number,
  y: number,
  r: number,
  opts?: { ignoreProps?: boolean; vehicle?: boolean; airZ?: number },
): boolean {
  if (state.interiorId) {
    return x > 80 && x < WORLD_SIZE - 80 && y > 80 && y < WORLD_SIZE - 80;
  }
  if (!isWalkableWorld(state.worldId, x, y, r)) return false;
  for (const b of state.buildings) {
    if (buildingBlocks(b, x, y, r)) return false;
  }
  if (!opts?.ignoreProps) {
    const airZ = opts?.airZ ?? 0;
    for (const p of state.props) {
      if (!propIsSolid(p)) continue;
      if (dist({ x, y }, p) < propRadius(p) + r * 0.85) {
        if (airZ > propObstacleHeight(p) + JUMP_FOOT) continue;
        return false;
      }
    }
  }
  return true;
}

function tryMove(
  state: GameState,
  e: Entity,
  nx: number,
  ny: number,
  opts?: { ignoreProps?: boolean },
) {
  const airZ = e.jumpZ ?? 0;
  if (canStand(state, nx, e.y, e.radius * 0.7, { ...opts, airZ })) e.x = nx;
  if (canStand(state, e.x, ny, e.radius * 0.7, { ...opts, airZ })) e.y = ny;
}

function spawnExplosion(
  state: GameState,
  x: number,
  y: number,
  radius = 40,
  color = "#ff8844",
) {
  const ex: Explosion = {
    id: uid(state, "boom"),
    x,
    y,
    life: 0.45,
    maxLife: 0.45,
    radius,
    color,
  };
  state.explosions.push(ex);
  state.shake = Math.min(16, state.shake + 6);
}

function launchEnemy(state: GameState, target: Entity, from: { x: number; y: number }) {
  target.launched = true;
  target.launchTimer = 0.85;
  target.launchHeight = 0;
  target.stunTimer = 0;
  const n = normalize(target.x - from.x, target.y - from.y);
  const power = 420;
  target.vx = n.x * power;
  target.vy = n.y * power;
  target.knock = 0.85;
  pushFloat(state, target.x, target.y - 30, "YEET", "#e8c547");
  state.shake = Math.min(16, state.shake + 7);
}

function onHostileKill(state: GameState, target: Entity) {
  if (target.kind === "mudling") {
    state.quest.mudlingsKilled += 1;
    pushFloat(state, target.x, target.y - 30, "LOL", "#7dffb0");
    spawnExplosion(state, target.x, target.y, 36, "#7dffb0");
    state.message = `Mudlings bashed: ${state.quest.mudlingsKilled}/${state.quest.mudlingsRequired}`;
    state.messageTimer = 2.2;
    if (state.quest.mudlingsKilled === state.quest.mudlingsRequired) {
      state.message = "King's quota met — report to Marshal Ribbit!";
      state.messageTimer = 3.5;
    }
    if (state.skills.stink >= 5) {
      spawnExplosion(state, target.x, target.y, 48, "#a0ff60");
    }
  }
  if (target.kind === "seriousness") {
    state.quest.seriousnessKilled += 1;
    pushFloat(state, target.x, target.y - 30, "UNSERIOUS", "#e8c547");
    spawnExplosion(state, target.x, target.y, 40, "#8888aa");
    if (state.quest.seriousnessKilled >= 3 && !state.quest.rtardiaKnights) {
      state.quest.rtardiaKnights = true;
      state.message = "FOR RTARDIA unlocked — talk to Sir Grip near the shrine!";
      state.messageTimer = 4;
    }
    if (target.archetype === "crown_boss" && !state.quest.crownDefeated) {
      state.quest.crownDefeated = true;
      state.skills.skillPoints += 2;
      state.skills.grip = Math.min(5, state.skills.grip + 1);
      if (!state.inventory.includes("Grip Core")) state.inventory.push("Grip Core");
      pushFloat(state, target.x, target.y - 50, "GRIP CORE", "#e8c547");
      state.message = "Crown cracked! Grip Core + skill points — Forever S-Tier.";
      state.messageTimer = 5;
      state.shake = 16;
    }
    // Bald / onion status from certain kills
    if (target.archetype === "bald_mud" || target.archetype === "auditor") {
      // defeating them doesn't apply bald — hitting does
    }
  }
  // skill scrap chance
  if (Math.random() < 0.12) {
    state.skills.skillPoints += 1;
    pushFloat(state, target.x, target.y - 40, "+1 Skill", "#7dffb0");
  }
}

function applyStatusFromHit(state: GameState, target: Entity, attacker: Entity) {
  if (target.kind !== "player") return;
  if (attacker.archetype === "bald_mud" || attacker.archetype === "auditor") {
    state.statuses.bald = Math.max(state.statuses.bald, 12);
    pushFloat(state, target.x, target.y - 18, "Bald.", "#c8c0d0");
  }
  if (attacker.archetype === "onion_mud") {
    state.statuses.onion = Math.max(state.statuses.onion, 4);
    pushFloat(state, target.x, target.y - 18, "Onion", "#a07030");
  }
  if (attacker.archetype === "clerk" || attacker.archetype === "npc_drone") {
    state.statuses.serious = Math.max(state.statuses.serious, 5);
    pushFloat(state, target.x, target.y - 18, "Serious", "#888");
  }
  if (attacker.archetype === "alien_ping") {
    state.statuses.telepathy = Math.max(state.statuses.telepathy, 2);
    pushFloat(state, target.x, target.y - 18, "Ping", "#60e0a0");
  }
}

function damageEntity(
  state: GameState,
  target: Entity,
  amount: number,
  from: { x: number; y: number },
  opts?: { source?: "melee" | "vehicle" | "projectile" | "impact" | "explosion" },
) {
  if (target.dead || target.kind === "npc" || target.kind === "plank") return;
  if (
    (target.kind === "companion" || target.kind === "party" || target.kind === "familiar") &&
    opts?.source !== "impact"
  )
    return;

  let dmg = amount;
  if (target.kind === "player") {
    dmg *= damageTakenMul(state);
  } else if (isHostile(target)) {
    dmg *= playerDamageMul(state);
    if (state.skills.grip >= 3 && state.party.active.length) {
      dmg *= 1.1; // Party Link
    }
  }

  const before = target.hp;
  target.hp -= dmg;
  target.flash = 0.14;
  const n = normalize(target.x - from.x, target.y - from.y);
  const knockPower =
    opts?.source === "vehicle" ? 280 : opts?.source === "explosion" ? 320 : 160;
  if (!target.launched) {
    target.vx += n.x * knockPower;
    target.vy += n.y * knockPower;
    target.knock = opts?.source === "vehicle" ? 0.35 : 0.18;
  }
  pushFloat(state, target.x, target.y - 20, `-${Math.round(dmg)}`, "#ff8888");
  state.shake = Math.min(14, state.shake + (opts?.source === "explosion" ? 8 : 4));

  const removedFrac = 1 - target.hp / target.maxHp;
  if (
    isHostile(target) &&
    !target.dead &&
    target.hp > 0 &&
    removedFrac >= yeetThreshold(state) &&
    !target.launched &&
    opts?.source !== "impact" &&
    target.archetype !== "crown_boss"
  ) {
    launchEnemy(state, target, from);
  } else if (
    isHostile(target) &&
    !target.dead &&
    target.hp > 0 &&
    before - target.hp >= target.maxHp * 0.35 &&
    opts?.source === "vehicle"
  ) {
    target.vx += n.x * 120;
    target.vy += n.y * 120;
  }

  if (target.hp <= 0) {
    target.dead = true;
    target.hp = 0;
    target.launched = false;
    if (isHostile(target)) onHostileKill(state, target);
    if (target.kind === "player") {
      state.phase = "dead";
      state.message = "The King is down. Seriousness laughs. Retry.";
    }
  }
}

function playerAttack(state: GameState) {
  if (state.inVehicleId) {
    fireVehicleWeapon(state);
    return;
  }
  const p = state.player;
  if (p.attackCd > 0 || p.dead) return;
  // Serious status slows attack CD recovery via higher base CD
  p.attackCd = state.statuses.serious > 0 ? 0.4 : 0.32;
  const range = 50;
  let hit = false;
  for (const e of state.entities) {
    if (!isHostile(e)) continue;
    if (dist(p, e) <= range + e.radius) {
      damageEntity(state, e, p.damage, p, { source: "melee" });
      hit = true;
    }
  }
  const dir = { x: Math.cos(p.facing), y: Math.sin(p.facing) };
  state.projectiles.push({
    id: uid(state, "shot"),
    x: p.x + dir.x * 20,
    y: p.y + dir.y * 20,
    vx: dir.x * 420,
    vy: dir.y * 420,
    life: 0.22,
    damage: 8,
    radius: 10,
    fromPlayer: true,
    kind: "tongue",
  });
  // Stink bolt at stink rank 2+
  if (state.skills.stink >= 2) {
    state.projectiles.push({
      id: uid(state, "stink"),
      x: p.x + dir.x * 24,
      y: p.y + dir.y * 24,
      vx: dir.x * 380,
      vy: dir.y * 380,
      life: 0.55,
      damage: 12 + state.skills.stink * 2,
      radius: 11,
      fromPlayer: true,
      kind: "stink_bolt",
    });
  }
  if (!hit) state.shake = Math.max(state.shake, 2);
}

function tryJump(state: GameState) {
  if (state.inVehicleId) return;
  const p = state.player;
  if (p.dead) return;
  if (p.onGround === false && (p.jumpZ ?? 0) > 2) return;
  p.jumpVz = jumpVelocity(state);
  p.onGround = false;
  p.jumpZ = Math.max(p.jumpZ ?? 0, 1);
  pushFloat(state, p.x, p.y - 10, "hop", "#7dffb0");
  // hop clears serious stacks a bit
  if (state.statuses.serious > 0) {
    state.statuses.serious = Math.max(0, state.statuses.serious - 1.2);
  }
}

function stepJump(state: GameState, p: Entity, dt: number) {
  p.jumpZ = p.jumpZ ?? 0;
  p.jumpVz = p.jumpVz ?? 0;
  if (p.onGround !== false && p.jumpZ <= 0 && p.jumpVz === 0) {
    p.onGround = true;
    p.jumpZ = 0;
    return;
  }
  p.jumpVz -= JUMP_GRAVITY * dt;
  p.jumpZ += p.jumpVz * dt;
  if (p.jumpZ <= 0) {
    p.jumpZ = 0;
    p.jumpVz = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }
}

function fireVehicleWeapon(state: GameState) {
  const v = state.vehicles.find((x) => x.id === state.inVehicleId);
  if (!v || (v.attackCd ?? 0) > 0) return;
  const mods = v.mods || [];
  if (!mods.includes("stink_turret")) {
    state.message = "No turret — install Stink Turret or ram them";
    state.messageTimer = 1.4;
    return;
  }
  v.attackCd = 0.28;
  const f = forwardFromYaw(v.yaw ?? 0);
  state.projectiles.push({
    id: uid(state, "turret"),
    x: v.x + f.x * 36,
    y: v.y + f.y * 36,
    vx: f.x * 520,
    vy: f.y * 520,
    life: 0.9,
    damage: 18,
    radius: 12,
    fromPlayer: true,
    kind: "stink_bolt",
  });
  state.shake = Math.max(state.shake, 3);
}

function startDialogue(state: GameState, lines: DialogueLine[]) {
  state.dialogue = lines;
  state.dialogueIndex = 0;
  state.phase = "dialogue";
}

function joinParty(state: GameState, id: CompanionId) {
  if (state.party.active.includes(id) || state.party.reserve.includes(id)) return;
  // max 2 active + familiars separate
  const isFamiliar = id === "trashcoon" || id === "hopbun";
  if (!isFamiliar && state.party.active.filter((c) => c !== "trashcoon" && c !== "hopbun").length >= 2) {
    state.party.reserve.push(id);
    state.message = `${id} waits in reserve — swap at shrine later`;
    state.messageTimer = 3;
    return;
  }
  state.party.active.push(id);
  state.skills.loyalty[id] = state.skills.loyalty[id] ?? 0;
  // remove recruit NPC, spawn follower
  state.entities = state.entities.filter((e) => !(e.kind === "npc" && e.companionId === id));
  state.entities.push(createPartyMember(id, state.player.x + 36, state.player.y + 20));
  if (id === "sir_grip") {
    state.quest.sirGripJoined = true;
    state.quest.rtardiaKnights = true;
    pushFloat(state, state.player.x, state.player.y - 40, "FOR RTARDIA", "#e8c547");
  }
  state.message = `${id === "sir_grip" ? "Sir Grip" : id} joined the adventure!`;
  state.messageTimer = 3.5;
}

export function spendSkillPoint(state: GameState, pillar: SkillPillar): boolean {
  if (state.skills.skillPoints <= 0) return false;
  if (state.skills[pillar] >= 5) return false;
  state.skills[pillar] += 1;
  state.skills.skillPoints -= 1;
  state.message = `${pillar.toUpperCase()} rank ${state.skills[pillar]}`;
  state.messageTimer = 2;
  return true;
}

export function interact(state: GameState) {
  if (state.phase === "dialogue") {
    state.dialogueIndex += 1;
    if (state.dialogueIndex >= state.dialogue.length) {
      const last = state.dialogue[state.dialogue.length - 1];
      if (
        last?.speaker === "Marshal Ribbit" &&
        state.quest.mudlingsKilled >= state.quest.mudlingsRequired &&
        !state.quest.turnedIn
      ) {
        state.quest.turnedIn = true;
        state.quest.goddardUnlocked = true;
        state.goddard = createGoddard(state.player.x + 40, state.player.y);
        if (!state.party.active.includes("goddard")) state.party.active.push("goddard");
        for (const m of ["stink_turret", "spike_bumper", "turbo_wheels"] as VehicleModId[]) {
          if (!state.vehicleGarage.includes(m)) state.vehicleGarage.push(m);
        }
        for (const v of state.vehicles) {
          v.mods = v.mods || [];
          if (!v.mods.includes("stink_turret")) v.mods.push("stink_turret");
          if (!v.mods.includes("spike_bumper")) v.mods.push("spike_bumper");
        }
        state.skills.skillPoints += 1;
        state.phase = "victory";
        state.message = "King's Protocol: Goddard + garage mods unlocked!";
        state.messageTimer = 4;
      } else if (last?.speaker === "Sir Grip" && !state.quest.sirGripJoined) {
        if (state.quest.seriousnessKilled >= 3 || state.quest.rtardiaKnights) {
          joinParty(state, "sir_grip");
        }
        state.phase = state.interiorId ? "interior" : "playing";
      } else if (last?.speaker === "Simona Chill") {
        state.skills.skillPoints += 1;
        state.skills.headband = Math.min(5, state.skills.headband + 0);
        if (!state.inventory.includes("Funyun")) state.inventory.push("Funyun");
        state.message = "Simona chill vibes — +1 skill point + Funyun";
        state.messageTimer = 3;
        state.phase = "playing";
      } else {
        state.phase = state.interiorId ? "interior" : "playing";
      }
      state.dialogue = [];
      state.dialogueIndex = 0;
    }
    return;
  }

  if (state.phase !== "playing" && state.phase !== "interior") return;

  if (state.interiorId) {
    // shrine skill spend when inside shrine
    if (state.interiorLabel.includes("Shrine") && state.skills.skillPoints > 0) {
      // cycle spend: stink → grip → headband
      const order: SkillPillar[] = ["stink", "grip", "headband"];
      for (const p of order) {
        if (state.skills[p] < 5) {
          spendSkillPoint(state, p);
          return;
        }
      }
    }
    if (state.player.y > WORLD_SIZE * 0.72) {
      exitInterior(state);
      return;
    }
  }

  if (!state.inVehicleId) {
    for (const v of state.vehicles) {
      if (dist(state.player, v) < v.radius + 48) {
        enterVehicle(state, v);
        return;
      }
    }
  } else {
    exitVehicle(state);
    return;
  }

  if (!state.interiorId) {
    for (const b of state.buildings) {
      const doorX = b.x;
      const doorY = b.y + b.h / 2;
      if (dist(state.player, { x: doorX, y: doorY }) < 40) {
        enterBuilding(state, b);
        return;
      }
    }
  }

  for (const p of state.portals) {
    if (dist(state.player, p) < p.radius + 10) {
      travelPortal(state, p.targetWorld, p.targetX, p.targetY);
      return;
    }
  }

  let best: Entity | null = null;
  let bestD = 56;
  for (const e of state.entities) {
    if (e.kind !== "npc" && e.kind !== "plank") continue;
    const d = dist(state.player, e);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (best) {
    if (best.kind === "plank") state.quest.plankConsulted = true;
    const id = best.kind === "plank" ? "plank" : best.npcId || "plank";
    startDialogue(state, dialogueFor(id, state.quest, state.skills));
  }
}

function enterVehicle(state: GameState, v: Entity) {
  state.inVehicleId = v.id;
  state.player.x = v.x;
  state.player.y = v.y;
  state.player.jumpZ = 0;
  state.player.jumpVz = 0;
  state.player.onGround = true;
  state.camOrbit = 0;
  state.camYaw = v.yaw ?? 0;
  state.camManual = 0;
  const mods = (v.mods || []).length;
  state.message = `Driving ${v.name}${mods ? ` · ${mods} mods` : ""} — stick/W drive · Q/E cam · F exit`;
  state.messageTimer = 3;
}

function exitVehicle(state: GameState) {
  const v = state.vehicles.find((x) => x.id === state.inVehicleId);
  if (v) {
    const f = forwardFromYaw(v.yaw || 0);
    const side = 40;
    const nx = v.x - f.y * side;
    const ny = v.y + f.x * side;
    if (canStand(state, nx, ny, state.player.radius)) {
      state.player.x = nx;
      state.player.y = ny;
    } else {
      state.player.x = v.x + 30;
      state.player.y = v.y + 30;
    }
    v.driveSpeed = 0;
  }
  state.inVehicleId = null;
  state.player.jumpZ = 0;
  state.player.jumpVz = 0;
  state.player.onGround = true;
  if (v) state.camYaw = v.yaw ?? state.camYaw;
  state.camOrbit = 0;
  state.message = "On foot — stick/WASD move · Q/E cam · Space hop · R bash";
  state.messageTimer = 1.5;
}

function enterBuilding(state: GameState, b: Building) {
  state.interiorId = b.id;
  state.interiorLabel = b.name;
  state.phase = "interior";
  state.player.x = WORLD_SIZE * 0.5;
  state.player.y = WORLD_SIZE * 0.65;
  state.player.jumpZ = 0;
  state.player.jumpVz = 0;
  state.player.onGround = true;
  state.inVehicleId = null;
  state.message = b.name.includes("Shrine")
    ? `Entered ${b.name} — F spends skill points · south exits`
    : `Entered ${b.name} — south / F to exit`;
  state.messageTimer = 2.8;
}

function exitInterior(state: GameState) {
  const b = state.buildings.find((x) => x.id === state.interiorId);
  state.interiorId = null;
  state.interiorLabel = "";
  state.phase = "playing";
  if (b) {
    state.player.x = b.x;
    state.player.y = b.y + b.h / 2 + 30;
  }
  state.message = "Back outside, Your Majesty";
  state.messageTimer = 1.4;
}

function travelPortal(state: GameState, world: WorldId, x: number, y: number) {
  loadWorld(state, world, x, y);
  state.phase = "playing";
}

function hasMod(v: Entity, m: VehicleModId) {
  return (v.mods || []).includes(m);
}

function stepCameraOrbit(state: GameState, dt: number) {
  const keys = state.keys;
  const camSense = state.controls.camSense || 1;
  const invCam = state.controls.invertCamX ? -1 : 1;
  let orbit = 0;
  if (keys.has("KeyQ") || keys.has("Comma")) orbit += 1;
  if (keys.has("KeyE") || keys.has("Period")) orbit -= 1;
  orbit *= invCam;
  if (orbit !== 0) {
    if (state.inVehicleId) {
      state.camOrbit += orbit * 2.8 * camSense * dt;
    } else {
      state.camYaw += orbit * 2.8 * camSense * dt;
    }
    state.camManual = 8;
  }
  if (keys.has("PageUp") || keys.has("Home")) {
    state.camPitch = Math.min(1.35, state.camPitch + 1.1 * dt);
    state.camManual = 8;
  }
  if (keys.has("PageDown") || keys.has("End")) {
    state.camPitch = Math.max(-0.2, state.camPitch - 1.1 * dt);
    state.camManual = 8;
  }
  if (state.camManual > 0) {
    state.camManual = Math.max(0, state.camManual - dt);
  } else if (!state.camDragging) {
    if (state.inVehicleId) {
      // soft return free-look around vehicle only
      state.camOrbit *= 1 - Math.min(0.5, 0.35 * dt);
      if (Math.abs(state.camOrbit) < 0.015) state.camOrbit = 0;
    }
    // on foot: DO NOT auto-spin camYaw toward facing (that caused the glitch)
    const targetPitch = state.inVehicleId ? 0.18 : 0.12;
    state.camPitch += (targetPitch - state.camPitch) * Math.min(1, 0.4 * dt);
  }
}

/**
 * Screen axes from STABLE camera yaw — never from live facing.
 * On foot: camYaw. In vehicle: vehicle yaw + camOrbit free-look.
 */
function screenAxes(state: GameState): { fx: number; fy: number; rx: number; ry: number } {
  let h = state.camYaw;
  if (state.inVehicleId) {
    const v = state.vehicles.find((x) => x.id === state.inVehicleId);
    h = (v?.yaw ?? 0) + state.camOrbit;
  }
  const fx = Math.sin(h);
  const fy = Math.cos(h);
  // screen-right when cam looks along F (h=0 → +Y / into scene): right = +X
  const rx = Math.cos(h);
  const ry = -Math.sin(h);
  return { fx, fy, rx, ry };
}

function readMoveAxes(state: GameState): { sx: number; sy: number } {
  let sx = 0;
  let sy = 0;
  const keys = state.keys;
  const c = state.controls;
  // telepathy joke status still flips briefly
  const tele = state.statuses.telepathy > 0 ? -1 : 1;
  const invX = (c.invertMoveX ? -1 : 1) * tele;
  const invY = c.invertMoveY ? -1 : 1;

  if (keys.has("KeyW") || keys.has("ArrowUp")) sy += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) sy -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) sx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) sx += 1;

  // stick: x right, y down → forward = -y
  if (state.stick.active) {
    const dead = Math.max(0.04, Math.min(0.4, c.stickDeadzone));
    const mag = Math.hypot(state.stick.x, state.stick.y);
    if (mag > dead) {
      const t = Math.min(1, (mag - dead) / (1 - dead));
      const nx = (state.stick.x / mag) * t;
      const ny = (state.stick.y / mag) * t;
      sx = nx;
      sy = -ny;
    }
  }

  sx *= invX;
  sy *= invY;

  const len = Math.hypot(sx, sy);
  if (len > 1) {
    sx /= len;
    sy /= len;
  }
  return { sx, sy };
}

function stepVehicle(state: GameState, dt: number) {
  const v = state.vehicles.find((x) => x.id === state.inVehicleId);
  if (!v) {
    state.inVehicleId = null;
    return;
  }
  if (v.attackCd > 0) v.attackCd -= dt;

  const keys = state.keys;
  const c = state.controls;
  const tele = state.statuses.telepathy > 0 ? -1 : 1;
  // Player-visible: A / stick-left = nose left. Basis: +steer decreases yaw.
  const invSteer = (c.invertSteer ? -1 : 1) * tele;
  const invY = c.invertMoveY ? -1 : 1;

  let steer = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) steer -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) steer += 1;

  let throttle = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) throttle += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) throttle -= 1;

  if (state.stick.active) {
    const dead = Math.max(0.04, Math.min(0.4, c.stickDeadzone));
    const sm = Math.hypot(state.stick.x, state.stick.y);
    if (sm > dead) {
      const t = Math.min(1, (sm - dead) / (1 - dead));
      throttle = (-state.stick.y / sm) * t;
      steer = (state.stick.x / sm) * t;
      if (Math.abs(steer) > 0.12) {
        steer = Math.sign(steer) * Math.min(1, Math.abs(steer) * 1.2);
      }
    }
  }
  steer *= invSteer;
  throttle *= invY;

  const turbo = hasMod(v, "turbo_wheels") ? 1.28 : 1;
  const grip = (hasMod(v, "grip_tires") ? 1.2 : 1) * (state.skills.grip >= 4 ? 1.1 : 1);
  const maxSp = v.speed * turbo * 1.05;
  const accel = maxSp * 3.2;
  v.driveSpeed = v.driveSpeed ?? 0;
  v.yaw = v.yaw ?? 0;
  v.driveSpeed += throttle * accel * dt;
  v.driveSpeed *= 1 - Math.min(0.9, 1.1 * dt);
  if (Math.abs(throttle) < 0.05) v.driveSpeed *= 1 - Math.min(0.9, 2.4 * dt);
  v.driveSpeed = Math.max(-maxSp * 0.5, Math.min(maxSp, v.driveSpeed));

  const sp = Math.abs(v.driveSpeed);
  // turn well even when slow — arcade kart feel
  const speedFactor = Math.max(0.55, Math.min(1, sp / (maxSp * 0.28 + 1)));
  const reverse = v.driveSpeed >= 0 ? 1 : -1;
  const turnRate =
    (v.vehicleKind === "stinkbike" ? 3.4 : v.vehicleKind === "mudkart" ? 2.85 : 2.0) * grip;
  v.yaw += steer * turnRate * speedFactor * reverse * dt;

  const f = forwardFromYaw(v.yaw);
  const nx = v.x + f.x * v.driveSpeed * dt;
  const ny = v.y + f.y * v.driveSpeed * dt;

  const water = sampleWater(state.worldId, nx, ny);
  if (v.vehicleKind === "lilybarge") {
    v.x = Math.max(40, Math.min(WORLD_SIZE - 40, nx));
    v.y = Math.max(40, Math.min(WORLD_SIZE - 40, ny));
  } else {
    const ok = !water && canStand(state, nx, ny, v.radius * 0.5, { vehicle: true });
    if (ok) {
      v.x = nx;
      v.y = ny;
    } else if (!water && canStand(state, nx, v.y, v.radius * 0.5, { vehicle: true })) {
      v.x = nx;
      v.driveSpeed *= 0.9;
    } else if (!water && canStand(state, v.x, ny, v.radius * 0.5, { vehicle: true })) {
      v.y = ny;
      v.driveSpeed *= 0.9;
    } else {
      if (sp > 100) {
        spawnExplosion(state, v.x + f.x * 20, v.y + f.y * 20, 24, "#ffaa44");
        state.shake = Math.min(12, state.shake + 4);
      }
      v.driveSpeed *= 0.55;
    }
  }

  if (isOnRoad(state.worldId, v.x, v.y) && v.vehicleKind !== "lilybarge") {
    v.driveSpeed *= 1 + 0.12 * dt;
  }

  state.player.x = v.x;
  state.player.y = v.y;
  state.player.facing = Math.atan2(f.y, f.x);
  state.player.vx = f.x * v.driveSpeed;
  state.player.vy = f.y * v.driveSpeed;
  state.player.jumpZ = 0;
  state.player.onGround = true;

  if (sp > 45) {
    const ramDmg =
      (14 + sp * 0.06) *
      (hasMod(v, "spike_bumper") ? 1.45 : 1) *
      (hasMod(v, "crown_plating") ? 1.1 : 1);
    for (const e of state.entities) {
      if (!isHostile(e) || e.launched) continue;
      if (dist(v, e) < v.radius + e.radius + 6) {
        damageEntity(state, e, ramDmg * dt * 8, v, { source: "vehicle" });
        const n = normalize(e.x - v.x, e.y - v.y);
        e.x += n.x * 50 * dt * 8;
        e.y += n.y * 50 * dt * 8;
        v.driveSpeed *= hasMod(v, "spike_bumper") ? 0.96 : 0.9;
        if (hasMod(v, "laugh_exhaust") && Math.random() < 0.08) {
          pushFloat(state, v.x, v.y - 10, "heh", "#7dffb0");
        }
      }
    }
  }

  if (keys.has("Space")) fireVehicleWeapon(state);
}

function stepOnFoot(state: GameState, dt: number) {
  const p = state.player;
  const keys = state.keys;
  const { sx, sy } = readMoveAxes(state);
  const { fx, fy, rx, ry } = screenAxes(state);

  // world velocity from screen axes (camera-relative)
  let wx = rx * sx + fx * sy;
  let wy = ry * sx + fy * sy;

  // mouse click-to-walk only when stick idle
  if (
    !state.stick.active &&
    state.pointer.down &&
    !state.camDragging &&
    Math.hypot(sx, sy) < 0.05
  ) {
    const dx = state.pointer.worldX - p.x;
    const dy = state.pointer.worldY - p.y;
    if (Math.hypot(dx, dy) > 18) {
      const n = normalize(dx, dy);
      wx = n.x;
      wy = n.y;
    }
  }

  if (keys.has("Space") || keys.has("KeyJ")) {
    if (p.onGround !== false && (p.jumpZ ?? 0) <= 0) tryJump(state);
  }
  stepJump(state, p, dt);

  const onionSlow = state.statuses.onion > 0 ? 0.88 : 1;
  const len = Math.hypot(wx, wy);
  if (len > 0.05) {
    const n = normalize(wx, wy);
    const sp =
      p.speed *
      1.22 *
      onionSlow *
      (state.controls.moveSense || 1) *
      (isOnRoad(state.worldId, p.x, p.y) && !state.interiorId ? 1.18 : 1) *
      ((p.jumpZ ?? 0) > 4 ? 1.06 : 1) *
      Math.min(1, len);
    tryMove(state, p, p.x + n.x * sp * dt, p.y + n.y * sp * dt);
    p.facing = Math.atan2(n.y, n.x);
    p.vx = n.x * sp;
    p.vy = n.y * sp;
  } else {
    p.vx *= 0.75;
    p.vy *= 0.75;
  }

  for (const e of state.entities) {
    if (!isHostile(e) || e.launched) continue;
    if ((p.jumpZ ?? 0) > 36) continue;
    const d = dist(p, e);
    const min = p.radius + e.radius;
    if (d < min && d > 0.1) {
      const n = normalize(p.x - e.x, p.y - e.y);
      const push = (min - d) * 0.22;
      const nx = p.x + n.x * push;
      const ny = p.y + n.y * push;
      if (canStand(state, nx, ny, p.radius * 0.6, { airZ: p.jumpZ ?? 0 })) {
        p.x = nx;
        p.y = ny;
      }
    }
  }

  if (keys.has("KeyR") || keys.has("KeyX") || keys.has("KeyK")) {
    playerAttack(state);
  }
}

function stepProjectiles(state: GameState, dt: number) {
  for (const pr of state.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;

    if (pr.fromPlayer) {
      for (const e of state.entities) {
        if (!isHostile(e)) continue;
        if (dist(pr, e) < pr.radius + e.radius) {
          damageEntity(state, e, pr.damage, pr, { source: "projectile" });
          if (pr.kind === "stink_bolt") {
            spawnExplosion(state, pr.x, pr.y, 32, "#a0ff60");
          }
          pr.life = 0;
          break;
        }
      }
    } else {
      const p = state.player;
      if (
        !state.inVehicleId &&
        (p.jumpZ ?? 0) < 20 &&
        dist(pr, p) < pr.radius + p.radius
      ) {
        damageEntity(state, p, pr.damage, pr, { source: "projectile" });
        pr.life = 0;
      }
    }

    if (pr.life > 0) {
      for (const prop of state.props) {
        if (!propIsSolid(prop)) continue;
        if (dist(pr, prop) < propRadius(prop) * 0.7) {
          if (pr.kind === "stink_bolt") spawnExplosion(state, pr.x, pr.y, 28, "#ffaa44");
          pr.life = 0;
          break;
        }
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);
}

function stepExplosions(state: GameState, dt: number) {
  for (const ex of state.explosions) {
    ex.life -= dt;
  }
  state.explosions = state.explosions.filter((e) => e.life > 0);
}

function stepLaunched(state: GameState, e: Entity, dt: number) {
  if (!e.launched) return;
  e.launchTimer = (e.launchTimer ?? 0) - dt;
  e.launchHeight = Math.sin(Math.min(1, 1 - (e.launchTimer ?? 0) / 0.85) * Math.PI) * 55;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.vx *= 1 - Math.min(0.95, 1.2 * dt);
  e.vy *= 1 - Math.min(0.95, 1.2 * dt);
  e.x = Math.max(30, Math.min(WORLD_SIZE - 30, e.x));
  e.y = Math.max(30, Math.min(WORLD_SIZE - 30, e.y));

  if ((e.launchTimer ?? 0) <= 0) {
    e.launched = false;
    e.launchHeight = 0;
    e.vx *= 0.2;
    e.vy *= 0.2;
    e.stunTimer = 0.9;
    const impact = e.maxHp * 0.05;
    e.hp -= impact;
    pushFloat(state, e.x, e.y - 24, `IMPACT -${Math.round(impact)}`, "#ffaa66");
    spawnExplosion(state, e.x, e.y, 30, "#ffcc66");
    if (e.hp <= 0) {
      e.dead = true;
      e.hp = 0;
      if (isHostile(e)) onHostileKill(state, e);
    }
  }
}

function stepCrownBoss(state: GameState, e: Entity, dt: number) {
  const p = state.player;
  const d = dist(e, p);
  const hpFrac = e.hp / e.maxHp;
  // phases by HP
  if (hpFrac > 0.66) e.bossPhase = 1;
  else if (hpFrac > 0.33) e.bossPhase = 2;
  else e.bossPhase = 3;

  if (d < 320 && d > 30) {
    const n = normalize(p.x - e.x, p.y - e.y);
    tryMove(state, e, e.x + n.x * e.speed * dt, e.y + n.y * e.speed * dt);
    e.facing = Math.atan2(n.y, n.x);
  }

  if (e.attackCd > 0) return;
  if (d > 360) return;

  if (e.bossPhase === 1) {
    // Lecture wave — paper projectiles
    e.attackCd = 1.1;
    const n = normalize(p.x - e.x, p.y - e.y);
    for (let i = -1; i <= 1; i++) {
      const ang = Math.atan2(n.y, n.x) + i * 0.35;
      state.projectiles.push({
        id: uid(state, "lecture"),
        x: e.x,
        y: e.y,
        vx: Math.cos(ang) * 180,
        vy: Math.sin(ang) * 180,
        life: 1.4,
        damage: 8,
        radius: 12,
        fromPlayer: false,
        kind: "lecture",
      });
    }
    pushFloat(state, e.x, e.y - 40, "LECTURE", "#aaa");
  } else if (e.bossPhase === 2) {
    e.attackCd = 2.2;
    // summon drones
    for (let i = 0; i < 2; i++) {
      const aliveDrones = state.entities.filter(
        (x) => x.archetype === "npc_drone" && !x.dead && x.id.startsWith("crown-drone"),
      ).length;
      if (aliveDrones >= 4) break;
      state.entities.push({
        id: uid(state, "crown-drone"),
        kind: "seriousness",
        name: "NPC Drone",
        x: e.x + (i === 0 ? -50 : 50),
        y: e.y + 30,
        vx: 0,
        vy: 0,
        hp: 30,
        maxHp: 30,
        radius: 11,
        facing: 0,
        attackCd: 0.5,
        flash: 0,
        dead: false,
        color: "#7a7a80",
        speed: 90,
        damage: 7,
        knock: 0,
        solid: true,
        archetype: "npc_drone",
        tier: "B",
      });
    }
    pushFloat(state, e.x, e.y - 40, "DRONES", "#888");
    state.message = "Crown summons NPC Drones — YEET them";
    state.messageTimer = 2;
  } else {
    // slam AOE
    e.attackCd = 1.8;
    spawnExplosion(state, e.x, e.y, 90, "#4a4060");
    if (d < 100 && !state.inVehicleId && (p.jumpZ ?? 0) < 30) {
      damageEntity(state, p, 22, e, { source: "explosion" });
      state.statuses.serious = Math.max(state.statuses.serious, 4);
    }
    pushFloat(state, e.x, e.y - 50, "Closed? Like sown shut?", "#e8c547");
    state.shake = Math.min(16, state.shake + 10);
  }
}

function stepPartyFollow(state: GameState, dt: number) {
  for (const e of state.entities) {
    if (e.kind !== "party" && e.kind !== "familiar") continue;
    if (e.dead) continue;
    if (e.flash > 0) e.flash -= dt;
    if (e.attackCd > 0) e.attackCd -= dt;

    const p = state.player;
    const d = dist(e, p);
    const followDist = e.kind === "familiar" ? 28 : 48;
    if (d > followDist) {
      const n = normalize(p.x - e.x, p.y - e.y);
      tryMove(state, e, e.x + n.x * e.speed * dt, e.y + n.y * e.speed * dt);
      e.facing = Math.atan2(n.y, n.x);
      e.vx = n.x * e.speed;
      e.vy = n.y * e.speed;
    } else {
      e.vx *= 0.8;
      e.vy *= 0.8;
    }

    // assist attack
    const prey = nearestHostile(state, e);
    if (prey && dist(e, prey) < 48 && e.attackCd <= 0) {
      e.attackCd = e.companionId === "sir_grip" ? 0.55 : 0.7;
      const dmg = e.damage * (state.skills.grip >= 3 ? 1.1 : 1);
      damageEntity(state, prey, dmg, e, { source: "melee" });
      if (e.companionId === "sir_grip" && Math.random() < 0.15) {
        pushFloat(state, e.x, e.y - 30, "FOR RTARDIA", "#e8c547");
      }
    }
  }
}

function stepStatuses(state: GameState, dt: number) {
  const s = state.statuses;
  if (s.bald > 0) s.bald = Math.max(0, s.bald - dt);
  if (s.onion > 0) s.onion = Math.max(0, s.onion - dt);
  if (s.serious > 0) s.serious = Math.max(0, s.serious - dt);
  if (s.telepathy > 0) s.telepathy = Math.max(0, s.telepathy - dt);
}

export function step(state: GameState, dt: number) {
  if (state.phase === "title" || state.phase === "dead") return;
  if (state.phase === "dialogue" || state.phase === "victory") {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);
    if (state.messageTimer > 0) state.messageTimer -= dt;
    stepExplosions(state, dt);
    return;
  }

  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 18);
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.player.attackCd > 0) state.player.attackCd -= dt;
  if (state.player.flash > 0) state.player.flash -= dt;

  stepStatuses(state, dt);

  const keys = state.keys;
  if (keys.has("BracketLeft") || keys.has("Minus") || keys.has("NumpadSubtract")) {
    state.zoom = Math.min(4.5, state.zoom + dt * 1.4);
  }
  if (keys.has("BracketRight") || keys.has("Equal") || keys.has("NumpadAdd")) {
    state.zoom = Math.max(0.4, state.zoom - dt * 1.4);
  }

  stepCameraOrbit(state, dt);

  if (state.inVehicleId) stepVehicle(state, dt);
  else stepOnFoot(state, dt);

  for (const e of state.entities) {
    if (e.flash > 0) e.flash -= dt;
    if (e.attackCd > 0) e.attackCd -= dt;

    if (e.launched) {
      stepLaunched(state, e, dt);
      continue;
    }

    if ((e.stunTimer ?? 0) > 0) {
      e.stunTimer = (e.stunTimer ?? 0) - dt;
      e.vx *= 0.9;
      e.vy *= 0.9;
      continue;
    }

    if (e.knock > 0) {
      e.knock -= dt;
      tryMove(state, e, e.x + e.vx * dt, e.y + e.vy * dt);
      e.vx *= 0.9;
      e.vy *= 0.9;
      continue;
    }

    if (e.kind === "party" || e.kind === "familiar") continue;
    if (!isHostile(e) || e.dead || state.interiorId) continue;

    if (e.archetype === "crown_boss") {
      stepCrownBoss(state, e, dt);
      continue;
    }

    const p = state.player;
    const d = dist(e, p);
    if (d < 280 && d > 20) {
      const n = normalize(p.x - e.x, p.y - e.y);
      tryMove(state, e, e.x + n.x * e.speed * dt, e.y + n.y * e.speed * dt);
      e.facing = Math.atan2(n.y, n.x);
      e.vx = n.x * e.speed;
      e.vy = n.y * e.speed;
    }
    if (
      d < e.radius + p.radius + 6 &&
      e.attackCd <= 0 &&
      !state.inVehicleId &&
      (p.jumpZ ?? 0) < 24
    ) {
      e.attackCd = 0.95;
      damageEntity(state, p, e.damage, e, { source: "melee" });
      applyStatusFromHit(state, p, e);
      state.hpFlash = 0.2;
    }
    // ranged spit / paper
    if (d < 180 && d > 50 && e.attackCd <= 0 && Math.random() < 0.004) {
      e.attackCd = 1.4;
      const n = normalize(p.x - e.x, p.y - e.y);
      const kind =
        e.archetype === "clerk" || e.archetype === "auditor"
          ? "paper"
          : e.archetype === "mud_mage"
            ? "stink_bolt"
            : "mud_spit";
      state.projectiles.push({
        id: uid(state, "spit"),
        x: e.x,
        y: e.y,
        vx: n.x * (kind === "stink_bolt" ? 240 : 200),
        vy: n.y * (kind === "stink_bolt" ? 240 : 200),
        life: 1.1,
        damage: kind === "paper" ? 7 : 6,
        radius: 10,
        fromPlayer: false,
        kind: kind === "stink_bolt" ? "mud_spit" : kind === "paper" ? "paper" : "mud_spit",
      });
    }
  }

  stepPartyFollow(state, dt);

  if (state.goddard && !state.goddard.dead && state.quest.goddardUnlocked) {
    const g = state.goddard;
    const p = state.player;
    const d = dist(g, p);
    if (d > 40) {
      const n = normalize(p.x - g.x, p.y - g.y);
      tryMove(state, g, g.x + n.x * g.speed * dt, g.y + n.y * g.speed * dt);
      g.facing = Math.atan2(n.y, n.x);
    }
    const prey = nearestHostile(state, g);
    if (prey && dist(g, prey) < 42 && (g.attackCd ?? 0) <= 0) {
      g.attackCd = 0.5;
      damageEntity(state, prey, g.damage, g, { source: "melee" });
    }
    if ((g.attackCd ?? 0) > 0) g.attackCd -= dt;
    if (g.flash > 0) g.flash -= dt;
  }

  stepProjectiles(state, dt);
  stepExplosions(state, dt);

  for (const f of state.floating) {
    f.life -= dt;
    f.y -= 30 * dt;
  }
  state.floating = state.floating.filter((f) => f.life > 0);

  state.camera.x += (state.player.x - state.camera.x) * Math.min(1, dt * 6);
  state.camera.y += (state.player.y - state.camera.y) * Math.min(1, dt * 6);
  if (state.hpFlash > 0) state.hpFlash -= dt;
}

function nearestHostile(state: GameState, from: { x: number; y: number }): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  for (const e of state.entities) {
    if (!isHostile(e)) continue;
    const d = dist(from, e);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

export function startGame(state: GameState) {
  // apply class pick from title
  const cls = state.pendingClass;
  if (cls === "knight") {
    state.skills.grip = Math.max(state.skills.grip, 2);
  } else if (cls === "tongue") {
    state.skills.stink = Math.max(state.skills.stink, 2);
  } else if (cls === "mystic") {
    state.skills.headband = Math.max(state.skills.headband, 2);
  } else if (cls === "moms_favorite") {
    state.skills.headband = Math.max(state.skills.headband, 2);
  }
  state.skills.classId = cls;
  state.phase = "playing";
  state.camOrbit = 0;
  // look "north" (+Y) at spawn — stable, not tied to facing spin
  state.camYaw = 0;
  state.camPitch = 0.12;
  state.zoom = Math.max(state.zoom, 1.35);
  state.message =
    "Stick/WASD = camera-relative · −/+ zoom · Q/E cam · Space jump · R bash · F use";
  state.messageTimer = 4.5;
}

export function restartGame(state: GameState) {
  const saved = state.controls;
  const next = createInitialState();
  Object.assign(state, next);
  state.keys = new Set();
  state.stick = { x: 0, y: 0, active: false };
  state.controls = { ...saved };
  state.camYaw = 0;
  state.camOrbit = 0;
}

export const TILE = 48;
export const gameMap = { length: 0 };
export function screenToWorld() {
  return { x: 0, y: 0 };
}



const CONTROLS_KEY = "lod-controls-v1";

export function loadControlSettings(): ControlSettings {
  try {
    if (typeof localStorage === "undefined") return { ...DEFAULT_CONTROLS };
    const raw = localStorage.getItem(CONTROLS_KEY);
    if (!raw) return { ...DEFAULT_CONTROLS };
    return { ...DEFAULT_CONTROLS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONTROLS };
  }
}

export function saveControlSettings(c: ControlSettings) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(CONTROLS_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

export function applyControlSettings(state: GameState, partial: Partial<ControlSettings>) {
  state.controls = { ...state.controls, ...partial };
  saveControlSettings(state.controls);
}
