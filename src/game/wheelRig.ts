import * as THREE from 'three';

export interface WheelRig {
  wheels: Array<{
    node: THREE.Object3D;
    isFront: boolean;
    /** +1 for left wheels, -1 for right wheels (whose baseQuat is rotated 180° around Y) */
    spinSign: 1 | -1;
    baseQuat: THREE.Quaternion;
  }>;
  spinAngle: number;
}

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);
const tempSteerQuat = new THREE.Quaternion();
const tempSpinQuat = new THREE.Quaternion();

function isWheelName(name: string): boolean {
  return /wheel/i.test(name) && !/steering/i.test(name);
}

/**
 * Finds only the top-level wheel nodes (Wheel_FL/FR/RL/RR or Wheel_Front_L/R/Rear_L/R)
 * in a cloned vehicle GLB, skipping child primitive sub-meshes so wheels are never double-rotated.
 */
export function extractWheelRig(root: THREE.Object3D): WheelRig {
  const wheels: WheelRig['wheels'] = [];

  root.traverse((obj) => {
    const name = obj.name || '';
    if (!isWheelName(name)) return;
    // Skip child primitive meshes (e.g. Wheel_FL_1) whose parent is already a wheel node
    if (obj.parent && isWheelName(obj.parent.name || '')) return;

    const isFront = /fl|fr|front/i.test(name);
    const isRight = /fr|rr|_r\b|right/i.test(name);

    wheels.push({
      node: obj,
      isFront,
      spinSign: isRight ? -1 : 1,
      baseQuat: obj.quaternion.clone(),
    });
  });

  return { wheels, spinAngle: 0 };
}

/**
 * Advances wheel rolling spin (around local X axle) and applies front-wheel steering (around vertical Y)
 * using pure Quaternions so 180°-mirrored right wheels never flip or spin sideways.
 */
export function updateWheelRig(
  rig: WheelRig,
  speedMs: number,
  dt: number,
  steerSmoothed = 0,
  wheelRadius = 0.35
): void {
  rig.spinAngle += (speedMs / wheelRadius) * dt;
  const maxSteerRad = 0.38;
  const steerRad = steerSmoothed * maxSteerRad;

  for (let i = 0; i < rig.wheels.length; i++) {
    const w = rig.wheels[i];
    tempSpinQuat.setFromAxisAngle(AXIS_X, rig.spinAngle * w.spinSign);

    if (w.isFront) {
      tempSteerQuat.setFromAxisAngle(AXIS_Y, steerRad);
      // Order: steer around vertical Y -> apply wheel's base orientation -> roll around local X axle
      w.node.quaternion.copy(tempSteerQuat).multiply(w.baseQuat).multiply(tempSpinQuat);
    } else {
      w.node.quaternion.copy(w.baseQuat).multiply(tempSpinQuat);
    }
  }
}
