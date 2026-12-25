export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type LaneIndex = 0 | 1 | 2;

export type ObstacleType =
  | 'low_barrier'
  | 'high_barrier'
  | 'tall_barrier'
  | 'train_static'
  | 'train_moving'
  | 'train_ramp';

export type PowerUpType = 'magnet' | 'sneakers' | 'jetpack' | 'multiplier' | 'hoverboard';

export type LiveryId = 0 | 1 | 2 | 3;

export const LANE_WIDTH = 2.7;
export const LANE_POSITIONS: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];
export const TRACK_HALF_WIDTH = 4.6;

export const CHUNK_LENGTH = 36;
export const PLAYER_HALF_WIDTH = 0.36;
export const PLAYER_STAND_HEIGHT = 1.78;
export const PLAYER_ROLL_HEIGHT = 0.76;
export const PLAYER_HALF_DEPTH = 0.34;

export const BASE_SPEED = 14.5;
export const MAX_SPEED = 32.0;
export const SPEED_ACCEL = 0.24; // m/s^2 gradual ramp

export const GRAVITY = 38.0;
export const JUMP_VELOCITY = 14.2;
export const SNEAKERS_JUMP_VELOCITY = 19.6;
export const FAST_FALL_VELOCITY = -27.0;

export const ROLL_DURATION = 0.68;
export const COYOTE_DURATION = 0.11;
export const JUMP_BUFFER_DURATION = 0.13;
export const LANE_SWITCH_LAMBDA = 16.5;

export const TRAIN_WIDTH = 2.24;
export const TRAIN_HEIGHT = 2.86;
export const TRAIN_BODY_LENGTH = 14.8;
export const RAMP_LENGTH = 5.4;
export const MOVING_TRAIN_SPEED = 11.5;

export const JETPACK_HEIGHT = 5.9;
export const JETPACK_DURATION = 9.0;
export const MAGNET_DURATION = 11.0;
export const SNEAKERS_DURATION = 12.0;
export const MULTIPLIER_DURATION = 12.0;
export const HOVERBOARD_DURATION = 25.0;
export const HOVERBOARD_SAVE_INVULN = 1.7;
export const STUMBLE_RECOVERY_TIME = 5.5;
export const MAX_STUMBLES = 2;

export interface ObstacleEntity {
  id: number;
  type: ObstacleType;
  lane: LaneIndex;
  /** Center Z of the main body (world space; player is at z = 0, track approaches toward +Z). */
  z: number;
  /** Main body length along Z. */
  length: number;
  /** Ramp length extending forward (toward +Z) from the body front edge (only for train_ramp). */
  rampLength: number;
  height: number;
  /** Bottom clearance Y (for high_barrier). */
  clearanceY: number;
  width: number;
  livery: LiveryId;
  /** Extra approach speed toward +Z (for train_moving). */
  extraSpeed: number;
  hornPlayed?: boolean;
  /** Flag when cleared by hoverboard blast. */
  destroyed?: boolean;
}

export interface CoinEntity {
  id: number;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  magnetizing?: boolean;
}

export interface PowerUpEntity {
  id: number;
  type: PowerUpType;
  lane: LaneIndex;
  y: number;
  z: number;
  collected: boolean;
}

export interface SimEvent {
  type:
    | 'coin'
    | 'jump'
    | 'land'
    | 'roll'
    | 'lane'
    | 'powerup'
    | 'hoverboard_on'
    | 'hoverboard_break'
    | 'stumble'
    | 'crash'
    | 'train_horn';
  lane?: number;
  powerup?: PowerUpType;
  combo?: number;
  intensity?: number;
}

export interface PlayerSimState {
  lane: LaneIndex;
  prevLane: LaneIndex;
  targetX: number;
  x: number;
  y: number;
  vy: number;
  groundY: number;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  rollTimer: number;
  rollBufferTimer: number;
  laneTilt: number;
  squashX: number;
  squashY: number;
  invulnTimer: number;
  stumbleTimer: number;
  /** 0 = safe behind, approaches 1 when close behind after stumble. */
  inspectorDanger: number;
  inspectorCooldown: number;
  inspectorZ: number;
  runCycleDist: number;
  lastLandingOnTrain: boolean;
}

export interface PowerUpTimers {
  magnet: number;
  sneakers: number;
  jetpack: number;
  multiplier: number;
  hoverboard: number;
}

export interface RunState {
  phase: GamePhase;
  speed: number;
  distance: number;
  coins: number;
  coinCombo: number;
  coinComboTimer: number;
  bonusScore: number;
  score: number;
  bestScore: number;
  hoverboardsOwned: number;
  elapsed: number;
  hitstopTimer: number;
  deathTimer: number;
  deathReason: 'crash' | 'caught' | null;
  player: PlayerSimState;
  powerups: PowerUpTimers;
  baseMultiplier: number;
  nextEntityId: number;
}

