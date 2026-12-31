import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { VehicleAsset } from './assetsRegistry';

interface VehicleModelProps {
  vehicle: VehicleAsset;
  showUnderglow?: boolean;
}

export function VehicleModel({ vehicle, showUnderglow = true }: VehicleModelProps) {
  const { scene } = useGLTF(vehicle.url);

  const clonedScene = useMemo(() => {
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
    return clone;
  }, [scene]);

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
