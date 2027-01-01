import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { getCityById, getVehicleById } from './assetsRegistry';
import { getRouteForCity } from './routes';
import { CityWorld } from './CityWorld';
import { DirectionalMarkers } from './DirectionalMarkers';
import { PlayerCar } from './PlayerCar';
import { AiRivals } from './AiRivals';
import { RemotePlayerCar } from './RemotePlayerCar';
import { GhostCar } from './GhostCar';
import { VehicleModel } from './VehicleModel';
import { useGameStore } from '../store/gameStore';

function ShowroomTurntable({ isGarage }: { isGarage: boolean }) {
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const neonColors = useGameStore((s) => s.neonColors);
  const vehicle = useMemo(() => getVehicleById(selectedVehicleId), [selectedVehicleId]);
  const activeNeon = neonColors[vehicle.id] || vehicle.accentColor;
  const turntableRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (turntableRef.current) {
      turntableRef.current.rotation.y += delta * 0.28;
    }
  });

  return (
    <group position={[isGarage ? -1.4 : 0, 0.02, 160]}>
      <group ref={turntableRef}>
        <Suspense fallback={null}>
          <VehicleModel vehicle={vehicle} showUnderglow neonColorOverride={activeNeon} />
        </Suspense>

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[3.25, 3.45, 64]} />
          <meshBasicMaterial color={activeNeon} />
        </mesh>
      </group>

      <ContactShadows
        position={[0, 0.01, 0]}
        frames={1}
        resolution={256}
        opacity={0.7}
        scale={12}
        blur={2.0}
        far={4}
      />

      <Sparkles
        count={24}
        scale={[10, 4, 10]}
        size={2}
        speed={0.3}
        color={activeNeon}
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
      camera.position.set(5.8, 2.5, 168.8);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 52;
        camera.updateProjectionMatrix();
      }
    } else if (size.height <= 520) {
      camera.position.set(isGarage ? 5.2 : 5.4, 2.1, 166.8);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = 45;
        camera.updateProjectionMatrix();
      }
    } else {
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

/**
 * Single Persistent WebGL Canvas across Menu, Garage, and Race!
 * Eliminates WebGL context loss, VRAM spikes, and HDRI reloads when switching screens.
 */
export function GameCanvas() {
  const screen = useGameStore((s) => s.screen);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const gameMode = useGameStore((s) => s.gameMode);
  const raceRunId = useGameStore((s) => s.raceRunId);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);

  const city = useMemo(() => getCityById(selectedCityId), [selectedCityId]);
  const route = useMemo(() => getRouteForCity(selectedCityId), [selectedCityId]);
  const [currentCheckpoint, setCurrentCheckpoint] = useState(0);

  const isRacingView = screen === 'racing' || screen === 'finished';
  const isGarage = screen === 'garage';
  const highQuality = graphicsQuality === 'high';
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));

  const dpr: [number, number] =
    graphicsQuality === 'low'
      ? [1, 1]
      : isMobile
        ? [1, 1.25]
        : graphicsQuality === 'medium'
          ? [1, 1.5]
          : [1, 2];

  return (
    <Canvas
      shadows={highQuality && !isMobile}
      dpr={dpr}
      camera={{ position: [5.4, 2.3, 166.2], fov: 45, near: 0.5, far: isMobile ? 850 : 1400 }}
      gl={{
        antialias: !isMobile && graphicsQuality !== 'low',
        powerPreference: 'high-performance',
        stencil: false,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
        });
      }}
      className="w-full h-full"
    >
      {/* Shared City & HDRI Environment stays mounted continuously */}
      <CityWorld
        city={city}
        highQuality={highQuality}
        previewOnly={!isRacingView}
        runId={raceRunId}
      />

      {isRacingView ? (
        <>
          <DirectionalMarkers
            waypoints={route.waypoints}
            startPosition={route.startPosition}
            currentCheckpoint={currentCheckpoint}
          />
          <PlayerCar
            route={route}
            runId={raceRunId}
            onCheckpointChange={setCurrentCheckpoint}
          />
          <AiRivals route={route} runId={raceRunId} mode={gameMode} />
          {gameMode === 'p2p' && <RemotePlayerCar />}
          {gameMode === 'practice' && <GhostCar cityId={city.id} runId={raceRunId} />}
        </>
      ) : (
        <>
          <spotLight
            position={[6, 9, 166]}
            angle={0.5}
            penumbra={0.8}
            intensity={2.4}
            color="#fff7ed"
          />
          <spotLight
            position={[-7, 5, 155]}
            angle={0.55}
            penumbra={1}
            intensity={1.8}
            color="#ff7a18"
          />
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
        </>
      )}
    </Canvas>
  );
}
