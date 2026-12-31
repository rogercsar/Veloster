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
 * Upgraded Need for Speed style visual guidance (ZERO physical barriers):
 * - Glowing holographic asphalt chevrons & aerial floating arrows pulsing sequentially
 * - Wide translucent holographic corner-indicator boards at upcoming turns
 * - Illuminated checkpoint archways & golden checkered Finish Line gantry
 */
export function DirectionalMarkers({
  waypoints,
  startPosition,
  currentCheckpoint,
}: DirectionalMarkersProps) {
  const aerialGroupRef = useRef<THREE.Group>(null);
  const activeGateRef = useRef<THREE.Group>(null);
  const pulseMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const routeGeometry = useMemo(() => {
    const chevrons: Array<{ x: number; z: number; rotY: number; segmentIdx: number; order: number }> = [];
    const ribbons: Array<{ x: number; z: number; len: number; rotY: number; segmentIdx: number }> = [];
    const turnSigns: Array<{ x: number; z: number; rotY: number; wpIdx: number }> = [];

    const points = [{ x: startPosition[0], z: startPosition[2] }, ...waypoints];

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      const rotY = Math.atan2(dx, dz);

      // Luminous center racing-line ribbon on the asphalt
      ribbons.push({
        x: (a.x + b.x) / 2,
        z: (a.z + b.z) / 2,
        len: Math.max(1, dist - 10),
        rotY,
        segmentIdx: i,
      });

      // Frequent directional chevrons every 24m
      const count = Math.max(3, Math.floor(dist / 24));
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

      // Holographic turn-indicator wall placed just past each waypoint pointing into the next segment
      if (i < points.length - 2) {
        const c = points[i + 2];
        const nextRotY = Math.atan2(c.x - b.x, c.z - b.z);
        turnSigns.push({
          x: b.x + (dx / Math.max(1, dist)) * 16,
          z: b.z + (dz / Math.max(1, dist)) * 16,
          rotY: nextRotY,
          wpIdx: i,
        });
      }
    }

    return { chevrons, ribbons, turnSigns };
  }, [waypoints, startPosition]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (aerialGroupRef.current) {
      aerialGroupRef.current.position.y = 3.6 + Math.sin(t * 3.8) * 0.35;
    }
    if (activeGateRef.current) {
      activeGateRef.current.rotation.y = t * 1.1;
    }
    if (pulseMatRef.current) {
      pulseMatRef.current.opacity = 0.45 + Math.sin(t * 6) * 0.25;
    }
  });

  const activeWp = waypoints[currentCheckpoint];
  const finishWp = waypoints[waypoints.length - 1];
  const isFinalTarget = currentCheckpoint === waypoints.length - 1;

  // Direction of active checkpoint archway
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
      {/* Glowing Ground Racing-Line Ribbon for Active + Next Segment */}
      {routeGeometry.ribbons
        .filter((r) => r.segmentIdx === currentCheckpoint || r.segmentIdx === currentCheckpoint + 1)
        .map((r, idx) => {
          const isCurrent = r.segmentIdx === currentCheckpoint;
          return (
            <mesh
              key={`rib-${idx}`}
              position={[r.x, 0.09, r.z]}
              rotation={[-Math.PI / 2, 0, r.rotY]}
            >
              <planeGeometry args={[isCurrent ? 2.4 : 1.4, r.len]} />
              <meshBasicMaterial
                color={isCurrent ? '#ff7a18' : '#eab308'}
                transparent
                opacity={isCurrent ? 0.28 : 0.14}
                depthWrite={false}
              />
            </mesh>
          );
        })}

      {/* Ground-Level Luminous Chevrons (directly on the street) */}
      {routeGeometry.chevrons
        .filter((c) => c.segmentIdx === currentCheckpoint || c.segmentIdx === currentCheckpoint + 1)
        .map((c, idx) => {
          const isCurrent = c.segmentIdx === currentCheckpoint;
          return (
            <group key={`gchev-${idx}`} position={[c.x, 0.14, c.z]} rotation={[0, c.rotY, 0]}>
              <mesh position={[-1.6, 0, -0.9]} rotation={[0, Math.PI / 4, 0]}>
                <boxGeometry args={[3.8, 0.08, 0.7]} />
                <meshBasicMaterial
                  color={isCurrent ? '#ff7a18' : '#eab308'}
                  transparent
                  opacity={isCurrent ? 0.9 : 0.45}
                />
              </mesh>
              <mesh position={[1.6, 0, -0.9]} rotation={[0, -Math.PI / 4, 0]}>
                <boxGeometry args={[3.8, 0.08, 0.7]} />
                <meshBasicMaterial
                  color={isCurrent ? '#ff7a18' : '#eab308'}
                  transparent
                  opacity={isCurrent ? 0.9 : 0.45}
                />
              </mesh>
            </group>
          );
        })}

      {/* Aerial Floating Holographic Chevrons */}
      <group ref={aerialGroupRef}>
        {routeGeometry.chevrons
          .filter(
            (c) =>
              (c.segmentIdx === currentCheckpoint || c.segmentIdx === currentCheckpoint + 1) &&
              c.order % 2 === 1
          )
          .map((c, idx) => {
            const isCurrent = c.segmentIdx === currentCheckpoint;
            return (
              <group key={`achev-${idx}`} position={[c.x, 0, c.z]} rotation={[0, c.rotY, 0]}>
                <mesh position={[-1.5, 0, -0.85]} rotation={[0, Math.PI / 4, 0]}>
                  <boxGeometry args={[3.5, 0.34, 0.55]} />
                  <meshBasicMaterial
                    color={isCurrent ? '#ff7a18' : '#facc15'}
                    transparent
                    opacity={isCurrent ? 0.92 : 0.42}
                  />
                </mesh>
                <mesh position={[1.5, 0, -0.85]} rotation={[0, -Math.PI / 4, 0]}>
                  <boxGeometry args={[3.5, 0.34, 0.55]} />
                  <meshBasicMaterial
                    color={isCurrent ? '#ff7a18' : '#facc15'}
                    transparent
                    opacity={isCurrent ? 0.92 : 0.42}
                  />
                </mesh>
              </group>
            );
          })}
      </group>

      {/* NFS-Style Holographic Turn-Indicator Wall at the Upcoming Corner */}
      {routeGeometry.turnSigns
        .filter((s) => s.wpIdx === currentCheckpoint)
        .map((s, idx) => (
          <group key={`turn-${idx}`} position={[s.x, 4.2, s.z]} rotation={[0, s.rotY, 0]}>
            <mesh>
              <planeGeometry args={[18, 4.5]} />
              <meshBasicMaterial
                ref={pulseMatRef}
                color="#ff7a18"
                transparent
                opacity={0.55}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            {/* Three bold glowing arrow bars on the holographic turn sign */}
            {[-5, 0, 5].map((xOff) => (
              <group key={xOff} position={[xOff, 0, 0.15]}>
                <mesh position={[0, 0.65, 0]} rotation={[0, 0, -Math.PI / 5]}>
                  <boxGeometry args={[2.2, 0.45, 0.15]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
                <mesh position={[0, -0.65, 0]} rotation={[0, 0, Math.PI / 5]}>
                  <boxGeometry args={[2.2, 0.45, 0.15]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
              </group>
            ))}
          </group>
        ))}

      {/* Active Checkpoint Illuminated Portal & Sky Beacon */}
      {activeWp && (
        <group position={[activeWp.x, 0, activeWp.z]} rotation={[0, activeArchRotY, 0]}>
          {/* Ground holographic ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]}>
            <ringGeometry args={[activeWp.radius * 0.52, activeWp.radius * 0.72, 32]} />
            <meshBasicMaterial
              color={isFinalTarget ? '#facc15' : '#ff7a18'}
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Side Holographic Gate Pylons (visual only, no collision) */}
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

          {/* Vertical Sky Beacon Beam (visible from across the city!) */}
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

          {/* Rotating holographic crown */}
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
          {/* Checkered accents */}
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
