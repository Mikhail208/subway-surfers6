export interface GaitKeyframe {
  u: number; // normalized cycle position in [0, 1)
  v: number; // angle (rad) or vertical offset (m)
}

export interface RunningGaitSample {
  bpRotX: number;
  bpRotY: number;
  bpRotZ: number;
  bpPosY: number;
  headRotX: number;
  headRotY: number;
  leftLegHipX: number;
  leftLegHipZ: number;
  leftLegKneeX: number;
  rightLegHipX: number;
  rightLegHipZ: number;
  rightLegKneeX: number;
  leftArmHipX: number;
  leftArmHipY: number;
  leftArmHipZ: number;
  leftArmElbowX: number;
  rightArmHipX: number;
  rightArmHipY: number;
  rightArmHipZ: number;
  rightArmElbowX: number;
  pelvisCounterTilt: number;
}

const TWO_PI = Math.PI * 2;

export function wrap01(x: number): number {
  const m = x % 1;
  return m < 0 ? m + 1 : m;
}

/**
 * Periodic Catmull-Rom interpolation over sorted keyframes covering [0, 1).
 * Guarantees C1-continuous velocities across the cycle wrap boundary so foot strikes
 * and flight transitions never produce stiff linear corners or V-cusps.
 */
export function samplePeriodicCurve(keys: readonly GaitKeyframe[], uRaw: number): number {
  const n = keys.length;
  const u = wrap01(uRaw);

  let i1 = 0;
  for (let i = 0; i < n; i++) {
    if (keys[i].u <= u) {
      i1 = i;
    } else {
      break;
    }
  }
  const i0 = (i1 - 1 + n) % n;
  const i2 = (i1 + 1) % n;
  const i3 = (i1 + 2) % n;

  const u0 = i0 > i1 ? keys[i0].u - 1 : keys[i0].u;
  const u1 = keys[i1].u;
  const u2 = i2 <= i1 ? keys[i2].u + 1 : keys[i2].u;
  const u3 = i3 <= i1 ? keys[i3].u + 1 : keys[i3].u;

  const span = Math.max(1e-5, u2 - u1);
  const t = (u - u1) / span;
  const t2 = t * t;
  const t3 = t2 * t;

  const p0 = keys[i0].v;
  const p1 = keys[i1].v;
  const p2 = keys[i2].v;
  const p3 = keys[i3].v;

  // Non-uniform chord-scaled tangents prevent overshoot between unevenly spaced gait phases
  const m1 = 0.5 * ((p2 - p1) / span + (p1 - p0) / Math.max(1e-5, u1 - u0)) * span;
  const m2 = 0.5 * ((p3 - p2) / Math.max(1e-5, u3 - u2) + (p2 - p1) / span) * span;

  return (
    (2 * t3 - 3 * t2 + 1) * p1 +
    (t3 - 2 * t2 + t) * m1 +
    (-2 * t3 + 3 * t2) * p2 +
    (t3 - t2) * m2
  );
}

// Single-leg sagittal curves aligned so u = 0.00 is foot strike (matches emitFootstep at stride = k * PI)
const HIP_X_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: 0.62 }, // initial contact slightly ahead of pelvis
  { u: 0.13, v: 0.14 }, // mid-stance directly under center of mass
  { u: 0.25, v: -0.46 }, // crisp posterior hip push-off
  { u: 0.36, v: -0.66 }, // end of hip extension entering flight
  { u: 0.49, v: -0.14 }, // early forward swing recovery
  { u: 0.64, v: 0.56 }, // thigh driving forward rapidly
  { u: 0.8, v: 0.94 }, // athletic high knee drive
  { u: 0.92, v: 0.76 }, // pre-strike leg retraction (avoids braking)
];

// Double-flexion knee curve (anatomically strictly <= 0 rad so shin always bends backward)
const KNEE_X_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: -0.22 }, // soft unlocked landing knee
  { u: 0.13, v: -0.46 }, // stance shock-absorption flexion
  { u: 0.26, v: -0.16 }, // brisk push-off extension
  { u: 0.36, v: -0.58 }, // rapid knee fold leaving the ground
  { u: 0.5, v: -1.58 }, // high heel whip toward hamstring
  { u: 0.63, v: -1.86 }, // compact folded recovery lever
  { u: 0.79, v: -1.04 }, // shin unfolding smoothly during knee drive
  { u: 0.92, v: -0.3 }, // controlled extension right before strike
];

