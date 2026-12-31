import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { getCityById, getVehicleById } from './assetsRegistry';
import { VehicleModel } from './VehicleModel';
import { CityWorld } from './CityWorld';
import { useGameStore } from '../store/gameStore';

function ShowroomTurntable({ isGarage }: { isGarage: boolean }) {
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const vehicle = useMemo(() => getVehicleById(selectedVehicleId), [selectedVehicleId]);
  const turntableRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (turntableRef.current) {
      turntableRef.current.rotation.y += delta * 0.28;
    }
  });

  // In Garage, shift the vehicle clearly to the LEFT side of the frame
  return (
    <group position={[isGarage ? -1.4 : 0, 0.02, 160]}>
      {/* Rotating Vehicle + Sleek Neon Ring right on the City Avenue */}
      <group ref={turntableRef}>
        <Suspense fallback={null}>
          <VehicleModel vehicle={vehicle} showUnderglow />
        </Suspense>

        {/* Glowing Amber / Accent Ring flush on the asphalt */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[3.25, 3.45, 64]} />
          <meshBasicMaterial color={vehicle.accentColor} />
        </mesh>
      </group>

      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.75}
        scale={12}
        blur={2.0}
        far={4}
      />

      <Sparkles
        count={40}
        scale={[10, 4, 10]}
        size={2}
        speed={0.3}
        color={vehicle.accentColor}
        opacity={0.4}
      />
    </group>
  );
}

function ResponsiveShowroomCamera({ isGarage }: { isGarage: boolean }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const targetX = isGarage ? 0.6 : 0;

    if (aspect < 0.85) {
      // Portrait mobile
      camera.position.set(5.8, 2.5, 168.8);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 52;
        camera.updateProjectionMatrix();
      }
    } else if (size.height <= 520) {
      // Landscape mobile (e.g. 852x393)
      camera.position.set(isGarage ? 5.2 : 5.4, 2.1, 166.8);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 45;
        camera.updateProjectionMatrix();
      }
    } else {
      // Desktop
      camera.position.set(isGarage ? 5.4 : 5.2, 2.3, 166.2);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 44;
        camera.updateProjectionMatrix();
      }
    }
    camera.lookAt(targetX, 0.85, 160);
  }, [camera, size.width, size.height, isGarage]);
  return null;
}

export function ShowroomScene() {
  const screen = useGameStore((s) => s.screen);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const city = useMemo(() => getCityById(selectedCityId), [selectedCityId]);
  const isGarage = screen === 'garage';

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [5.6, 2.4, 166.4], fov: 44, near: 0.3, far: 1400 }}
      className="w-full h-full"
    >
      {/* Live Selected City Map rendered right behind the car! */}
      <CityWorld city={city} previewOnly highQuality />

      {/* Showroom Key & Rim Spotlights on the Car */}
      <spotLight
        position={[6, 9, 166]}
        angle={0.5}
        penumbra={0.8}
        intensity={2.6}
        color="#fff7ed"
      />
      <spotLight
        position={[-7, 5, 155]}
        angle={0.55}
        penumbra={1}
        intensity={2.0}
        color="#ff7a18"
      />

      <Environment preset="night" />
      <ResponsiveShowroomCamera isGarage={isGarage} />
      <ShowroomTurntable isGarage={isGarage} />

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        enableRotate={!isGarage}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 2.25}
        target={[isGarage ? 0.6 : 0, 0.85, 160]}
      />
    </Canvas>
  );
}
