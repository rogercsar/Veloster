import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PEDESTRIAN_MODEL_URL, TRAFFIC_VEHICLE_URLS } from './assetsRegistry';
import { extractWheelRig, updateWheelRig } from './wheelRig';
import { collisionWorld } from './collisionWorld';
import { liveCarImpactRef, trafficSignalRef } from './runtimeRefs';
import { playCarHorn, playCollisionSound, playPedestrianScream } from './soundEffects';
import { useGameStore } from '../store/gameStore';

interface LivingCityDetailsProps {
  cityId: string;
  highQuality?: boolean;
}

interface PedestrianAgent {
  baseX: number;
  baseZ: number;
  axis: 'z' | 'x';
  range: number;
  speed: number;
  phase: number;
  shirtColor: string;
  /** True for pedestrians who actively cross the street at crosswalks */
  isCrosser?: boolean;
}

interface TrafficCarAgent {
  laneCoord: number; // fixed X (if axis='z') or fixed Z (if axis='x')
  pos: number; // moving coordinate along axis
  axis: 'z' | 'x';
  dir: 1 | -1;
  speed: number;
  minBound: number;
  maxBound: number;
  modelUrl: string;
}

type PedAiState = 'walk' | 'flee' | 'jump' | 'hide' | 'ragdoll';

interface MannequinClips {
  walk: THREE.AnimationClip | null;
  run: THREE.AnimationClip | null;
  jump: THREE.AnimationClip | null;
  wave: THREE.AnimationClip | null;
  idle: THREE.AnimationClip | null;
}

/**
 * Interactive skeletal pedestrian using studio-mannequin.glb's real animations (Walk, Run, Jump, Wave, Idle):
 * - Strolls sidewalks or crosses streets at crosswalks
 * - Detects approaching player car: screams, jumps in panic, sprints off the street, and ducks behind cover
 * - Real impact physics: falls on low-speed hits or launches flying/tumbling on high-speed impacts!
 */