// Slight dynamic hip abduction so thighs clear cleanly instead of riding parallel rails
const LEG_ABDUCT_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: 0.015 },
  { u: 0.16, v: 0.025 },
  { u: 0.38, v: 0.032 },
  { u: 0.62, v: 0.048 },
  { u: 0.85, v: 0.028 },
];

// Same-side arm swing (strictly contralateral to leg: back when leg is forward, driving high on toe-off)
const ARM_HIP_X_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: -0.62 }, // backswing at same-side foot strike
  { u: 0.14, v: -0.16 }, // passing torso into forward drive
  { u: 0.3, v: 0.74 }, // powerful forward drive during push-off
  { u: 0.45, v: 0.86 }, // cheek-height peak forward pump in flight
  { u: 0.62, v: 0.2 }, // transitioning downward past ribs
  { u: 0.8, v: -0.74 }, // hip-pocket backswing counterbalancing knee drive
  { u: 0.92, v: -0.7 }, // brief turnaround before next strike
];

// Elbow tightens (~95 deg) on forward pump and opens (~62 deg) on backswing — classic sprinter mechanics
const ARM_ELBOW_X_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: 1.1 },
  { u: 0.15, v: 1.28 },
  { u: 0.32, v: 1.6 },
  { u: 0.46, v: 1.66 },
  { u: 0.63, v: 1.32 },
  { u: 0.81, v: 1.08 },
  { u: 0.92, v: 1.09 },
];

// Subtle arm flare outward (magnitude) so arms clear ribcage & backpack without clipping
const ARM_ABDUCT_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: 0.26 },
  { u: 0.18, v: 0.24 },
  { u: 0.42, v: 0.29 },
  { u: 0.65, v: 0.33 },
  { u: 0.84, v: 0.34 },
];

// Slight inward cross toward chest midline on forward drive (positive magnitude)
const ARM_CROSS_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: -0.04 },
  { u: 0.22, v: 0.08 },
  { u: 0.42, v: 0.18 },
  { u: 0.64, v: 0.06 },
  { u: 0.82, v: -0.05 },
];

// Half-stride periodic vertical center-of-mass trajectory (flush stance contact, springy flight arc)
const COM_BOB_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: 0.012 }, // foot strike approaching loading phase
  { u: 0.07, v: 0.004 }, // early stance weight transfer (zero floor dip)
  { u: 0.13, v: -0.026 }, // lowest point: mid-stance knee absorption
  { u: 0.25, v: 0.032 }, // toe-off upward launch
  { u: 0.39, v: 0.112 }, // peak ballistic flight arc
  { u: 0.5, v: 0.012 }, // opposite foot strike
  { u: 0.57, v: 0.004 }, // opposite early stance weight transfer
  { u: 0.63, v: -0.026 }, // opposite mid-stance dip
  { u: 0.75, v: 0.032 }, // opposite toe-off launch
  { u: 0.89, v: 0.112 }, // opposite peak flight arc
];

// Counter-rotating thoracic twist (positive = right shoulder forward, matching left leg forward)
const TORSO_YAW_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: 0.21 }, // left leg forward -> right shoulder twisted forward
  { u: 0.16, v: 0.08 },
  { u: 0.34, v: -0.17 },
  { u: 0.5, v: -0.21 }, // right leg forward -> left shoulder twisted forward
  { u: 0.66, v: -0.08 },
  { u: 0.84, v: 0.17 },
];

// Subtle pelvic/shoulder lateral tilt countering stance load
const TORSO_ROLL_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: -0.028 },
  { u: 0.15, v: -0.058 }, // slight drop toward left stance side
  { u: 0.36, v: 0.014 },
  { u: 0.5, v: 0.028 },
  { u: 0.65, v: 0.058 }, // slight drop toward right stance side
  { u: 0.86, v: -0.014 },
];