export interface PlayerBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createInitialRunState(bestScore = 0, phase: GamePhase = 'title'): RunState {
  return {
    phase,
    speed: BASE_SPEED,
    distance: 0,
    coins: 0,
    coinCombo: 0,
    coinComboTimer: 0,
    bonusScore: 0,
    score: 0,
    bestScore,
    hoverboardsOwned: 2,
    elapsed: 0,
    hitstopTimer: 0,
    deathTimer: 0,
    deathReason: null,
    player: {
      lane: 1,
      prevLane: 1,
      targetX: 0,
      x: 0,
      y: 0,
      vy: 0,
      groundY: 0,
      onGround: true,
      coyoteTimer: COYOTE_DURATION,
      jumpBufferTimer: 0,
      rollTimer: 0,
      rollBufferTimer: 0,
      laneTilt: 0,
      squashX: 1,
      squashY: 1,
      invulnTimer: 0,
      stumbleTimer: 0,
      inspectorDanger: 0.45,
      inspectorCooldown: 4.5,
      inspectorZ: 4.4,
      runCycleDist: 0,
      lastLandingOnTrain: false,
    },
    powerups: {
      magnet: 0,
      sneakers: 0,
      jetpack: 0,
      multiplier: 0,
      hoverboard: 0,
    },
    baseMultiplier: 1,
    nextEntityId: 1,
  };
}

export function getActiveMultiplier(state: RunState): number {
  return state.baseMultiplier * (state.powerups.multiplier > 0 ? 2 : 1);
}

export function calculateRunScore(distance: number, bonusScore: number, multiplier: number): number {
  return Math.floor(distance * multiplier + bonusScore);
}

export function computeTargetSpeed(elapsed: number): number {
  return Math.min(MAX_SPEED, BASE_SPEED + elapsed * SPEED_ACCEL);
}

export function requestLaneChange(state: RunState, dir: -1 | 1, events?: SimEvent[]): boolean {
  if (state.phase !== 'playing' || state.deathReason !== null) return false;
  const next = state.player.lane + dir;
  if (next < 0 || next > 2) {
    // Bump wall / edge softly
    state.player.laneTilt = dir * 0.25;
    return false;
  }
  state.player.prevLane = state.player.lane;
  state.player.lane = next as LaneIndex;
  state.player.targetX = LANE_POSITIONS[state.player.lane];
  state.player.laneTilt = dir * 0.42;
  events?.push({ type: 'lane', lane: state.player.lane });
  return true;
}

export function requestJump(state: RunState): void {
  if (state.phase !== 'playing' || state.deathReason !== null) return;
  if (state.powerups.jetpack > 0) return;
  state.player.jumpBufferTimer = JUMP_BUFFER_DURATION;
}

export function requestRoll(state: RunState, events?: SimEvent[]): void {
  if (state.phase !== 'playing' || state.deathReason !== null) return;
  if (state.powerups.jetpack > 0) return;
  if (state.player.onGround) {
    state.player.rollTimer = ROLL_DURATION;
    state.player.rollBufferTimer = 0;
    state.player.squashX = 1.24;
    state.player.squashY = 0.68;
    events?.push({ type: 'roll' });
  } else {
    // Fast-fall slam straight into roll on landing!
    state.player.vy = Math.min(state.player.vy, FAST_FALL_VELOCITY);
    state.player.rollBufferTimer = 0.45;
    state.player.rollTimer = ROLL_DURATION;
    events?.push({ type: 'roll' });
  }
}

export function activateHoverboard(state: RunState, events?: SimEvent[]): boolean {
  if (state.phase !== 'playing' || state.deathReason !== null) return false;
  if (state.powerups.hoverboard > 0) return false;
  if (state.hoverboardsOwned <= 0) return false;
  state.hoverboardsOwned -= 1;
  state.powerups.hoverboard = HOVERBOARD_DURATION;
  events?.push({ type: 'hoverboard_on' });
  return true;
}

export function getPlayerBounds(player: PlayerSimState): PlayerBounds {
  const height = player.rollTimer > 0 && player.onGround ? PLAYER_ROLL_HEIGHT : PLAYER_STAND_HEIGHT;
  return {
    minX: player.x - PLAYER_HALF_WIDTH,
    maxX: player.x + PLAYER_HALF_WIDTH,
    minY: player.y,
    maxY: player.y + height,
    minZ: -PLAYER_HALF_DEPTH,
    maxZ: PLAYER_HALF_DEPTH,
  };
}

export type CollisionOutcome = 'none' | 'fatal' | 'side_stumble' | 'ramp_climb' | 'roof_land';

export interface ObstacleCheckResult {
  outcome: CollisionOutcome;
  surfaceY: number;
}

