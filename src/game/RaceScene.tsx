import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { getCityById } from './assetsRegistry';
import { getRouteForCity } from './routes';
import { CityWorld } from './CityWorld';
import { DirectionalMarkers } from './DirectionalMarkers';
import { PlayerCar } from './PlayerCar';
import { AiRivals } from './AiRivals';
import { RemotePlayerCar } from './RemotePlayerCar';
import { useGameStore } from '../store/gameStore';

export function RaceScene() {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const gameMode = useGameStore((s) => s.gameMode);
  const raceRunId = useGameStore((s) => s.raceRunId);
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);

  const city = useMemo(() => getCityById(selectedCityId), [selectedCityId]);
  const route = useMemo(() => getRouteForCity(selectedCityId), [selectedCityId]);
  const [currentCheckpoint, setCurrentCheckpoint] = useState(0);

  const highQuality = graphicsQuality === 'high';
  const isMobile =
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));

  // Cap mobile DPR to 1.25 max for dramatic GPU fragment savings while staying crisp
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
      camera={{ fov: 64, near: 0.5, far: isMobile ? 850 : 1400, position: [0, 6, 222] }}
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
      <CityWorld city={city} highQuality={highQuality} runId={raceRunId} />
      <DirectionalMarkers
        waypoints={route.waypoints}
        startPosition={route.startPosition}
        currentCheckpoint={currentCheckpoint}
      />
      <PlayerCar route={route} runId={raceRunId} onCheckpointChange={setCurrentCheckpoint} />
      <AiRivals route={route} runId={raceRunId} mode={gameMode} />
      {gameMode === 'p2p' && <RemotePlayerCar />}
    </Canvas>
  );
}
