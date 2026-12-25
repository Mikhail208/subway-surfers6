import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleRunningGait } from './gait.ts';

const TWO_PI = Math.PI * 2;

function approx(actual: number, expected: number, eps = 1e-4, msg?: string) {
  assert.ok(Math.abs(actual - expected) <= eps, `${msg ?? 'mismatch'}: got ${actual}, expected ${expected}`);
}

test('running gait wraps seamlessly across 2*PI cycle boundaries', () => {
  for (const s of [0, 0.5, 1]) {
    const a = sampleRunningGait(0, s);
    const b = sampleRunningGait(TWO_PI, s);
    approx(a.bpPosY, b.bpPosY, 1e-6, 'bpPosY wrap');
    approx(a.leftLegHipX, b.leftLegHipX, 1e-6, 'leftLegHipX wrap');
    approx(a.leftLegKneeX, b.leftLegKneeX, 1e-6, 'leftLegKneeX wrap');
    approx(a.leftArmHipX, b.leftArmHipX, 1e-6, 'leftArmHipX wrap');
    approx(a.leftArmElbowX, b.leftArmElbowX, 1e-6, 'leftArmElbowX wrap');
    approx(a.bpRotY, b.bpRotY, 1e-6, 'bpRotY wrap');
  }
});

test('left and right limbs are strictly half-cycle anti-phase', () => {
  for (let i = 0; i < 24; i++) {
    const stride = (i / 24) * TWO_PI;
    const g = sampleRunningGait(stride, 0.4);
    const half = sampleRunningGait(stride + Math.PI, 0.4);
    approx(g.leftLegHipX, half.rightLegHipX, 1e-5, 'leg hip symmetry');
    approx(g.leftLegKneeX, half.rightLegKneeX, 1e-5, 'leg knee symmetry');
    approx(g.leftArmHipX, half.rightArmHipX, 1e-5, 'arm hip symmetry');
    approx(g.leftArmElbowX, half.rightArmElbowX, 1e-5, 'arm elbow symmetry');
    approx(g.bpRotY, -half.bpRotY, 1e-5, 'torso yaw symmetry');
    approx(g.bpRotZ, -half.bpRotZ, 1e-5, 'torso roll symmetry');
    approx(g.bpPosY, half.bpPosY, 1e-5, 'COM bob double-frequency');
  }
});

test('joints remain strictly within anatomical limits throughout stride', () => {
  for (const s of [0, 0.5, 1]) {
    for (let i = 0; i < 120; i++) {
      const g = sampleRunningGait((i / 120) * TWO_PI, s);
      // Knees bend backward only (-X)
      assert.ok(g.leftLegKneeX <= -0.08 && g.leftLegKneeX >= -2.15, `left knee out of bounds: ${g.leftLegKneeX}`);
      assert.ok(g.rightLegKneeX <= -0.08 && g.rightLegKneeX >= -2.15, `right knee out of bounds: ${g.rightLegKneeX}`);
      // Elbows bend forward only (+X)
      assert.ok(g.leftArmElbowX >= 0.65 && g.leftArmElbowX <= 2.05, `left elbow out of bounds: ${g.leftArmElbowX}`);
      assert.ok(g.rightArmElbowX >= 0.65 && g.rightArmElbowX <= 2.05, `right elbow out of bounds: ${g.rightArmElbowX}`);
      // Arms always clear outside torso
      assert.ok(g.leftArmHipZ < -0.18 && g.rightArmHipZ > 0.18, `arm clearance failed: ${g.leftArmHipZ}, ${g.rightArmHipZ}`);
    }
  }
});

test('double-flexion knee exhibits both stance absorption and crisp heel kick', () => {
  const contact = sampleRunningGait(0, 0.2).leftLegKneeX;
  const midStance = sampleRunningGait(0.13 * TWO_PI, 0.2).leftLegKneeX;
  const pushOff = sampleRunningGait(0.26 * TWO_PI, 0.2).leftLegKneeX;
  const heelKick = sampleRunningGait(0.63 * TWO_PI, 0.2).leftLegKneeX;

  assert.ok(midStance < contact - 0.15, `expected mid-stance knee absorption (${midStance} < ${contact})`);
  assert.ok(pushOff > midStance + 0.18, `expected push-off knee extension (${pushOff} > ${midStance})`);
  assert.ok(heelKick < -1.6, `expected crisp heel kick recovery (${heelKick})`);
});

test('contralateral arm drive opposes same-side leg at contact and push-off', () => {
  const atStrike = sampleRunningGait(0, 0.3);
  assert.ok(atStrike.leftLegHipX > 0.4 && atStrike.leftArmHipX < -0.4, 'left leg forward with left arm back at strike');
  assert.ok(atStrike.rightArmHipX > 0.4, 'right arm forward at left foot strike');
  assert.ok(atStrike.bpRotY > 0.1, 'right shoulder rotates forward with right arm');

  const atPushOff = sampleRunningGait(0.28 * TWO_PI, 0.3);
  assert.ok(atPushOff.leftLegHipX < -0.35 && atPushOff.leftArmHipX > 0.45, 'left arm drives forward as left leg pushes off');
  assert.ok(atPushOff.leftArmElbowX > atStrike.leftArmElbowX + 0.3, 'elbow tightens on forward pump vs open backswing');
});

test('stance foot remains near ground level without deep sinking or floating', () => {
  const hipY = 0.94;
  const thigh = 0.44;
  const shinFoot = 0.5;
  for (const u of [0.0, 0.06, 0.13]) {
    const g = sampleRunningGait(u * TWO_PI, 0);
    const hipWorldY = g.bpPosY + hipY * Math.cos(g.bpRotX);
    const thighWorld = g.bpRotX + g.leftLegHipX;
    const shinWorld = thighWorld + g.leftLegKneeX;
    const footY = hipWorldY - thigh * Math.cos(thighWorld) - shinFoot * Math.cos(shinWorld);
    assert.ok(footY >= -0.04 && footY <= 0.08, `stance foot height out of range at u=${u}: ${footY}`);
  }
});

test('higher speed increases forward lean and vertical flight amplitude', () => {
  const slowFlight = sampleRunningGait(0.39 * TWO_PI, 0);
  const fastFlight = sampleRunningGait(0.39 * TWO_PI, 1);
  assert.ok(fastFlight.bpRotX < slowFlight.bpRotX - 0.06, 'faster sprint leans further forward');
  assert.ok(fastFlight.bpPosY > slowFlight.bpPosY, 'faster sprint has slightly higher flight arc');
});