function AnimatedMannequin({
  agent,
  sourceScene,
  clips,
  isSpectator,
  highQuality,
}: {
  agent: PedestrianAgent;
  sourceScene: THREE.Object3D;
  clips: MannequinClips;
  isSpectator: boolean;
  highQuality: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const cloned = useMemo(() => {
    const obj = cloneSkinned(sourceScene);
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = highQuality;
        mesh.receiveShadow = highQuality;
        if (mesh.material) {
          const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).clone();
          if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            (mat as THREE.MeshStandardMaterial).color.set(agent.shirtColor);
            (mat as THREE.MeshStandardMaterial).roughness = 0.6;
          }
          mesh.material = mat;
        }
      }
    });
    return obj;
  }, [sourceScene, agent.shirtColor, highQuality]);

  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);

  const actionsRef = useRef<{
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    jump?: THREE.AnimationAction;
    wave?: THREE.AnimationAction;
    idle?: THREE.AnimationAction;
    current?: THREE.AnimationAction;
  }>({});

  const aiRef = useRef({
    state: 'walk' as PedAiState,
    x: agent.baseX,
    y: 0.12,
    z: agent.baseZ,
    rotY: 0,
    rotX: 0,
    rotZ: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    stateTimer: 0,
    screamCooldown: 0,
    coverX: agent.baseX < 0 ? -23.5 : 23.5,
    coverZ: agent.baseZ,
    walkT: agent.phase,
    pitch: 0.85 + (agent.phase % 1) * 0.5,
  });

  const switchAction = (target: THREE.AnimationAction | undefined, timeScale = 1.0) => {
    if (!target || actionsRef.current.current === target) return;
    actionsRef.current.current?.fadeOut(0.15);
    target.reset().setEffectiveTimeScale(timeScale).fadeIn(0.15).play();
    actionsRef.current.current = target;
  };

  useEffect(() => {
    const acts = actionsRef.current;
    if (clips.walk) acts.walk = mixer.clipAction(clips.walk);
    if (clips.run) acts.run = mixer.clipAction(clips.run);
    if (clips.jump) acts.jump = mixer.clipAction(clips.jump);
    if (clips.wave) acts.wave = mixer.clipAction(clips.wave);
    if (clips.idle) acts.idle = mixer.clipAction(clips.idle);

    const startAct = isSpectator && acts.wave ? acts.wave : acts.walk ?? acts.idle;
    if (startAct) {
      startAct.timeScale = isSpectator ? 0.95 : 0.9 + (agent.speed - 1.2) * 0.3;
      startAct.play();
      acts.current = startAct;
      mixer.setTime((agent.phase * 1.3) % Math.max(0.1, startAct.getClip().duration));
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    };
  }, [mixer, cloned, clips, isSpectator, agent.phase, agent.speed]);

  useFrame((_, delta) => {
    const storeState = useGameStore.getState();
    if (storeState.isPaused) return;
    const dt = Math.min(delta, 0.05);
    const isRacing = storeState.screen === 'racing';
    const ai = aiRef.current;
    const acts = actionsRef.current;

    const car = liveCarImpactRef;
    const dxToPed = ai.x - car.x;
    const dzToPed = ai.z - car.z;
    const distSq = dxToPed * dxToPed + dzToPed * dzToPed;

    // Distance culling: freeze skeletal skinning & hide far pedestrians to save mobile CPU/GPU!
    const cullDist = highQuality ? 135 : 95;
    if (isRacing && ai.state === 'walk' && distSq > cullDist * cullDist) {
      if (groupRef.current) groupRef.current.visible = false;
      return;
    }
    if (groupRef.current && !groupRef.current.visible) {
      groupRef.current.visible = true;
    }

    mixer.update(dt);
    if (ai.screamCooldown > 0) ai.screamCooldown -= dt;

    const distToCar = Math.sqrt(distSq);
    const carSpeed = Math.abs(car.speed);

    // 1. Check direct vehicle-vs-pedestrian collision during racing!
    if (isRacing && ai.state !== 'ragdoll' && distToCar < 1.95 && carSpeed > 2.5) {
      ai.state = 'ragdoll';
      ai.stateTimer = carSpeed >= 14 ? 4.2 : 3.0;
      const nx = dxToPed / Math.max(0.05, distToCar);
      const nz = dzToPed / Math.max(0.05, distToCar);

      playPedestrianScream(ai.pitch);
      playCollisionSound(Math.min(0.85, carSpeed / 30));

      if (carSpeed >= 14) {
        // High-speed impact: launch pedestrian flying & tumbling through the air!
        ai.vx = car.vx * 0.85 + nx * (7 + carSpeed * 0.35);
        ai.vz = car.vz * 0.85 + nz * (7 + carSpeed * 0.35);
        ai.vy = Math.min(15, 5.5 + carSpeed * 0.25);
        ai.vrx = (nx > 0 ? 1 : -1) * 9;
        ai.vry = 6;
        ai.vrz = (nz > 0 ? -1 : 1) * 8;
      } else {
        // Low-speed hit: knock down & slide backward on the asphalt
        ai.vx = car.vx * 0.55 + nx * 4.2;
        ai.vz = car.vz * 0.55 + nz * 4.2;
        ai.vy = 2.2;
        ai.vrx = -4.5;
        ai.vry = 0;
        ai.vrz = 0;
      }
      switchAction(acts.jump ?? acts.idle, 0.5);
    }

    // 2. State Machine Execution
    if (ai.state === 'ragdoll') {
      ai.stateTimer -= dt;
      ai.vy -= 26 * dt;
      ai.x += ai.vx * dt;
      ai.y += ai.vy * dt;
      ai.z += ai.vz * dt;
      ai.rotX += ai.vrx * dt;
      ai.rotY += ai.vry * dt;
      ai.rotZ += ai.vrz * dt;

      if (ai.y <= 0.22) {
        ai.y = 0.22;
        if (Math.abs(ai.vy) > 2.4) {
          ai.vy = -ai.vy * 0.38;
          ai.vx *= 0.7;
          ai.vz *= 0.7;
        } else {
          ai.vy = 0;
          const drag = Math.max(0, 1 - 4.5 * dt);
          ai.vx *= drag;
          ai.vz *= drag;
          ai.vrx *= drag;
          ai.vry *= drag;
          ai.vrz *= drag;
          // Settle flat on ground
          ai.rotX += (-Math.PI / 2 - ai.rotX) * Math.min(1, 6 * dt);
        }
      }

      if (ai.stateTimer <= 0) {
        // Stand back up & flee to nearest sidewalk cover!
        ai.state = 'flee';
        ai.y = 0.12;
        ai.rotX = 0;
        ai.rotZ = 0;
        ai.coverX = ai.x < 0 ? -23.5 : 23.5;
        ai.coverZ = ai.z;
        switchAction(acts.run ?? acts.walk, 1.3);
      }
    } else {
      // Check if player car is heading dangerously toward this pedestrian
      let carApproaching = false;
      if (isRacing && distToCar < 26 && carSpeed > 4.5) {
        const approachDot = (car.vx * dxToPed + car.vz * dzToPed) / (carSpeed * Math.max(0.1, distToCar));
        carApproaching = approachDot > 0.42 || distToCar < 9;
      }

      if (carApproaching && ai.state === 'walk') {
        if (ai.screamCooldown <= 0) {
          playPedestrianScream(ai.pitch);
          ai.screamCooldown = 3.2;
        }
        if (distToCar < 11 && carSpeed > 14) {
          // Sudden close call: panic jump first, then run!
          ai.state = 'jump';
          ai.stateTimer = 0.55;
          ai.vy = 5.4;
          switchAction(acts.jump ?? acts.run, 1.25);
        } else {
          // Sprint laterally off the road to hide behind nearby cover (pole / building / bus stop)
          ai.state = 'flee';
          ai.coverX = ai.x < 0 ? -23.2 : 23.2;
          ai.coverZ = ai.z + (dzToPed >= 0 ? 4 : -4);
          switchAction(acts.run ?? acts.walk, 1.35);
        }
      }

      if (ai.state === 'jump') {
        ai.stateTimer -= dt;
        ai.vy -= 20 * dt;
        ai.y = Math.max(0.12, ai.y + ai.vy * dt);
        // Hop sideways away from car
        const sideSign = ai.x < car.x ? -1 : 1;
        ai.x += sideSign * 3.8 * dt;
        if (ai.stateTimer <= 0 && ai.y <= 0.13) {
          ai.y = 0.12;
          ai.state = 'flee';
          ai.coverX = ai.x < 0 ? -23.2 : 23.2;
          ai.coverZ = ai.z;
          switchAction(acts.run ?? acts.walk, 1.35);
        }
      } else if (ai.state === 'flee') {
        // Sprint fast to cover spot off the road
        const cdx = ai.coverX - ai.x;
        const cdz = ai.coverZ - ai.z;
        const cdist = Math.hypot(cdx, cdz);
        if (cdist > 1.2) {
          const runSpeed = 7.4;
          ai.x += (cdx / cdist) * runSpeed * dt;
          ai.z += (cdz / cdist) * runSpeed * dt;
          ai.rotY = Math.atan2(cdx, cdz);
        } else {
          // Reached cover: duck down & hide behind nearby building/lamp until car passes!
          ai.state = 'hide';
          ai.stateTimer = 2.4;
          switchAction(acts.idle ?? acts.walk, 0.8);
        }
      } else if (ai.state === 'hide') {
        ai.stateTimer -= dt;
        // Face the passing car while crouched behind cover
        ai.rotY = Math.atan2(car.x - ai.x, car.z - ai.z);
        if (ai.stateTimer <= 0 && distToCar > 26) {
          ai.state = 'walk';
          switchAction(isSpectator ? acts.wave ?? acts.idle : acts.walk, 1.0);
        }
      } else {
        // Normal strolling / street crossing / spectator cheering
        ai.y = 0.12;
        if (isSpectator) {
          ai.x = agent.baseX;
          ai.z = agent.baseZ;
          ai.rotY = agent.baseX < 0 ? Math.PI / 2 : -Math.PI / 2;
        } else if (agent.isCrosser) {
          // Crosswalk pedestrian walking across the road from x = -19 to +19!
          ai.walkT += dt * agent.speed * 0.22;
          const crossOffset = Math.sin(ai.walkT) * 19.5;
          const dirSign = Math.cos(ai.walkT) >= 0 ? 1 : -1;
          ai.x = crossOffset;
          ai.z = agent.baseZ;
          ai.rotY = dirSign > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          ai.walkT += dt * agent.speed * 0.14;
          const walkOffset = Math.sin(ai.walkT) * agent.range;
          const dirSign = Math.cos(ai.walkT) >= 0 ? 1 : -1;
          ai.x = agent.axis === 'x' ? agent.baseX + walkOffset : agent.baseX;
          ai.z = agent.axis === 'z' ? agent.baseZ + walkOffset : agent.baseZ;
          ai.rotY =
            agent.axis === 'z'
              ? dirSign > 0
                ? 0
                : Math.PI
              : dirSign > 0
                ? Math.PI / 2
                : -Math.PI / 2;
        }
      }
    }

    if (groupRef.current) {
      groupRef.current.position.set(ai.x, ai.y, ai.z);
      groupRef.current.rotation.set(ai.rotX, ai.rotY, ai.rotZ);
      // Crouch/duck visually when hiding behind cover!
      const targetScaleY = ai.state === 'hide' ? 0.66 : 1.0;
      groupRef.current.scale.y += (targetScaleY - groupRef.current.scale.y) * Math.min(1, 10 * dt);
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={cloned} />
    </group>
  );
}

/**
 * Renders interactive animated pedestrians (sidewalk walkers, crosswalk crossers & spectators).
 */
function MannequinPedestrians({
  pedestrians,
  highQuality,
}: {
  pedestrians: PedestrianAgent[];
  highQuality: boolean;
}) {
  const { scene, animations } = useGLTF(PEDESTRIAN_MODEL_URL);

  const clips = useMemo<MannequinClips>(() => {
    const find = (k: string) => animations.find((a) => a.name.toLowerCase().includes(k)) ?? null;
    return {
      walk: find('walk') ?? animations[0] ?? null,
      run: find('run') ?? find('walk'),
      jump: find('jump') ?? find('run'),
      wave: find('wave') ?? find('idle'),
      idle: find('idle') ?? find('walk'),
    };
  }, [animations]);

  const activeList = useMemo(
    () => pedestrians.slice(0, highQuality ? 9 : 5),
    [pedestrians, highQuality]
  );

  return (
    <group>
      {activeList.map((agent, idx) => (
        <AnimatedMannequin
          key={idx}
          agent={agent}
          sourceScene={scene}
          clips={clips}
          isSpectator={idx === 0}
          highQuality={highQuality}
        />
      ))}
    </group>
  );
}

/** Single real 3D passenger traffic car that brakes & honks when the player cuts in front! */
function TrafficVehicleInstance({
  agent,
  id,
  highQuality,
}: {
  agent: TrafficCarAgent;
  id: string;
  highQuality: boolean;
}) {
  const { scene } = useGLTF(agent.modelUrl);
  const groupRef = useRef<THREE.Group>(null);
  const posRef = useRef(agent.pos);
  const currentSpeedRef = useRef(agent.speed);
  const wasBlockedRef = useRef(false);

  useEffect(() => {
    posRef.current = agent.pos;
    currentSpeedRef.current = agent.speed;
    return () => {
      collisionWorld.removeVehicle(id);
    };
  }, [agent.pos, agent.speed, id]);

  const { cloned, wheelRig } = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = highQuality;
        mesh.receiveShadow = highQuality;
      }
    });
    return { cloned: copy, wheelRig: extractWheelRig(copy) };
  }, [scene, highQuality]);

  const rotY =
    agent.axis === 'z'
      ? agent.dir === 1
        ? 0
        : Math.PI
      : agent.dir === 1
        ? Math.PI / 2
        : -Math.PI / 2;

  const fwdX = Math.sin(rotY);
  const fwdZ = Math.cos(rotY);
  const pitchOffset = 0.88 + ((id.charCodeAt(id.length - 1) % 5) * 0.06);

  useFrame((_, delta) => {
    const storeState = useGameStore.getState();
    if (storeState.isPaused || !groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const isRacing = storeState.screen === 'racing';

    const cx = agent.axis === 'x' ? posRef.current : agent.laneCoord;
    const cz = agent.axis === 'z' ? posRef.current : agent.laneCoord;

    // Detect if the player car is ahead in this traffic car's path (only during active racing)
    const toPlayerX = liveCarImpactRef.x - cx;
    const toPlayerZ = liveCarImpactRef.z - cz;
    const forwardDist = toPlayerX * fwdX + toPlayerZ * fwdZ;
    const lateralDist = Math.abs(-toPlayerX * fwdZ + toPlayerZ * fwdX);
    const playerInFront = isRacing && forwardDist > 1.5 && forwardDist < 28 && lateralDist < 4.4;

    // Check red traffic light right ahead of major intersections (z = 0, -260, -480 or x = 0, ±280)
    const isRedForMe =
      (agent.axis === 'z' && !trafficSignalRef.nsGreen) ||
      (agent.axis === 'x' && !trafficSignalRef.ewGreen);
    let stoppedAtRedLight = false;
    if (isRedForMe) {
      const stops = agent.axis === 'z' ? [0, -260, -480] : [-280, 0, 280];
      for (const stopCoord of stops) {
        const distToStop = (stopCoord - posRef.current) * agent.dir;
        if (distToStop > 18 && distToStop < 29) {
          stoppedAtRedLight = true;
          break;
        }
      }
    }

    if (playerInFront) {
      // Slam the brakes & honk the horn!
      currentSpeedRef.current = Math.max(0, currentSpeedRef.current - 42 * dt);
      if (!wasBlockedRef.current) {
        wasBlockedRef.current = true;
        playCarHorn(pitchOffset);
      }
    } else if (stoppedAtRedLight) {
      wasBlockedRef.current = false;
      currentSpeedRef.current = Math.max(0, currentSpeedRef.current - 28 * dt);
    } else {
      wasBlockedRef.current = false;
      // Smoothly accelerate back to cruising speed
      currentSpeedRef.current = Math.min(agent.speed, currentSpeedRef.current + 12 * dt);
    }

    posRef.current += agent.dir * currentSpeedRef.current * dt;
    if (posRef.current > agent.maxBound) posRef.current = agent.minBound;
    if (posRef.current < agent.minBound) posRef.current = agent.maxBound;

    const nextX = agent.axis === 'x' ? posRef.current : agent.laneCoord;
    const nextZ = agent.axis === 'z' ? posRef.current : agent.laneCoord;
    const distSqToPlayer =
      (nextX - liveCarImpactRef.x) ** 2 + (nextZ - liveCarImpactRef.z) ** 2;
    const maxVisibleDist = highQuality ? 260 : 185;
    const isVisible = !isRacing || distSqToPlayer < maxVisibleDist * maxVisibleDist;
    groupRef.current.visible = isVisible;

    if (isVisible) {
      groupRef.current.position.set(nextX, 0, nextZ);
      // Only animate wheel quaternions when within visual range
      if (distSqToPlayer < 130 * 130) {
        updateWheelRig(wheelRig, currentSpeedRef.current, dt, 0);
      }
    }

    // Register solid live vehicle collider only when near the player
    if (isRacing && distSqToPlayer < 100 * 100) {
      collisionWorld.upsertVehicle(id, nextX, nextZ, 1.7);
    } else {
      collisionWorld.removeVehicle(id);
    }
  });

  const initX = agent.axis === 'x' ? agent.pos : agent.laneCoord;
  const initZ = agent.axis === 'z' ? agent.pos : agent.laneCoord;

  return (
    <group ref={groupRef} position={[initX, 0, initZ]} rotation={[0, rotY, 0]}>
      <primitive object={cloned} />
      {/* Subtle grounded contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <planeGeometry args={[2.1, 4.5]} />
        <meshBasicMaterial color="#02040a" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Adds living urban atmosphere to every city:
 * - Animated strolling pedestrians using studio-mannequin.glb along sidewalks
 * - Real 3D passenger traffic cars (taxi, kei wagon, hatchback, pickup) cruising avenues
 * - Intersection traffic light gantries (semáforos) & painted crosswalks
 * - Warm ground light pools beneath street lamps
 */
export function LivingCityDetails({ cityId, highQuality = true }: LivingCityDetailsProps) {
  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const lightPoolRef = useRef<THREE.InstancedMesh>(null);
  const redBulbRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const yellowBulbRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const greenBulbRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const lastSignalStageRef = useRef(-1);

  // Functional 12-second urban traffic light cycle (N-S green 5s -> yellow 1s -> E-W green 5s -> yellow 1s)
  useFrame(({ clock }) => {
    if (useGameStore.getState().isPaused) return;
    const phase = clock.getElapsedTime() % 12;
    const stage = phase < 5 ? 0 : phase < 6 ? 1 : phase < 11 ? 2 : 3;
    if (stage === lastSignalStageRef.current) return;
    lastSignalStageRef.current = stage;

    const nsGreen = stage === 0;
    const yellow = stage === 1 || stage === 3;
    const ewGreen = stage === 2;

    trafficSignalRef.nsGreen = nsGreen;
    trafficSignalRef.ewGreen = ewGreen;
    trafficSignalRef.yellow = yellow;

    redBulbRefs.current.forEach((m) => m && m.color.set(!nsGreen && !yellow ? '#ef4444' : '#3b0a0a'));
    yellowBulbRefs.current.forEach((m) => m && m.color.set(yellow ? '#facc15' : '#422006'));
    greenBulbRefs.current.forEach((m) => m && m.color.set(nsGreen ? '#22c55e' : '#052e16'));
  });

  const data = useMemo(() => {
    let seed = cityId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 41, 777);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const shirtPalette = [
      '#38bdf8',
      '#f472b6',
      '#fb923c',
      '#facc15',
      '#34d399',
      '#e2e8f0',
      '#c084fc',
      '#f87171',
    ];

    // 1. Interactive Pedestrians: 1 waving spectator + 2 active crosswalk crossers + sidewalk strollers!
    const pedestrians: PedestrianAgent[] = [
      {
        baseX: -18.8,
        baseZ: 196,
        axis: 'z',
        range: 0,
        speed: 1.2,
        phase: 0.4,
        shirtColor: '#ff7a18',
      },
      // Crosswalk crosser #1 at Times/Main intersection (z = 17)
      {
        baseX: 0,
        baseZ: 17,
        axis: 'x',
        range: 19,
        speed: 1.35,
        phase: 0.2,
        shirtColor: '#38bdf8',
        isCrosser: true,
      },
      // Crosswalk crosser #2 mid-avenue (z = 115)
      {
        baseX: 0,
        baseZ: 115,
        axis: 'x',
        range: 19,
        speed: 1.45,
        phase: 2.1,
        shirtColor: '#facc15',
        isCrosser: true,
      },
      // Crosswalk crosser #3 at northern intersection (z = -243)
      {
        baseX: 0,
        baseZ: -243,
        axis: 'x',
        range: 19,
        speed: 1.3,
        phase: 1.1,
        shirtColor: '#f472b6',
        isCrosser: true,
      },
    ];
    const pedCount = highQuality ? 9 : 5;
    for (let i = pedestrians.length; i < pedCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      pedestrians.push({
        baseX: side * (18.6 + rand() * 1.8),
        baseZ: -220 + ((i - 3) / Math.max(1, pedCount - 3)) * 380,
        axis: 'z',
        range: 16 + rand() * 20,
        speed: 1.25 + rand() * 0.7,
        phase: rand() * Math.PI * 2,
        shirtColor: shirtPalette[Math.floor(rand() * shirtPalette.length)],
      });
    }

    // 2. Real 3D Passenger Traffic Cars cruising outer lanes (VRAM-friendly count)
    const traffic: TrafficCarAgent[] = [];
    const trafficCount = highQuality ? 8 : 4;
    const pickModel = (idx: number) => {
      // Extra yellow taxis in New York!
      if (cityId === 'new-york-neon-crossroads' && idx % 3 === 0) {
        return TRAFFIC_VEHICLE_URLS[0];
      }
      return TRAFFIC_VEHICLE_URLS[idx % TRAFFIC_VEHICLE_URLS.length];
    };

    for (let i = 0; i < trafficCount; i++) {
      const kind = i % 4;
      const modelUrl = pickModel(i);
      if (kind === 0) {
        traffic.push({
          laneCoord: 10.5,
          pos: -560 + (i / trafficCount) * 800,
          axis: 'z',
          dir: -1,
          speed: 18 + rand() * 9,
          minBound: -680,
          maxBound: 300,
          modelUrl,
        });
      } else if (kind === 1) {
        traffic.push({
          laneCoord: -10.5,
          pos: -540 + (i / trafficCount) * 800,
          axis: 'z',
          dir: 1,
          speed: 16 + rand() * 8,
          minBound: -680,
          maxBound: 300,
          modelUrl,
        });
      } else if (kind === 2) {
        const dir = i % 2 === 0 ? 1 : -1;
        traffic.push({
          laneCoord: dir === 1 ? 9.5 : -9.5,
          pos: -460 + rand() * 920,
          axis: 'x',
          dir,
          speed: 17 + rand() * 8,
          minBound: -540,
          maxBound: 540,
          modelUrl,
        });
      } else {
        const dir = i % 2 === 0 ? 1 : -1;
        traffic.push({
          laneCoord: dir === 1 ? -471 : -489,
          pos: -460 + rand() * 920,
          axis: 'x',
          dir,
          speed: 19 + rand() * 9,
          minBound: -540,
          maxBound: 540,
          modelUrl,
        });
      }
    }

    // 3. Crosswalk white stripes at major intersections
    const crosswalks: Array<{ x: number; z: number; rotY: number }> = [];
    const intersections: Array<[number, number]> = [
      [0, 0],
      [0, -260],
      [0, -480],
      [280, 0],
      [280, -260],
      [-280, 0],
      [-280, -260],
    ];
    for (const [ix, iz] of intersections) {
      for (let s = -11; s <= 11; s += 3.2) {
        crosswalks.push({ x: ix + s, z: iz + 17, rotY: 0 });
        crosswalks.push({ x: ix + s, z: iz - 17, rotY: 0 });
        crosswalks.push({ x: ix + 17, z: iz + s, rotY: Math.PI / 2 });
        crosswalks.push({ x: ix - 17, z: iz + s, rotY: Math.PI / 2 });
      }
    }

    // 4. Warm Light Pools on the asphalt beneath street lamps along central avenue
    const lightPools: Array<{ x: number; z: number }> = [];
    for (let z = -520; z <= 260; z += 44) {
      if (Math.abs(z) < 24 || Math.abs(z + 260) < 24 || Math.abs(z + 480) < 24) continue;
      lightPools.push({ x: -13.5, z });
      lightPools.push({ x: 13.5, z });
    }

    return { pedestrians, traffic, crosswalks, intersections, lightPools };
  }, [cityId, highQuality]);

  useEffect(() => {
    if (crosswalkRef.current) {
      data.crosswalks.forEach((cw, i) => {
        dummy.position.set(cw.x, 0.035, cw.z);
        dummy.rotation.set(-Math.PI / 2, 0, cw.rotY);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crosswalkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      crosswalkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lightPoolRef.current) {
      data.lightPools.forEach((lp, i) => {
        dummy.position.set(lp.x, 0.025, lp.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lightPoolRef.current!.setMatrixAt(i, dummy.matrix);
      });
      lightPoolRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [data, dummy]);

  return (
    <group>
      {/* Painted Intersection Crosswalks */}
      <instancedMesh ref={crosswalkRef} args={[undefined, undefined, data.crosswalks.length]}>
        <planeGeometry args={[1.3, 4.2]} />
        <meshBasicMaterial color="#e2e8f0" transparent opacity={0.62} />
      </instancedMesh>

      {/* Warm Street Lamp Ground Glow Pools */}
      <instancedMesh ref={lightPoolRef} args={[undefined, undefined, data.lightPools.length]}>
        <circleGeometry args={[7.5, 16]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.11} depthWrite={false} />
      </instancedMesh>

      {/* Traffic Light Gantries (Semáforos) at Major Intersections */}
      {data.intersections.slice(0, 5).map(([ix, iz], idx) => (
        <group key={`tl-${idx}`} position={[ix + 17.5, 0, iz - 17.5]}>
          {/* Vertical post */}
          <mesh position={[0, 4.5, 0]}>
            <cylinderGeometry args={[0.16, 0.22, 9, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Cantilever arm over road */}
          <mesh position={[-5, 8.6, 0]}>
            <boxGeometry args={[10, 0.22, 0.22]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.3} />
          </mesh>
          {/* Signal Box + Green / Amber / Red Lamps */}
          <mesh position={[-6.5, 8.1, 0]}>
            <boxGeometry args={[0.7, 1.9, 0.5]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[-6.5, 8.65, 0.28]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                redBulbRefs.current[idx] = el;
              }}
              color="#3b0a0a"
            />
          </mesh>
          <mesh position={[-6.5, 8.1, 0.28]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                yellowBulbRefs.current[idx] = el;
              }}
              color="#422006"
            />
          </mesh>
          <mesh position={[-6.5, 7.55, 0.28]}>
            <sphereGeometry args={[0.16, 8, 8]} />
            <meshBasicMaterial
              ref={(el) => {
                greenBulbRefs.current[idx] = el;
              }}
              color="#22c55e"
            />
          </mesh>
        </group>
      ))}

      {/* Strolling Pedestrians using studio-mannequin.glb */}
      <Suspense fallback={null}>
        <MannequinPedestrians pedestrians={data.pedestrians} highQuality={highQuality} />
      </Suspense>

      {/* Real 3D Passenger Traffic Vehicles */}
      <Suspense fallback={null}>
        {data.traffic.map((agent, idx) => (
          <TrafficVehicleInstance
            key={`${cityId}-t-${idx}`}
            id={`${cityId}-t-${idx}`}
            agent={agent}
            highQuality={highQuality}
          />
        ))}
      </Suspense>
    </group>
  );
}
