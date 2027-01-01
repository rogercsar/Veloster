import type { VehicleStats } from './assetsRegistry';
import type { ControlInput } from './controls';
import { collisionWorld } from './collisionWorld';

export interface CarPhysicsState {
  x: number;
  y: number;
  z: number;
  /** Yaw in radians: 0 faces -Z */
  heading: number;
  /** Signed forward speed in m/s */
  speed: number;
  /** Lateral slip velocity for smooth arcade drift */
  lateralSpeed: number;
  /** Visual drift slip angle in radians */
  driftSlipAngle: number;
  /** Visual chassis pitch (accel squat / brake dive) */
  pitch: number;
  /** Visual chassis roll (cornering lean) */
  roll: number;
  /** 0..100 */
  nitro: number;
  isNitroActive: boolean;
  isDrifting: boolean;
  steerSmoothed: number;
}

export function createInitialPhysicsState(
  startPosition: [number, number, number],
  startHeading: number
): CarPhysicsState {
  return {
    x: startPosition[0],
    y: startPosition[1],
    z: startPosition[2],
    heading: startHeading,
    speed: 0,
    lateralSpeed: 0,
    driftSlipAngle: 0,
    pitch: 0,
    roll: 0,
    nitro: 100,
    isNitroActive: false,
    isDrifting: false,
    steerSmoothed: 0,
  };
}

export interface PhysicsStepResult {
  impactIntensity: number;
  impactX: number;
  impactZ: number;
}

/**
 * Lightweight, responsive Need-for-Speed style arcade physics step.
 * No invisible world boundaries — complete open-city freedom.
 */
