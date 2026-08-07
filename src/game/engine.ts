import {
  createGoddard,
  createInitialState,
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
  DialogueLine,
  Entity,
  Explosion,
  GameState,
  PropSpec,
  VehicleModId,
  WorldId,
} from "./types";
import { forwardFromYaw, propIsSolid, propObstacleHeight } from "./types";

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

function damageEntity(
  state: GameState,
  target: Entity,
  amount: number,
  from: { x: number; y: number },
  opts?: { source?: "melee" | "vehicle" | "projectile" | "impact" | "explosion" },
) {
  if (target.dead || target.kind === "npc" || target.kind === "plank") return;
  if (target.kind === "companion" && opts?.source !== "impact") return;

  const before = target.hp;
  target.hp -= amount;
  target.flash = 0.14;
  const n = normalize(target.x - from.x, target.y - from.y);
  const knockPower =
    opts?.source === "vehicle" ? 280 : opts?.source === "explosion" ? 320 : 160;
  if (!target.launched) {
    target.vx += n.x * knockPower;
    target.vy += n.y * knockPower;
    target.knock = opts?.source === "vehicle" ? 0.35 : 0.18;
  }
  pushFloat(state, target.x, target.y - 20, `-${Math.round(amount)}`, "#ff8888");
  state.shake = Math.min(14, state.shake + (opts?.source === "explosion" ? 8 : 4));

  const removedFrac = 1 - target.hp / target.maxHp;
  if (
    target.kind === "mudling" &&
    !target.dead &&
    target.hp > 0 &&
    removedFrac >= 0.8 &&
    !target.launched &&
    opts?.source !== "impact"
  ) {
    launchEnemy(state, target, from);
  } else if (
    target.kind === "mudling" &&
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
    }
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
  p.attackCd = 0.32;
  const range = 50;
  let hit = false;
  for (const e of state.entities) {
    if (e.kind !== "mudling" || e.dead) continue;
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
  if (!hit) state.shake = Math.max(state.shake, 2);
}

function tryJump(state: GameState) {
  if (state.inVehicleId) return;
  const p = state.player;
  if (p.dead) return;
  if (p.onGround === false && (p.jumpZ ?? 0) > 2) return;
  p.jumpVz = JUMP_VELOCITY;
  p.onGround = false;
  p.jumpZ = Math.max(p.jumpZ ?? 0, 1);
  pushFloat(state, p.x, p.y - 10, "hop", "#7dffb0");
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
        for (const m of ["stink_turret", "spike_bumper", "turbo_wheels"] as VehicleModId[]) {
          if (!state.vehicleGarage.includes(m)) state.vehicleGarage.push(m);
        }
        for (const v of state.vehicles) {
          v.mods = v.mods || [];
          if (!v.mods.includes("stink_turret")) v.mods.push("stink_turret");
          if (!v.mods.includes("spike_bumper")) v.mods.push("spike_bumper");
        }
        state.phase = "victory";
        state.message = "King's Protocol: Goddard + garage mods unlocked!";
        state.messageTimer = 4;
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
    startDialogue(state, dialogueFor(id, state.quest));
  }
}

function enterVehicle(state: GameState, v: Entity) {
  state.inVehicleId = v.id;
  state.player.x = v.x;
  state.player.y = v.y;
  state.player.jumpZ = 0;
  state.player.jumpVz = 0;
  state.player.onGround = true;
  // reset orbit so chase sits behind the nose (not inverted feel)
  state.camOrbit = 0;
  state.camManual = 0;
  const mods = (v.mods || []).length;
  state.message = `Driving ${v.name}${mods ? ` · ${mods} mods` : ""} — W forward · Q/E or drag cam · F exit`;
  state.messageTimer = 3;
}

