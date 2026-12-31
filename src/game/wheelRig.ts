import * as THREE from 'three';

export interface WheelRig {
  wheels: Array<{
    node: THREE.Object3D;
    isFront: boolean;
    /** +1 for left wheels (rotY≈0), -1 for right wheels (rotY≈PI) so all 4 roll forward together */
    spinSign: 1 | -1;
    baseRotY: number;
  }>;
  spinAngle: number;
}

/**
 * Finds all wheel nodes (Wheel_FL/FR/RL/RR or Wheel_Front_L/R/Rear_L/R) in a cloned vehicle GLB
 * and configures YXZ Euler order so front steering (Y) and rolling spin (X) combine cleanly.
 */
export function extractWheelRig(root: THREE.Object3D): WheelRig {
  const wheels: WheelRig['wheels'] = [];

  root.traverse((obj) => {
    const name = obj.name || '';
    if (!/wheel/i.test(name) || /steering/i.test(name)) return;

    const isFront = /fl|fr|front/i.test(name);
    const isRight = /fr|rr|_r\b|right/i.test(name);

    obj.rotation.order = 'YXZ';
    const baseRotY = obj.rotation.y;

    wheels.push({
      node: obj,
      isFront,
      spinSign: isRight ? -1 : 1,
      baseRotY,
    });
  });

  return { wheels, spinAngle: 0 };
}

/**
 * Advances wheel rolling spin (from signed speed in m/s) and applies front wheel steering angle.
 */
export function updateWheelRig(
  rig: WheelRig,
  speedMs: number,
  dt: number,
  steerSmoothed = 0,
  wheelRadius = 0.35
): void {
  rig.spinAngle += (speedMs / wheelRadius) * dt;
  const maxSteerRad = 0.42;
  const steerRad = steerSmoothed * maxSteerRad;

  for (let i = 0; i < rig.wheels.length; i++) {
    const w = rig.wheels[i];
    w.node.rotation.x = rig.spinAngle * w.spinSign;
    if (w.isFront) {
      w.node.rotation.y = w.baseRotY + steerRad;
    }
  }
}
