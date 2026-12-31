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
 * Need for Speed style visual route guidance (ZERO physical barriers):
 * - Continuous glowing racing-line ribbon along all remaining street segments
 * - Ground & aerial directional chevrons strictly aligned to the street centerline
 * - Turn-indicator holographic walls facing the approaching driver with accurate <<< (left) or >>> (right) arrows
 * - Illuminated checkpoint archways & checkered Finish Line gantry
 */
export function DirectionalMarkers({
  waypoints,
  startPosition,
  currentCheckpoint,
}: DirectionalMarkersProps) {
  const aerialGroupRef = useRef<THREE.Group>(null);
  const activeGateRef = useRef<THREE.Group>(null);

  const routeGeometry = useMemo(() => {
    const chevrons: Array<{ x: number; z: number; rotY: number; segmentIdx: number; order: number }> = [];
    const ribbons: Array<{ x: number; z: number; len: number; rotY: number; segmentIdx: number }> = [];
    const turnSigns: Array<{
      x: number;
      z: number;
      facingRotY: number;
      turnDir: 'left' | 'right';
      wpIdx: number;
    }> = [];

    const points = [{ x: startPosition[0], z: startPosition[2] }, ...waypoints];

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz) || 1;
      // Local +Z points from a -> b
      const rotY = Math.atan2(dx, dz);

      ribbons.push({
        x: (a.x + b.x) / 2,
        z: (a.z + b.z) / 2,
        len: Math.max(1, dist - 8),
        rotY,
        segmentIdx: i,
      });

      const count = Math.max(3, Math.floor(dist / 26));
      for (let s = 1; s < count; s++) {
        const t = s / count;
        chevrons.push({
          x: a.x + dx * t,
          z: a.z + dz * t,
          rotY,
          segmentIdx: i,
          order: s,
        });
      }

      // Place a holographic turn wall ONLY when there is a real Left or Right turn at waypoint b
      if (i < points.length - 2) {
        const c = points[i + 2];
        const ndx = c.x - b.x;
        const ndz = c.z - b.z;
        const ndist = Math.hypot(ndx, ndz) || 1;
        // XZ cross product: > 0 means RIGHT turn, < 0 means LEFT turn
        const cross = (dx / dist) * (ndz / ndist) - (dz / dist) * (ndx / ndist);

        if (Math.abs(cross) > 0.25) {
          // Wall sits 15m past the center of intersection b, facing BACK toward the approaching driver (a)
          const facingRotY = Math.atan2(-dx, -dz);
          turnSigns.push({
            x: b.x + (dx / dist) * 15,
            z: b.z + (dz / dist) * 15,
            facingRotY,
            turnDir: cross > 0 ? 'right' : 'left',
            wpIdx: i,
          });
        }
      }
    }

    return { chevrons, ribbons, turnSigns };
  }, [waypoints, startPosition]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (aerialGroupRef.current) {
      aerialGroupRef.current.position.y = 3.5 + Math.sin(t * 3.6) * 0.3;
    }
    if (activeGateRef.current) {
      activeGateRef.current.rotation.y = t * 1.1;
    }
  });

  const activeWp = waypoints[currentCheckpoint];
  const finishWp = waypoints[waypoints.length - 1];
  const isFinalTarget = currentCheckpoint === waypoints.length - 1;

  const activeArchRotY = useMemo(() => {
    if (!activeWp) return 0;
    const prev =
      currentCheckpoint === 0
        ? { x: startPosition[0], z: startPosition[2] }
        : waypoints[currentCheckpoint - 1];
    return Math.atan2(activeWp.x - prev.x, activeWp.z - prev.z);
  }, [activeWp, currentCheckpoint, startPosition, waypoints]);

  return (
    <group>
      {/* Continuous Glowing Ground Racing-Line Ribbon along ALL remaining segments (no sudden disappearing!) */}
      {routeGeometry.ribbons
        .filter((r) => r.segmentIdx >= currentCheckpoint)
        .map((r, idx) => {
          const isCurrent = r.segmentIdx === currentCheckpoint;
          const isNext = r.segmentIdx === currentCheckpoint + 1;
          return (
            <group key={`rib-${idx}`} position={[r.x, 0.08, r.z]} rotation={[0, r.rotY, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[isCurrent ? 2.4 : isNext ? 1.8 : 1.1, r.len]} />
                <meshBasicMaterial
                  color={isCurrent ? '#ff7a18' : isNext ? '#facc15' : '#fb923c'}
                  transparent
                  opacity={isCurrent ? 0.32 : isNext ? 0.2 : 0.1}
                  depthWrite={false}
                />
              </mesh>
            </group>
          );
        })}

      {/* Ground-Level Luminous Chevrons (active + next segment, tip pointing strictly along +Z) */}
      {routeGeometry.chevrons
        .filter((c) => c.segmentIdx === currentCheckpoint || c.segmentIdx === currentCheckpoint + 1)
        .map((c, idx) => {
          const isCurrent = c.segmentIdx === currentCheckpoint;
          return (
            <group key={`gchev-${idx}`} position={[c.x, 0.12, c.z]} rotation={[0, c.rotY, 0]}>
              <mesh position={[-1.4, 0, -0.75]} rotation={[0, Math.PI / 4, 0]}>
                <boxGeometry args={[3.4, 0.08, 0.65]} />
                <meshBasicMaterial
                  color={isCurrent ? '#ff7a18' : '#facc15'}
                  transparent
                  opacity={isCurrent ? 0.92 : 0.5}
                />
              </mesh>
              <mesh position={[1.4, 0, -0.75]} rotation={[0, -Math.PI / 4, 0]}>
                <boxGeometry args={[3.4, 0.08, 0.65]} />
                <meshBasicMaterial
                  color={isCurrent ? '#ff7a18' : '#facc15'}
                  transparent
                  opacity={isCurrent ? 0.92 : 0.5}
                />
              </mesh>
            </group>
          );
        })}

      {/* Aerial Floating Holographic Chevrons (active segment only to keep sightline clean) */}
      <group ref={aerialGroupRef}>
        {routeGeometry.chevrons
          .filter((c) => c.segmentIdx === currentCheckpoint && c.order % 2 === 1)
          .map((c, idx) => (
            <group key={`achev-${idx}`} position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]}>
              <mesh position={[-1.35, 0, -0.75]} rotation={[0, Math.PI / 4, 0]}>
                <boxGeometry args={[3.2, 0.3, 0.5]} />
                <meshBasicMaterial color="#ff7a18" transparent opacity={0.9} />
              </mesh>
              <mesh position={[1.35, 0, -0.75]} rotation={[0, -Math.PI / 4, 0]}>
                <boxGeometry args={[3.2, 0.3, 0.5]} />
                <meshBasicMaterial color="#ff7a18" transparent opacity={0.9} />
              </mesh>
            </group>
          ))}
      </group>

      {/* NFS-Style Holographic Turn Walls facing the approaching driver with accurate Left (<<<) / Right (>>>) arrows */}
      {routeGeometry.turnSigns
        .filter((s) => s.wpIdx === currentCheckpoint || s.wpIdx === currentCheckpoint + 1)
        .map((s, idx) => {
          // Looking at the wall's +Z face: +X is to the driver's RIGHT, -X is to the driver's LEFT
          const arrowDir = s.turnDir === 'right' ? 1 : -1;
          const isCurrent = s.wpIdx === currentCheckpoint;
          return (
            <group
              key={`turn-${idx}`}
              position={[s.x, 4.4, s.z]}
              rotation={[0, s.facingRotY, 0]}
            >
              {/* Translucent amber wall panel */}
              <mesh>
                <planeGeometry args={[20, 4.8]} />
                <meshBasicMaterial
                  color="#ff7a18"
                  transparent
                  opacity={isCurrent ? 0.52 : 0.28}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>

              {/* 3 bold glowing directional chevrons pointing strictly LEFT (<<<) or RIGHT (>>>) */}
              {[-5.5, 0, 5.5].map((xOff) => (
                <group key={xOff} position={[xOff, 0, 0.16]} scale={[arrowDir, 1, 1]}>
                  <mesh position={[0, 0.65, 0]} rotation={[0, 0, -Math.PI / 5]}>
                    <boxGeometry args={[2.4, 0.48, 0.14]} />
                    <meshBasicMaterial color="#fef08a" />
                  </mesh>
                  <mesh position={[0, -0.65, 0]} rotation={[0, 0, Math.PI / 5]}>
                    <boxGeometry args={[2.4, 0.48, 0.14]} />
                    <meshBasicMaterial color="#fef08a" />
                  </mesh>
                </group>
              ))}
            </group>
          );
        })}

      {/* Active Checkpoint Illuminated Portal & Sky Beacon */}
      {activeWp && (
        <group position={[activeWp.x, 0, activeWp.z]} rotation={[0, activeArchRotY, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]}>
            <ringGeometry args={[activeWp.radius * 0.52, activeWp.radius * 0.72, 32]} />
            <meshBasicMaterial
              color={isFinalTarget ? '#facc15' : '#ff7a18'}
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>

          <mesh position={[-11, 5.5, 0]}>
            <boxGeometry args={[0.65, 11, 0.65]} />
            <meshBasicMaterial color={isFinalTarget ? '#facc15' : '#ff7a18'} transparent opacity={0.85} />
          </mesh>
          <mesh position={[11, 5.5, 0]}>
            <boxGeometry args={[0.65, 11, 0.65]} />
            <meshBasicMaterial color={isFinalTarget ? '#facc15' : '#ff7a18'} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0, 10.8, 0]}>
            <boxGeometry args={[22.6, 1.0, 0.65]} />
            <meshBasicMaterial color={isFinalTarget ? '#fef08a' : '#ff7a18'} transparent opacity={0.85} />
          </mesh>

          <mesh position={[0, 32, 0]}>
            <cylinderGeometry args={[activeWp.radius * 0.35, activeWp.radius * 0.48, 64, 20, 1, true]} />
            <meshBasicMaterial
              color={isFinalTarget ? '#facc15' : '#ff7a18'}
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          <group ref={activeGateRef} position={[0, 12.5, 0]}>
            <mesh>
              <torusGeometry args={[7.5, 0.32, 8, 28]} />
              <meshBasicMaterial color={isFinalTarget ? '#facc15' : '#ff7a18'} />
            </mesh>
          </group>
        </group>
      )}

      {/* Permanent Finish Line Gantry */}
      {finishWp && (
        <group position={[finishWp.x, 0, finishWp.z]}>
          <mesh position={[-12, 6.5, 0]}>
            <boxGeometry args={[1.2, 13, 1.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[12, 6.5, 0]}>
            <boxGeometry args={[1.2, 13, 1.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 12.6, 0]}>
            <boxGeometry args={[25.5, 2.4, 1.5]} />
            <meshBasicMaterial color="#eab308" />
          </mesh>
          {[-10, -6, -2, 2, 6, 10].map((cx) => (
            <mesh key={cx} position={[cx, 12.6, 0.8]}>
              <boxGeometry args={[2, 1.2, 0.1]} />
              <meshBasicMaterial color="#060c1a" />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}
