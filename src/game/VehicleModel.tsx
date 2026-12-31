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

/** Shared soft radial glow texture for zero-cost GPU underglow (replaces expensive per-car PointLights) */
let cachedGlowTex: THREE.CanvasTexture | null = null;
function getUnderglowTexture(): THREE.CanvasTexture {
  if (cachedGlowTex) return cachedGlowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  cachedGlowTex = new THREE.CanvasTexture(c);
  return cachedGlowTex;
}

export function VehicleModel({ vehicle, showUnderglow = true, motionRef }: VehicleModelProps) {
  const { scene } = useGLTF(vehicle.url);
  const highQuality = useGameStore((s) => s.settings.graphicsQuality === 'high');
  const glowTexture = useMemo(() => getUnderglowTexture(), []);

  const { clonedScene, wheelRig } = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = highQuality;
        mesh.receiveShadow = highQuality;
        if (mesh.material) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (mat.isMeshStandardMaterial) {
            mat.envMapIntensity = 1.1;
          }
        }
      }
    });
    const rig = extractWheelRig(clone);
    return { clonedScene: clone, wheelRig: rig };
  }, [scene, highQuality]);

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

      {/* Zero-cost baked radial street-racing underglow (no per-pixel PointLight overhead!) */}
      {showUnderglow && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.022, 0]}>
          <planeGeometry args={[vehicle.dimensions[0] * 1.9, vehicle.dimensions[2] * 1.45]} />
          <meshBasicMaterial
            map={glowTexture}
            color={vehicle.accentColor}
            transparent
            opacity={0.75}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
    </group>
  );
}
