import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_SPEED,
  CHUNK_LENGTH,
  LANE_POSITIONS,
  TRAIN_HEIGHT,
  activateHoverboard,
  calculateRunScore,
  checkObstacleCollision,
  createInitialRunState,
  createSeededRng,
  generatePatternChunk,
  requestJump,
  requestLaneChange,
  requestRoll,
  stepSimulation,
  type CoinEntity,
  type ObstacleEntity,
  type PowerUpEntity,
  type SimEvent,
} from './rules';

test('lane changes clamp to 0..2 and update targetX', () => {
  const state = createInitialRunState(0, 'playing');
  assert.equal(state.player.lane, 1);

  assert.equal(requestLaneChange(state, -1), true);
  assert.equal(state.player.lane, 0);
  assert.equal(state.player.targetX, LANE_POSITIONS[0]);

  assert.equal(requestLaneChange(state, -1), false);
  assert.equal(state.player.lane, 0);

  assert.equal(requestLaneChange(state, 1), true);
  assert.equal(requestLaneChange(state, 1), true);
  assert.equal(state.player.lane, 2);
  assert.equal(requestLaneChange(state, 1), false);
});

test('jump and landing physics obey gravity and return to ground', () => {
  const state = createInitialRunState(0, 'playing');
  const events: SimEvent[] = [];
  requestJump(state);
  stepSimulation(state, 0.016, [], [], [], events);
  assert.equal(state.player.onGround, false);
  assert.ok(state.player.y > 0);
  assert.ok(events.some((e) => e.type === 'jump'));

  let landed = false;
  for (let i = 0; i < 120; i++) {
    stepSimulation(state, 0.016, [], [], [], events);
    if (state.player.onGround && state.player.y === 0) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.ok(events.some((e) => e.type === 'land'));
});

test('rolling clears high signal barrier but standing crashes', () => {
  const gate: ObstacleEntity = {
    id: 1,
    type: 'high_barrier',
    lane: 1,
    z: 0,
    length: 0.75,
    rampLength: 0,
    height: 2.75,
    clearanceY: 1.15,
    width: 2.2,
    livery: 0,
    extraSpeed: 0,
  };

  const state = createInitialRunState(0, 'playing');
  assert.equal(checkObstacleCollision(state.player, gate, 0, 0).outcome, 'fatal');

  requestRoll(state);
  assert.equal(checkObstacleCollision(state.player, gate, 0, 0).outcome, 'none');
});

test('train ramp climbs smoothly and roof landing keeps player atop train', () => {
  const rampTrain: ObstacleEntity = {
    id: 2,
    type: 'train_ramp',
    lane: 1,
    z: -10,
    length: 14.8,
    rampLength: 5.4,
    height: TRAIN_HEIGHT,
    clearanceY: 0,
    width: 2.24,
    livery: 1,
    extraSpeed: 0,
  };

  const state = createInitialRunState(0, 'playing');
  // Near foot of ramp: front of train body is at z = -12.4 + 7.4 = -5.0, ramp extends to z = +0.4
  rampTrain.z = -12.4;
  const footCheck = checkObstacleCollision(state.player, rampTrain, 0, 0);
  assert.equal(footCheck.outcome, 'ramp_climb');
  assert.ok(footCheck.surfaceY > 0 && footCheck.surfaceY < 0.6);

  // Midpoint check once player has climbed up to 1.4m
  rampTrain.z = -10;
  state.player.y = 1.4;
  const midCheck = checkObstacleCollision(state.player, rampTrain, 0, 1.4);
  assert.equal(midCheck.outcome, 'ramp_climb');
  assert.ok(midCheck.surfaceY > 1.0 && midCheck.surfaceY < TRAIN_HEIGHT);

  // Player already high enough on roof
  state.player.y = TRAIN_HEIGHT;
  rampTrain.z = 0;
  const roofCheck = checkObstacleCollision(state.player, rampTrain, 0, TRAIN_HEIGHT);
  assert.equal(roofCheck.outcome, 'roof_land');
  assert.equal(roofCheck.surfaceY, TRAIN_HEIGHT);
});

test('hoverboard absorbs fatal crash and triggers break event', () => {
  const state = createInitialRunState(0, 'playing');
  const events: SimEvent[] = [];
  const activated = activateHoverboard(state, events);
  assert.equal(activated, true);
  assert.ok(state.powerups.hoverboard > 0);

  const blocker: ObstacleEntity = {
    id: 99,
    type: 'tall_barrier',
    lane: 1,
    z: -0.2,
    length: 1.0,
    rampLength: 0,
    height: 2.25,
    clearanceY: 0,
    width: 2.2,
    livery: 0,
    extraSpeed: 0,
  };

  stepSimulation(state, 0.016, [blocker], [], [], events);
  assert.equal(state.phase, 'playing');
  assert.equal(state.deathReason, null);
  assert.equal(state.powerups.hoverboard, 0);
  assert.equal(blocker.destroyed, true);
  assert.ok(events.some((e) => e.type === 'hoverboard_break'));
});

test('crash without hoverboard transitions to gameover after death beat', () => {
  const state = createInitialRunState(50, 'playing');
  const events: SimEvent[] = [];
  const blocker: ObstacleEntity = {
    id: 100,
    type: 'tall_barrier',
    lane: 1,
    z: -0.2,
    length: 1.0,
    rampLength: 0,
    height: 2.25,
    clearanceY: 0,
    width: 2.2,
    livery: 0,
    extraSpeed: 0,
  };

  stepSimulation(state, 0.016, [blocker], [], [], events);
  assert.equal(state.deathReason, 'crash');
  assert.equal(state.phase, 'playing');

  for (let i = 0; i < 40; i++) {
    stepSimulation(state, 0.03, [], [], [], events);
  }
  assert.equal(state.phase, 'gameover');
});

test('coin magnet pulls nearby coins and increments score and combo', () => {
  const state = createInitialRunState(0, 'playing');
  state.powerups.magnet = 5.0;
  const coins: CoinEntity[] = [
    { id: 1, lane: 0, x: LANE_POSITIONS[0], y: 1.0, z: -2.0, collected: false },
  ];
  const powerups: PowerUpEntity[] = [];
  const events: SimEvent[] = [];

  for (let i = 0; i < 30; i++) {
    stepSimulation(state, 0.02, [], coins, powerups, events);
  }
  assert.equal(coins[0].collected, true);
  assert.equal(state.coins, 1);
  assert.ok(state.bonusScore >= 10);
  assert.ok(state.score >= calculateRunScore(state.distance, state.bonusScore, 1));
});

test('pattern generator creates safe opening chunk and never blocks all 3 lanes with tall solids', () => {
  const rng = createSeededRng(12345);
  let nextId = 1;
  const chunk0 = generatePatternChunk(0, -10, rng, nextId, 0);
  const centerObstacles = chunk0.obstacles.filter((o) => o.lane === 1);
  assert.equal(centerObstacles.length, 0);
  assert.ok(chunk0.coins.length >= 5);
  nextId = chunk0.nextId;

  for (let i = 1; i <= 120; i++) {
    const startZ = -10 - i * CHUNK_LENGTH;
    const chunk = generatePatternChunk(i, startZ, rng, nextId, Math.min(1, i / 40));
    nextId = chunk.nextId;
    // Check that no Z slice simultaneously blocks all 3 lanes with solid un-jumpable/un-rollable obstacles
    const blockers = chunk.obstacles.filter(
      (o) => o.type === 'train_static' || o.type === 'train_moving' || o.type === 'tall_barrier',
    );
    const blockedLanes = new Set(blockers.map((b) => b.lane));
    assert.ok(blockedLanes.size < 3, `Chunk ${i} blocked all 3 lanes with solid blockers`);
    assert.ok(chunk.obstacles.every((o) => Number.isFinite(o.z) && o.width > 0));
  }
});

test('title state does not crash or advance distance', () => {
  const state = createInitialRunState(0, 'title');
  stepSimulation(state, 0.05, [], [], [], []);
  assert.equal(state.distance, 0);
  assert.equal(state.score, 0);
  assert.ok(state.player.runCycleDist > BASE_SPEED * 0.01);
});