export function getObstacleSurfaceY(
  x: number,
  z: number,
  obs: ObstacleEntity,
): number | null {
  if (obs.destroyed) return null;
  const halfW = obs.width * 0.5;
  if (Math.abs(x - LANE_POSITIONS[obs.lane]) > halfW + PLAYER_HALF_WIDTH * 0.65) {
    return null;
  }
  const halfL = obs.length * 0.5;
  const bodyMinZ = obs.z - halfL; // far end (toward -Z)
  const bodyMaxZ = obs.z + halfL; // near end (toward +Z)

  if (
    obs.type === 'train_static' ||
    obs.type === 'train_moving' ||
    obs.type === 'train_ramp'
  ) {
    if (z >= bodyMinZ - 0.15 && z <= bodyMaxZ + 0.15) {
      return obs.height;
    }
    if (obs.type === 'train_ramp' && obs.rampLength > 0) {
      const rampStartZ = bodyMaxZ + obs.rampLength;
      if (z > bodyMaxZ && z <= rampStartZ + 0.2) {
        const t = Math.max(0, Math.min(1, (rampStartZ - z) / obs.rampLength));
        return t * obs.height;
      }
    }
  }
  return null;
}

export function checkObstacleCollision(
  player: PlayerSimState,
  obs: ObstacleEntity,
  prevX: number,
  prevY: number,
): ObstacleCheckResult {
  if (obs.destroyed) return { outcome: 'none', surfaceY: 0 };

  const obsCenterX = LANE_POSITIONS[obs.lane];
  const halfW = obs.width * 0.5;
  const obsMinX = obsCenterX - halfW;
  const obsMaxX = obsCenterX + halfW;

  const halfL = obs.length * 0.5;
  const bodyMinZ = obs.z - halfL;
  const bodyMaxZ = obs.z + halfL;

  const p = getPlayerBounds(player);
  const overlapX = p.maxX > obsMinX && p.minX < obsMaxX;
  if (!overlapX) return { outcome: 'none', surfaceY: 0 };

  // Check ramp climb for train_ramp
  if (obs.type === 'train_ramp' && obs.rampLength > 0) {
    const rampStartZ = bodyMaxZ + obs.rampLength;
    if (p.minZ < rampStartZ && p.maxZ > bodyMaxZ) {
      const sampleZ = Math.max(bodyMaxZ, Math.min(rampStartZ, 0));
      const t = Math.max(0, Math.min(1, (rampStartZ - sampleZ) / obs.rampLength));
      const rampY = t * obs.height;
      if (player.y + 0.55 >= rampY || prevY + 0.55 >= rampY) {
        return { outcome: 'ramp_climb', surfaceY: rampY };
      }
      const wasOutsideX =
        prevX + PLAYER_HALF_WIDTH <= obsMinX + 0.2 ||
        prevX - PLAYER_HALF_WIDTH >= obsMaxX - 0.2;
      if (wasOutsideX) {
        return { outcome: 'side_stumble', surfaceY: 0 };
      }
      return { outcome: 'ramp_climb', surfaceY: rampY };
    }
  }

  const overlapZ = p.maxZ > bodyMinZ && p.minZ < bodyMaxZ;
  if (!overlapZ) return { outcome: 'none', surfaceY: 0 };

  // High signal gate (roll under OR jump over top if on train/super sneakers)
  if (obs.type === 'high_barrier') {
    const underGate = p.maxY <= obs.clearanceY + 0.08;
    const overGate = p.minY >= obs.height - 0.15;
    if (underGate || overGate) return { outcome: 'none', surfaceY: 0 };
    return { outcome: 'fatal', surfaceY: 0 };
  }

  // Low barricade (jump over cleanly)
  if (obs.type === 'low_barrier') {
    if (p.minY >= obs.height - 0.24) return { outcome: 'none', surfaceY: 0 };
    // Grazing top while descending gives forgiving clear
    if (player.vy < 0 && prevY >= obs.height - 0.35) return { outcome: 'none', surfaceY: 0 };
    return { outcome: 'fatal', surfaceY: 0 };
  }

  // Tall concrete barrier (must dodge around)
  if (obs.type === 'tall_barrier') {
    if (p.minY >= obs.height - 0.2) return { outcome: 'roof_land', surfaceY: obs.height };
    const wasOutsideX =
      prevX + PLAYER_HALF_WIDTH <= obsMinX + 0.14 ||
      prevX - PLAYER_HALF_WIDTH >= obsMaxX - 0.14;
    if (wasOutsideX && bodyMaxZ > 0.35) {
      return { outcome: 'side_stumble', surfaceY: 0 };
    }
    return { outcome: 'fatal', surfaceY: 0 };
  }

  // Train roof landing check
  if (
    p.minY >= obs.height - 0.34 ||
    (prevY >= obs.height - 0.4 && player.vy <= 0.5)
  ) {
    return { outcome: 'roof_land', surfaceY: obs.height };
  }

  // Check if player hit the side of the train while switching lanes
  const wasOutsideX =
    prevX + PLAYER_HALF_WIDTH <= obsMinX + 0.18 ||
    prevX - PLAYER_HALF_WIDTH >= obsMaxX - 0.18;
  const frontFacePenetration = bodyMaxZ - p.minZ;
  if (wasOutsideX && frontFacePenetration > 0.95) {
    return { outcome: 'side_stumble', surfaceY: 0 };
  }

  return { outcome: 'fatal', surfaceY: 0 };
}

