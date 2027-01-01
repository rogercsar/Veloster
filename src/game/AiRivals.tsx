import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLES_REGISTRY, type VehicleAsset } from './assetsRegistry';
import type { CityRoute } from './routes';
import { VehicleModel, type VehicleMotionRef } from './VehicleModel';
import { collisionWorld } from './collisionWorld';
import { aiProgressRef, livePlayerProgressRef } from './runtimeRefs';
import { useGameStore, type GameMode } from '../store/gameStore';

interface AiRivalState {
  id: string;
  vehicle: VehicleAsset;
  x: number;
  z: number;
  heading: number;
  speed: number;
  maxSpeed: number;
  laneOffset: number;
  checkpointIdx: number;
  finished: boolean;
}

interface AiRivalsProps {
  route: CityRoute;
  runId: number;
  mode: GameMode;
}

function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

export function AiRivals({ route, runId, mode }: AiRivalsProps) {
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const isPaused = useGameStore((s) => s.isPaused);
  const countdownActive = useGameStore((s) => s.countdownActive);
  const screen = useGameStore((s) => s.screen);

  const count = mode === 'vs-ai' ? 2 : mode === 'career' ? 1 : 0;

  const rivalConfigs = useMemo(() => {
    const pool = VEHICLES_REGISTRY.filter((v) => v.id !== selectedVehicleId);
    const list: AiRivalState[] = [];
    for (let i = 0; i < count; i++) {
      const car = pool[i % pool.length];
      const lateralStart = i === 0 ? -4.5 : 4.5;
      const zStart = route.startPosition[2] - (i === 0 ? 5.5 : 9.5);
      // Balanced arcade AI pace (Career rival scales slightly per city difficulty)
      const baseTopMs = (car.stats.topSpeedKmh / 3.6) * (i === 0 ? 0.78 : 0.72);
      list.push({
        id: `ai-${i}`,
        vehicle: car,
        x: route.startPosition[0] + lateralStart,
        z: zStart,
        heading: route.startHeading,
        speed: 0,
        maxSpeed: baseTopMs,
        laneOffset: lateralStart * 0.85,
        checkpointIdx: 0,
        finished: false,
      });
    }
    return list;
  }, [count, selectedVehicleId, route, runId]);

  const statesRef = useRef<AiRivalState[]>([]);
  const groupRefs = useRef<Array<THREE.Group | null>>([]);
  const motionRefs = useRef<Array<React.MutableRefObject<VehicleMotionRef>>>([
    { current: { speed: 0, steer: 0 } },
    { current: { speed: 0, steer: 0 } },
  ]);

  useEffect(() => {
    statesRef.current = rivalConfigs.map((c) => ({ ...c }));
    aiProgressRef.racers = rivalConfigs.map((c) => ({
      id: c.id,
      checkpointIdx: 0,
      distanceToNext: 999,
      finished: false,
    }));
    return () => {
      aiProgressRef.racers = [];
      rivalConfigs.forEach((c) => collisionWorld.removeVehicle(c.id));
    };
  }, [rivalConfigs]);

  useFrame((_, delta) => {
    if (isPaused || countdownActive || count === 0) return;
    const dt = Math.min(delta, 0.05);
    const states = statesRef.current;

    for (let i = 0; i < states.length; i++) {
      const ai = states[i];
      const wp = route.waypoints[ai.checkpointIdx];

      if (!wp || ai.finished || screen !== 'racing') {
        ai.speed *= Math.max(0, 1 - 2.5 * dt);
      } else {
        const targetX = wp.x + ai.laneOffset;
        const targetZ = wp.z;
        const dx = targetX - ai.x;
        const dz = targetZ - ai.z;
        const dist = Math.hypot(dx, dz);

        // Advance checkpoint when entering radius
        if (dist < wp.radius * 0.95) {
          if (ai.checkpointIdx >= route.waypoints.length - 1) {
            ai.finished = true;
          } else {
            ai.checkpointIdx++;
          }
        }

        // Desired heading (0 = -Z)
        const desiredHeading = Math.atan2(-dx, -dz);
        const angleDiff = normalizeAngle(desiredHeading - ai.heading);
        const turnRate = Math.max(-2.6, Math.min(2.6, angleDiff * 3.8));
        ai.heading += turnRate * dt;

        // Cornering speed modulation + smooth arcade rubber-banding & straightaway Nitro
        const cornerFactor = Math.max(0.52, 1 - Math.abs(angleDiff) * 0.45);
        const cpDiff = livePlayerProgressRef.checkpointIdx - ai.checkpointIdx;
        let rubberMult = 1.0;
        if (cpDiff > 0 || (cpDiff === 0 && livePlayerProgressRef.distanceToNext + 25 < dist)) {
          // AI is behind player: push harder + straightaway Nitro
          rubberMult = Math.abs(angleDiff) < 0.14 ? 1.22 : 1.12;
        } else if (cpDiff < 0 || (cpDiff === 0 && dist + 55 < livePlayerProgressRef.distanceToNext)) {
          // AI is far ahead: ease slightly so race stays thrilling
          rubberMult = 0.88;
        }

        const targetSpeed = ai.maxSpeed * cornerFactor * rubberMult;
        const accel = ai.speed < targetSpeed ? 25 : -30;
        ai.speed = Math.max(0, ai.speed + accel * dt);
      }

      ai.x += -Math.sin(ai.heading) * ai.speed * dt;
      ai.z += -Math.cos(ai.heading) * ai.speed * dt;

      const grp = groupRefs.current[i];
      if (grp) {
        grp.position.set(ai.x, 0, ai.z);
        grp.rotation.y = ai.heading;
      }
      collisionWorld.upsertVehicle(ai.id, ai.x, ai.z, 1.65);
      if (motionRefs.current[i]) {
        motionRefs.current[i].current.speed = ai.speed;
      }

      const activeWp = route.waypoints[ai.checkpointIdx];
      aiProgressRef.racers[i] = {
        id: ai.id,
        checkpointIdx: ai.checkpointIdx,
        distanceToNext: activeWp ? Math.hypot(activeWp.x - ai.x, activeWp.z - ai.z) : 0,
        finished: ai.finished,
      };
    }
  });

  if (count === 0) return null;

  return (
    <group>
      {rivalConfigs.map((cfg, idx) => (
        <group
          key={`${cfg.id}-${runId}`}
          ref={(el) => {
            groupRefs.current[idx] = el;
          }}
          position={[cfg.x, 0, cfg.z]}
          rotation={[0, cfg.heading, 0]}
        >
          <Suspense fallback={null}>
            <VehicleModel
              vehicle={cfg.vehicle}
              showUnderglow
              motionRef={motionRefs.current[idx]}
            />
          </Suspense>
        </group>
      ))}
    </group>
  );
}