function exitVehicle(state: GameState) {
  const v = state.vehicles.find((x) => x.id === state.inVehicleId);
  if (v) {
    const f = forwardFromYaw(v.yaw || 0);
    // hop to the left of the vehicle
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
  state.message = "On foot — Space hop · R bash · Q/E rotate cam";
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
  state.message = `Entered ${b.name} — south / F to exit`;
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

/** Camera orbit: Q left, E right, or held via camDragging */
function stepCameraOrbit(state: GameState, dt: number) {
  const keys = state.keys;
  let orbit = 0;
  // Q = orbit left (counter-clockwise around king), E = orbit right
  if (keys.has("KeyQ") || keys.has("Comma")) orbit += 1;
  if (keys.has("KeyE") || keys.has("Period")) orbit -= 1;
  if (orbit !== 0) {
    state.camOrbit += orbit * 2.2 * dt;
    state.camManual = 2.2;
  }
  // pitch with R/F is taken — use PageUp/Down and Home/End
  if (keys.has("PageUp") || keys.has("Home")) {
    state.camPitch = Math.min(1.2, state.camPitch + 1.1 * dt);
    state.camManual = 2.2;
  }
  if (keys.has("PageDown") || keys.has("End")) {
    state.camPitch = Math.max(-0.15, state.camPitch - 1.1 * dt);
    state.camManual = 2.2;
  }
  if (state.camManual > 0) {
    state.camManual = Math.max(0, state.camManual - dt);
  } else if (!state.camDragging) {
    // soft return to chase (behind vehicle / default on foot)
    state.camOrbit *= 1 - Math.min(0.95, 1.4 * dt);
    if (Math.abs(state.camOrbit) < 0.02) state.camOrbit = 0;
    // ease pitch toward vehicle-friendly default
    const targetPitch = state.inVehicleId ? 0.15 : 0.05;
    state.camPitch += (targetPitch - state.camPitch) * Math.min(1, 1.2 * dt);
  }
}

function stepVehicle(state: GameState, dt: number) {
  const v = state.vehicles.find((x) => x.id === state.inVehicleId);
  if (!v) {
    state.inVehicleId = null;
    return;
  }
  if (v.attackCd > 0) v.attackCd -= dt;

  const keys = state.keys;
  // A = left, D = right (when moving forward)
  let steer = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) steer -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) steer += 1;

  let throttle = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) throttle += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) throttle -= 1;

  const turbo = hasMod(v, "turbo_wheels") ? 1.25 : 1;
  const grip = hasMod(v, "grip_tires") ? 1.15 : 1;
  const maxSp = v.speed * turbo;
  const accel = maxSp * 2.5;
  v.driveSpeed = v.driveSpeed ?? 0;
  v.yaw = v.yaw ?? 0;
  v.driveSpeed += throttle * accel * dt;
  v.driveSpeed *= 1 - Math.min(0.95, 1.6 * dt);
  if (!throttle) v.driveSpeed *= 1 - Math.min(0.95, 3.2 * dt);
  v.driveSpeed = Math.max(-maxSp * 0.45, Math.min(maxSp, v.driveSpeed));

  const sp = Math.abs(v.driveSpeed);
  const speedFactor = Math.min(1, sp / (maxSp * 0.35 + 1));
  // reverse gear: flip steer so A still feels left relative to screen/motion
  const reverse = v.driveSpeed >= 0 ? 1 : -1;
  const turnRate =
    (v.vehicleKind === "stinkbike" ? 2.9 : v.vehicleKind === "mudkart" ? 2.25 : 1.65) * grip;
  v.yaw += steer * turnRate * Math.max(0.25, speedFactor) * reverse * dt;

  // Nose matches mesh +Z / game +Y at yaw 0
  const f = forwardFromYaw(v.yaw);
  const nx = v.x + f.x * v.driveSpeed * dt;
  const ny = v.y + f.y * v.driveSpeed * dt;

  const water = sampleWater(state.worldId, nx, ny);
  if (v.vehicleKind === "lilybarge") {
    v.x = Math.max(40, Math.min(WORLD_SIZE - 40, nx));
    v.y = Math.max(40, Math.min(WORLD_SIZE - 40, ny));
  } else {
    const ok = !water && canStand(state, nx, ny, v.radius * 0.55, { vehicle: true });
    if (ok) {
      v.x = nx;
      v.y = ny;
    } else if (!water && canStand(state, nx, v.y, v.radius * 0.55, { vehicle: true })) {
      v.x = nx;
      v.driveSpeed *= 0.85;
    } else if (!water && canStand(state, v.x, ny, v.radius * 0.55, { vehicle: true })) {
      v.y = ny;
      v.driveSpeed *= 0.85;
    } else {
      if (sp > 80) {
        spawnExplosion(state, v.x + f.x * 20, v.y + f.y * 20, 28, "#ffaa44");
        state.shake = Math.min(14, state.shake + 5);
      }
      v.driveSpeed *= 0.35;
    }
  }

  if (isOnRoad(state.worldId, v.x, v.y) && v.vehicleKind !== "lilybarge") {
    v.driveSpeed *= 1 + 0.12 * dt;
  }

  state.player.x = v.x;
  state.player.y = v.y;
  // facing for any foot-code that peeks at it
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
      if (e.kind !== "mudling" || e.dead || e.launched) continue;
      if (dist(v, e) < v.radius + e.radius + 4) {
        damageEntity(state, e, ramDmg * dt * 8, v, { source: "vehicle" });
        const n = normalize(e.x - v.x, e.y - v.y);
        e.x += n.x * 40 * dt * 8;
        e.y += n.y * 40 * dt * 8;
        v.driveSpeed *= hasMod(v, "spike_bumper") ? 0.92 : 0.82;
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
  let mx = 0;
  let my = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) my -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) my += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;

  if (state.pointer.down && !state.camDragging) {
    const dx = state.pointer.worldX - p.x;
    const dy = state.pointer.worldY - p.y;
    if (Math.hypot(dx, dy) > 12) {
      const n = normalize(dx, dy);
      mx = n.x;
      my = n.y;
    }
  }

  if (keys.has("Space") || keys.has("KeyJ")) {
    if (p.onGround !== false && (p.jumpZ ?? 0) <= 0) tryJump(state);
  }
  stepJump(state, p, dt);

  if (mx !== 0 || my !== 0) {
    const n = normalize(mx, my);
    const sp =
      p.speed *
      (isOnRoad(state.worldId, p.x, p.y) && !state.interiorId ? 1.15 : 1) *
      ((p.jumpZ ?? 0) > 4 ? 1.05 : 1);
    tryMove(state, p, p.x + n.x * sp * dt, p.y + n.y * sp * dt);
    p.facing = Math.atan2(n.y, n.x);
    p.vx = n.x * sp;
    p.vy = n.y * sp;
  } else {
    p.vx *= 0.8;
    p.vy *= 0.8;
  }

  for (const e of state.entities) {
    if (e.kind !== "mudling" || e.dead || e.launched) continue;
    if ((p.jumpZ ?? 0) > 36) continue;
    const d = dist(p, e);
    const min = p.radius + e.radius;
    if (d < min && d > 0.1) {
      const n = normalize(p.x - e.x, p.y - e.y);
      const push = (min - d) * 0.35;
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
        if (e.kind !== "mudling" || e.dead) continue;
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
      state.quest.mudlingsKilled += 1;
      pushFloat(state, e.x, e.y - 36, "LOL", "#7dffb0");
      state.message = `Mudlings bashed: ${state.quest.mudlingsKilled}/${state.quest.mudlingsRequired}`;
      state.messageTimer = 2;
    }
  }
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

  const keys = state.keys;
  if (keys.has("BracketLeft") || keys.has("Minus") || keys.has("NumpadSubtract")) {
    state.zoom = Math.min(2.8, state.zoom + dt * 0.9);
  }
  if (keys.has("BracketRight") || keys.has("Equal") || keys.has("NumpadAdd")) {
    state.zoom = Math.max(0.5, state.zoom - dt * 0.9);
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

    if (e.kind !== "mudling" || e.dead || state.interiorId) continue;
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
      state.hpFlash = 0.2;
    }
    if (d < 180 && d > 50 && e.attackCd <= 0 && Math.random() < 0.004) {
      e.attackCd = 1.4;
      const n = normalize(p.x - e.x, p.y - e.y);
      state.projectiles.push({
        id: uid(state, "spit"),
        x: e.x,
        y: e.y,
        vx: n.x * 200,
        vy: n.y * 200,
        life: 1.1,
        damage: 6,
        radius: 10,
        fromPlayer: false,
        kind: "mud_spit",
      });
    }
  }

  if (state.goddard && !state.goddard.dead && state.quest.goddardUnlocked) {
    const g = state.goddard;
    const p = state.player;
    const d = dist(g, p);
    if (d > 40) {
      const n = normalize(p.x - g.x, p.y - g.y);
      tryMove(state, g, g.x + n.x * g.speed * dt, g.y + n.y * g.speed * dt);
      g.facing = Math.atan2(n.y, n.x);
    }
    const prey = nearestMudling(state, g);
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

function nearestMudling(state: GameState, from: { x: number; y: number }): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  for (const e of state.entities) {
    if (e.kind !== "mudling" || e.dead) continue;
    const d = dist(from, e);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

export function startGame(state: GameState) {
  state.phase = "playing";
  state.camOrbit = 0;
  state.camPitch = 0.05;
  state.message =
    "W forward · A/D steer · Q/E or right-drag rotate cam · Space jump · R bash · F vehicle";
  state.messageTimer = 5;
}

export function restartGame(state: GameState) {
  const next = createInitialState();
  Object.assign(state, next);
  state.keys = new Set();
}

export const TILE = 48;
export const gameMap = { length: 0 };
export function screenToWorld() {
  return { x: 0, y: 0 };
}
