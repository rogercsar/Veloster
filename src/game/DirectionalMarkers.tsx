import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { RouteWaypoint } from './routes';

interface DirectionalMarkersProps {
  waypoints: RouteWaypoint[];
  startPosition: [number, number, number];
  currentCheckpoint: number;
}

/**
 * Need for Speed style holographic directional arrows & checkpoint arches.
 * Zero physical barriers — purely visual guidance through the open city.
 */
export function DirectionalMarkers({
  waypoints,
  startPosition,
  currentCheckpoint,
}: DirectionalMarkersProps) {
  const chevronsGroupRef = useRef<THREE.Group>(null);
  const activeGateRef = useRef<THREE.Group>(null);

  // Build floating holographic chevrons along the active & upcoming route segments
  const chevrons = useMemo(() => {
    const items: Array<{ x: number; z: number; rotY: number; segmentIdx: number }> = [];
    const points = [{ x: startPosition[0], z: startPosition[2] }, ...waypoints];

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const rotY = Math.atan2(dx, dz);
      const count = Math.max(2, Math.floor(dist / 36));
      for (let s = 1; s < count; s++) {
        const t = s / count;
        items.push({
          x: a.x + dx * t,
          z: a.z + dz * t,
          rotY,
          segmentIdx: i,
        });
      }
    }
    return items;
  }, [waypoints, startPosition]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (chevronsGroupRef.current) {
      chevronsGroupRef.current.position.y = 3.2 + Math.sin(t * 3.5) * 0.35;
    }
    if (activeGateRef.current) {
      activeGateRef.current.rotation.y = t * 0.8;
    }
  });

  const activeWp = waypoints[currentCheckpoint];
  const finishWp = waypoints[waypoints.length - 1];
  const isFinalTarget = currentCheckpoint === waypoints.length - 1;

  return (
    <group>
      {/* Floating Holographic Street Chevrons (only show active + next segment to keep view clean) */}
      <group ref={chevronsGroupRef}>
        {chevrons
          .filter((c) => c.segmentIdx === currentCheckpoint || c.segmentIdx === currentCheckpoint + 1)
          .map((c, idx) => {
            const isCurrentSeg = c.segmentIdx === currentCheckpoint;
            return (
              <group key={idx} position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]}>
                {/* Left & Right glowing arrow wings forming a bold chevron '>' pointing toward target */}
                <mesh position={[-1.4, 0, -0.8]} rotation={[0, Math.PI / 4, 0]}>
                  <boxGeometry args={[3.4, 0.28, 0.55]} />
                  <meshBasicMaterial
                    color={isCurrentSeg ? '#ff7a18' : '#eab308'}
                    transparent
                    opacity={isCurrentSeg ? 0.92 : 0.4}
                  />
                </mesh>
                <mesh position={[1.4, 0, -0.8]} rotation={[0, -Math.PI / 4, 0]}>
                  <boxGeometry args={[3.4, 0.28, 0.55]} />
                  <meshBasicMaterial
                    color={isCurrentSeg ? '#ff7a18' : '#eab308'}
                    transparent
                    opacity={isCurrentSeg ? 0.92 : 0.4}
                  />
                </mesh>
              </group>
            );
          })}
      </group>

      {/* Active Checkpoint Holographic Beacon */}
      {activeWp && (
        <group position={[activeWp.x, 0, activeWp.z]}>
          {/* Ground ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
            <ringGeometry args={[activeWp.radius * 0.55, activeWp.radius * 0.72, 32]} />
            <meshBasicMaterial
              color={isFinalTarget ? '#eab308' : '#ff7a18'}
              transparent
              opacity={0.75}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Translucent vertical light pillar */}
          <mesh position={[0, 22, 0]}>
            <cylinderGeometry args={[activeWp.radius * 0.45, activeWp.radius * 0.55, 44, 24, 1, true]} />
            <meshBasicMaterial
              color={isFinalTarget ? '#facc15' : '#ff7a18'}
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Rotating holographic crown */}
          <group ref={activeGateRef} position={[0, 9, 0]}>
            <mesh>
              <torusGeometry args={[8.5, 0.35, 8, 28]} />
              <meshBasicMaterial color={isFinalTarget ? '#facc15' : '#ff7a18'} />
            </mesh>
          </group>
        </group>
      )}

      {/* Permanent Finish Line Arch */}
      {finishWp && (
        <group position={[finishWp.x, 0, finishWp.z]}>
          <mesh position={[-11, 6, 0]}>
            <boxGeometry args={[1.1, 12, 1.1]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[11, 6, 0]}>
            <boxGeometry args={[1.1, 12, 1.1]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 11.8, 0]}>
            <boxGeometry args={[23.5, 2.2, 1.4]} />
            <meshBasicMaterial color="#eab308" />
          </mesh>
        </group>
      )}
    </group>
  );
}