// Subtle double-frequency forward lean pulse (deeper during stance load, slight lift in flight)
const TORSO_PITCH_PULSE_KEYS: readonly GaitKeyframe[] = [
  { u: 0.0, v: -0.012 },
  { u: 0.14, v: -0.036 },
  { u: 0.38, v: 0.018 },
  { u: 0.5, v: -0.012 },
  { u: 0.64, v: -0.036 },
  { u: 0.88, v: 0.018 },
];

export function sampleRunningGait(strideRad: number, speedFactor: number): RunningGaitSample {
  const s = Math.max(0, Math.min(1, speedFactor));
  const uL = wrap01(strideRad / TWO_PI);
  const uR = wrap01(uL + 0.5);

  const strideAmp = 0.92 + s * 0.14;
  const kneeKickScale = 0.94 + s * 0.12;
  const armAmp = 0.92 + s * 0.16;

  // Slightly deeper forward sprinter lean as speed ramps up
  const bpRotX = -0.19 - s * 0.1 + samplePeriodicCurve(TORSO_PITCH_PULSE_KEYS, uL);
  const bpRotY = samplePeriodicCurve(TORSO_YAW_KEYS, uL) * (0.94 + s * 0.16);
  const bpRotZ = samplePeriodicCurve(TORSO_ROLL_KEYS, uL) * (0.9 + s * 0.15);
  const bpPosY = samplePeriodicCurve(COM_BOB_KEYS, uL) * (0.92 + s * 0.18);

  const leftLegHipX = samplePeriodicCurve(HIP_X_KEYS, uL) * strideAmp;
  const rightLegHipX = samplePeriodicCurve(HIP_X_KEYS, uR) * strideAmp;

  // Clamp strictly <= -0.08 rad so knees can never hyperextend forward
  const leftLegKneeX = Math.min(-0.08, samplePeriodicCurve(KNEE_X_KEYS, uL) * kneeKickScale);
  const rightLegKneeX = Math.min(-0.08, samplePeriodicCurve(KNEE_X_KEYS, uR) * kneeKickScale);

  const leftLegHipZ = -samplePeriodicCurve(LEG_ABDUCT_KEYS, uL);
  const rightLegHipZ = samplePeriodicCurve(LEG_ABDUCT_KEYS, uR);

  const leftArmHipX = samplePeriodicCurve(ARM_HIP_X_KEYS, uL) * armAmp;
  const rightArmHipX = samplePeriodicCurve(ARM_HIP_X_KEYS, uR) * armAmp;

  const leftArmElbowX = Math.max(0.65, samplePeriodicCurve(ARM_ELBOW_X_KEYS, uL) + s * 0.06);
  const rightArmElbowX = Math.max(0.65, samplePeriodicCurve(ARM_ELBOW_X_KEYS, uR) + s * 0.06);

  const leftArmHipZ = -samplePeriodicCurve(ARM_ABDUCT_KEYS, uL);
  const rightArmHipZ = samplePeriodicCurve(ARM_ABDUCT_KEYS, uR);

  // Inward cross follows running rig sign convention (left forward -> -Y, right forward -> +Y)
  const leftArmHipY = -samplePeriodicCurve(ARM_CROSS_KEYS, uL);
  const rightArmHipY = samplePeriodicCurve(ARM_CROSS_KEYS, uR);

  // Vestibular gaze stabilization: counter torso pitch & twist smoothly with slight bob lag
  const headRotY = -bpRotY * 0.78;
  const headRotX = -bpRotX * 0.78 + 0.015;
  const pelvisCounterTilt = bpRotZ;

  return {
    bpRotX,
    bpRotY,
    bpRotZ,
    bpPosY,
    headRotX,
    headRotY,
    leftLegHipX,
    leftLegHipZ,
    leftLegKneeX,
    rightLegHipX,
    rightLegHipZ,
    rightLegKneeX,
    leftArmHipX,
    leftArmHipY,
    leftArmHipZ,
    leftArmElbowX,
    rightArmHipX,
    rightArmHipY,
    rightArmHipZ,
    rightArmElbowX,
    pelvisCounterTilt,
  };
}