export function stepArcadePhysics(
  state: CarPhysicsState,
  input: ControlInput,
  stats: VehicleStats,
  dt: number,
  steeringSensitivity = 1.0
): PhysicsStepResult {
  const clampedDt = Math.min(dt, 0.05);

  // Convert car stats to physical parameters (m/s)
  const baseMaxSpeed = stats.topSpeedKmh / 3.6;
  const accelRate = 18 + (stats.acceleration / 100) * 16; // ~31-34 m/s^2 arcade punch
  const brakeRate = 48;
  const reverseMaxSpeed = 24;
  const handlingFactor = 0.78 + (stats.handling / 100) * 0.42;
  const nitroBoostMult = 1.24 + (stats.nitroPower / 100) * 0.1;

  // Nitro logic
  const wantsNitro = input.nitro && input.forward && state.nitro > 1;
  state.isNitroActive = wantsNitro;
  if (wantsNitro) {
    state.nitro = Math.max(0, state.nitro - 26 * clampedDt);
  } else {
    const rechargeRate = state.isDrifting ? 15 : 5.5;
    state.nitro = Math.min(100, state.nitro + rechargeRate * clampedDt);
  }

  const maxSpeed = wantsNitro ? baseMaxSpeed * nitroBoostMult : baseMaxSpeed;

  // Longitudinal acceleration / braking / reverse
  let targetPitch = 0;
  if (input.forward) {
    if (state.speed < 0) {
      state.speed = Math.min(0, state.speed + brakeRate * clampedDt);
      targetPitch = 0.03;
    } else {
      const speedRatio = Math.min(1, state.speed / maxSpeed);
      const torqueCurve = Math.max(0.22, 1 - speedRatio * 0.78);
      const boostAccel = wantsNitro ? 1.65 : 1.0;
      state.speed += accelRate * torqueCurve * boostAccel * clampedDt;
      targetPitch = wantsNitro ? -0.045 : -0.022 * torqueCurve;
    }
  } else if (input.backward) {
    if (state.speed > 0.5) {
      state.speed = Math.max(0, state.speed - brakeRate * clampedDt);
      targetPitch = 0.045;
    } else {
      state.speed = Math.max(-reverseMaxSpeed, state.speed - accelRate * 0.55 * clampedDt);
      targetPitch = 0.02;
    }
  } else {
    // Natural rolling resistance + aerodynamic drag
    const drag = (0.35 + Math.abs(state.speed) * 0.0045) * clampedDt;
    if (Math.abs(state.speed) <= drag * 18) {
      state.speed = 0;
    } else {
      state.speed -= Math.sign(state.speed) * (6.5 + Math.abs(state.speed) * 0.14) * clampedDt;
    }
  }

  // Cap top speed smoothly (allows brief coast-down after Nitro ends)
  if (state.speed > maxSpeed) {
    state.speed -= (state.speed - maxSpeed) * Math.min(1, 2.5 * clampedDt);
  }

  // Smooth steering input (fast snap-back to straight when released)
  const rawSteer =
    Math.abs(input.steerAxis) > 0.001
      ? input.steerAxis
      : (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const steerLerp = Math.abs(rawSteer) < 0.02 ? 18 : 9.5;
  state.steerSmoothed += (rawSteer - state.steerSmoothed) * Math.min(1, steerLerp * clampedDt);
  if (Math.abs(rawSteer) < 0.02 && Math.abs(state.steerSmoothed) < 0.015) {
    state.steerSmoothed = 0;
  }

  // Drift activation (Space + moving fast + turning)
  const absSpeed = Math.abs(state.speed);
  const canDrift = input.drift && state.speed > 14 && Math.abs(state.steerSmoothed) > 0.15;
  state.isDrifting = canDrift;

  if (absSpeed > 0.4) {
    // Progressive high-speed stability so the car never whips into uncontrolled circles
    const lowSpeedRamp = Math.min(1, absSpeed / 14);
    const highSpeedStability = Math.max(0.28, 1 - absSpeed / 95);
    const speedSteerCurve = lowSpeedRamp * highSpeedStability;
    const driftTurnBoost = canDrift ? 1.32 : 1.0;
    const reverseSign = state.speed >= 0 ? 1 : -1;
    const yawRate =
      state.steerSmoothed *
      1.45 *
      handlingFactor *
      steeringSensitivity *
      speedSteerCurve *
      driftTurnBoost *
      reverseSign;

    state.heading += yawRate * clampedDt;

    if (canDrift) {
      state.speed *= 1 - 0.14 * clampedDt;
      const targetSlip = -state.steerSmoothed * 0.24;
      state.driftSlipAngle += (targetSlip - state.driftSlipAngle) * Math.min(1, 6.5 * clampedDt);
      state.lateralSpeed +=
        (state.steerSmoothed * state.speed * 0.18 - state.lateralSpeed) * Math.min(1, 5 * clampedDt);
    } else {
      state.driftSlipAngle += (0 - state.driftSlipAngle) * Math.min(1, 10 * clampedDt);
      state.lateralSpeed += (0 - state.lateralSpeed) * Math.min(1, 12 * clampedDt);
    }
  } else {
    state.driftSlipAngle *= 0.8;
    state.lateralSpeed *= 0.8;
  }

  // Integrate XZ world position (heading = 0 -> forward is -Z, right is +X)
  const forwardX = -Math.sin(state.heading);
  const forwardZ = -Math.cos(state.heading);
  const rightX = Math.cos(state.heading);
  const rightZ = -Math.sin(state.heading);

  state.x += (forwardX * state.speed + rightX * state.lateralSpeed) * clampedDt;
  state.z += (forwardZ * state.speed + rightZ * state.lateralSpeed) * clampedDt;

  // Resolve collisions against city obstacles & live vehicles
  let impactIntensity = 0;
  let impactX = state.x;
  let impactZ = state.z;
  const preImpactSpeed = Math.abs(state.speed);

  const col = collisionWorld.resolveCircle(state.x, state.z, 1.35);
  if (col.hit) {
    state.x = col.x;
    state.z = col.z;
    impactX = state.x - col.normalX * 1.1;
    impactZ = state.z - col.normalZ * 1.1;
    impactIntensity = Math.min(1, preImpactSpeed / 38);

    const travelDot = (forwardX * col.normalX + forwardZ * col.normalZ) * Math.sign(state.speed || 1);
    if (travelDot < -0.55) {
      state.speed = -state.speed * 0.25;
      state.lateralSpeed = 0;
    } else if (travelDot < 0) {
      state.speed *= 0.82;
      state.lateralSpeed *= 0.35;
    }
  }

  // Smooth chassis visual pitch & roll
  const targetRoll = -state.steerSmoothed * Math.min(1, absSpeed / 35) * (canDrift ? 0.085 : 0.05);
  state.pitch += (targetPitch - state.pitch) * Math.min(1, 8 * clampedDt);
  state.roll += (targetRoll - state.roll) * Math.min(1, 8 * clampedDt);

  return { impactIntensity, impactX, impactZ };
}

/** Derive arcade RPM (0..1) and Gear (-1, 1..6) from speed */
export function computeGearAndRpm(speedMs: number, topSpeedKmh: number): { gear: number; rpm: number } {
  if (speedMs < -0.5) {
    return { gear: -1, rpm: Math.min(0.95, 0.25 + Math.abs(speedMs) / 24) };
  }
  const kmh = Math.max(0, speedMs * 3.6);
  const ratio = Math.min(1.15, kmh / Math.max(120, topSpeedKmh));
  const gearThresholds = [0, 0.16, 0.34, 0.54, 0.74, 0.92, 1.25];
  let gear = 1;
  for (let i = 1; i < gearThresholds.length; i++) {
    if (ratio >= gearThresholds[i - 1]) gear = Math.min(6, i);
  }
  const low = gearThresholds[gear - 1];
  const high = gearThresholds[gear];
  const gearProgress = Math.max(0, Math.min(1, (ratio - low) / Math.max(0.05, high - low)));
  const rpm = Math.min(1, 0.18 + gearProgress * 0.8);
  return { gear, rpm };
}
