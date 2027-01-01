import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getVehicleById } from './assetsRegistry';
import { VehicleModel, type VehicleMotionRef } from './VehicleModel';
import { collisionWorld } from './collisionWorld';
import { remotePlayerRef } from '../lib/p2pMultiplayer';

/**
 * Renders the live online P2P opponent's 3D vehicle with smooth interpolation,
 * spinning/steering wheels, solid collision, and a glowing cyan beacon ring.
 */
export function RemotePlayerCar() {
  const groupRef = useRef<THREE.Group>(null);
  const smoothPosRef = useRef({ x: -4.5, z: 205, heading: 0 });
  const motionRef = useRef<VehicleMotionRef>({ speed: 0, steer: 0 });

  const vehicle = useMemo(
    () => getVehicleById(remotePlayerRef.vehicleId),
    [remotePlayerRef.vehicleId]
  );

  useEffect(() => {
    return () => {
      collisionWorld.removeVehicle('p2p-opponent');
    };
  }, []);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (!remotePlayerRef.connected) {
      groupRef.current.visible = false;
      collisionWorld.removeVehicle('p2p-opponent');
      return;
    }

    groupRef.current.visible = true;
    const dt = Math.min(delta, 0.05);
    const lerpFactor = 1 - Math.exp(-14 * dt);

    const cur = smoothPosRef.current;
    cur.x += (remotePlayerRef.x - cur.x) * lerpFactor;
    cur.z += (remotePlayerRef.z - cur.z) * lerpFactor;

    let dHeading = remotePlayerRef.heading - cur.heading;
    while (dHeading > Math.PI) dHeading -= Math.PI * 2;
    while (dHeading < -Math.PI) dHeading += Math.PI * 2;
    cur.heading += dHeading * lerpFactor;

    groupRef.current.position.set(cur.x, 0, cur.z);
    groupRef.current.rotation.y = cur.heading;

    motionRef.current.speed = remotePlayerRef.speed;
    motionRef.current.steer = remotePlayerRef.steer;

    collisionWorld.upsertVehicle('p2p-opponent', cur.x, cur.z, 1.7);
  });

  return (
    <group ref={groupRef} position={[-4.5, 0, 205]}>
      <Suspense fallback={null}>
        <VehicleModel vehicle={vehicle} showUnderglow motionRef={motionRef} />
      </Suspense>

      {/* Overhead cyan online rival marker + floating player name tag */}
      <mesh position={[0, 3.0, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.38, 0.72, 4]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      <Html position={[0, 3.7, 0]} center distanceFactor={26}>
        <div className="pointer-events-none whitespace-nowrap rounded-full bg-veloster-navy/85 border border-sky-400/70 px-2.5 py-0.5 font-display text-[10px] font-bold text-sky-300 shadow-lg">
          {remotePlayerRef.name}
        </div>
      </Html>
    </group>
  );
}