export function stepSimulation(
  state: RunState,
  rawDt: number,
  obstacles: ObstacleEntity[],
  coins: CoinEntity[],
  powerups: PowerUpEntity[],
  events: SimEvent[],
): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return;

  // Title idle animation
  if (state.phase === 'title') {
    state.player.runCycleDist += BASE_SPEED * 0.48 * dt;
    return;
  }

  if (state.phase !== 'playing') return;

  // Death beat before showing Game Over modal
  if (state.deathReason !== null) {
    state.deathTimer += dt;
    if (state.hitstopTimer > 0) {
      state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    }
    if (state.deathTimer >= 0.58) {
      state.phase = 'gameover';
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
      }
    }
    return;
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  state.elapsed += dt;
  const targetSpeed = computeTargetSpeed(state.elapsed);
  const boostFactor = state.powerups.jetpack > 0 ? 1.38 : 1.0;
  state.speed = targetSpeed * boostFactor;

  const dz = state.speed * dt;
  state.distance += dz;

  // Tick powerup timers
  state.powerups.magnet = Math.max(0, state.powerups.magnet - dt);
  state.powerups.sneakers = Math.max(0, state.powerups.sneakers - dt);
  const prevJetpack = state.powerups.jetpack;
  state.powerups.jetpack = Math.max(0, state.powerups.jetpack - dt);
  if (prevJetpack > 0 && state.powerups.jetpack === 0) {
    state.player.invulnTimer = Math.max(state.player.invulnTimer, 1.45);
  }
  state.powerups.multiplier = Math.max(0, state.powerups.multiplier - dt);
  state.powerups.hoverboard = Math.max(0, state.powerups.hoverboard - dt);

  if (state.coinComboTimer > 0) {
    state.coinComboTimer = Math.max(0, state.coinComboTimer - dt);
    if (state.coinComboTimer === 0) state.coinCombo = 0;
  }

  const p = state.player;
  const prevX = p.x;
  const prevY = p.y;

  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
  p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  p.rollBufferTimer = Math.max(0, p.rollBufferTimer - dt);
  if (p.rollTimer > 0) {
    p.rollTimer = Math.max(0, p.rollTimer - dt);
  }

  // Inspector chase recovery
  if (p.inspectorCooldown > 0) {
    p.inspectorCooldown = Math.max(0, p.inspectorCooldown - dt);
  } else {
    p.inspectorDanger = Math.max(0, p.inspectorDanger - dt * 0.28);
  }
  const targetInspectorZ = 2.65 + (1 - p.inspectorDanger) * 4.5;
  p.inspectorZ += (targetInspectorZ - p.inspectorZ) * (1 - Math.exp(-5.0 * dt));

  // Smooth lateral lane damping
  const laneAlpha = 1 - Math.exp(-LANE_SWITCH_LAMBDA * dt);
  p.x += (p.targetX - p.x) * laneAlpha;
  p.laneTilt *= Math.exp(-10.5 * dt);
  p.squashX += (1 - p.squashX) * (1 - Math.exp(-13.0 * dt));
  p.squashY += (1 - p.squashY) * (1 - Math.exp(-13.0 * dt));

  // Advance world entities toward player (+Z)
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.destroyed) {
      obs.z += dz;
      continue;
    }
    const moveZ = dz + obs.extraSpeed * dt;
    obs.z += moveZ;

    // Trigger train horn telegraph when oncoming train enters visible approach
    if (
      obs.type === 'train_moving' &&
      !obs.hornPlayed &&
      obs.z > -62 &&
      obs.z < -28
    ) {
      obs.hornPlayed = true;
      events.push({ type: 'train_horn', lane: obs.lane });
    }
  }

  for (let i = 0; i < coins.length; i++) {
    coins[i].z += dz;
  }
  for (let i = 0; i < powerups.length; i++) {
    powerups[i].z += dz;
  }

  // Determine ground support beneath player (track or train roof/ramp)
  let supportY = 0;
  let onTrainSurface = false;
  if (state.powerups.jetpack <= 0) {
    for (let i = 0; i < obstacles.length; i++) {
      const sy = getObstacleSurfaceY(p.x, 0, obstacles[i]);
      if (sy !== null && sy > supportY && p.y + 0.45 >= sy) {
        supportY = sy;
        onTrainSurface = true;
      }
    }
  }
  p.groundY = supportY;

  // Vertical motion
  if (state.powerups.jetpack > 0) {
    const jetAlpha = 1 - Math.exp(-6.5 * dt);
    p.y += (JETPACK_HEIGHT - p.y) * jetAlpha;
    p.vy = 0;
    p.onGround = false;
    p.coyoteTimer = 0;
  } else {
    if (p.onGround) {
      p.coyoteTimer = COYOTE_DURATION;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    // Consume buffered jump if grounded or in coyote time
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = state.powerups.sneakers > 0 ? SNEAKERS_JUMP_VELOCITY : JUMP_VELOCITY;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.rollTimer = 0;
      p.rollBufferTimer = 0;
      p.squashX = 0.82;
      p.squashY = 1.22;
      events.push({ type: 'jump' });
    }

    if (!p.onGround || p.y > supportY + 0.02) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= supportY) {
        p.y = supportY;
        const impact = Math.abs(p.vy);
        p.vy = 0;
        if (!p.onGround && impact > 4.0) {
          p.squashX = p.rollBufferTimer > 0 ? 1.28 : 1.22;
          p.squashY = p.rollBufferTimer > 0 ? 0.68 : 0.78;
          events.push({ type: 'land', intensity: Math.min(1, impact / 22) });
        }
        p.onGround = true;
        if (p.rollBufferTimer > 0) {
          p.rollTimer = ROLL_DURATION;
          p.rollBufferTimer = 0;
        }
      } else {
        p.onGround = false;
      }
    } else {
      p.y = supportY;
      p.vy = 0;
      p.onGround = true;
    }
  }
  p.lastLandingOnTrain = onTrainSurface;
  p.runCycleDist += dz;

  // Obstacle collisions (skip while flying on jetpack)
  if (state.powerups.jetpack <= 0) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (obs.destroyed) continue;
      if (obs.z - obs.length * 0.5 > 2.5 || obs.z + obs.length * 0.5 + obs.rampLength < -2.5) {
        continue;
      }
      const res = checkObstacleCollision(p, obs, prevX, prevY);
      if (res.outcome === 'ramp_climb' || res.outcome === 'roof_land') {
        if (res.surfaceY > p.groundY) {
          p.groundY = res.surfaceY;
          if (p.y < res.surfaceY && p.vy <= 0.5) {
            p.y = res.surfaceY;
            p.vy = 0;
            p.onGround = true;
          }
        }
      } else if (res.outcome === 'side_stumble') {
        // Bounce back to previous lane
        p.lane = p.prevLane;
        p.targetX = LANE_POSITIONS[p.lane];
        p.x = p.x + (p.targetX - p.x) * 0.5;
        if (p.invulnTimer <= 0) {
          if (p.stumbleTimer <= 0) {
            if (p.inspectorDanger > 0.65 && p.inspectorCooldown > 0.5) {
              // Caught by Inspector on double stumble!
              state.deathReason = 'caught';
              state.deathTimer = 0;
              state.hitstopTimer = 0.06;
              events.push({ type: 'crash' });
              return;
            }
            p.inspectorDanger = Math.min(1, p.inspectorDanger + 0.65);
            p.inspectorCooldown = STUMBLE_RECOVERY_TIME;
            p.stumbleTimer = 0.55;
            p.invulnTimer = 0.45;
            events.push({ type: 'stumble' });
          }
        }
      } else if (res.outcome === 'fatal') {
        if (p.invulnTimer > 0) continue;
        if (state.powerups.hoverboard > 0) {
          // Hoverboard saves the runner!
          state.powerups.hoverboard = 0;
          p.invulnTimer = HOVERBOARD_SAVE_INVULN;
          state.hitstopTimer = 0.055;
          // Clear nearby obstacles so player doesn't get trapped inside a train
          for (let j = 0; j < obstacles.length; j++) {
            const o2 = obstacles[j];
            if (o2.z > -20 && o2.z < 12) {
              o2.destroyed = true;
            }
          }
          events.push({ type: 'hoverboard_break' });
          break;
        }
        state.deathReason = 'crash';
        state.deathTimer = 0;
        state.hitstopTimer = 0.065;
        events.push({ type: 'crash' });
        return;
      }
    }
  }

  // Coin collection & magnet pull
  const magnetActive = state.powerups.magnet > 0;
  const magnetRadius = 9.5;
  const pCenterY = p.y + (p.rollTimer > 0 && p.onGround ? 0.42 : 0.95);
  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (c.collected) continue;
    if (magnetActive && Math.abs(c.z) < magnetRadius && c.z > -magnetRadius) {
      c.magnetizing = true;
    }
    if (c.magnetizing) {
      const pull = 1 - Math.exp(-16 * dt);
      c.x += (p.x - c.x) * pull;
      c.y += (pCenterY - c.y) * pull;
      c.z += (0 - c.z) * pull;
    }
    const dx = c.x - p.x;
    const dy = c.y - pCenterY;
    const dzCoin = c.z;
    const collectDist = magnetActive ? 1.55 : 1.18;
    if (dx * dx + dy * dy * 0.72 + dzCoin * dzCoin < collectDist * collectDist) {
      c.collected = true;
      state.coins += 1;
      state.coinCombo = Math.min(20, state.coinCombo + 1);
      state.coinComboTimer = 0.9;
      state.bonusScore += 10 * getActiveMultiplier(state);
      events.push({ type: 'coin', combo: state.coinCombo });
    }
  }

  // Power-up collection
  for (let i = 0; i < powerups.length; i++) {
    const pu = powerups[i];
    if (pu.collected) continue;
    const dx = LANE_POSITIONS[pu.lane] - p.x;
    const dy = pu.y - pCenterY;
    const dzPu = pu.z;
    if (dx * dx + dy * dy * 0.65 + dzPu * dzPu < 1.35 * 1.35) {
      pu.collected = true;
      switch (pu.type) {
        case 'magnet':
          state.powerups.magnet = MAGNET_DURATION;
          break;
        case 'sneakers':
          state.powerups.sneakers = SNEAKERS_DURATION;
          break;
        case 'jetpack':
          state.powerups.jetpack = JETPACK_DURATION;
          state.player.onGround = false;
          state.player.rollTimer = 0;
          break;
        case 'multiplier':
          state.powerups.multiplier = MULTIPLIER_DURATION;
          break;
        case 'hoverboard':
          state.hoverboardsOwned += 1;
          break;
      }
      state.bonusScore += 50 * getActiveMultiplier(state);
      events.push({ type: 'powerup', powerup: pu.type });
    }
  }

  state.score = calculateRunScore(
    state.distance,
    state.bonusScore,
    getActiveMultiplier(state),
  );
}

