import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getVehicleById } from './assetsRegistry';
import {
  computeGearAndRpm,
  createInitialPhysicsState,
  stepArcadePhysics,
  type CarPhysicsState,
} from './arcadePhysics';
import { getMergedControlInput, useVehicleControls } from './controls';
import {
  computeRemainingRouteDistance,
  distanceToSegmentXZ,
  type CityRoute,
} from './routes';
import { VehicleModel, type VehicleMotionRef } from './VehicleModel';
import { liveCarImpactRef } from './SmashableProps';
import { aiProgressRef } from './AiRivals';
import { playNitroSnarl, raceAudioEngine } from './soundEffects';
import { p2pManager, remotePlayerRef } from '../lib/p2pMultiplayer';
import { useGameStore } from '../store/gameStore';
import { submitRaceResult } from '../lib/supabase';

interface PlayerCarProps {
  route: CityRoute;
  runId: number;
  onCheckpointChange: (idx: number) => void;
}

interface SmokeParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const MAX_SMOKE = 48;

export function PlayerCar({ route, runId, onCheckpointChange }: PlayerCarProps) {
  const { camera } = useThree();
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const isPaused = useGameStore((s) => s.isPaused);
  const countdownActive = useGameStore((s) => s.countdownActive);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const togglePause = useGameStore((s) => s.togglePause);
  const settings = useGameStore((s) => s.settings);
  const updateTelemetry = useGameStore((s) => s.updateTelemetry);
  const finishRace = useGameStore((s) => s.finishRace);
  const screen = useGameStore((s) => s.screen);

  const vehicle = useMemo(() => getVehicleById(selectedVehicleId), [selectedVehicleId]);

  const carGroupRef = useRef<THREE.Group>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const flameLeftRef = useRef<THREE.Mesh>(null);
  const flameRightRef = useRef<THREE.Mesh>(null);
  const smokeMeshRef = useRef<THREE.InstancedMesh>(null);

  const physicsRef = useRef<CarPhysicsState>(
    createInitialPhysicsState(route.startPosition, route.startHeading)
  );
  const checkpointIdxRef = useRef(0);
  const elapsedMsRef = useRef(0);
  const topSpeedRef = useRef(0);
  const finishedRef = useRef(false);
  const hudTimerRef = useRef(0);
  const smokeSpawnRef = useRef(0);
  const wheelMotionRef = useRef<VehicleMotionRef>({ speed: 0, steer: 0 });
  const wasNitroRef = useRef(false);

  const smokePoolRef = useRef<SmokeParticle[]>(
    Array.from({ length: MAX_SMOKE }, () => ({
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.7,
    }))
  );
  const smokeCursorRef = useRef(0);

  const camPosVec = useMemo(() => new THREE.Vector3(), []);
  const camLookVec = useMemo(() => new THREE.Vector3(), []);
  const dummyObj = useMemo(() => new THREE.Object3D(), []);

  // Reset physics & race timer whenever runId or route changes
  useEffect(() => {
    physicsRef.current = createInitialPhysicsState(route.startPosition, route.startHeading);
    checkpointIdxRef.current = 0;
    elapsedMsRef.current = 0;
    topSpeedRef.current = 0;
    finishedRef.current = false;
    onCheckpointChange(0);

    // Snap camera immediately behind car on start
    camera.position.set(
      route.startPosition[0],
      route.startPosition[1] + 5.2,
      route.startPosition[2] + 12.5
    );
    camera.lookAt(route.startPosition[0], route.startPosition[1] + 1.5, route.startPosition[2] - 12);

    raceAudioEngine.start();
    return () => {
      raceAudioEngine.stop();
    };
  }, [route, runId, camera, onCheckpointChange]);

  useEffect(() => {
    if (isPaused || screen !== 'racing') {
      raceAudioEngine.pause();
    } else {
      raceAudioEngine.start();
    }
  }, [isPaused, screen]);

  const inputRef = useVehicleControls({
    onCycleCamera: cycleCameraMode,
    onTogglePause: togglePause,
    onResetCar: () => {
      // Quick-reset car onto the previous checkpoint / start facing the active target
      const prevIdx = Math.max(0, checkpointIdxRef.current - 1);
      const origin =
        checkpointIdxRef.current === 0
          ? { x: route.startPosition[0], z: route.startPosition[2] }
          : route.waypoints[prevIdx];
      const target = route.waypoints[checkpointIdxRef.current] ?? origin;
      const heading = Math.atan2(-(target.x - origin.x), -(target.z - origin.z));
      physicsRef.current.x = origin.x;
      physicsRef.current.z = origin.z;
      physicsRef.current.heading = heading;
      physicsRef.current.speed = 0;
      physicsRef.current.lateralSpeed = 0;
    },
  });

  useFrame(({ clock }, delta) => {
    if (isPaused) return;
    const dt = Math.min(delta, 0.05);
    const state = physicsRef.current;
    const input = getMergedControlInput(inputRef.current);

    if (screen === 'racing' && !finishedRef.current) {
      if (countdownActive) {
        // Allow engine revving on the starting grid while locked before GO!
        state.speed = 0;
        raceAudioEngine.update(input.forward ? 0.72 : 0.14, 0, input.forward, false);
      } else {
        elapsedMsRef.current += dt * 1000;
        stepArcadePhysics(state, input, vehicle.stats, dt, settings.steeringSensitivity);
        const { rpm } = computeGearAndRpm(state.speed, vehicle.stats.topSpeedKmh);
        raceAudioEngine.update(rpm, Math.abs(state.speed * 3.6), input.forward, state.isNitroActive);
        if (state.isNitroActive && !wasNitroRef.current) {
          playNitroSnarl();
        }
        wasNitroRef.current = state.isNitroActive;
      }
    } else {
      // Gentle coast-down on finish screen
      state.speed *= Math.max(0, 1 - 2.2 * dt);
      state.isNitroActive = false;
      state.isDrifting = false;
    }

    // Update 3D transforms
    if (carGroupRef.current) {
      carGroupRef.current.position.set(state.x, state.y, state.z);
      carGroupRef.current.rotation.y = state.heading + state.driftSlipAngle;
    }

    // Update 3D wheel spin & steering ref
    wheelMotionRef.current.speed = state.speed;
    wheelMotionRef.current.steer = state.steerSmoothed;

    // Publish live car kinematics for dynamic smashable tables/chairs/cones
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    liveCarImpactRef.x = state.x;
    liveCarImpactRef.z = state.z;
    liveCarImpactRef.vx = fwdX * state.speed;
    liveCarImpactRef.vz = fwdZ * state.speed;
    liveCarImpactRef.speed = state.speed;
    if (chassisRef.current) {
      chassisRef.current.rotation.x = state.pitch;
      chassisRef.current.rotation.z = state.roll;
    }

    // Nitro exhaust flames animation
    const flamePulse = 0.85 + Math.sin(clock.getElapsedTime() * 48) * 0.25;
    if (flameLeftRef.current && flameRightRef.current) {
      const visible = state.isNitroActive;
      flameLeftRef.current.visible = visible;
      flameRightRef.current.visible = visible;
      if (visible) {
        flameLeftRef.current.scale.set(1, flamePulse * 1.4, 1);
        flameRightRef.current.scale.set(1, flamePulse * 1.4, 1);
      }
    }

    // Drift tire smoke particles
    smokeSpawnRef.current += dt;
    if (state.isDrifting && smokeSpawnRef.current > 0.025) {
      smokeSpawnRef.current = 0;
      const cosH = Math.cos(state.heading + state.driftSlipAngle);
      const sinH = Math.sin(state.heading + state.driftSlipAngle);
      for (const side of [-0.85, 0.85]) {
        const idx = smokeCursorRef.current % MAX_SMOKE;
        smokeCursorRef.current++;
        const p = smokePoolRef.current[idx];
        // Rear tire local coords: (side, 0.22, +1.65)
        p.x = state.x + side * cosH + 1.65 * sinH;
        p.y = 0.25;
        p.z = state.z - side * sinH + 1.65 * cosH;
        p.vx = (Math.random() - 0.5) * 1.8;
        p.vy = 1.1 + Math.random() * 1.2;
        p.vz = (Math.random() - 0.5) * 1.8;
        p.life = 0.65;
        p.maxLife = 0.65;
      }
    }

    if (smokeMeshRef.current) {
      const pool = smokePoolRef.current;
      for (let i = 0; i < MAX_SMOKE; i++) {
        const p = pool[i];
        if (p.life > 0) {
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const progress = 1 - Math.max(0, p.life / p.maxLife);
          const scale = 0.35 + progress * 1.45;
          dummyObj.position.set(p.x, p.y, p.z);
          dummyObj.scale.set(scale, scale, scale);
        } else {
          dummyObj.position.set(0, -100, 0);
          dummyObj.scale.set(0.001, 0.001, 0.001);
        }
        dummyObj.updateMatrix();
        smokeMeshRef.current.setMatrixAt(i, dummyObj.matrix);
      }
      smokeMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Smooth arcade camera tracking + dynamic Nitro FOV
    const forwardX = -Math.sin(state.heading);
    const forwardZ = -Math.cos(state.heading);
    const speedRatio = Math.min(1, Math.abs(state.speed) / 85);

    if (cameraMode === 'hood') {
      camPosVec.set(state.x + forwardX * 0.4, state.y + 1.55, state.z + forwardZ * 0.4);
      camLookVec.set(state.x + forwardX * 40, state.y + 1.2, state.z + forwardZ * 40);
      camera.position.lerp(camPosVec, 1 - Math.exp(-22 * dt));
    } else {
      const distBack = cameraMode === 'far' ? 12.8 : 8.6 + speedRatio * 1.6;
      const height = cameraMode === 'far' ? 5.4 : 3.4 + speedRatio * 0.4;
      camPosVec.set(
        state.x - forwardX * distBack,
        state.y + height,
        state.z - forwardZ * distBack
      );
      camLookVec.set(
        state.x + forwardX * 14,
        state.y + 1.35,
        state.z + forwardZ * 14
      );
      camera.position.lerp(camPosVec, 1 - Math.exp(-7.5 * dt));
    }
    camera.lookAt(camLookVec);

    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = state.isNitroActive ? 82 : 62 + speedRatio * 9;
      camera.fov += (targetFov - camera.fov) * Math.min(1, 6 * dt);
      camera.updateProjectionMatrix();
    }

    // Checkpoint & Finish detection
    const currentIdx = checkpointIdxRef.current;
    const activeWp = route.waypoints[currentIdx];
    const speedKmh = Math.abs(state.speed * 3.6);
    if (speedKmh > topSpeedRef.current) topSpeedRef.current = speedKmh;

    // Compute live race position against AI rivals and/or online P2P opponent (1 = 1st place)
    const computePosition = (wpIdx: number, distToNext: number) => {
      let rank = 1;
      for (const ai of aiProgressRef.racers) {
        if (ai.finished) {
          rank++;
        } else if (ai.checkpointIdx > wpIdx) {
          rank++;
        } else if (ai.checkpointIdx === wpIdx && ai.distanceToNext < distToNext) {
          rank++;
        }
      }
      if (useGameStore.getState().gameMode === 'p2p' && remotePlayerRef.connected) {
        if (
          remotePlayerRef.finished ||
          remotePlayerRef.checkpointIdx > wpIdx ||
          (remotePlayerRef.checkpointIdx === wpIdx && remotePlayerRef.distanceToNext < distToNext)
        ) {
          rank++;
        }
      }
      return rank;
    };

    if (activeWp && !finishedRef.current && screen === 'racing') {
      const distToWp = Math.hypot(activeWp.x - state.x, activeWp.z - state.z);
      if (distToWp <= activeWp.radius) {
        if (currentIdx >= route.waypoints.length - 1) {
          finishedRef.current = true;
          const finalMs = elapsedMsRef.current;
          const finalPos = computePosition(route.waypoints.length, 0);
          finishRace(finalMs, finalPos);
          void submitRaceResult({
            playerName: settings.playerName,
            cityId: route.cityId,
            vehicleId: vehicle.id,
            timeMs: finalMs,
            topSpeedKmh: topSpeedRef.current,
          });
        } else {
          checkpointIdxRef.current = currentIdx + 1;
          onCheckpointChange(checkpointIdxRef.current);
        }
      }
    }

    // Sync HUD telemetry at ~20Hz
    hudTimerRef.current += dt;
    if (hudTimerRef.current >= 0.05) {
      hudTimerRef.current = 0;
      const wpIdx = checkpointIdxRef.current;
      const wp = route.waypoints[wpIdx];
      const prevPoint =
        wpIdx === 0
          ? { x: route.startPosition[0], z: route.startPosition[2] }
          : route.waypoints[wpIdx - 1];

      const distToNext = wp ? Math.hypot(wp.x - state.x, wp.z - state.z) : 0;
      const distToSegment = wp
        ? distanceToSegmentXZ(state.x, state.z, prevPoint.x, prevPoint.z, wp.x, wp.z)
        : 0;

      // Angle from car forward (-sin(h), -cos(h)) to target waypoint
      let offRouteArrowAngle = 0;
      if (wp) {
        const targetHeading = Math.atan2(-(wp.x - state.x), -(wp.z - state.z));
        offRouteArrowAngle = state.heading - targetHeading;
      }

      // Compute upcoming turn direction BEFORE reaching the curve (within 170m)
      let upcomingTurn: 'left' | 'right' | 'straight' | 'finish' | null = null;
      if (wp && distToNext <= 170) {
        const nextWp = route.waypoints[wpIdx + 1];
        if (!nextWp) {
          upcomingTurn = 'finish';
        } else {
          const v1x = wp.x - prevPoint.x;
          const v1z = wp.z - prevPoint.z;
          const v2x = nextWp.x - wp.x;
          const v2z = nextWp.z - wp.z;
          const l1 = Math.hypot(v1x, v1z) || 1;
          const l2 = Math.hypot(v2x, v2z) || 1;
          // XZ cross product: > 0 means right turn, < 0 means left turn
          const cross = (v1x / l1) * (v2z / l2) - (v1z / l1) * (v2x / l2);
          if (cross > 0.25) upcomingTurn = 'right';
          else if (cross < -0.25) upcomingTurn = 'left';
          else upcomingTurn = 'straight';
        }
      }

      const { gear, rpm } = computeGearAndRpm(state.speed, vehicle.stats.topSpeedKmh);
      const liveRank = computePosition(wpIdx, distToNext);
      const isP2P = useGameStore.getState().gameMode === 'p2p';
      const totalRacers = isP2P ? 2 : 1 + aiProgressRef.racers.length;

      // Stream live telemetry over WebRTC DataChannel when racing online P2P
      if (isP2P) {
        p2pManager.sendTelemetry({
          x: state.x,
          z: state.z,
          heading: state.heading + state.driftSlipAngle,
          speed: state.speed,
          steer: state.steerSmoothed,
          vehicleId: vehicle.id,
          checkpointIdx: wpIdx,
          distanceToNext: distToNext,
          finished: finishedRef.current,
        });
      }

      updateTelemetry({
        speedKmh: Math.round(speedKmh),
        rpm,
        gear,
        nitro: Math.round(state.nitro),
        isNitroActive: state.isNitroActive,
        isDrifting: state.isDrifting,
        position: [state.x, state.y, state.z],
        heading: state.heading,
        offRoute: distToSegment > 48 && distToNext > 35,
        offRouteArrowAngle,
        upcomingTurn,
        currentCheckpoint: wpIdx,
        totalCheckpoints: route.waypoints.length,
        distanceToNext: Math.round(distToNext),
        distanceToFinish: Math.round(
          computeRemainingRouteDistance(state.x, state.z, route.waypoints, wpIdx)
        ),
        elapsedMs: finishedRef.current
          ? useGameStore.getState().lastFinishTimeMs ?? elapsedMsRef.current
          : elapsedMsRef.current,
        racePosition: liveRank,
        totalRacers,
      });
    }
  });

  return (
    <>
      <group ref={carGroupRef}>
        <group ref={chassisRef}>
          <Suspense fallback={null}>
            <VehicleModel vehicle={vehicle} showUnderglow motionRef={wheelMotionRef} />
          </Suspense>

          {/* Twin Nitro Exhaust Flames */}
          <mesh
            ref={flameLeftRef}
            position={[-0.45, 0.42, 2.55]}
            rotation={[Math.PI / 2, 0, 0]}
            visible={false}
          >
            <coneGeometry args={[0.16, 1.5, 8]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.9} />
          </mesh>
          <mesh
            ref={flameRightRef}
            position={[0.45, 0.42, 2.55]}
            rotation={[Math.PI / 2, 0, 0]}
            visible={false}
          >
            <coneGeometry args={[0.16, 1.5, 8]} />
            <meshBasicMaterial color="#ff7a18" transparent opacity={0.9} />
          </mesh>
        </group>
      </group>

      {/* Instanced Drift Smoke Pool */}
      <instancedMesh ref={smokeMeshRef} args={[undefined, undefined, MAX_SMOKE]}>
        <dodecahedronGeometry args={[0.45, 0]} />
        <meshBasicMaterial color="#cbd5e1" transparent opacity={0.32} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
