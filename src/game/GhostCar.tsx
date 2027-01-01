import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { getVehicleById } from './assetsRegistry';
import { loadGhostForCity, sampleGhostFrame, type GhostFrame } from './ghostSystem';
import { useGameStore } from '../store/gameStore';

interface GhostCarProps {
  cityId: string;
  runId: number;
}

/**
 * Translucent cyan holographic Ghost Car replaying the player's personal best time in Practice mode!
 */
export function GhostCar({ cityId, runId }: GhostCarProps) {
  const ghostRun = useMemo(() => loadGhostForCity(cityId), [cityId, runId]);
  if (!ghostRun) return null;

  return (
    <Suspense fallback={null}>
      <GhostCarMesh
        vehicleId={ghostRun.vehicleId}
        frames={ghostRun.frames}
      />
    </Suspense>
  );
}

function GhostCarMesh({
  vehicleId,
  frames,
}: {
  vehicleId: string;
  frames: GhostFrame[];
}) {
  const vehicle = useMemo(() => getVehicleById(vehicleId), [vehicleId]);
  const { scene } = useGLTF(vehicle.url);
  const groupRef = useRef<THREE.Group>(null);

  const ghostScene = useMemo(() => {
    const clone = scene.clone(true);
    const holoMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).material = holoMat;
      }
    });
    return clone;
  }, [scene]);

  useFrame(() => {
    const state = useGameStore.getState();
    if (!groupRef.current) return;
    if (state.countdownActive || state.screen !== 'racing') {
      groupRef.current.visible = false;
      return;
    }
    const sample = sampleGhostFrame(frames, state.telemetry.elapsedMs / 1000);
    if (!sample) {
      groupRef.current.visible = false;
      return;
    }
    groupRef.current.visible = true;
    groupRef.current.position.set(sample.x, 0.04, sample.z);
    groupRef.current.rotation.y = sample.h;
  });

  return (
    <group ref={groupRef} visible={false}>
      <primitive
        object={ghostScene}
        scale={vehicle.scale}
        rotation={vehicle.rotation}
        position={[0, vehicle.yOffset, 0]}
      />
    </group>
  );
}