export interface GeneratedChunk {
  obstacles: ObstacleEntity[];
  coins: CoinEntity[];
  powerups: PowerUpEntity[];
  nextId: number;
}

const POWERUP_POOL: readonly PowerUpType[] = [
  'magnet',
  'sneakers',
  'multiplier',
  'hoverboard',
  'jetpack',
];

function addCoinLine(
  coins: CoinEntity[],
  nextId: { v: number },
  lane: LaneIndex,
  startZ: number,
  count: number,
  spacing: number,
  y: number,
): void {
  const x = LANE_POSITIONS[lane];
  for (let i = 0; i < count; i++) {
    coins.push({
      id: nextId.v++,
      lane,
      x,
      y,
      z: startZ - i * spacing,
      collected: false,
    });
  }
}

function addCoinArc(
  coins: CoinEntity[],
  nextId: { v: number },
  lane: LaneIndex,
  centerZ: number,
  span: number,
  count: number,
  baseY: number,
  peakY: number,
): void {
  const x = LANE_POSITIONS[lane];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const z = centerZ + (0.5 - t) * span;
    const arch = 4 * t * (1 - t);
    coins.push({
      id: nextId.v++,
      lane,
      x,
      y: baseY + arch * (peakY - baseY),
      z,
      collected: false,
    });
  }
}

