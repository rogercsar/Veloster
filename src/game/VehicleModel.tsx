import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { VehicleAsset } from './assetsRegistry';
import { extractWheelRig, updateWheelRig } from './wheelRig';
import { useGameStore } from '../store/gameStore';

export interface VehicleMotionRef {
  speed: number;
  steer: number;
}

interface VehicleModelProps {
  vehicle: VehicleAsset;
  showUnderglow?: boolean;
  /** Optional live motion ref (m/s & steer -1..+1) to spin & steer the 3D wheels every frame */
  motionRef?: React.MutableRefObject<VehicleMotionRef>;
}

export function VehicleModel({ vehicle, showUnderglow = true, motionRef }: VehicleModelProps) {
  const { scene } = useGLTF(vehicle.url);

  const { clonedScene, wheelRig } = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat.isMeshStandardMaterial) {
            mat.envMapIntensity = 1.2;
          }
        }
      }
    });
    const rig = extractWheelRig(clone);
    return { clonedScene: clone, wheelRig: rig };
  }, [scene]);

  useFrame((_, delta) => {
    if (!motionRef || useGameStore.getState().isPaused) return;
    const dt = Math.min(delta, 0.05);
    updateWheelRig(wheelRig, motionRef.current.speed, dt, motionRef.current.steer);
  });

  return (
    <group>
      <primitive
        object={clonedScene}
        scale={vehicle.scale}
        rotation={vehicle.rotation}
        position={[0, vehicle.yOffset, 0]}
      />

      {/* Grounded contact shadow directly beneath chassis */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[vehicle.dimensions[0] * 1.05, vehicle.dimensions[2] * 1.02]} />
        <meshBasicMaterial color="#02040a" transparent opacity={0.62} depthWrite={false} />
      </mesh>

      {/* Subtle street-racing amber underglow */}
      {showUnderglow && (
        <pointLight
          position={[0, 0.25, 0]}
          color={vehicle.accentColor}
          intensity={1.5}
          distance={6.0}
          decay={2}
        />
      )}
    </group>
  );
}