/**
 * Generates a guaranteed solvable 3-lane track pattern chunk placed starting at `chunkStartZ` (negative Z).
 * `chunkStartZ` is the NEAR edge (+Z) of the chunk; chunk extends from `chunkStartZ` to `chunkStartZ - CHUNK_LENGTH`.
 */
export function generatePatternChunk(
  chunkIndex: number,
  chunkStartZ: number,
  rng: () => number,
  startId: number,
  difficulty: number, // 0..1
): GeneratedChunk {
  const obstacles: ObstacleEntity[] = [];
  const coins: CoinEntity[] = [];
  const powerups: PowerUpEntity[] = [];
  const idRef = { v: startId };

  const randLivery = (): LiveryId => Math.floor(rng() * 4) as LiveryId;
  const pickLane = (): LaneIndex => Math.floor(rng() * 3) as LaneIndex;

  // Opening runway: center lane is 100% safe with a gleaming coin line,
  // while vibrant parked trains frame the left and right tracks for immediate vista punch!
  if (chunkIndex === 0) {
    addCoinLine(coins, idRef, 1, chunkStartZ - 3.5, 7, 2.7, 1.05);
    obstacles.push({
      id: idRef.v++,
      type: 'train_static',
      lane: 0,
      z: chunkStartZ - 21,
      length: TRAIN_BODY_LENGTH,
      rampLength: 0,
      height: TRAIN_HEIGHT,
      clearanceY: 0,
      width: TRAIN_WIDTH,
      livery: 0,
      extraSpeed: 0,
    });
    obstacles.push({
      id: idRef.v++,
      type: 'train_ramp',
      lane: 2,
      z: chunkStartZ - 25,
      length: TRAIN_BODY_LENGTH,
      rampLength: RAMP_LENGTH,
      height: TRAIN_HEIGHT,
      clearanceY: 0,
      width: TRAIN_WIDTH,
      livery: 1,
      extraSpeed: 0,
    });
    return { obstacles, coins, powerups, nextId: idRef.v };
  }

  // Second chunk: gentle single low barrier + clear side lanes + coin arc
  if (chunkIndex === 1) {
    obstacles.push({
      id: idRef.v++,
      type: 'low_barrier',
      lane: 1,
      z: chunkStartZ - 14,
      length: 0.85,
      rampLength: 0,
      height: 1.12,
      clearanceY: 0,
      width: 2.15,
      livery: 0,
      extraSpeed: 0,
    });
    addCoinArc(coins, idRef, 1, chunkStartZ - 14, 7.6, 5, 1.05, 2.65);
    addCoinLine(coins, idRef, 0, chunkStartZ - 22, 4, 2.6, 1.05);
    return { obstacles, coins, powerups, nextId: idRef.v };
  }

  const patternRoll = rng();

  if (patternRoll < 0.24) {
    // Pattern A: Ramp train in one lane, static train in another, clear or barrier in third
    const rampLane = pickLane();
    const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== rampLane);
    const trainLane = otherLanes[rng() < 0.5 ? 0 : 1];
    const openLane = otherLanes.find((l) => l !== trainLane)!;

    const trainCenterZ = chunkStartZ - 20;
    obstacles.push({
      id: idRef.v++,
      type: 'train_ramp',
      lane: rampLane,
      z: trainCenterZ,
      length: TRAIN_BODY_LENGTH,
      rampLength: RAMP_LENGTH,
      height: TRAIN_HEIGHT,
      clearanceY: 0,
      width: TRAIN_WIDTH,
      livery: randLivery(),
      extraSpeed: 0,
    });
    // Coins climbing the ramp and across the roof!
    addCoinLine(coins, idRef, rampLane, trainCenterZ + 1.5, 5, 2.6, TRAIN_HEIGHT + 1.0);

    obstacles.push({
      id: idRef.v++,
      type: 'train_static',
      lane: trainLane,
      z: trainCenterZ + 2,
      length: TRAIN_BODY_LENGTH,
      rampLength: 0,
      height: TRAIN_HEIGHT,
      clearanceY: 0,
      width: TRAIN_WIDTH,
      livery: randLivery(),
      extraSpeed: 0,
    });

    if (rng() < 0.55) {
      obstacles.push({
        id: idRef.v++,
        type: rng() < 0.5 ? 'low_barrier' : 'high_barrier',
        lane: openLane,
        z: chunkStartZ - 12,
        length: 0.85,
        rampLength: 0,
        height: 1.12,
        clearanceY: 1.15,
        width: 2.18,
        livery: 0,
        extraSpeed: 0,
      });
      if (obstacles[obstacles.length - 1].type === 'high_barrier') {
        obstacles[obstacles.length - 1].height = 2.75;
        addCoinLine(coins, idRef, openLane, chunkStartZ - 8, 5, 2.2, 0.72);
      } else {
        addCoinArc(coins, idRef, openLane, chunkStartZ - 12, 7.6, 5, 1.05, 2.65);
      }
    } else {
      addCoinLine(coins, idRef, openLane, chunkStartZ - 10, 5, 2.7, 1.05);
    }

    if (rng() < 0.42) {
      const puType = POWERUP_POOL[Math.floor(rng() * POWERUP_POOL.length)];
      powerups.push({
        id: idRef.v++,
        type: puType,
        lane: rampLane,
        y: TRAIN_HEIGHT + 1.15,
        z: trainCenterZ - 4.2,
        collected: false,
      });
    }
  } else if (patternRoll < 0.48) {
    // Pattern B: Oncoming moving train + flanking barriers/trains (1 guaranteed passable!)
    const movingLane = pickLane();
    const otherLanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== movingLane);
    const safeLane = otherLanes[rng() < 0.5 ? 0 : 1];
    const sideLane = otherLanes.find((l) => l !== safeLane)!;

    obstacles.push({
      id: idRef.v++,
      type: 'train_moving',
      lane: movingLane,
      z: chunkStartZ - 32 - difficulty * 10,
      length: TRAIN_BODY_LENGTH,
      rampLength: 0,
      height: TRAIN_HEIGHT,
      clearanceY: 0,
      width: TRAIN_WIDTH,
      livery: randLivery(),
      extraSpeed: MOVING_TRAIN_SPEED + difficulty * 4.5,
    });

    if (rng() < 0.65) {
      obstacles.push({
        id: idRef.v++,
        type: 'train_static',
        lane: sideLane,
        z: chunkStartZ - 18,
        length: TRAIN_BODY_LENGTH,
        rampLength: 0,
        height: TRAIN_HEIGHT,
        clearanceY: 0,
        width: TRAIN_WIDTH,
        livery: randLivery(),
        extraSpeed: 0,
      });
    } else {
      obstacles.push({
        id: idRef.v++,
        type: 'tall_barrier',
        lane: sideLane,
        z: chunkStartZ - 15,
        length: 1.15,
        rampLength: 0,
        height: 2.25,
        clearanceY: 0,
        width: 2.18,
        livery: 0,
        extraSpeed: 0,
      });
    }
    addCoinLine(coins, idRef, safeLane, chunkStartZ - 7, 6, 3.0, 1.05);
  } else if (patternRoll < 0.72) {
    // Pattern C: Rhythmic low/high barrier slalom across lanes
    const lowLane = pickLane();
    const highLane = ((lowLane + 1) % 3) as LaneIndex;
    const clearLane = ((lowLane + 2) % 3) as LaneIndex;

    obstacles.push({
      id: idRef.v++,
      type: 'low_barrier',
      lane: lowLane,
      z: chunkStartZ - 10,
      length: 0.85,
      rampLength: 0,
      height: 1.12,
      clearanceY: 0,
      width: 2.15,
      livery: 0,
      extraSpeed: 0,
    });
    addCoinArc(coins, idRef, lowLane, chunkStartZ - 10, 7.6, 5, 1.05, 2.65);

    obstacles.push({
      id: idRef.v++,
      type: 'high_barrier',
      lane: highLane,
      z: chunkStartZ - 22,
      length: 0.75,
      rampLength: 0,
      height: 2.75,
      clearanceY: 1.15,
      width: 2.22,
      livery: 0,
      extraSpeed: 0,
    });
    addCoinLine(coins, idRef, highLane, chunkStartZ - 18, 4, 2.2, 0.72);

    obstacles.push({
      id: idRef.v++,
      type: rng() < 0.5 ? 'low_barrier' : 'tall_barrier',
      lane: clearLane,
      z: chunkStartZ - 16,
      length: 0.95,
      rampLength: 0,
      height: 2.2,
      clearanceY: 0,
      width: 2.16,
      livery: 0,
      extraSpeed: 0,
    });
    if (obstacles[obstacles.length - 1].type === 'low_barrier') {
      obstacles[obstacles.length - 1].height = 1.12;
    }

    if (rng() < 0.35) {
      const puType = POWERUP_POOL[Math.floor(rng() * POWERUP_POOL.length)];
      powerups.push({
        id: idRef.v++,
        type: puType,
        lane: clearLane,
        y: 1.15,
        z: chunkStartZ - 28,
        collected: false,
      });
    }
  } else {
    // Pattern D: Parallel parked trains creating a scenic canyon corridor down 1 lane
    const openLane = pickLane();
    const lanes = ([0, 1, 2] as LaneIndex[]).filter((l) => l !== openLane);
    for (const lane of lanes) {
      obstacles.push({
        id: idRef.v++,
        type: rng() < 0.35 ? 'train_ramp' : 'train_static',
        lane,
        z: chunkStartZ - 18,
        length: TRAIN_BODY_LENGTH,
        rampLength: RAMP_LENGTH,
        height: TRAIN_HEIGHT,
        clearanceY: 0,
        width: TRAIN_WIDTH,
        livery: randLivery(),
        extraSpeed: 0,
      });
      if (obstacles[obstacles.length - 1].type === 'train_static') {
        obstacles[obstacles.length - 1].rampLength = 0;
      }
    }
    addCoinLine(coins, idRef, openLane, chunkStartZ - 9, 6, 2.8, 1.05);
    if (rng() < 0.5) {
      obstacles.push({
        id: idRef.v++,
        type: 'high_barrier',
        lane: openLane,
        z: chunkStartZ - 26,
        length: 0.75,
        rampLength: 0,
        height: 2.75,
        clearanceY: 1.15,
        width: 2.22,
        livery: 0,
        extraSpeed: 0,
      });
    }
  }

  // Occasional bonus powerup in an empty spot
  if (powerups.length === 0 && rng() < 0.32 && chunkIndex % 2 === 0) {
    const lane = pickLane();
    const z = chunkStartZ - 31;
    const blocked = obstacles.some(
      (o) =>
        o.lane === lane &&
        z < o.z + o.length * 0.5 + o.rampLength + 1.5 &&
        z > o.z - o.length * 0.5 - 1.5,
    );
    if (!blocked) {
      const puType = POWERUP_POOL[Math.floor(rng() * POWERUP_POOL.length)];
      powerups.push({
        id: idRef.v++,
        type: puType,
        lane,
        y: 1.18,
        z,
        collected: false,
      });
    }
  }

  return { obstacles, coins, powerups, nextId: idRef.v };
}
